import os
import logging
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile
from app.models import UploadResponse
from app.config import UPLOAD_DIR
from app.cv.pipeline import run_pipeline
from app.coaching import generate_coaching, CoachingError
from app.chat import generate_nudge
from app.auth import get_current_user

from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sessions", tags=["sessions"])


def _normalize_coaching(coaching: dict) -> dict:
    """Remap DB column names to API field names expected by the mobile client."""
    if not coaching:
        return coaching
    result = {**coaching}
    for db_col, api_col in [
        ("analysis_json", "analysis"),
        ("recommendations_json", "recommendations"),
        ("program_deltas_json", "program_deltas"),
    ]:
        if db_col in result:
            result[api_col] = result.pop(db_col)
    return result


@router.get("/latest")
def get_latest_session(user_id: str = Depends(get_current_user)):
    """Return the user's most recent completed session with measurements and coaching."""
    sessions = repo.get_user_sessions(user_id, status="complete", limit=1)
    if not sessions:
        raise HTTPException(status_code=404, detail="No completed sessions")
    s = sessions[0]
    result = {**s}
    m = repo.get_measurement(s["id"])
    if m:
        result["measurements"] = m
    c = repo.get_coaching(s["id"])
    if c:
        result["coaching"] = _normalize_coaching(c)
    return result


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
        result["coaching"] = _normalize_coaching(coaching)
    return result


@router.get("/{session_id}/coaching")
def get_coaching(session_id: str, user_id: str = Depends(get_current_user)):
    session = repo.get_session(session_id)
    if not session or session.get("user_id") != user_id:
        raise HTTPException(status_code=404, detail="Coaching output not found")

    coaching = repo.get_coaching(session_id)
    if not coaching:
        raise HTTPException(status_code=404, detail="Coaching output not found")
    return _normalize_coaching(coaching)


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
        logger.info("Session %s measurements complete", session_id)

        # Generate coaching from measurements via LLM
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

            # Refresh nudge so it reflects new form grade / vertical data
            try:
                generate_nudge(user_id)
            except Exception:
                logger.debug("Nudge refresh after coaching failed for user=%s", user_id)

        except (CoachingError, Exception):
            logger.exception("Coaching generation failed for session %s", session_id)

        # Mark complete AFTER coaching is generated (or attempted),
        # so the mobile poll doesn't return before coaching is ready.
        repo.update_session(session_id, {"status": "complete"})
        logger.info("Session %s processing complete", session_id)

    except Exception:
        repo.update_session(session_id, {"status": "failed"})
        logger.exception("CV pipeline failed for session %s", session_id)


