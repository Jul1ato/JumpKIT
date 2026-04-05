"""Supabase client singleton for backend database access."""

import logging
import threading
from supabase import create_client, Client
from app.config import SUPABASE_URL, SUPABASE_SERVICE_KEY, SUPABASE_KEY

logger = logging.getLogger(__name__)

_client: Client | None = None
_lock = threading.Lock()


def get_client() -> Client:
    """Return the Supabase client, using service role key for full DB access."""
    global _client
    if _client is None:
        with _lock:
            if _client is None:  # double-check after acquiring lock
                key = SUPABASE_SERVICE_KEY or SUPABASE_KEY
                if not SUPABASE_URL or not key:
                    raise RuntimeError(
                        "SUPABASE_URL and SUPABASE_SERVICE_KEY (or SUPABASE_KEY) must be set"
                    )
                _client = create_client(SUPABASE_URL, key)
                logger.info("Supabase client initialized")
    return _client
