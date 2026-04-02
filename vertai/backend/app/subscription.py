"""Subscription helpers — check and enforce Pro subscription status."""

import logging
from datetime import datetime, timezone

from fastapi import HTTPException

from app import repository as repo
from app.config import REVENUECAT_API_KEY

logger = logging.getLogger(__name__)



def is_user_pro(user_id: str) -> bool:
    """Check if user has an active Pro subscription."""
    sub = repo.get_subscription(user_id)
    if not sub:
        return False
    status = sub.get("status")
    if status not in ("active", "trial"):
        return False
    expires_at = sub.get("expires_at")
    if expires_at:
        # Handle both string and datetime
        if isinstance(expires_at, str):
            try:
                expires_at = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
            except ValueError:
                return False
        if expires_at < datetime.now(timezone.utc):
            return False
    return True


def require_pro(user_id: str) -> None:
    """Raise 403 if user is not a Pro subscriber."""
    if not is_user_pro(user_id):
        raise HTTPException(
            status_code=403,
            detail="Pro subscription required. Upgrade to access this feature.",
        )
