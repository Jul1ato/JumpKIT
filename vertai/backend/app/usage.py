"""Lightweight Anthropic token-usage + cost telemetry.

Captures `response.usage` from every `messages.create()` call so API spend is
visible in logs and prompt-cache hit/miss can be verified (`cache_read > 0`
means caching is working). Purely observational — never alters behavior and
never raises into the request path.
"""

import logging

logger = logging.getLogger("api_usage")

# Claude Haiku 4.5 list price, USD per million tokens. Adjust if pricing changes.
_INPUT_PER_MTOK = 1.00
_OUTPUT_PER_MTOK = 5.00
# Prompt-cache multipliers on the input rate: writes cost 1.25x, reads 0.10x.
_CACHE_WRITE_MULT = 1.25
_CACHE_READ_MULT = 0.10


def estimate_cost(in_tok: int, out_tok: int, cache_write: int, cache_read: int) -> float:
    """Estimated USD cost for a single call's token counts (Haiku pricing)."""
    return (
        in_tok * _INPUT_PER_MTOK
        + cache_write * _INPUT_PER_MTOK * _CACHE_WRITE_MULT
        + cache_read * _INPUT_PER_MTOK * _CACHE_READ_MULT
        + out_tok * _OUTPUT_PER_MTOK
    ) / 1_000_000


def log_usage(label: str, model: str, response) -> None:
    """Log token usage + estimated cost for an Anthropic response.

    `label` identifies the feature (e.g. "chat", "coaching", "skeleton") so
    spend can be attributed per call site. Swallows all errors — telemetry must
    never break a request.
    """
    try:
        usage = getattr(response, "usage", None)
        if usage is None:
            return
        in_tok = getattr(usage, "input_tokens", 0) or 0
        out_tok = getattr(usage, "output_tokens", 0) or 0
        cache_write = getattr(usage, "cache_creation_input_tokens", 0) or 0
        cache_read = getattr(usage, "cache_read_input_tokens", 0) or 0

        cost = estimate_cost(in_tok, out_tok, cache_write, cache_read)
        logger.info(
            "usage[%s] model=%s in=%d out=%d cache_write=%d cache_read=%d est=$%.5f",
            label, model, in_tok, out_tok, cache_write, cache_read, cost,
        )
    except Exception:  # pragma: no cover - defensive, telemetry only
        logger.debug("log_usage failed for label=%s", label, exc_info=True)
