"""In-memory data store for MVP (replaces Supabase until DB integration)."""

USERS: dict[str, dict] = {}
PROGRAMS: dict[str, dict] = {}
WORKOUT_LOGS: dict[str, list[dict]] = {}  # keyed by user_id
NUDGES: dict[str, str] = {}  # keyed by user_id, latest AI-generated nudge
