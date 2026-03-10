"""Chat router: conversational AI coach endpoint."""

from fastapi import APIRouter, HTTPException

from app.models import ChatRequest, ChatResponse
from app.chat import generate_chat_reply, ChatError

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post("/message", response_model=ChatResponse)
def send_message(req: ChatRequest):
    try:
        reply = generate_chat_reply(
            user_id=req.user_id,
            message=req.message,
            history=[m.model_dump() for m in req.history],
        )
        return ChatResponse(reply=reply, model_used="claude-haiku-4-5-20251001")
    except ChatError as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
