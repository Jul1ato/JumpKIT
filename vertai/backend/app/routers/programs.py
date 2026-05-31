import logging
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from typing import Optional

import anthropic
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.config import ANTHROPIC_API_KEY
from app.auth import get_current_user, get_current_user_email
from app.models import OnboardingRequest
from app.program_gen import generate_program
from app.premade_programs import get_premade_template
from app.job_runner import run_program_job
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/programs", tags=["programs"])


@router.post("/premade")
def get_premade_program(user_id: str = Depends(get_current_user)):
    """Return a premade program based on the user's experience level.

    Used for free-tier users who don't have access to AI-generated programs.
    """
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    level = user.get("experience_level", "beginner")
    template = get_premade_template(level)

    program = repo.create_program({
        "user_id": user_id,
        "name": template["program_name"],
        "exercises_json": template["exercises_json"],
        "created_by": "premade",
    })
    return program



# ── Async Program Generation (Polling) ────────────────────────────────

class StartJobResponse(BaseModel):
    job_id: str


class JobStatusResponse(BaseModel):
    job_id: str
    status: str
    current_phase: int
    total_phases: int
    phase_message: Optional[str] = None
    program_id: Optional[str] = None
    error_message: Optional[str] = None
    program: Optional[dict] = None


@router.post("/start-generation", response_model=StartJobResponse)
def start_program_generation(
    req: OnboardingRequest,
    user_id: str = Depends(get_current_user),
    email: str = Depends(get_current_user_email),
):
    """Start async program generation. Returns a job_id to poll."""
    # Idempotency: if there's already an active job, return it — unless it's stale
    existing_job = repo.get_active_job_for_user(user_id)
    if existing_job:
        updated = datetime.fromisoformat(str(existing_job["updated_at"]))
        if updated.tzinfo is None:
            updated = updated.replace(tzinfo=timezone.utc)
        age_s = (datetime.now(timezone.utc) - updated).total_seconds()
        if age_s > 180:  # 3 min with no progress = dead thread
            logger.warning("Expiring stale job %s (age %.0fs)", existing_job["id"], age_s)
            repo.update_program_job(existing_job["id"], {
                "status": "failed",
                "error_message": "Previous generation timed out",
            })
        else:
            return StartJobResponse(job_id=existing_job["id"])

    # If user already has a completed program, return it via a synthetic job
    existing_program = repo.get_active_program(user_id)
    if existing_program:
        job = repo.create_program_job({
            "user_id": user_id,
            "profile_json": req.model_dump(),
        })
        repo.update_program_job(job["id"], {
            "status": "complete",
            "program_id": existing_program["id"],
            "current_phase": 5,
            "total_phases": 5,
            "phase_message": "Complete",
        })
        return StartJobResponse(job_id=job["id"])

    # Ensure user exists in DB
    existing_user = repo.get_user(user_id)
    if not existing_user:
        user_data = {
            "email": email,
            "name": req.name,
            "gender": req.gender,
            "height_inches": req.height_inches,
            "weight_lbs": req.weight_lbs,
            "age": req.age,
            "experience_level": req.experience_level if req.experience_level in ("beginner", "intermediate", "advanced") else "beginner",
            "vertical_goal_inches": req.vertical_goal_inches,
            "current_vertical_inches": req.current_vertical_inches,
            "training_days_per_week": req.training_days_per_week,
            "training_days": req.training_days or list(range(1, req.training_days_per_week + 1)),
            "sport": req.sport,
            "equipment": req.equipment,
            "motivation": req.motivation,
            "training_duration": req.training_duration,
            "position": req.position,
            "competitive_level": req.competitive_level,
            "goal_timeline": req.goal_timeline,
            "barriers": req.barriers,
            "training_environment": req.training_environment,
            "focus_priority": req.focus_priority,
            "commitment_level": req.commitment_level,
            "workout_duration_minutes": req.workout_duration_minutes,
            "plyo_experience": req.plyo_experience,
            "past_programs": req.past_programs,
            "sleep_hours": req.sleep_hours,
            "sleep_quality": req.sleep_quality,
            "nutrition": req.nutrition,
            "coaching_style": req.coaching_style,
            "preferred_training_time": req.preferred_training_time,
            "recovery_habits": req.recovery_habits,
        }
        try:
            repo.create_user(user_id, user_data)
        except Exception as e:
            logger.error(f"User creation failed for {user_id}: {e}")
            # Re-check: a previous partial request may have already created the row
            if not repo.get_user(user_id):
                raise HTTPException(status_code=500, detail=f"Failed to create user profile: {e}")

    job = repo.create_program_job({
        "user_id": user_id,
        "profile_json": req.model_dump(),
    })

    run_program_job(
        job_id=job["id"],
        user_id=user_id,
        profile=req.model_dump(),
    )

    return StartJobResponse(job_id=job["id"])



