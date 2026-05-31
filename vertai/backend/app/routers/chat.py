"""Chat router: conversational AI coach endpoint."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.models import ChatRequest, ChatResponse
from app.chat import generate_chat_reply, generate_coaching_tip, ChatError
from app.auth import get_current_user
from app import repository as repo

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/message", response_model=ChatResponse)
def send_message(
    req: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    try:
        # Save the user message
        repo.save_chat_message(user_id, "user", req.message)

        reply = generate_chat_reply(
            user_id=user_id,
            message=req.message,
            history=[m.model_dump() for m in req.history],
        )

        # Save the assistant reply
        repo.save_chat_message(user_id, "assistant", reply)

        return ChatResponse(reply=reply, model_used="claude-haiku-4-5-20251001")
    except ChatError as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@router.get("/history")
def get_chat_history(user_id: str = Depends(get_current_user)):
    """Get recent chat messages for the authenticated user."""
    messages = repo.get_chat_history(user_id, limit=50)
    return {"messages": messages}


# Coaching tips are daily guidance, so a 24h cache halves tip-generation calls
# with no real freshness loss versus the previous 12h window.
_TIP_CACHE_SECONDS = 24 * 3600


@router.get("/tip")
def get_tip(user_id: str = Depends(get_current_user)):
    """Get a coaching tip for the authenticated user. Cached for 24 hours."""
    existing = repo.get_coaching_tip(user_id)
    if existing and existing.get("updated_at"):
        updated = datetime.fromisoformat(existing["updated_at"].replace("Z", "+00:00"))
        age_seconds = (datetime.now(timezone.utc) - updated).total_seconds()
        if age_seconds < _TIP_CACHE_SECONDS:
            return {"tip": existing["text"], "generated_at": existing["updated_at"]}

    tip_text = generate_coaching_tip(user_id)
    if not tip_text:
        raise HTTPException(status_code=503, detail="Could not generate coaching tip")

    return {"tip": tip_text, "generated_at": datetime.now(timezone.utc).isoformat()}
