"""Data access layer — replaces in-memory store.py with Supabase queries."""

import logging
import os
import uuid
from datetime import datetime, timezone

from app.db import get_client

logger = logging.getLogger(__name__)


# ── Users ──────────────────────────────────────────────────────────────

def create_user(user_id: str, data: dict) -> dict:
    """Insert a new user row. user_id comes from Supabase Auth."""
    row = {
        "id": user_id,
        "email": data.get("email", ""),
        "name": data.get("name", "Athlete"),
        "gender": data.get("gender"),
        "height_inches": data.get("height_inches"),
        "weight_lbs": data.get("weight_lbs"),
        "age": data.get("age"),
        "experience_level": data.get("experience_level"),
        "vertical_goal_inches": data.get("vertical_goal_inches"),
        "current_vertical_inches": data.get("current_vertical_inches"),
        "training_days_per_week": data.get("training_days_per_week", 4),
        "training_days": data.get("training_days", [1, 2, 3, 4, 5]),
        "sport": data.get("sport"),
        "equipment": data.get("equipment", []),
        "workout_duration_minutes": data.get("workout_duration_minutes"),
        "motivation": data.get("motivation"),
        "training_duration": data.get("training_duration"),
        "position": data.get("position"),
        "competitive_level": data.get("competitive_level"),
        "goal_timeline": data.get("goal_timeline"),
        "barriers": data.get("barriers"),
        "training_environment": data.get("training_environment"),
        "focus_priority": data.get("focus_priority"),
        "commitment_level": data.get("commitment_level"),
        "plyo_experience": data.get("plyo_experience"),
        "past_programs": data.get("past_programs"),
        "sleep_hours": data.get("sleep_hours"),
        "sleep_quality": data.get("sleep_quality"),
        "nutrition": data.get("nutrition"),
        "coaching_style": data.get("coaching_style"),
        "preferred_training_time": data.get("preferred_training_time"),
        "recovery_habits": data.get("recovery_habits"),
    }
    result = get_client().table("users").insert(row).execute()
    return result.data[0]


def get_user(user_id: str) -> dict | None:
    """Fetch a user by ID. Returns None if not found."""
    result = get_client().table("users").select("*").eq("id", user_id).execute()
    return result.data[0] if result.data else None


def update_user(user_id: str, data: dict) -> dict | None:
    """Update user fields."""
    result = get_client().table("users").update(data).eq("id", user_id).execute()
    return result.data[0] if result.data else None


def update_push_token(user_id: str, token: str | None) -> dict | None:
    """Save or clear a user's Expo push token."""
    result = get_client().table("users").update({"push_token": token}).eq("id", user_id).execute()
    return result.data[0] if result.data else None


def get_users_with_push_tokens() -> list[dict]:
    """Fetch all users who have a push token set."""
    result = get_client().table("users").select("id, push_token, training_days").not_.is_("push_token", "null").execute()
    return result.data or []


def delete_user(user_id: str) -> bool:
    """Delete a user and all their associated data from the database.

    This cascades through: programs, workout_logs, jump_sessions,
    measurement_sets, coaching_outputs, milestones, chat_messages,
    nudges, and subscriptions.

    Returns True if user was deleted, False if user not found.
    """
    client = get_client()

    # Check if user exists
    user = get_user(user_id)
    if not user:
        return False

    # Delete associated data (order matters for foreign key constraints)
    # These tables reference user_id directly
    client.table("chat_messages").delete().eq("user_id", user_id).execute()
    client.table("nudges").delete().eq("user_id", user_id).execute()
    client.table("milestones").delete().eq("user_id", user_id).execute()
    client.table("subscriptions").delete().eq("user_id", user_id).execute()
    client.table("workout_logs").delete().eq("user_id", user_id).execute()

    # Jump sessions and their nested data
    sessions = get_user_sessions(user_id, limit=1000)
    for session in sessions:
        session_id = session["id"]
        # Delete video file from disk
        video_url = session.get("video_url")
        if video_url and os.path.isfile(video_url):
            try:
                os.remove(video_url)
            except OSError:
                logger.warning("Could not delete video file: %s", video_url)
        client.table("coaching_outputs").delete().eq("session_id", session_id).execute()
        client.table("measurement_sets").delete().eq("session_id", session_id).execute()
    client.table("jump_sessions").delete().eq("user_id", user_id).execute()

    # Programs
    client.table("programs").delete().eq("user_id", user_id).execute()

    # Finally, delete the user
    client.table("users").delete().eq("id", user_id).execute()

    return True


