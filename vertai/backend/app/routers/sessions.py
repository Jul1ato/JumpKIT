import os
import logging
import time
import uuid
from collections import defaultdict

from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException, Request, UploadFile
from app.models import UploadResponse, GuestUploadResponse
from app.config import UPLOAD_DIR
from app.cv.pipeline import run_pipeline
from app.coaching import generate_coaching, CoachingError
from app.auth import get_current_user
from app.subscription import is_user_pro, verify_revenuecat_pro
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sessions", tags=["sessions"])

# Simple in-memory rate limiter for guest upload: IP -> list of timestamps
_guest_upload_rate: dict[str, list[float]] = defaultdict(list)
_GUEST_UPLOAD_RATE_LIMIT = 3  # max uploads per IP per hour
_GUEST_UPLOAD_RATE_WINDOW = 3600  # seconds


@router.get("/{session_id}")
def get_session(session_id: str, user_id: str = Depends(get_current_user)):
    session = repo.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if session.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")

    result = {**session}
    measurement = repo.get_measurement(session_id)
    if measurement:
        result["measurements"] = measurement
    coaching = repo.get_coaching(session_id)
    if coaching:
        result["coaching"] = coaching
    return result


@router.get("/{session_id}/coaching")
def get_coaching(session_id: str, user_id: str = Depends(get_current_user)):
    session = repo.get_session(session_id)
    if not session or session.get("user_id") != user_id:
        raise HTTPException(status_code=404, detail="Coaching output not found")

    coaching = repo.get_coaching(session_id)
    if not coaching:
        raise HTTPException(status_code=404, detail="Coaching output not found")
    return coaching


@router.post("/upload", response_model=UploadResponse)
async def upload_session(
    file: UploadFile,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
):
    """Upload a jump video for analysis. Measurements are free; coaching requires Pro."""
    if file.content_type and not file.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Save video to disk
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "video.mp4")[1] or ".mp4"

    session_id = str(uuid.uuid4())
    video_path = os.path.join(UPLOAD_DIR, f"{session_id}{ext}")

    content = await file.read()
    with open(video_path, "wb") as f:
        f.write(content)

    # Create session in DB
    repo.create_session({
        "id": session_id,
        "user_id": user_id,
        "video_url": video_path,
        "status": "processing",
    })

    user_height = user.get("height_inches", 70.0)
    user_weight = user.get("weight_lbs", 170.0)

    background_tasks.add_task(
        _process_jump_video,
        session_id=session_id,
        user_id=user_id,
        video_path=video_path,
        user_height=user_height,
        user_weight=user_weight,
    )

    return UploadResponse(session_id=session_id, status="processing")


def _process_jump_video(
    session_id: str,
    user_id: str,
    video_path: str,
    user_height: float,
    user_weight: float,
):
    """Background task: run CV pipeline and store results in DB."""
    try:
        logger.info("Processing video for session %s", session_id)
        measurement = run_pipeline(video_path, user_height, user_weight)
        measurement["session_id"] = session_id

        repo.create_measurement(measurement)
        repo.update_session(session_id, {"status": "complete"})
        logger.info("Session %s processing complete", session_id)

        # Generate coaching from measurements via LLM (Pro only)
        if is_user_pro(user_id):
            try:
                user = repo.get_user(user_id)
                program = repo.get_active_program(user_id)

                # Gather history: previous completed sessions
                prev_sessions = repo.get_user_sessions(user_id, status="complete")
                history = []
                for ps in prev_sessions[:5]:
                    if ps["id"] == session_id:
                        continue
                    entry = {"recorded_at": ps.get("recorded_at")}
                    m = repo.get_measurement(ps["id"])
                    if m:
                        entry["measurements"] = m
                    c = repo.get_coaching(ps["id"])
                    if c:
                        entry["coaching"] = c
                    history.append(entry)

                coaching_result = generate_coaching(
                    measurements=measurement,
                    user=user,
                    history=history,
                    program=program,
                )
                coaching_result["session_id"] = session_id
                repo.create_coaching(coaching_result)
                logger.info("Coaching generated for session %s", session_id)

            except (CoachingError, Exception):
                logger.exception("Coaching generation failed for session %s", session_id)
        else:
            logger.info("Skipping coaching for free user session %s", session_id)

    except Exception:
        repo.update_session(session_id, {"status": "failed"})
        logger.exception("CV pipeline failed for session %s", session_id)


@router.post("/upload-guest", response_model=GuestUploadResponse)
async def upload_session_guest(
    file: UploadFile,
    request: Request,
    rc_app_user_id: str = Form(...),
    height_inches: float = Form(70.0),
    weight_lbs: float = Form(170.0),
):
    """Upload a jump video for analysis without an account. Measurements are free; coaching requires Pro."""
    # Rate limit by IP
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    _guest_upload_rate[ip] = [t for t in _guest_upload_rate[ip] if now - t < _GUEST_UPLOAD_RATE_WINDOW]
    if len(_guest_upload_rate[ip]) >= _GUEST_UPLOAD_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    _guest_upload_rate[ip].append(now)

    # Check Pro status for coaching (measurements are free)
    guest_is_pro = verify_revenuecat_pro(rc_app_user_id)

    if file.content_type and not file.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    # Save video to temp location
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "video.mp4")[1] or ".mp4"
    temp_id = str(uuid.uuid4())
    video_path = os.path.join(UPLOAD_DIR, f"guest_{temp_id}{ext}")

    content = await file.read()
    with open(video_path, "wb") as f:
        f.write(content)

    try:
        # Run CV pipeline synchronously
        measurement = run_pipeline(video_path, height_inches, weight_lbs)

        # Generate coaching only for Pro guests
        coaching_result = {}
        if guest_is_pro:
            guest_user = {"height_inches": height_inches, "weight_lbs": weight_lbs}
            try:
                coaching_result = generate_coaching(
                    measurements=measurement,
                    user=guest_user,
                    history=[],
                    program=None,
                )
            except (CoachingError, Exception):
                logger.exception("Coaching generation failed for guest upload %s", temp_id)

        return GuestUploadResponse(measurements=measurement, coaching=coaching_result)

    except Exception as e:
        logger.exception("Guest upload processing failed: %s", temp_id)
        raise HTTPException(status_code=500, detail=f"Processing failed: {e}") from e
    finally:
        # Clean up video file
        try:
            os.remove(video_path)
        except OSError:
            pass