@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
def get_job_status(job_id: str):
    """Poll program generation job status."""
    job = repo.get_program_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    # Staleness check: jobs stuck for >3 min are marked failed. This covers both
    # "generating" (worker stalled mid-run) and "pending" (worker thread never
    # started or died before flipping status) — otherwise a pending job is never
    # recovered and the client polls forever.
    if job["status"] in ("generating", "pending"):
        updated = datetime.fromisoformat(str(job["updated_at"]))
        if updated.tzinfo is None:
            updated = updated.replace(tzinfo=timezone.utc)
        if (datetime.now(timezone.utc) - updated).total_seconds() > 180:
            logger.warning(
                "Marking stale %s job %s as failed", job["status"], job_id
            )
            repo.update_program_job(job_id, {
                "status": "failed",
                "error_message": "Generation timed out. Please try again.",
            })
            job = repo.get_program_job(job_id)

    response = JobStatusResponse(
        job_id=job["id"],
        status=job["status"],
        current_phase=job.get("current_phase", 0),
        total_phases=job.get("total_phases", 4),
        phase_message=job.get("phase_message"),
        program_id=job.get("program_id"),
        error_message=job.get("error_message"),
    )

    # For completed guest jobs, include the full program inline
    if job["status"] == "complete" and job.get("result_json"):
        response.program = job["result_json"]

    return response


@router.get("/{program_id}")
def get_program(program_id: str, user_id: str = Depends(get_current_user)):
    program = repo.get_program_by_id(program_id)
    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    # Ensure the requesting user owns the program
    if program.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")

    return program


# ---------- Exercise instructions generation ----------

class ExerciseInfoRequest(BaseModel):
    exercise_name: str

class ExerciseInfoResponse(BaseModel):
    instructions: str
    notes: str

@lru_cache(maxsize=256)
def _cached_exercise_info(exercise_name: str) -> tuple[str, str]:
    """Generate and cache exercise info. Returns (instructions, notes)."""
    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=15.0)

    response = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=250,
        system=(
            "You are a concise exercise coach. Given an exercise name, return EXACTLY two sections:\n"
            "INSTRUCTIONS: 2-3 sentences on how to perform the exercise with proper form.\n"
            "NOTES: 1 sentence with a key coaching cue or common mistake to avoid.\n"
            "No headers, no bullets, no markdown. Just plain text for each section."
        ),
        messages=[{"role": "user", "content": exercise_name}],
    )
    text = response.content[0].text.strip()

    instructions = text
    notes = ""
    if "NOTES:" in text:
        parts = text.split("NOTES:", 1)
        instructions = parts[0].replace("INSTRUCTIONS:", "").strip()
        notes = parts[1].strip()
    elif "INSTRUCTIONS:" in text:
        instructions = text.replace("INSTRUCTIONS:", "").strip()

    return instructions, notes


@router.post("/exercises/info", response_model=ExerciseInfoResponse)
def generate_exercise_info(
    req: ExerciseInfoRequest,
    user_id: str = Depends(get_current_user),
):
    """Generate brief instructions and coaching notes for an exercise via LLM."""
    if not ANTHROPIC_API_KEY:
        raise HTTPException(status_code=503, detail="LLM not configured")

    try:
        instructions, notes = _cached_exercise_info(req.exercise_name.strip().lower())
    except Exception:
        logger.exception("Exercise info generation failed for %s", req.exercise_name)
        raise HTTPException(status_code=502, detail="LLM call failed")

    return ExerciseInfoResponse(instructions=instructions, notes=notes)
