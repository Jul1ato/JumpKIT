"""Support router: in-app contact form submission."""

import logging

from fastapi import APIRouter, Depends, HTTPException

from app.models import SupportRequest, SupportResponse
from app.auth import get_current_user
from app.config import SUPPORT_EMAIL
from app.email import send_email
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/support", tags=["support"])


def _send_notification_email(user_id: str, subject: str, message: str):
    """Send a notification email via Gmail SMTP. Fails silently if not configured."""
    if not SUPPORT_EMAIL:
        logger.warning("SUPPORT_EMAIL not set — skipping email")
        return

    user = repo.get_user(user_id)
    user_email = user.get("email", "unknown") if user else "unknown"
    user_name = user.get("name", "Unknown") if user else "Unknown"

    body = (
        f"New support request from VertAI\n"
        f"{'=' * 40}\n\n"
        f"From: {user_name} ({user_email})\n"
        f"Subject: {subject}\n\n"
        f"Message:\n{message}\n"
    )

    try:
        send_email(SUPPORT_EMAIL, f"[VertAI Support] {subject}", body)
    except Exception as e:
        logger.error("Failed to send support email: %s", e)


@router.post("/submit", response_model=SupportResponse)
def submit_support_request(
    req: SupportRequest,
    user_id: str = Depends(get_current_user),
):
    try:
        row = repo.create_support_request(user_id, req.subject, req.message)
        _send_notification_email(user_id, req.subject, req.message)
        return SupportResponse(id=row["id"], status="received")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
