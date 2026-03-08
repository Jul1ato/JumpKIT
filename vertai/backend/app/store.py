"""In-memory data store for MVP (replaces Supabase until DB integration)."""

USERS: dict[str, dict] = {}
PROGRAMS: dict[str, dict] = {}