# ── Programs ───────────────────────────────────────────────────────────

def create_program(data: dict) -> dict:
    """Insert a new program."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "user_id": data["user_id"],
        "name": data.get("name", "Vertical Jump Program"),
        "total_weeks": data.get("total_weeks", 8),
        "current_week": data.get("current_week", 1),
        "exercises_json": data.get("exercises_json", {}),
        "reasoning": data.get("reasoning"),
        "created_by": data.get("created_by", "ai"),
        "active": data.get("active", True),
        "sequence_number": data.get("sequence_number", 1),
        "previous_program_id": data.get("previous_program_id"),
    }
    if data.get("created_at"):
        row["created_at"] = data["created_at"]
    result = get_client().table("programs").insert(row).execute()
    return result.data[0]


def get_active_program(user_id: str) -> dict | None:
    """Get the user's active program."""
    result = (
        get_client()
        .table("programs")
        .select("*")
        .eq("user_id", user_id)
        .eq("active", True)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def get_program_by_id(program_id: str) -> dict | None:
    """Get a program by its ID."""
    result = get_client().table("programs").select("*").eq("id", program_id).execute()
    return result.data[0] if result.data else None


def deactivate_program(program_id: str) -> dict | None:
    """Mark a program as inactive (archived)."""
    result = get_client().table("programs").update({"active": False}).eq("id", program_id).execute()
    return result.data[0] if result.data else None


def update_program(program_id: str, data: dict) -> dict | None:
    """Update program fields."""
    result = get_client().table("programs").update(data).eq("id", program_id).execute()
    return result.data[0] if result.data else None


# ── Workout Logs ───────────────────────────────────────────────────────

def create_workout_log(data: dict) -> dict:
    """Insert a workout log entry."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "user_id": data["user_id"],
        "program_id": data.get("program_id"),
        "date": str(data.get("date")),
        "exercises_completed": data.get("exercises_completed", []),
        "duration_min": data.get("duration_min"),
        "intensity_tag": data.get("intensity_tag"),
    }
    # Optional test-day linkage — only included when the log came from a
    # scheduled test day (set by routers/workouts.py from WorkoutLogIn).
    if data.get("test_jump_session_id") is not None:
        row["test_jump_session_id"] = data["test_jump_session_id"]
    result = get_client().table("workout_logs").insert(row).execute()
    return result.data[0]


def get_workout_logs(user_id: str, limit: int = 100) -> list[dict]:
    """Get workout logs for a user, most recent first."""
    result = (
        get_client()
        .table("workout_logs")
        .select("*")
        .eq("user_id", user_id)
        .order("date", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data


def get_exercise_history(user_id: str, exercise_names: list[str], limit: int = 1) -> dict[str, dict]:
    """Find the most recent workout log containing each exercise, return its set data."""
    logs = get_workout_logs(user_id, limit=50)
    results: dict[str, dict] = {}
    remaining = set(name.lower() for name in exercise_names)

    for log in logs:
        if not remaining:
            break
        for ex in log.get("exercises_completed", []):
            name_lower = ex.get("name", "").lower()
            if name_lower in remaining:
                results[ex["name"]] = {
                    "date": log.get("date"),
                    "sets": ex.get("sets", []),
                    "sets_done": ex.get("sets_done", 0),
                    "sets_total": ex.get("sets_total", 0),
                }
                remaining.discard(name_lower)
    return results


# ── Jump Sessions ──────────────────────────────────────────────────────

def create_session(data: dict) -> dict:
    """Insert a jump session."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "user_id": data["user_id"],
        "video_url": data.get("video_url"),
        "status": data.get("status", "processing"),
    }
    # Optional test-day linkage fields (set when launched from a scheduled training day)
    for key in ("program_id", "program_week", "program_day", "purpose"):
        if data.get(key) is not None:
            row[key] = data[key]
    result = get_client().table("jump_sessions").insert(row).execute()
    return result.data[0]


def get_session(session_id: str) -> dict | None:
    """Get a jump session by ID."""
    result = (
        get_client()
        .table("jump_sessions")
        .select("*")
        .eq("id", session_id)
        .execute()
    )
    return result.data[0] if result.data else None


def update_session(session_id: str, data: dict) -> dict | None:
    """Update session fields (e.g. status)."""
    result = (
        get_client()
        .table("jump_sessions")
        .update(data)
        .eq("id", session_id)
        .execute()
    )
    return result.data[0] if result.data else None


