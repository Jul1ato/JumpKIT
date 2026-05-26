"""Defense-in-depth sanitization for user-controlled text that flows into LLM prompts.

The primary defense against prompt injection is the Pydantic `max_length` cap on
`OnboardingRequest` / `ChatRequest` fields (see models.py) — invalid input is
rejected at the API boundary. This module is the secondary defense for any
user-controlled string already in the DB or pulled from another path:

  - Strips C0/C1 control characters (NULL bytes, escape sequences, etc.) that
    can confuse tokenizers or smuggle prompts.
  - Collapses runs of whitespace.
  - Hard-caps the length again, so legacy data that pre-dates the API cap
    can't blow the prompt budget.

The third defense is the tool-use constraint: both Claude and OpenAI calls in
program_gen.py force `tool_choice` to a specific schema, so even if injected
content steers the model, the output shape is constrained — no free-form text
exfil path.
"""

import re

# Matches Unicode C0 controls (0x00–0x1F except \t \n \r) and the DEL + C1 range.
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]")
# Matches runs of any whitespace (incl. unicode line separators) longer than one space.
_WHITESPACE_RUN_RE = re.compile(r"\s+")


def sanitize_user_text(value: str | None, max_len: int) -> str:
    """Sanitize a single user-controlled text field for inclusion in an LLM prompt.

    Returns an empty string for None/empty input. Strips control characters,
    collapses whitespace, and truncates to `max_len` characters. Output is safe
    to splice into a system/user prompt without further escaping.
    """
    if not value:
        return ""
    cleaned = _CONTROL_CHARS_RE.sub("", value)
    cleaned = _WHITESPACE_RUN_RE.sub(" ", cleaned).strip()
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len]
    return cleaned


def sanitize_user_text_list(values: list[str] | None, max_len: int, max_items: int = 20) -> list[str]:
    """Sanitize each element of a user-controlled list of short strings."""
    if not values:
        return []
    out: list[str] = []
    for v in values[:max_items]:
        if isinstance(v, str):
            cleaned = sanitize_user_text(v, max_len)
            if cleaned:
                out.append(cleaned)
    return out
