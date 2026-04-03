"""LLM coaching service: measurements + user profile → structured coaching JSON."""

import logging
import uuid
from datetime import datetime

import anthropic

from app.config import ANTHROPIC_API_KEY
from app.cv.constants import OPTIMAL_RANGES

logger = logging.getLogger(__name__)

PROMPT_VERSION = "v1.0"
MODEL_ID = "claude-sonnet-4-5-20250514"

# ---------- Exceptions ----------

class CoachingError(Exception):
    """Raised when coaching generation fails."""


# ---------- Tool schema for structured output ----------

COACHING_TOOL = {
    "name": "coaching_output",
    "description": "Provide structured coaching analysis for a vertical jump session.",
    "input_schema": {
        "type": "object",
        "required": [
            "form_grade",
            "form_score",
            "analysis",
            "recommendations",
            "nudge_text",
        ],
        "properties": {
            "form_grade": {
                "type": "string",
                "enum": ["A", "A-", "B+", "B", "B-", "C+", "C", "D"],
                "description": "Letter grade for overall jump form.",
            },
            "form_score": {
                "type": "number",
                "minimum": 0,
                "maximum": 100,
                "description": "Numeric form score (0-100).",
            },
            "analysis": {
                "type": "array",
                "description": "Per-metric biomechanical analysis.",
                "items": {
                    "type": "object",
                    "required": [
                        "category",
                        "status",
                        "narrative",
                        "current_value",
                        "optimal_range",
                        "estimated_gain_inches",
                    ],
                    "properties": {
                        "category": {"type": "string"},
                        "status": {
                            "type": "string",
                            "enum": ["optimal", "needs_work", "critical"],
                        },
                        "narrative": {
                            "type": "string",
                            "description": "1-2 sentence explanation of the metric.",
                        },
                        "current_value": {"type": "number"},
                        "optimal_range": {
                            "type": "string",
                            "description": "Human-readable optimal range, e.g. '85-95°'.",
                        },
                        "estimated_gain_inches": {
                            "type": "number",
                            "description": "Inches the athlete could gain by fixing this metric. 0 if optimal.",
                        },
                    },
                },
            },
            "recommendations": {
                "type": "array",
                "description": "Priority-ordered actionable recommendations (max 3).",
                "items": {
                    "type": "object",
                    "required": ["priority", "title", "description"],
                    "properties": {
                        "priority": {"type": "integer"},
                        "title": {"type": "string"},
                        "description": {"type": "string"},
                    },
                },
            },
            "program_deltas": {
                "type": "array",
                "description": "Optional adjustments to the athlete's active training program.",
                "items": {
                    "type": "object",
                    "required": ["action", "exercise_id", "rationale"],
                    "properties": {
                        "action": {
                            "type": "string",
                            "enum": ["modify", "add", "remove"],
                        },
                        "exercise_id": {"type": "string"},
                        "new_sets": {"type": "integer"},
                        "new_reps": {"type": "integer"},
                        "rationale": {"type": "string"},
                    },
                },
            },
            "nudge_text": {
                "type": "string",
                "maxLength": 200,
                "description": "Brief (1-2 sentence) motivational nudge referencing the most impactful finding.",
            },
        },
    },
}


# ---------- Prompt builders ----------

