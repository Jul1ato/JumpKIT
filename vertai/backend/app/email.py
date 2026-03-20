"""Shared email utility using Gmail SMTP."""

import logging
import smtplib
from email.mime.text import MIMEText

from app.config import SUPPORT_EMAIL, SUPPORT_EMAIL_PASSWORD

logger = logging.getLogger(__name__)


def send_email(to_address: str, subject: str, body: str):
    """Send an email via Gmail SMTP. Raises on failure."""
    if not SUPPORT_EMAIL or not SUPPORT_EMAIL_PASSWORD:
        raise RuntimeError("Email not configured: SUPPORT_EMAIL or SUPPORT_EMAIL_PASSWORD not set")

    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = SUPPORT_EMAIL
    msg["To"] = to_address

    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
        server.login(SUPPORT_EMAIL, SUPPORT_EMAIL_PASSWORD)
        server.send_message(msg)
