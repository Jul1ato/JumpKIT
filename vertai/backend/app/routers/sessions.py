import os
import logging
import uuid
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Form, HTTPException, UploadFile
from app.mock_data import SESSIONS, MEASUREMENTS, COACHING, USER, PROGRAM
from app.models import UploadResponse
from app.config import UPLOAD_DIR
from app.cv.pipeline import run_pipeline
from app.coaching import generate_coaching, CoachingError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.get("/{session_id}")
def get_session(session_id: str):
    session = next((s for s in SESSIONS if s["id"] == session_id), None)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    result = {**session}
    if session_id in MEASUREMENTS:
        result["measurements"] = MEASUREMENTS[session_id]
    if session_id in COACHING:
        result["coaching"] = COACHING[session_id]
    return result


@router.get("/{session_id}/coaching")
def get_coaching(session_id: str):
    if session_id not in COACHING:
        raise HTTPException(status_code=404, detail="Coaching output not found")
    return COACHING[session_id]


@router.post("/upload", response_model=UploadResponse)
async def upload_session(
    file: UploadFile,
    user_id: str = Form(...),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    """Upload a jump video for analysis.

    Saves the video, creates a session with status 'processing',
    and triggers the CV pipeline in the background.
    """
    if file.content_type and not file.content_type.startswith("video/"):
        raise HTTPException(status_code=400, detail="File must be a video")

    session_id = str(uuid.uuid4())

    # Save video to disk
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "video.mp4")[1] or ".mp4"
    video_path = os.path.join(UPLOAD_DIR, f"{session_id}{ext}")

    content = await file.read()
    with open(video_path, "wb") as f:
        f.write(content)

    # Create session entry
    session = {
        "id": session_id,
        "user_id": user_id,
        "recorded_at": datetime.now().isoformat(),
        "video_url": video_path,
        "status": "processing",
    }
    SESSIONS.append(session)

    # Look up user profile for height/weight (needed by CV pipeline)
    user_height = USER.get("height_inches", 70.0)
    user_weight = USER.get("weight_lbs", 170.0)

    # Trigger CV pipeline in background
    background_tasks.add_task(
        _process_jump_video,
        session_id=session_id,
        video_path=video_path,
        user_height=user_height,
        user_weight=user_weight,
    )

    return UploadResponse(session_id=session_id, status="processing")


def _process_jump_video(
    session_id: str,
    video_path: str,
    user_height: float,
    user_weight: float,
):
    """Background task: run CV pipeline and store results."""
    session = next((s for s in SESSIONS if s["id"] == session_id), None)
    if session is None:
        logger.error("Session %s not found for processing", session_id)
        return

    try:
        logger.info("Processing video for session %s", session_id)
        measurement = run_pipeline(video_path, user_height, user_weight)
        measurement["session_id"] = session_id

        MEASUREMENTS[session_id] = measurement
        session["status"] = "complete"
        logger.info("Session %s processing complete", session_id)

        # Generate coaching from measurements via LLM
        try:
            user_id = session["user_id"]

            # Gather history: previous completed sessions for this user
            prev_sessions = [
                s for s in SESSIONS
                if s["user_id"] == user_id
                and s["id"] != session_id
                and s["status"] == "complete"
            ]
            history = []
            for ps in sorted(prev_sessions, key=lambda s: s.get("recorded_at", ""), reverse=True)[:5]:
                entry = {"recorded_at": ps.get("recorded_at")}
                if ps["id"] in MEASUREMENTS:
                    entry["measurements"] = MEASUREMENTS[ps["id"]]
                if ps["id"] in COACHING:
                    entry["coaching"] = COACHING[ps["id"]]
                history.append(entry)

            program = PROGRAM if PROGRAM.get("user_id") == user_id else None

            coaching_result = generate_coaching(
                measurements=measurement,
                user=USER,
                history=history,
                program=program,
            )
            coaching_result["session_id"] = session_id
            COACHING[session_id] = coaching_result
            logger.info("Coaching generated for session %s", session_id)

        except (CoachingError, Exception):
            logger.exception("Coaching generation failed for session %s (session still complete)", session_id)

    except Exception:
        session["status"] = "failed"
        logger.exception("CV pipeline failed for session %s", session_id)
