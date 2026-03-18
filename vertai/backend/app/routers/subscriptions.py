"""Subscriptions router: status check + RevenueCat webhook."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Request

from app.auth import get_current_user
from app.config import REVENUECAT_WEBHOOK_SECRET
from app.subscription import is_user_pro
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


@router.get("/status")
def get_subscription_status(user_id: str = Depends(get_current_user)):
    """Check subscription status for the authenticated user."""
    sub = repo.get_subscription(user_id)
    if not sub:
        return {"is_pro": False, "status": "none", "expires_at": None}

    return {
        "is_pro": is_user_pro(user_id),
        "status": sub.get("status"),
        "product_id": sub.get("product_id"),
        "expires_at": sub.get("expires_at"),
    }


@router.post("/webhook/revenuecat")
async def revenuecat_webhook(request: Request):
    """Receive subscription events from RevenueCat.

    RevenueCat sends events for purchases, renewals, cancellations, etc.
    We use the app_user_id (which is the Supabase user ID) to update
    the subscriptions table.
    """
    # Verify webhook auth
    auth = request.headers.get("Authorization")
    if REVENUECAT_WEBHOOK_SECRET and auth != f"Bearer {REVENUECAT_WEBHOOK_SECRET}":
        raise HTTPException(status_code=401, detail="Invalid webhook auth")

    body = await request.json()
    event = body.get("event", {})
    event_type = event.get("type", "")
    app_user_id = event.get("app_user_id", "")

    if not app_user_id:
        logger.warning("RevenueCat webhook missing app_user_id")
        return {"status": "ignored"}

    logger.info("RevenueCat event: %s for user %s", event_type, app_user_id)

    if event_type in (
        "INITIAL_PURCHASE",
        "RENEWAL",
        "PRODUCT_CHANGE",
        "UNCANCELLATION",
    ):
        repo.upsert_subscription(app_user_id, {
            "status": "active",
            "product_id": event.get("product_id", ""),
            "platform": event.get("store", "ios"),
            "original_transaction_id": event.get("original_transaction_id", ""),
            "expires_at": event.get("expiration_at_ms"),
        })
    elif event_type == "EXPIRATION":
        repo.upsert_subscription(app_user_id, {"status": "expired"})
    elif event_type == "CANCELLATION":
        repo.upsert_subscription(app_user_id, {"status": "cancelled"})
    elif event_type in ("BILLING_ISSUE", "GRACE_PERIOD"):
        repo.upsert_subscription(app_user_id, {"status": "active"})
    else:
        logger.info("Unhandled RevenueCat event type: %s", event_type)

    return {"status": "ok"}
