"""Chat router: conversational AI coach endpoint."""

from fastapi import APIRouter, Depends, HTTPException

from app.models import ChatRequest, ChatResponse
from app.chat import generate_chat_reply, ChatError
from app.auth import get_current_user
from app.subscription import require_pro
from app import repository as repo

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/message", response_model=ChatResponse)
def send_message(
    req: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    require_pro(user_id)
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
