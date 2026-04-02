"""Chat router: conversational AI coach endpoint."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from app.models import ChatRequest, ChatResponse
from app.chat import generate_chat_reply, generate_coaching_tip, ChatError
from app.auth import get_current_user
from app.subscription import require_pro
from app import repository as repo

router = APIRouter(prefix="/chat", tags=["chat"])

TRIAL_DAILY_MESSAGE_LIMIT = 20


@router.post("/message", response_model=ChatResponse)
def send_message(
    req: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    require_pro(user_id)

    # Enforce daily message cap for trial users
    sub = repo.get_subscription(user_id)
    if sub and sub.get("status") == "trial":
        count = repo.count_chat_messages_today(user_id)
        if count >= TRIAL_DAILY_MESSAGE_LIMIT:
            raise HTTPException(
                status_code=429,
                detail="Daily message limit reached. Upgrade to Pro for unlimited coaching.",
            )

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


@router.get("/tip")
def get_tip(user_id: str = Depends(get_current_user)):
    """Get a coaching tip for the authenticated Pro user. Cached for 12 hours."""
    require_pro(user_id)

    existing = repo.get_coaching_tip(user_id)
    if existing and existing.get("updated_at"):
        updated = datetime.fromisoformat(existing["updated_at"].replace("Z", "+00:00"))
        age_seconds = (datetime.now(timezone.utc) - updated).total_seconds()
        if age_seconds < 12 * 3600:
            return {"tip": existing["text"], "generated_at": existing["updated_at"]}

    tip_text = generate_coaching_tip(user_id)
    if not tip_text:
        raise HTTPException(status_code=503, detail="Could not generate coaching tip")

    return {"tip": tip_text, "generated_at": datetime.now(timezone.utc).isoformat()}