def get_user_sessions(user_id: str, status: str | None = None, limit: int = 10) -> list[dict]:
    """Get sessions for a user, optionally filtered by status."""
    query = get_client().table("jump_sessions").select("*").eq("user_id", user_id)
    if status:
        query = query.eq("status", status)
    result = query.order("recorded_at", desc=True).limit(limit).execute()
    return result.data


# ── Measurements ───────────────────────────────────────────────────────

def create_measurement(data: dict) -> dict:
    """Insert a measurement set."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "session_id": data["session_id"],
        "knee_angle": data.get("knee_angle"),
        "hip_angle": data.get("hip_angle"),
        "ankle_angle": data.get("ankle_angle"),
        "trunk_lean": data.get("trunk_lean"),
        "shoulder_angle": data.get("shoulder_angle"),
        "arm_swing_delta_ms": data.get("arm_swing_delta_ms"),
        "ground_contact_ms": data.get("ground_contact_ms"),
        "force_multiplier": data.get("force_multiplier"),
        "vertical_inches": data.get("vertical_inches"),
        "confidence_scores": data.get("confidence_scores", {}),
        "annotated_frames": data.get("annotated_frames"),
        "takeoff_velocity_mps": data.get("takeoff_velocity_mps"),
        "landing_knee_angle": data.get("landing_knee_angle"),
        "landing_hip_angle": data.get("landing_hip_angle"),
        "landing_trunk_lean": data.get("landing_trunk_lean"),
    }
    result = get_client().table("measurement_sets").insert(row).execute()
    return result.data[0]


def get_measurement(session_id: str) -> dict | None:
    """Get measurement set for a session."""
    result = (
        get_client()
        .table("measurement_sets")
        .select("*")
        .eq("session_id", session_id)
        .execute()
    )
    return result.data[0] if result.data else None


# ── Coaching Outputs ───────────────────────────────────────────────────

def create_coaching(data: dict) -> dict:
    """Insert a coaching output."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "session_id": data["session_id"],
        "form_grade": data["form_grade"],
        "form_score": data["form_score"],
        "analysis_json": data.get("analysis", data.get("analysis_json", [])),
        "recommendations_json": data.get("recommendations", data.get("recommendations_json", [])),
        "program_deltas_json": data.get("program_deltas", data.get("program_deltas_json")),
        "nudge_text": data.get("nudge_text"),
        "model_used": data.get("model_used"),
        "prompt_version": data.get("prompt_version"),
    }
    result = get_client().table("coaching_outputs").insert(row).execute()
    return result.data[0]


def get_coaching(session_id: str) -> dict | None:
    """Get coaching output for a session."""
    result = (
        get_client()
        .table("coaching_outputs")
        .select("*")
        .eq("session_id", session_id)
        .execute()
    )
    return result.data[0] if result.data else None


# ── Milestones ─────────────────────────────────────────────────────────

def get_milestones(user_id: str) -> list[dict]:
    """Get milestones for a user."""
    result = (
        get_client()
        .table("milestones")
        .select("*")
        .eq("user_id", user_id)
        .order("achieved_at", desc=True)
        .execute()
    )
    return result.data


def create_milestone(data: dict) -> dict:
    """Insert a milestone."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "user_id": data["user_id"],
        "type": data["type"],
        "value": data["value"],
        "description": data.get("description"),
    }
    result = get_client().table("milestones").insert(row).execute()
    return result.data[0]


# ── Chat Messages ──────────────────────────────────────────────────────

def save_chat_message(user_id: str, role: str, content: str) -> dict:
    """Save a single chat message."""
    row = {
        "user_id": user_id,
        "role": role,
        "content": content,
    }
    result = get_client().table("chat_messages").insert(row).execute()
    return result.data[0]


def get_chat_history(user_id: str, limit: int = 50) -> list[dict]:
    """Get recent chat messages for a user."""
    result = (
        get_client()
        .table("chat_messages")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=False)
        .limit(limit)
        .execute()
    )
    return result.data


def count_chat_messages_today(user_id: str) -> int:
    """Count user-sent chat messages for today (UTC)."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%dT00:00:00+00:00")
    result = (
        get_client()
        .table("chat_messages")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("role", "user")
        .gte("created_at", today)
        .execute()
    )
    return result.count or 0


# ── Nudges ─────────────────────────────────────────────────────────────