def _build_system_prompt() -> str:
    return """You are VertAI Coach, an expert sports biomechanics analyst specializing in vertical jump performance. You analyze jump measurements from computer vision and provide actionable coaching feedback.

Your analysis is grounded in these optimal biomechanical ranges:

Takeoff metrics:
- Knee angle at takeoff: 85-95° (too low = force leak from knee collapse)
- Hip angle at extension: 160-175° (incomplete extension = power loss)
- Ankle dorsiflexion: 15-25° (limited = reduced elastic energy storage)
- Trunk lean at takeoff: 5-15° (excessive = forward momentum leak)
- Shoulder angle at peak: 170-180° (low = incomplete arm drive)
- Arm swing delta: 30-50ms before takeoff (mistimed = poor force transfer)

Landing metrics (injury prevention):
- Landing knee angle: 30-50° (too stiff = high impact forces on joints)
- Landing hip angle: 130-160° (too upright = poor shock absorption)
- Landing trunk lean: 5-20° (excessive = loss of balance and spine loading)

You will also receive annotated key frame images (takeoff, peak, landing) with skeleton overlays. Use these to identify visual cues NOT captured by the computed metrics, such as:
- Knee valgus (knees caving inward)
- Asymmetric arm drive or body lean
- Foot placement issues (toe/heel balance)
- Head position and gaze direction
- Overall body alignment and coordination
If you spot visual issues in the frames, include them in your analysis narratives.

Scoring rules:
- Each of the 6 takeoff form metrics (knee, hip, ankle, trunk, shoulder, arm swing) contributes ~16.67 points when in optimal range.
- Metrics within 10% of the optimal boundary receive partial credit.
- Metrics far outside the range score 0 for that category.
- form_score is the sum, rounded to the nearest 0.5.
- Grade scale: A (90-100), A- (85-89), B+ (80-84), B (75-79), B- (70-74), C+ (65-69), C (60-64), D (below 60).

Important guidelines:
- When a confidence score is below 0.80 for a measurement, include a caveat in the narrative noting lower measurement certainty.
- For estimated_gain_inches: estimate conservatively. A metric moderately outside optimal range typically yields 0.3-1.5 inches of potential gain.
- Nudge text must be 1-2 sentences, motivational, and reference the single most impactful finding.
- Provide exactly 2-3 recommendations, ordered by priority (biggest impact first).
- If previous sessions are provided, reference trends (improving, plateauing, regressing) in your narratives.
- Only include program_deltas when the athlete's mechanics justify changing their training load. Reference real exercise IDs from their active program.

You MUST respond by calling the coaching_output tool with valid JSON."""


def _build_user_prompt(
    measurements: dict,
    user: dict,
    history: list[dict],
    program: dict | None,
) -> list[dict]:
    """Build user prompt as a list of content blocks (text + images).

    Returns a list suitable for use as the 'content' field in a Claude message.
    """
    conf = measurements.get("confidence_scores") or {}

    lines = [
        "## Current Jump Measurements",
        "",
        "### Takeoff & Peak Metrics",
        f"knee_angle: {measurements.get('knee_angle')}° (confidence: {conf.get('knee', 'N/A')})",
        f"hip_angle: {measurements.get('hip_angle')}° (confidence: {conf.get('hip', 'N/A')})",
        f"ankle_angle: {measurements.get('ankle_angle')}° (confidence: {conf.get('ankle', 'N/A')})",
        f"trunk_lean: {measurements.get('trunk_lean')}°",
        f"shoulder_angle: {measurements.get('shoulder_angle')}°",
        f"arm_swing_delta_ms: {measurements.get('arm_swing_delta_ms')}ms",
        f"ground_contact_ms: {measurements.get('ground_contact_ms')}ms",
        f"force_multiplier: {measurements.get('force_multiplier')}x",
        f"vertical_inches: {measurements.get('vertical_inches')}\"",
    ]

    # Landing metrics (if available)
    landing_knee = measurements.get("landing_knee_angle")
    if landing_knee is not None:
        lines.append("")
        lines.append("### Landing Metrics")
        lines.append(f"landing_knee_angle: {landing_knee}°")
        lines.append(f"landing_hip_angle: {measurements.get('landing_hip_angle')}°")
        lines.append(f"landing_trunk_lean: {measurements.get('landing_trunk_lean')}°")

    # Takeoff velocity (if available)
    takeoff_vel = measurements.get("takeoff_velocity_mps")
    if takeoff_vel is not None:
        lines.append(f"takeoff_velocity: {takeoff_vel} m/s")

    lines.append("")
    lines.append("## Athlete Profile")
    lines.append(f"Height: {user.get('height_inches')}\" | Weight: {user.get('weight_lbs')} lbs | Age: {user.get('age')}")
    lines.append(f"Experience: {user.get('experience_level', 'unknown')}")
    lines.append(f"Goal: {user.get('vertical_goal_inches')}\" vertical")

    gender = user.get("gender")
    if gender:
        lines.append(f"Gender: {gender}")
    sport = user.get("sport")
    if sport:
        lines.append(f"Sport: {sport}")
    position = user.get("position")
    if position:
        lines.append(f"Position: {position}")
    comp_level = user.get("competitive_level")
    if comp_level:
        lines.append(f"Competitive level: {comp_level}")
    focus = user.get("focus_priority")
    if focus:
        lines.append(f"Focus priority: {focus}")

    injury = user.get("injury_notes")
    lines.append(f"Injury notes: {injury}" if injury else "No injuries noted.")
    lines.append("")

    # Previous sessions (most recent first, max 5)
    lines.append("## Previous Sessions (most recent first)")
    if history:
        for entry in history[:5]:
            m = entry.get("measurements", {})
            c = entry.get("coaching", {})
            date_str = entry.get("recorded_at", "unknown date")
            if isinstance(date_str, str) and "T" in date_str:
                date_str = date_str.split("T")[0]
            lines.append(
                f"- {date_str}: {m.get('vertical_inches')}\" | "
                f"knee={m.get('knee_angle')} hip={m.get('hip_angle')} "
                f"ankle={m.get('ankle_angle')} trunk={m.get('trunk_lean')} "
                f"shoulder={m.get('shoulder_angle')} arm_swing={m.get('arm_swing_delta_ms')}ms | "
                f"grade={c.get('form_grade', 'N/A')}"
            )
    else:
        lines.append("No previous sessions available.")
    lines.append("")

    # Active program exercises
    lines.append("## Active Program")
    if program:
        exercises_json = program.get("exercises_json", {})
        current_week = str(program.get("current_week", ""))
        week_data = exercises_json.get("weeks", {}).get(current_week, {})
        days = week_data.get("days", {})

        lines.append(f"Program: {program.get('name')} (Week {current_week})")
        for day_num, day_data in sorted(days.items()):
            lines.append(f"  {day_data.get('name', f'Day {day_num}')}:")
            for block in day_data.get("blocks", []):
                for ex in block.get("exercises", []):
                    lines.append(
                        f"    - {ex['id']} ({ex['name']}): "
                        f"{ex.get('sets', '?')}x{ex.get('reps', '?')}"
                    )
    else:
        lines.append("No active program.")
    lines.append("")

    lines.append("Analyze this jump and provide coaching output.")

    # Build content blocks: text first, then annotated frame images
    content_blocks: list[dict] = [{"type": "text", "text": "\n".join(lines)}]

    annotated_frames = measurements.get("annotated_frames") or {}
    for phase in ("takeoff", "peak", "landing"):
        frame_data = annotated_frames.get(phase)
        if not frame_data:
            continue
        # Strip data URI prefix if present (e.g. "data:image/jpeg;base64,...")
        if isinstance(frame_data, str) and ";base64," in frame_data:
            frame_data = frame_data.split(";base64,", 1)[1]
        content_blocks.append({
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": "image/jpeg",
                "data": frame_data,
            },
        })

    return content_blocks


