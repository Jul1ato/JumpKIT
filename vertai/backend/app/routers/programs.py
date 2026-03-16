import logging

import anthropic
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.config import ANTHROPIC_API_KEY
from app.auth import get_current_user
from app import repository as repo

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/programs", tags=["programs"])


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