def upsert_nudge(user_id: str, text: str) -> dict:
    """Save or update the cached nudge for a user."""
    row = {
        "user_id": user_id,
        "text": text,
        "updated_at": datetime.now().isoformat(),
    }
    result = get_client().table("nudges").upsert(row).execute()
    return result.data[0] if result.data else row


def get_nudge(user_id: str) -> dict | None:
    """Get the cached nudge text and timestamp for a user."""
    result = (
        get_client()
        .table("nudges")
        .select("text, updated_at")
        .eq("user_id", user_id)
        .execute()
    )
    return result.data[0] if result.data else None


# ── Coaching Tips ─────────────────────────────────────────────────────

def upsert_coaching_tip(user_id: str, text: str) -> dict:
    """Save or update the cached coaching tip for a user."""
    row = {
        "user_id": user_id,
        "text": text,
        "updated_at": datetime.now().isoformat(),
    }
    result = get_client().table("coaching_tips").upsert(row).execute()
    return result.data[0] if result.data else row


def get_coaching_tip(user_id: str) -> dict | None:
    """Get the cached coaching tip for a user, including updated_at."""
    result = (
        get_client()
        .table("coaching_tips")
        .select("text, updated_at")
        .eq("user_id", user_id)
        .execute()
    )
    return result.data[0] if result.data else None


# ── Subscriptions ─────────────────────────────────────────────────────

def get_subscription(user_id: str) -> dict | None:
    """Get the active subscription for a user."""
    result = (
        get_client()
        .table("subscriptions")
        .select("*")
        .eq("user_id", user_id)
        .order("updated_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def upsert_subscription(user_id: str, data: dict) -> dict:
    """Create or update a subscription for a user."""
    row = {
        "user_id": user_id,
        **data,
        "updated_at": datetime.now().isoformat(),
    }
    result = get_client().table("subscriptions").upsert(row, on_conflict="user_id").execute()
    return result.data[0] if result.data else row


# ── Deletion Codes ───────────────────────────────────────────────────

def create_deletion_code(user_id: str, email: str, code: str, expires_at: str) -> dict:
    """Create a deletion verification code, replacing any existing unused codes for this user."""
    client = get_client()
    # Remove existing unused codes for this user
    client.table("deletion_codes").delete().eq("user_id", user_id).eq("used", False).execute()
    row = {
        "user_id": user_id,
        "email": email,
        "code": code,
        "expires_at": expires_at,
    }
    result = client.table("deletion_codes").insert(row).execute()
    return result.data[0]


def get_valid_deletion_code(user_id: str, code: str) -> dict | None:
    """Get an unexpired, unused deletion code matching user and code."""
    now = datetime.now(timezone.utc).isoformat()
    result = (
        get_client()
        .table("deletion_codes")
        .select("*")
        .eq("user_id", user_id)
        .eq("code", code)
        .eq("used", False)
        .gte("expires_at", now)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def mark_deletion_code_used(code_id: str):
    """Mark a deletion code as used."""
    get_client().table("deletion_codes").update({"used": True}).eq("id", code_id).execute()


def get_latest_deletion_code(user_id: str) -> dict | None:
    """Get the most recent deletion code for rate-limit checking."""
    result = (
        get_client()
        .table("deletion_codes")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


def delete_deletion_codes(user_id: str):
    """Remove all deletion codes for a user."""
    get_client().table("deletion_codes").delete().eq("user_id", user_id).execute()


# ── Program Jobs ──────────────────────────────────────────────────────

def create_program_job(data: dict) -> dict:
    """Create a new program generation job."""
    row = {
        "id": data.get("id", str(uuid.uuid4())),
        "user_id": data.get("user_id"),
        "profile_json": data["profile_json"],
        "status": "pending",
        "current_phase": 0,
        "total_phases": 5,
    }
    result = get_client().table("program_jobs").insert(row).execute()
    return result.data[0]


def get_program_job(job_id: str) -> dict | None:
    """Get a program job by ID."""
    result = get_client().table("program_jobs").select("*").eq("id", job_id).execute()
    return result.data[0] if result.data else None


def update_program_job(job_id: str, data: dict) -> dict | None:
    """Update program job fields (status, progress, etc.)."""
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = get_client().table("program_jobs").update(data).eq("id", job_id).execute()
    return result.data[0] if result.data else None


def get_active_job_for_user(user_id: str) -> dict | None:
    """Find a pending/generating job for this user (prevents duplicates)."""
    result = (
        get_client()
        .table("program_jobs")
        .select("*")
        .eq("user_id", user_id)
        .in_("status", ["pending", "generating"])
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return result.data[0] if result.data else None


