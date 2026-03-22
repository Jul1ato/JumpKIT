"""Background job runner for program generation."""

import logging
import threading
import uuid

from app import repository as repo
from app.program_gen import generate_program

logger = logging.getLogger(__name__)


def run_program_job(
    job_id: str,
    user_id: str | None,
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
                "user_id": user_id or "guest",
                "name": program_data.get("program_name", "Vertical Jump Program"),
                "total_weeks": 8,
                "current_week": 1,
                "exercises_json": {"weeks": program_data.get("weeks", {})},
                "reasoning": program_data.get("reasoning"),
                "created_by": "ai",
                "active": True,
            }

            # Persist to DB for authenticated users
            if user_id:
                repo.create_program(program)

            job_update = {
                "status": "complete",
                "current_phase": 4,
                "phase_message": "Complete",
            }

            if user_id:
                job_update["program_id"] = program_id
            else:
                # Guest: store full program inline for retrieval
                job_update["result_json"] = program

            repo.update_program_job(job_id, job_update)

        except Exception as e:
            logger.exception("Program job %s failed", job_id)
            repo.update_program_job(job_id, {
                "status": "failed",
                "error_message": str(e),
                "phase_message": "Generation failed",
            })

    thread = threading.Thread(target=_worker, daemon=True)
    thread.start()
