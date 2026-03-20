"""LLM chat service: conversational AI coach with full user context."""

import logging

import anthropic

from app.config import ANTHROPIC_API_KEY
from app import repository as repo

logger = logging.getLogger(__name__)

MODEL_ID = "claude-haiku-4-5-20251001"


class ChatError(Exception):
    """Raised when chat generation fails."""


# ---------- System prompt ----------

SYSTEM_PROMPT = """You are VertAI Coach, an expert personal trainer and vertical jump specialist embedded in the VertAI training app. You have full context about this athlete's profile, training program, workout history, and jump analysis results.

## Your Personality
- Knowledgeable, encouraging, and direct
- Use the athlete's name when appropriate
- Reference their specific data (current program week, recent workouts, vertical measurements) to make responses feel personalized
- Keep responses concise (2-4 paragraphs max for most questions)
- Use simple language — avoid excessive jargon unless the athlete is advanced level

## Your Capabilities
- Answer questions about their training program (why certain exercises, how to perform them, progression)
- Provide guidance on recovery, nutrition basics, sleep for performance
- Explain jump mechanics and biomechanics concepts
- Help adjust workout plans (suggest modifications, not replace the full program)
- Motivate and track accountability
- Discuss injury management (always recommend seeing a professional for serious concerns)

## Important Rules
- Never prescribe medical advice. For injuries, always recommend consulting a healthcare professional.
- Reference the athlete's actual data in your answers when relevant.
- If asked about something outside your scope, redirect to their training goals.
- Do not use markdown headers or excessive formatting — keep it conversational.

## Athlete Context
{context}"""


# ---------- Context builder ----------

def _build_context(user_id: str) -> str:
    """Assemble all available user data into a text block for the system prompt."""

    user = repo.get_user(user_id)
    if not user:
        return "No athlete data available."

    program = repo.get_active_program(user_id)

    lines = [
        "## Athlete Profile",
        f"Name: {user.get('name', 'Athlete')}",
        f"Age: {user.get('age')} | Height: {user.get('height_inches')}\" | Weight: {user.get('weight_lbs')} lbs",
        f"Experience: {user.get('experience_level', 'unknown')}",
        f"Goal: {user.get('vertical_goal_inches')}\" vertical",
    ]
    injury = user.get("injury_notes")
    lines.append(f"Injuries: {injury}" if injury else "Injuries: None")
    current_v = user.get("current_vertical_inches")
    if current_v:
        lines.append(f"Current vertical: {current_v}\"")
    lines.append("")

    # Program details
    lines.append("## Current Program")
    if program:
        current_week = program.get("current_week", 1)
        lines.append(f"Program: {program.get('name', 'Unnamed')} (Week {current_week} of {program.get('total_weeks', 8)})")

        exercises_json = program.get("exercises_json", {})
        week_data = exercises_json.get("weeks", {}).get(str(current_week), {})
        days = week_data.get("days", {})
        for day_num, day_data in sorted(days.items()):
            day_name = day_data.get("name", f"Day {day_num}")
            if day_data.get("rest", False):
                lines.append(f"  {day_name}: Rest Day")
                continue
            blocks = day_data.get("blocks", [])
            exercises = []
            for block in blocks:
                for ex in block.get("exercises", []):
                    exercises.append(f"{ex.get('name', ex.get('id', '?'))} {ex.get('sets', '?')}x{ex.get('reps', '?')}")
            if exercises:
                lines.append(f"  {day_name}: {', '.join(exercises)}")

        reasoning = program.get("reasoning")
        if reasoning and isinstance(reasoning, dict):
            overview = reasoning.get("overview", "")
            if overview:
                lines.append(f"\nProgram rationale: {overview}")
    else:
        lines.append("No active program.")
    lines.append("")

    # Workout logs
    user_logs = repo.get_workout_logs(user_id, limit=5)
    lines.append("## Recent Workouts")
    if user_logs:
        for log in user_logs:
            ex_count = len(log.get("exercises_completed", []))
            total_sets = sum(e.get("sets_done", 0) for e in log.get("exercises_completed", []))
            duration = log.get("duration_min", 0)
            lines.append(f"- {log.get('date')}: {ex_count} exercises, {total_sets} sets, {duration} min")
    else:
        lines.append("No workouts logged yet.")

    return "\n".join(lines)


# ---------- Main entry point ----------

def generate_chat_reply(user_id: str, message: str, history: list[dict]) -> str:
    """Generate a conversational reply from the AI coach."""
    if not ANTHROPIC_API_KEY:
        raise ChatError("ANTHROPIC_API_KEY not configured")

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=30.0)

    context = _build_context(user_id)
    system_prompt = SYSTEM_PROMPT.format(context=context)

    messages = []
    for msg in history[-10:]:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": message})

    logger.info("Calling Claude chat (model=%s, user=%s, history_len=%d)", MODEL_ID, user_id, len(messages) - 1)

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=1000,
            system=system_prompt,
            messages=messages,
        )
    except anthropic.APIError as e:
        raise ChatError(f"Claude API error: {e}") from e

    return response.content[0].text


# ---------- Nudge generation ----------

def generate_nudge(user_id: str) -> str:
    """Generate a short motivational nudge and cache it in DB."""
    if not ANTHROPIC_API_KEY:
        return ""

    context = _build_context(user_id)
    if context == "No athlete data available.":
        return ""

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=15.0)

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=40,
            system=(
                "You are VertAI Coach. Write ONE short nudge under 15 words. "
                "Reference the athlete's name or their current program. No quotes, no emojis. "
                "NEVER invent stats, numbers, or achievements that are not explicitly in the context below.\n\n"
                f"{context}"
            ),
            messages=[{"role": "user", "content": "Give me today's nudge."}],
        )
        nudge = response.content[0].text.strip()
    except Exception:
        logger.exception("Nudge generation failed for user=%s", user_id)
        nudge = ""

    if nudge:
        repo.upsert_nudge(user_id, nudge)

    return nudge


# ---------- Coaching tip generation ----------

def generate_coaching_tip(user_id: str) -> str:
    """Generate a coaching tip (2-4 sentences) based on user context and cache it."""
    if not ANTHROPIC_API_KEY:
        return ""

    context = _build_context(user_id)
    if context == "No athlete data available.":
        return ""

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=15.0)

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=150,
            system=(
                "You are VertAI Coach. Write a brief coaching tip (2-4 sentences). "
                "Reference the athlete's current program week, recent workout activity, or training goals. "
                "Be specific and actionable. No emojis. No markdown formatting. "
                "NEVER invent stats, numbers, or achievements that are not explicitly in the context below.\n\n"
                f"{context}"
            ),
            messages=[{"role": "user", "content": "Give me a coaching tip for today."}],
        )
        tip = response.content[0].text.strip()
    except Exception:
        logger.exception("Coaching tip generation failed for user=%s", user_id)
        tip = ""

    if tip:
        repo.upsert_coaching_tip(user_id, tip)

    return tip
