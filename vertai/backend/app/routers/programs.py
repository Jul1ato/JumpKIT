import logging
import time
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Optional

import anthropic
from fastapi import APIRouter, Depends, HTTPException, Request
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

# Simple in-memory rate limiter for guest endpoint: IP -> list of timestamps
_guest_rate: dict[str, list[float]] = defaultdict(list)
_GUEST_RATE_LIMIT = 3  # max generations per IP per hour
_GUEST_RATE_WINDOW = 3600  # seconds


@router.post("/generate-guest")
def generate_guest_program(req: OnboardingRequest, request: Request):
    """Generate a program without authentication. Returns the program JSON
    directly without storing it in the database."""
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    # Clean old entries and check rate limit
    _guest_rate[ip] = [t for t in _guest_rate[ip] if now - t < _GUEST_RATE_WINDOW]
    if len(_guest_rate[ip]) >= _GUEST_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    _guest_rate[ip].append(now)

    try:
        program_data = generate_program(req.model_dump())
    except Exception as e:
        logger.exception("Guest program generation failed")
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {e}") from e

    return {
        "id": str(uuid.uuid4()),
        "user_id": "guest",
        "name": program_data.get("program_name", "Vertical Jump Program"),
        "total_weeks": 8,
        "current_week": 1,
        "exercises_json": {"weeks": program_data.get("weeks", {})},
        "reasoning": program_data.get("reasoning"),
        "created_by": "ai",
        "active": True,
    }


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


@router.post("/premade-guest")
def get_premade_guest_program(experience_level: str = "beginner"):
    """Return a premade program without authentication (guest free tier)."""
    template = get_premade_template(experience_level)
    return {
        "id": str(uuid.uuid4()),
        "user_id": "guest",
        "name": template["program_name"],
        "total_weeks": 8,
        "current_week": 1,
        "exercises_json": template["exercises_json"],
        "reasoning": None,
        "created_by": "premade",
        "active": True,
    }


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
    # Idempotency: if there's already an active job, return it
    existing_job = repo.get_active_job_for_user(user_id)
    if existing_job:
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
            "current_phase": 4,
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
            "experience_level": req.experience_level,
            "injury_notes": req.injury_notes or "",
            "vertical_goal_inches": req.vertical_goal_inches,
            "current_vertical_inches": req.current_vertical_inches,
            "training_days_per_week": req.training_days_per_week,
            "training_days": req.training_days or list(range(1, req.training_days_per_week + 1)),
            "sport": req.sport,
            "equipment": req.equipment,
        }
        repo.create_user(user_id, user_data)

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


@router.post("/start-generation-guest", response_model=StartJobResponse)
def start_guest_program_generation(req: OnboardingRequest, request: Request):
    """Start async guest program generation. Returns a job_id to poll."""
    ip = request.client.host if request.client else "unknown"
    now = time.time()

    # Rate limiting
    _guest_rate[ip] = [t for t in _guest_rate[ip] if now - t < _GUEST_RATE_WINDOW]
    if len(_guest_rate[ip]) >= _GUEST_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    _guest_rate[ip].append(now)

    guest_key = f"guest_{ip}"
    existing_job = repo.get_active_job_for_guest(guest_key)
    if existing_job:
        return StartJobResponse(job_id=existing_job["id"])

    job = repo.create_program_job({
        "guest_key": guest_key,
        "profile_json": req.model_dump(),
    })

    run_program_job(
        job_id=job["id"],
        user_id=None,
        profile=req.model_dump(),
    )

    return StartJobResponse(job_id=job["id"])


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
def get_job_status(job_id: str):
    """Poll program generation job status."""
    job = repo.get_program_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    # Staleness check: jobs stuck generating for >5 min are marked failed
    if job["status"] == "generating":
        updated = datetime.fromisoformat(str(job["updated_at"]))
        if updated.tzinfo is None:
            updated = updated.replace(tzinfo=timezone.utc)
        if (datetime.now(timezone.utc) - updated).total_seconds() > 300:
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

@router.post("/exercises/info", response_model=ExerciseInfoResponse)
def generate_exercise_info(
    req: ExerciseInfoRequest,
    user_id: str = Depends(get_current_user),
):
    """Generate brief instructions and coaching notes for an exercise via LLM."""
    if not ANTHROPIC_API_KEY:
        raise HTTPException(status_code=503, detail="LLM not configured")

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=15.0)

    try:
        response = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=250,
            system=(
                "You are a concise exercise coach. Given an exercise name, return EXACTLY two sections:\n"
                "INSTRUCTIONS: 2-3 sentences on how to perform the exercise with proper form.\n"
                "NOTES: 1 sentence with a key coaching cue or common mistake to avoid.\n"
                "No headers, no bullets, no markdown. Just plain text for each section."
            ),
            messages=[{"role": "user", "content": req.exercise_name}],
        )
        text = response.content[0].text.strip()
    except Exception:
        logger.exception("Exercise info generation failed for %s", req.exercise_name)
        raise HTTPException(status_code=502, detail="LLM call failed")

    instructions = text
    notes = ""
    if "NOTES:" in text:
        parts = text.split("NOTES:", 1)
        instructions = parts[0].replace("INSTRUCTIONS:", "").strip()
        notes = parts[1].strip()
    elif "INSTRUCTIONS:" in text:
        instructions = text.replace("INSTRUCTIONS:", "").strip()

    return ExerciseInfoResponse(instructions=instructions, notes=notes)
