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


def run_program_job(
    job_id: str,
    user_id: str,
    profile: dict,
    previous_program: dict | None = None,
):
    """Run program generation in a background thread, updating job progress."""

    def _worker():
        try:
            repo.update_program_job(job_id, {"status": "generating"})

            def on_progress(phase: int, total: int, message: str):
                repo.update_program_job(job_id, {
                    "current_phase": phase,
                    "total_phases": total,
                    "phase_message": message,
                })

            program_data = generate_program(
                profile,
                previous_program=previous_program,
                on_progress=on_progress,
            )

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
    """Send push notifications to users who have a training day today.

    Day mapping: Monday=1, Tuesday=2, ..., Sunday=7 (ISO weekday).
    Call this daily (e.g. via a cron job or scheduled HTTP trigger).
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
            "title": "Time to train 🏋️",
            "body": "Your workout is scheduled for today. Stay consistent — gains compound.",
            "data": {"screen": "train"},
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
