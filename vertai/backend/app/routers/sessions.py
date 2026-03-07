from fastapi import APIRouter, HTTPException
from app.mock_data import SESSIONS, MEASUREMENTS, COACHING
from app.models import UploadResponse
import uuid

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
def upload_session():
    return UploadResponse(
        session_id=str(uuid.uuid4()),
        status="processing",
    )