# ---------- Main entry point ----------

def generate_coaching(
    measurements: dict,
    user: dict,
    history: list[dict],
    program: dict | None = None,
) -> dict:
    """Generate coaching output from CV measurements using Claude.

    Returns a dict matching the CoachingOutput schema (without session_id — caller fills that in).
    Raises CoachingError on failure.
    """
    if not ANTHROPIC_API_KEY:
        raise CoachingError("ANTHROPIC_API_KEY not configured")

    # Guard: skip if critical measurements missing
    for field in ("knee_angle", "hip_angle", "vertical_inches"):
        if measurements.get(field) is None:
            raise CoachingError(f"Missing critical measurement: {field}")

    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY, timeout=30.0)

    system_prompt = _build_system_prompt()
    user_content = _build_user_prompt(measurements, user, history, program)

    # Cache the static system prompt (biomechanics rules are identical across all users)
    system_blocks = [
        {
            "type": "text",
            "text": system_prompt,
            "cache_control": {"type": "ephemeral"},
        },
    ]

    logger.info("Calling Claude for coaching (model=%s, prompt_version=%s)", MODEL_ID, PROMPT_VERSION)

    try:
        response = client.messages.create(
            model=MODEL_ID,
            max_tokens=2000,
            system=system_blocks,
            messages=[{"role": "user", "content": user_content}],
            tools=[COACHING_TOOL],
            tool_choice={"type": "tool", "name": "coaching_output"},
        )
    except anthropic.APIError as e:
        raise CoachingError(f"Claude API error: {e}") from e

    # Extract structured output from tool call
    tool_block = next(
        (b for b in response.content if b.type == "tool_use"),
        None,
    )
    if tool_block is None:
        raise CoachingError("No tool_use block in Claude response")

    coaching_data = tool_block.input

    # Enrich with metadata
    coaching_data["id"] = str(uuid.uuid4())
    coaching_data["model_used"] = MODEL_ID
    coaching_data["prompt_version"] = PROMPT_VERSION
    coaching_data["created_at"] = datetime.now().isoformat()

    logger.info(
        "Coaching generated: grade=%s score=%s",
        coaching_data.get("form_grade"),
        coaching_data.get("form_score"),
    )

    return coaching_data
