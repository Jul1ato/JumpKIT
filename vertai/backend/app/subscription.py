"""Subscription helpers — check and enforce Pro subscription status."""

import logging
from datetime import datetime, timezone

import httpx
from fastapi import HTTPException

from app import repository as repo
from app.config import REVENUECAT_API_KEY

logger = logging.getLogger(__name__)


def verify_revenuecat_pro(rc_app_user_id: str) -> bool:
    """Check if a RevenueCat app user has an active 'VertAI Pro' entitlement."""
    if not REVENUECAT_API_KEY:
        logger.warning("REVENUECAT_API_KEY not configured — denying guest Pro check")
        return False

    try:
        resp = httpx.get(
            f"https://api.revenuecat.com/v1/subscribers/{rc_app_user_id}",
            headers={"Authorization": f"Bearer {REVENUECAT_API_KEY}"},
            timeout=10.0,
        )
        if resp.status_code != 200:
            logger.warning("RevenueCat API returned %s for %s", resp.status_code, rc_app_user_id)
            return False

        entitlements = resp.json().get("subscriber", {}).get("entitlements", {})
        pro = entitlements.get("VertAI Pro")
        if not pro:
            return False

        expires = pro.get("expires_date")
        if expires is None:
            return True  # lifetime
        expires_dt = datetime.fromisoformat(expires.replace("Z", "+00:00"))
        return expires_dt > datetime.now(timezone.utc)

    except Exception:
        logger.exception("RevenueCat Pro verification failed for %s", rc_app_user_id)
        return False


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
