"""Background job runner for program generation and scheduled notifications."""

import logging
import threading
import uuid
from datetime import datetime, timezone

import httpx

from app import repository as repo
from app.program_gen import generate_program

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

logger = logging.getLogger(__name__)


def _send_expo_push(token: str, title: str, body: str, data: dict | None = None) -> None:
    """Send a single Expo push message. Logs and swallows errors — never raises."""
    if not token:
        return
    payload = {
        "to": token,
        "sound": "default",
        "title": title,
        "body": body,
        "data": data or {},
    }
    try:
        resp = httpx.post(
            EXPO_PUSH_URL,
            json=payload,
            headers={"Content-Type": "application/json", "Accept": "application/json"},
            timeout=5,
        )
        resp.raise_for_status()
    except Exception as exc:
        logger.warning("Expo push send failed: %s", exc)


def run_program_job(
    job_id: str,
    user_id: str,
    profile: dict,
    previous_program: dict | None = None,
):
    """Run program generation in a background thread, updating job progress."""

    def _worker():
        logger.info("Program job %s worker started (user %s)", job_id, user_id)
        try:
            repo.update_program_job(job_id, {"status": "generating"})

            def on_progress(phase: int, total: int, message: str):
                logger.info("Program job %s phase %s/%s: %s", job_id, phase, total, message)
                repo.update_program_job(job_id, {
                    "current_phase": phase,
                    "total_phases": total,
                    "phase_message": message,
                })

            logger.info("Program job %s calling generate_program", job_id)
            program_data = generate_program(
                profile,
                previous_program=previous_program,
                on_progress=on_progress,
            )
            logger.info("Program job %s generate_program returned", job_id)

            program_id = str(uuid.uuid4())
            program = {
                "id": program_id,
                "user_id": user_id,
                "name": program_data.get("program_name", "Vertical Jump Program"),
                "total_weeks": 8,
                "current_week": 1,
                "exercises_json": {"weeks": program_data.get("weeks", {})},
                "reasoning": program_data.get("reasoning"),
                "created_by": "ai",
                "active": True,
            }

            repo.create_program(program)

            repo.update_program_job(job_id, {
                "status": "complete",
                "current_phase": 5,
                "total_phases": 5,
                "phase_message": "Complete",
                "program_id": program_id,
            })

            # Notify the user that their program is ready. Generation can take
            # 30-90s and the user often backgrounds the app while waiting.
            # No-op if no push token registered.
            try:
                user = repo.get_user(user_id)
                push_token = (user or {}).get("push_token")
                if push_token:
                    _send_expo_push(
                        push_token,
                        title="Your program is ready",
                        body="Tap to see your personalized training blueprint.",
                        data={"type": "program_ready", "screen": "train"},
                    )
            except Exception:
                logger.exception("Failed to send program-ready push for job %s", job_id)

        except Exception as e:
            logger.exception("Program job %s failed", job_id)
            try:
                repo.update_program_job(job_id, {
                    "status": "failed",
                    "error_message": str(e)[:500],
                    "phase_message": "Generation failed",
                })
            except Exception:
                logger.critical("Failed to mark job %s as failed in DB — staleness check will recover", job_id)

    thread = threading.Thread(target=_worker, daemon=True)
    thread.start()


def send_workout_reminders() -> dict:
    """Server-side fallback for users who haven't opened the app recently.

    The primary daily workout reminder is scheduled on-device (see
    mobile/services/notifications.ts) so it respects the user's local
    timezone and preferred_training_time. This cron-triggered fallback
    exists for the edge case where a user grants notification permission
    but doesn't reopen the app — local schedules expire after one weekly
    cycle on iOS if the device never sees a refresh.

    Day mapping uses UTC ISO weekday and only fires once per UTC day, so
    timezone drift is at most ~12 hours from the intended window. This is
    acceptable as a backstop — the local schedule is the source of truth.

    Returns a summary dict with sent/skipped counts.
    """
    today_iso = datetime.now(timezone.utc).isoweekday()  # 1=Mon, 7=Sun
    users = repo.get_users_with_push_tokens()

    messages = []
    for user in users:
        training_days = user.get("training_days") or []
        if today_iso not in training_days:
            continue
        messages.append({
            "to": user["push_token"],
            "sound": "default",
            "title": "Today's training day",
            "body": "Your session is ready when you are.",
            "data": {"type": "workout_reminder", "screen": "train"},
        })

    if not messages:
        return {"sent": 0, "skipped": len(users)}

    sent = 0
    errors = 0
    # Expo accepts up to 100 messages per request
    chunk_size = 100
    for i in range(0, len(messages), chunk_size):
        chunk = messages[i : i + chunk_size]
        try:
            resp = httpx.post(
                EXPO_PUSH_URL,
                json=chunk,
                headers={"Content-Type": "application/json", "Accept": "application/json"},
                timeout=10,
            )
            resp.raise_for_status()
            sent += len(chunk)
        except Exception as exc:
            logger.error("Expo push batch failed: %s", exc)
            errors += len(chunk)

    return {"sent": sent, "errors": errors, "skipped": len(users) - len(messages)}
