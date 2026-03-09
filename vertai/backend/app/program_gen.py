"""LLM program generation: athlete profile → 8-week periodized training plan."""

import json
import logging
import uuid
from datetime import datetime

import anthropic

from app.config import ANTHROPIC_API_KEY, OPENAI_API_KEY

logger = logging.getLogger(__name__)

PROMPT_VERSION = "v1.0"
CLAUDE_MODEL_ID = "claude-haiku-4-5-20251001"
OPENAI_MODEL_ID = "gpt-4o"


# ---------- Exceptions ----------

class ProgramGenError(Exception):
    """Raised when program generation fails."""


# ---------- Tool schema for structured output ----------

PROGRAM_TOOL = {
    "name": "training_program",
    "description": "Generate a periodized 8-week vertical jump training program.",
    "input_schema": {
        "type": "object",
        "required": ["program_name", "weeks"],
        "properties": {
            "program_name": {
                "type": "string",
                "description": "Short, descriptive name for the program (e.g. 'Explosive Vertical Program').",
            },
            "weeks": {
                "type": "object",
                "description": "Keys '1' through '8'. Each week contains a 'days' object.",
                "properties": {
                    str(w): {
                        "type": "object",
                        "required": ["days"],
                        "properties": {
                            "days": {
                                "type": "object",
                                "description": "Keys '1' through '7' for Monday through Sunday. ALWAYS include all 7 days. Training days have warmup and blocks. Rest days have name set to 'Rest Day' or 'Active Recovery' with an empty blocks array (optionally include light mobility in warmup).",
                                "additionalProperties": {
                                    "type": "object",
                                    "required": ["name", "blocks"],
                                    "properties": {
                                        "name": {
                                            "type": "string",
                                            "description": "Day label, e.g. 'Power Day', 'Speed Day', 'Recovery / Mobility'.",
                                        },
                                        "warmup": {
                                            "type": "array",
                                            "description": "Warm-up activities before main blocks.",
                                            "items": {
                                                "type": "object",
                                                "required": ["name"],
                                                "properties": {
                                                    "name": {"type": "string"},
                                                    "duration": {"type": "string"},
                                                    "sets": {"type": "integer"},
                                                    "reps": {},
                                                    "instructions": {
                                                        "type": "string",
                                                        "description": "Step-by-step how-to: setup, execution cues, and common mistakes to avoid. 2-4 sentences.",
                                                    },
                                                    "muscle_groups": {
                                                        "type": "array",
                                                        "items": {"type": "string"},
                                                        "description": "Primary muscle groups targeted, e.g. ['quadriceps', 'glutes'].",
                                                    },
                                                },
                                            },
                                        },
                                        "blocks": {
                                            "type": "array",
                                            "description": "Training blocks (e.g. 'Plyometric Power', 'Strength Foundation').",
                                            "items": {
                                                "type": "object",
                                                "required": ["name", "exercises"],
                                                "properties": {
                                                    "name": {"type": "string"},
                                                    "exercises": {
                                                        "type": "array",
                                                        "items": {
                                                            "type": "object",
                                                            "required": ["id", "name", "sets", "reps"],
                                                            "properties": {
                                                                "id": {
                                                                    "type": "string",
                                                                    "description": "Kebab-case unique ID, e.g. 'depth-jumps'.",
                                                                },
                                                                "name": {"type": "string"},
                                                                "sets": {"type": "integer"},
                                                                "reps": {
                                                                    "description": "Integer for counted reps or string for timed (e.g. '30 sec').",
                                                                },
                                                                "rest_s": {
                                                                    "type": "integer",
                                                                    "description": "Rest between sets in seconds.",
                                                                },
                                                                "load_pct": {
                                                                    "type": "integer",
                                                                    "description": "Percentage of 1RM if applicable.",
                                                                },
                                                                "notes": {
                                                                    "type": "string",
                                                                    "description": "Coaching cues or form notes.",
                                                                },
                                                                "instructions": {
                                                                    "type": "string",
                                                                    "description": "Step-by-step how-to: setup, execution cues, and common mistakes to avoid. 2-4 sentences.",
                                                                },
                                                                "muscle_groups": {
                                                                    "type": "array",
                                                                    "items": {"type": "string"},
                                                                    "description": "Primary muscle groups targeted, e.g. ['quadriceps', 'glutes', 'calves'].",
                                                                },
                                                            },
                                                        },
                                                    },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    }
                    for w in range(1, 9)
                },
            },
        },
    },
}

# OpenAI function-calling equivalent of PROGRAM_TOOL
OPENAI_FUNCTION = {
    "name": "training_program",
    "description": PROGRAM_TOOL["description"],
    "parameters": PROGRAM_TOOL["input_schema"],
}


# ---------- Prompt builders ----------

def _build_system_prompt() -> str:
    return """You are VertAI Program Designer, an expert strength & conditioning coach specializing in vertical jump training. You design periodized 8-week training programs tailored to individual athletes.

## Periodization Structure

Design programs using a block periodization model:

**Accumulation Phase (Weeks 1-3):**
- Build work capacity, movement quality, and base strength
- Higher volume, moderate intensity
- Focus on bilateral movements, technique mastery
- Plyometric volume: low-moderate, emphasize landing mechanics

**Intensification Phase (Weeks 4-6):**
- Increase intensity, reduce volume slightly
- Introduce more advanced plyometrics (depth jumps, reactive work)
- Shift toward unilateral exercises
- Strength work at higher %1RM
- Add sport-specific movement patterns

**Realization / Peaking Phase (Weeks 7-8):**
- Reduce volume significantly, maintain or increase intensity
- Max-effort plyometrics with full recovery
- Test/measure vertical jump in week 8
- Deload elements to allow supercompensation

## Exercise Selection Guidelines

Select exercises based on available equipment:
- **full_gym**: Full barbell/rack access — squats, deadlifts, hip thrusts, Olympic lifts
- **dumbbells_only**: Dumbbell variations — goblet squats, DB RDLs, split squats, DB jump squats
- **bodyweight_only**: No external load — pistol squats, Nordic curls (bodyweight), jump variations, lunges
- **resistance_bands**: Band-assisted/resisted — banded squats, banded broad jumps, band pull-aparts
- **pull_up_bar**: Pull-ups, hanging knee raises, inverted rows
- **outdoor_field**: Sprint work, bounding, hill sprints, agility drills

## Day Structure

CRITICAL: Every week MUST have exactly 7 days (keys '1' through '7', representing Monday through Sunday). The athlete's training_days_per_week determines how many are training days vs rest days.

**Training days** must include:
1. **warmup**: 3-5 activities (mobility, activation, light cardio)
2. **blocks**: 2-4 training blocks, each with 2-4 exercises

**Rest days** must include:
1. **name**: "Rest Day" or "Active Recovery"
2. **blocks**: empty array `[]`
3. **warmup**: optional — can include light mobility/stretching (foam rolling, walking, light yoga) or be empty

Spread training days and rest days intelligently across the week — avoid stacking all training days consecutively. Example layouts:
- 3 training days: Train / Rest / Train / Rest / Train / Rest / Rest
- 4 training days: Train / Train / Rest / Train / Train / Rest / Rest
- 5 training days: Train / Train / Train / Rest / Train / Train / Rest
- 6 training days: Train / Train / Train / Train / Train / Train / Rest

Training day types should follow this pattern:
- 3 days: Power / Speed / Recovery
- 4 days: Power / Speed / Strength / Recovery
- 5 days: Power / Speed / Strength / Plyometric / Recovery
- 6 days: Power / Speed / Strength / Plyometric / Accessory / Recovery

## Progressive Overload

Apply progressive overload across weeks:
- Increase sets or reps by ~10-15% per week within each phase
- Increase load_pct by 2-5% per week for strength exercises
- Increase plyometric complexity (bilateral → unilateral, low height → high height)
- Reduce rest periods slightly as conditioning improves (within reason)

## Injury Accommodations

If the athlete reports injuries:
- Avoid exercises that load the injured area
- Substitute with safe alternatives
- Add relevant prehab/rehab exercises
- Note accommodations in exercise notes

## Exercise IDs

Use consistent kebab-case IDs across weeks so the coaching system can track and adjust exercises:
- depth-jumps, broad-jumps, box-jumps, tuck-jumps, pogo-jumps
- pause-squats, back-squats, front-squats, goblet-squats, split-squats
- hip-thrusts, rdl, nordic-curls, glute-bridges
- jump-rope, a-skips, leg-swings, ankle-mob, foam-roll
- etc.

## Output Requirements

- Generate ALL 8 weeks, each with EXACTLY 7 days (keys '1' through '7'). Use training_days_per_week to determine how many are training vs rest days
- Every exercise must have: id, name, sets, reps
- Every exercise must include: instructions (2-4 sentence how-to with setup, execution, and common mistakes)
- Every exercise must include: muscle_groups (array of primary muscles targeted)
- Include rest_s for strength and plyometric exercises
- Include load_pct for barbell/dumbbell strength exercises
- Include notes with coaching cues for key exercises
- Program name should reflect the athlete's sport and goal

You MUST respond by calling the training_program tool with valid JSON."""


def _build_user_prompt(profile: dict) -> str:
    lines = [
        "## Athlete Profile",
        f"Name: {profile.get('name')}",
    ]

    gender = profile.get("gender")
    if gender:
        lines.append(f"Gender: {gender}")

    lines += [
        f"Age: {profile.get('age')}",
        f"Height: {profile.get('height_inches')}\"",
        f"Weight: {profile.get('weight_lbs')} lbs",
        f"Experience level: {profile.get('experience_level')}",
        f"Sport: {profile.get('sport')}",
        "",
    ]

    current_vert = profile.get("current_vertical_inches")
    if current_vert is not None:
        lines.append(f"Current vertical jump: {current_vert}\"")
    else:
        lines.append("Current vertical jump: Unknown (estimate based on profile)")

    goal_vert = profile.get("vertical_goal_inches")
    if goal_vert is not None:
        lines.append(f"Vertical jump goal: {goal_vert}\"")
    else:
        lines.append("Vertical jump goal: Not specified (set an appropriate target based on the athlete's profile, experience, and current ability)")
    lines.append("")

    lines.append(f"Training days per week: {profile.get('training_days_per_week')}")
    lines.append(f"Available equipment: {', '.join(profile.get('equipment', []))}")
    lines.append("")

    injury = profile.get("injury_notes")
    if injury:
        lines.append(f"Injuries / limitations: {injury}")
    else:
        lines.append("No injuries or limitations reported.")
    lines.append("")

    lines.append(
        "Design a complete 8-week vertical jump training program for this athlete. "
        "Generate all 8 weeks with the appropriate number of training days."
    )

    return "\n".join(lines)


# ---------- Provider: Anthropic (Claude) ----------

def _generate_with_claude(system_prompt: str, user_prompt: str) -> dict:
    """Call Claude API. Returns program_data dict or raises."""
    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=120.0)

    logger.info("Trying Claude (model=%s)", CLAUDE_MODEL_ID)

    response = client.messages.create(
        model=CLAUDE_MODEL_ID,
        max_tokens=16000,
        system=system_prompt,
        messages=[{"role": "user", "content": user_prompt}],
        tools=[PROGRAM_TOOL],
        tool_choice={"type": "tool", "name": "training_program"},
    )

    tool_block = next(
        (b for b in response.content if b.type == "tool_use"),
        None,
    )
    if tool_block is None:
        raise ProgramGenError("No tool_use block in Claude response")

    return tool_block.input


# ---------- Provider: OpenAI (GPT) ----------

def _generate_with_openai(system_prompt: str, user_prompt: str) -> dict:
    """Call OpenAI API as fallback. Returns program_data dict or raises."""
    import openai

    client = openai.OpenAI(api_key=OPENAI_API_KEY, timeout=120.0)

    logger.info("Trying OpenAI fallback (model=%s)", OPENAI_MODEL_ID)

    response = client.chat.completions.create(
        model=OPENAI_MODEL_ID,
        max_tokens=16000,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        tools=[{"type": "function", "function": OPENAI_FUNCTION}],
        tool_choice={"type": "function", "function": {"name": "training_program"}},
    )

    message = response.choices[0].message
    if not message.tool_calls:
        raise ProgramGenError("No tool call in OpenAI response")

    arguments = message.tool_calls[0].function.arguments
    return json.loads(arguments)


# ---------- Main entry point ----------

def generate_program(profile: dict) -> dict:
    """Generate an 8-week training program from an athlete profile.

    Tries Claude first, falls back to OpenAI if Claude fails.
    Returns a dict with keys: program_name, weeks.
    Raises ProgramGenError on failure.
    """
    system_prompt = _build_system_prompt()
    user_prompt = _build_user_prompt(profile)

    errors = []

    # Try OpenAI first (GPT-4o — higher output token limit for full 8-week programs)
    if OPENAI_API_KEY:
        try:
            program_data = _generate_with_openai(system_prompt, user_prompt)
            logger.info(
                "Program generated via OpenAI: name=%s, weeks=%d",
                program_data.get("program_name"),
                len(program_data.get("weeks", {})),
            )
            return program_data
        except Exception as e:
            logger.warning("OpenAI failed: %s — trying fallback", e)
            errors.append(f"OpenAI: {e}")

    # Fallback to Claude
    if ANTHROPIC_API_KEY:
        try:
            program_data = _generate_with_claude(system_prompt, user_prompt)
            logger.info(
                "Program generated via Claude fallback: name=%s, weeks=%d",
                program_data.get("program_name"),
                len(program_data.get("weeks", {})),
            )
            return program_data
        except Exception as e:
            logger.warning("Claude fallback failed: %s", e)
            errors.append(f"OpenAI: {e}")

    if not ANTHROPIC_API_KEY and not OPENAI_API_KEY:
        raise ProgramGenError("No API keys configured (set ANTHROPIC_API_KEY or OPENAI_API_KEY)")

    raise ProgramGenError(f"All providers failed: {'; '.join(errors)}")
