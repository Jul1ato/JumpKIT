"""Support router: in-app contact form submission."""

import logging
import smtplib
import uuid
from email.mime.text import MIMEText
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.models import SupportRequest, SupportResponse
from app.auth import get_current_user
from app.config import SUPPORT_EMAIL, SUPPORT_EMAIL_PASSWORD
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/support", tags=["support"])

_optional_bearer = HTTPBearer(auto_error=False)


def _get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_optional_bearer),
) -> Optional[str]:
    """Return user_id if a valid JWT is present, otherwise None."""
    if credentials is None:
        return None
    try:
        return get_current_user(credentials)
    except Exception:
        return None


def _send_notification_email(user_id: Optional[str], subject: str, message: str):
    """Send a notification email via Gmail SMTP. Fails silently if not configured."""
    if not SUPPORT_EMAIL or not SUPPORT_EMAIL_PASSWORD:
        logger.warning("SUPPORT_EMAIL or SUPPORT_EMAIL_PASSWORD not set — skipping email")
        return

    user_email = "guest (not signed in)"
    user_name = "Guest User"
    if user_id:
        user = repo.get_user(user_id)
        if user:
            user_email = user.get("email", "unknown")
            user_name = user.get("name", "Unknown")

    body = (
        f"New support request from VertAI\n"
        f"{'=' * 40}\n\n"
        f"From: {user_name} ({user_email})\n"
        f"Subject: {subject}\n\n"
        f"Message:\n{message}\n"
    )

    msg = MIMEText(body)
    msg["Subject"] = f"[VertAI Support] {subject}"
    msg["From"] = SUPPORT_EMAIL
    msg["To"] = SUPPORT_EMAIL

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(SUPPORT_EMAIL, SUPPORT_EMAIL_PASSWORD)
            server.send_message(msg)
    except Exception as e:
        logger.error("Failed to send support email: %s", e)


@router.post("/submit", response_model=SupportResponse)
def submit_support_request(
    req: SupportRequest,
    user_id: Optional[str] = Depends(_get_optional_user),
):
    try:
        if user_id:
            row = repo.create_support_request(user_id, req.subject, req.message)
            request_id = row["id"]
        else:
            # Guest user — no DB row (no user_id to reference), just email
            request_id = str(uuid.uuid4())

        _send_notification_email(user_id, req.subject, req.message)
        return SupportResponse(id=request_id, status="received")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
