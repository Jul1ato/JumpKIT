"""LLM chat service: conversational AI coach with full user context."""

import logging
from datetime import date, datetime, timedelta, timezone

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
    gender = user.get("gender")
    if gender:
        lines.append(f"Gender: {gender}")
    injury = user.get("injury_notes")
    lines.append(f"Injuries: {injury}" if injury else "Injuries: None")
    current_v = user.get("current_vertical_inches")
    if current_v:
        lines.append(f"Current vertical: {current_v}\"")
    sport = user.get("sport")
    if sport:
        lines.append(f"Sport: {sport}")
    position = user.get("position")
    if position:
        lines.append(f"Position: {position}")
    comp_level = user.get("competitive_level")
    if comp_level:
        lines.append(f"Competitive level: {comp_level}")
    motivation = user.get("motivation")
    if motivation:
        lines.append(f"Motivation: {motivation}")
    timeline = user.get("goal_timeline")
    if timeline:
        lines.append(f"Goal timeline: {timeline}")
    barriers = user.get("barriers")
    if barriers:
        lines.append(f"Barriers: {', '.join(barriers) if isinstance(barriers, list) else barriers}")
    focus = user.get("focus_priority")
    if focus:
        lines.append(f"Focus priority: {focus}")
    env = user.get("training_environment")
    if env:
        lines.append(f"Training environment: {env}")
    equipment = user.get("equipment")
    if equipment:
        lines.append(f"Equipment: {', '.join(equipment) if isinstance(equipment, list) else equipment}")
    tdpw = user.get("training_days_per_week")
    if tdpw:
        lines.append(f"Training days/week: {tdpw}")
    commitment = user.get("commitment_level")
    if commitment:
        lines.append(f"Commitment level: {commitment}")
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
    lines.append("")

    # Jump analysis history
    sessions = repo.get_user_sessions(user_id, status="complete", limit=3)
    lines.append("## Recent Jump Analyses")
    if sessions:
        for s in sessions:
            session_id = s["id"]
            date_str = s.get("recorded_at", "unknown")
            if isinstance(date_str, str) and "T" in date_str:
                date_str = date_str.split("T")[0]

            m = repo.get_measurement(session_id)
            c = repo.get_coaching(session_id)

            parts = [f"- {date_str}:"]
            if m:
                parts.append(f"{m.get('vertical_inches')}\" vertical")
            if c:
                parts.append(f"grade={c.get('form_grade')}")
                parts.append(f"score={c.get('form_score')}")
                # Top recommendation
                recs = c.get("recommendations_json") or c.get("recommendations") or []
                if recs and isinstance(recs, list):
                    parts.append(f"top rec: {recs[0].get('title', '')}")
                # Per-metric statuses
                analysis = c.get("analysis_json") or c.get("analysis") or []
                if analysis and isinstance(analysis, list):
                    statuses = [f"{a.get('category', '?')}={a.get('status', '?')}" for a in analysis]
                    parts.append(f"[{', '.join(statuses)}]")
            lines.append(" | ".join(parts))
    else:
        lines.append("No jump analyses yet.")

    return "\n".join(lines)


# ---------- Main entry point ----------

def generate_chat_reply(user_id: str, message: str, history: list[dict]) -> str:
    """Generate a conversational reply from the AI coach."""
    if not ANTHROPIC_API_KEY:
        raise ChatError("ANTHROPIC_API_KEY not configured")

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=30.0)

    context = _build_context(user_id)

    # Use structured system prompt with cache_control on the static portion
    system_blocks = [
        {
            "type": "text",
            "text": SYSTEM_PROMPT.split("{context}")[0].rstrip(),
            "cache_control": {"type": "ephemeral"},
        },
        {
            "type": "text",
            "text": context,
        },
    ]

    messages = []
    for msg in history[-10:]:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": message})

    logger.info("Calling Claude chat (model=%s, user=%s, history_len=%d)", MODEL_ID, user_id, len(messages) - 1)

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=1000,
            system=system_blocks,
            messages=messages,
        )
    except anthropic.APIError as e:
        raise ChatError(f"Claude API error: {e}") from e

    return response.content[0].text


# ---------- Nudge generation ----------

