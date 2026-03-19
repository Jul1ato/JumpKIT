"""Data access layer — replaces in-memory store.py with Supabase queries."""

import logging
import uuid
from datetime import datetime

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
        "injury_notes": data.get("injury_notes", ""),
        "vertical_goal_inches": data.get("vertical_goal_inches"),
        "current_vertical_inches": data.get("current_vertical_inches"),
        "training_days_per_week": data.get("training_days_per_week", 4),
        "sport": data.get("sport"),
        "equipment": data.get("equipment", []),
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


def get_nudge(user_id: str) -> str | None:
    """Get the cached nudge text for a user."""
    result = (
        get_client()
        .table("nudges")
        .select("text")
        .eq("user_id", user_id)
        .execute()
    )
    return result.data[0]["text"] if result.data else None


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


# ── Support Requests ──────────────────────────────────────────────────

def create_support_request(user_id: str, subject: str, message: str) -> dict:
    """Insert a support request."""
    row = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "subject": subject,
        "message": message,
    }
    result = get_client().table("support_requests").insert(row).execute()
    return result.data[0]
