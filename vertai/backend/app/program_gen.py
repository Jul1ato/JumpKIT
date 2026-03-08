"""LLM program generation: athlete profile → 8-week periodized training plan."""

import logging
import uuid
from datetime import datetime

import anthropic

from app.config import ANTHROPIC_API_KEY

logger = logging.getLogger(__name__)

PROMPT_VERSION = "v1.0"
MODEL_ID = "claude-sonnet-4-5-20250514"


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
                                "description": "Keys are day numbers (e.g. '1', '2', '3'). Count must match athlete's training_days_per_week.",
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

Each training day must include:
1. **warmup**: 3-5 activities (mobility, activation, light cardio)
2. **blocks**: 2-4 training blocks, each with 2-4 exercises

Day types should follow this pattern (adjust for training_days_per_week):
- 3 days: Power / Speed / Recovery
- 4 days: Power / Speed / Strength / Recovery
- 5 days: Power / Speed / Strength / Plyometric / Recovery
- 6 days: Power / Speed / Strength / Plyometric / Accessory / Recovery

Always include at least one recovery/mobility day.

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

- Generate ALL 8 weeks with the exact number of training days matching training_days_per_week
- Every exercise must have: id, name, sets, reps
- Include rest_s for strength and plyometric exercises
- Include load_pct for barbell/dumbbell strength exercises
- Include notes with coaching cues for key exercises
- Program name should reflect the athlete's sport and goal

You MUST respond by calling the training_program tool with valid JSON."""


def _build_user_prompt(profile: dict) -> str:
    lines = [
        "## Athlete Profile",
        f"Name: {profile.get('name')}",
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

    lines.append(f"Vertical jump goal: {profile.get('vertical_goal_inches')}\"")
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


# ---------- Main entry point ----------

def generate_program(profile: dict) -> dict:
    """Generate an 8-week training program from an athlete profile.

    Returns a dict with keys: program_name, weeks.
    Raises ProgramGenError on failure.
    """
    if not ANTHROPIC_API_KEY:
        raise ProgramGenError("ANTHROPIC_API_KEY not configured")

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=120.0)

    system_prompt = _build_system_prompt()
    user_prompt = _build_user_prompt(profile)

    logger.info(
        "Calling Claude for program generation (model=%s, prompt_version=%s)",
        MODEL_ID,
        PROMPT_VERSION,
    )

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=16000,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}],
            tools=[PROGRAM_TOOL],
            tool_choice={"type": "tool", "name": "training_program"},
        )
    except anthropic.APIError as e:
        raise ProgramGenError(f"Claude API error: {e}") from e

    tool_block = next(
        (b for b in response.content if b.type == "tool_use"),
        None,
    )
    if tool_block is None:
        raise ProgramGenError("No tool_use block in Claude response")

    program_data = tool_block.input

    logger.info(
        "Program generated: name=%s, weeks=%d",
        program_data.get("program_name"),
        len(program_data.get("weeks", {})),
    )

    return program_data