def _build_light_context(user_id: str) -> tuple[str, str]:
    """Build a slim context for nudges and tips — omits full exercise breakdowns.

    Returns (context_text, state_hint) where state_hint is a short phrase
    describing the athlete's current state for nudge tone selection.
    """
    user = repo.get_user(user_id)
    if not user:
        return "No athlete data available.", ""

    program = repo.get_active_program(user_id)

    lines = [
        f"Name: {user.get('name', 'Athlete')}",
        f"Experience: {user.get('experience_level', 'unknown')}",
        f"Goal: {user.get('vertical_goal_inches')}\" vertical",
    ]
    sport = user.get("sport")
    if sport:
        lines.append(f"Sport: {sport}")
    motivation = user.get("motivation")
    if motivation:
        lines.append(f"Motivation: {motivation}")
    current_v = user.get("current_vertical_inches")
    if current_v:
        lines.append(f"Current vertical: {current_v}\"")

    if program:
        lines.append(f"Program: {program.get('name', 'Unnamed')} (Week {program.get('current_week', 1)} of {program.get('total_weeks', 8)})")
    else:
        lines.append("No active program.")

    # --- Workout recency, streak, and weekly progress ---
    user_logs = repo.get_workout_logs(user_id, limit=30)
    state_hint = ""
    today = date.today()

    if user_logs:
        # Days since last workout
        try:
            last_date = date.fromisoformat(str(user_logs[0].get("date")))
            days_since = (today - last_date).days
            if days_since == 0:
                lines.append("Last workout: today")
            elif days_since == 1:
                lines.append("Last workout: yesterday")
            else:
                lines.append(f"Last workout: {days_since} days ago")
        except (ValueError, TypeError):
            days_since = None

        # Streak (consecutive days with workouts)
        streak = 0
        workout_dates = sorted(
            {date.fromisoformat(str(log["date"])) for log in user_logs},
            reverse=True,
        )
        for i, d in enumerate(workout_dates):
            expected = today - timedelta(days=i)
            if d == expected:
                streak += 1
            else:
                break

        if streak > 0:
            lines.append(f"Current streak: {streak} day{'s' if streak != 1 else ''}")

        # Workouts this week vs goal
        iso_week = today.isocalendar()[1]
        iso_year = today.isocalendar()[0]
        week_workouts = sum(
            1 for log in user_logs
            if _iso_week_match(log.get("date"), iso_year, iso_week)
        )
        weekly_goal = user.get("training_days_per_week", 4)
        lines.append(f"This week: {week_workouts}/{weekly_goal} workouts")

        # Recent workouts (last 3)
        lines.append("Recent workouts:")
        for log in user_logs[:3]:
            lines.append(f"- {log.get('date')}: {len(log.get('exercises_completed', []))} exercises, {log.get('duration_min', 0)} min")

        # Determine state hint
        if days_since is not None and days_since >= 3:
            state_hint = f"The athlete hasn't trained in {days_since} days."
        elif streak >= 3:
            state_hint = f"The athlete is on a {streak}-day streak."
        elif week_workouts >= weekly_goal:
            state_hint = "The athlete hit their weekly workout goal."
    else:
        lines.append("No workouts logged yet.")

    # --- Latest jump session form grade ---
    sessions = repo.get_user_sessions(user_id, status="complete", limit=1)
    if sessions:
        coaching = repo.get_coaching(sessions[0]["id"])
        if coaching:
            grade = coaching.get("form_grade")
            if grade:
                lines.append(f"Latest form grade: {grade}")
                if not state_hint:
                    state_hint = f"Latest form grade improved to {grade}."

        measurement = repo.get_measurement(sessions[0]["id"])
        if measurement:
            best_vert = measurement.get("vertical_inches")
            if best_vert:
                lines.append(f"Latest measured vertical: {best_vert}\"")

    # --- Goal proximity ---
    goal_v = user.get("vertical_goal_inches")
    if goal_v and current_v and goal_v > 0:
        remaining = goal_v - current_v
        if remaining > 0:
            lines.append(f"Distance to goal: {remaining:.1f}\"")
            pct = (current_v / goal_v) * 100
            lines.append(f"Goal progress: {pct:.0f}%")
            if remaining <= goal_v * 0.1 and not state_hint:
                state_hint = f"The athlete is only {remaining:.1f}\" from their goal."

    return "\n".join(lines), state_hint


def _iso_week_match(log_date, iso_year: int, iso_week: int) -> bool:
    """Check if a log date falls in the given ISO year/week."""
    try:
        d = date.fromisoformat(str(log_date))
        return d.isocalendar()[0] == iso_year and d.isocalendar()[1] == iso_week
    except (ValueError, TypeError):
        return False


def generate_nudge(user_id: str) -> str:
    """Generate a short motivational nudge and cache it in DB."""
    if not ANTHROPIC_API_KEY:
        return ""

    context, state_hint = _build_light_context(user_id)
    if context == "No athlete data available.":
        return ""

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=15.0)

    hint_line = f"\nCurrent state: {state_hint} Tailor the nudge to this." if state_hint else ""

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=40,
            system=(
                "You are VertAI Coach. Write ONE short nudge under 15 words. "
                "Reference the athlete's name or their current program. No quotes, no emojis. "
                "NEVER invent stats, numbers, or achievements that are not explicitly in the context below."
                f"{hint_line}\n\n"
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

    context, _ = _build_light_context(user_id)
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
