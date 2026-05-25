"""Apply coaching program_deltas to a stored program (pure Python, no LLM).

`coaching.py`'s `generate_coaching()` already emits a `program_deltas` field on
every jump analysis. For casual Coach-tab jumps those deltas are discarded.
For jumps that came from a *scheduled* test day inside a training program, we
surgically apply them here — mutating the program's `exercises_json` for weeks
strictly after the current program week.

This module is deliberately zero-LLM: the deltas themselves were computed by
Claude during `generate_coaching()`, so applying them costs nothing.

Gating rule (enforced by the caller in routers/sessions.py):
    if workout_context.purpose in {"baseline", "mid_check", "final"}:
        apply_program_deltas(...)
"""

from __future__ import annotations

import logging
from typing import Any

from app import repository as repo

logger = logging.getLogger(__name__)


# ---------- Public API ----------

def apply_program_deltas(
    user_id: str,
    program_id: str | None,
    deltas: list[dict] | None,
) -> list[dict]:
    """Apply a list of coaching `program_deltas` to the user's active program.

    Only weeks strictly GREATER than the program's current_week are mutated —
    past and current week are immutable. Deltas that reference an unknown
    exercise_id are skipped and logged (never hard-fail the upload handler).

    Args:
        user_id: Supabase user id (for scoping the program lookup if no program_id).
        program_id: Specific program to mutate. If None, the user's active program is used.
        deltas: List of delta dicts (shape per coaching.COACHING_TOOL):
            {action: 'modify'|'add'|'remove', exercise_id: str, new_sets?: int,
             new_reps?: int, rationale?: str}

    Returns:
        List of successfully applied deltas, each enriched with a `rationale`
        string so the mobile client can render a "we adjusted your program" card.
        Returns an empty list if nothing was applicable or program not found.
    """
    if not deltas:
        return []

    program = None
    if program_id:
        program = repo.get_program_by_id(program_id)
    if program is None:
        program = repo.get_active_program(user_id)
    if program is None:
        logger.warning("apply_program_deltas: no program found (user=%s program_id=%s)", user_id, program_id)
        return []

    exercises_json: dict[str, Any] = program.get("exercises_json") or {}
    weeks: dict[str, Any] = exercises_json.get("weeks") or {}
    current_week = int(program.get("current_week") or 1)

    mutable_week_keys = [wk for wk in weeks.keys() if wk.isdigit() and int(wk) > current_week]
    if not mutable_week_keys:
        logger.info(
            "apply_program_deltas: no mutable weeks (current_week=%s, all_weeks=%s)",
            current_week, sorted(weeks.keys()),
        )
        return []

    applied: list[dict] = []
    for delta in deltas:
        action = (delta.get("action") or "").lower()
        exercise_id = delta.get("exercise_id")
        rationale = delta.get("rationale") or ""
        if not exercise_id:
            logger.warning("apply_program_deltas: delta missing exercise_id, skipping: %s", delta)
            continue

        if action == "modify":
            changed = _apply_modify(weeks, mutable_week_keys, delta)
        elif action == "remove":
            changed = _apply_remove(weeks, mutable_week_keys, exercise_id)
        elif action == "add":
            changed = _apply_add(weeks, mutable_week_keys, delta)
        else:
            logger.warning("apply_program_deltas: unknown action %r, skipping", action)
            continue

        if changed:
            applied.append({
                "action": action,
                "exercise_id": exercise_id,
                "new_sets": delta.get("new_sets"),
                "new_reps": delta.get("new_reps"),
                "rationale": rationale,
            })
        else:
            logger.info(
                "apply_program_deltas: delta action=%s exercise_id=%s matched nothing, skipping",
                action, exercise_id,
            )

    if applied:
        exercises_json["weeks"] = weeks
        try:
            repo.update_program(program["id"], {"exercises_json": exercises_json})
            logger.info(
                "apply_program_deltas: applied %d deltas to program %s (weeks>%s)",
                len(applied), program["id"], current_week,
            )
        except Exception:
            logger.exception("apply_program_deltas: failed to persist program update")
            return []

    return applied


# ---------- Internals ----------

def _iter_exercises(weeks: dict, week_keys: list[str]):
    """Yield (exercise_list, index, exercise_dict) for every exercise in the given weeks."""
    for wk in week_keys:
        week = weeks.get(wk) or {}
        for day in (week.get("days") or {}).values():
            # Warmup exercises
            warmup = day.get("warmup") or []
            for i, ex in enumerate(warmup):
                yield warmup, i, ex
            for block in day.get("blocks") or []:
                exercises = block.get("exercises") or []
                for i, ex in enumerate(exercises):
                    yield exercises, i, ex


def _apply_modify(weeks: dict, week_keys: list[str], delta: dict) -> bool:
    """Update sets/reps for every exercise in mutable weeks matching the id."""
    target_id = delta.get("exercise_id")
    new_sets = delta.get("new_sets")
    new_reps = delta.get("new_reps")
    changed = False
    for _lst, _i, ex in _iter_exercises(weeks, week_keys):
        if ex.get("id") == target_id:
            if new_sets is not None:
                ex["sets"] = int(new_sets)
                changed = True
            if new_reps is not None:
                ex["reps"] = new_reps  # can be int or string (e.g. "30 sec")
                changed = True
    return changed


def _apply_remove(weeks: dict, week_keys: list[str], target_id: str) -> bool:
    """Drop every exercise matching the id from mutable weeks.

    Iterates day-by-day so we can splice into the original lists safely.
    """
    changed = False
    for wk in week_keys:
        week = weeks.get(wk) or {}
        for day in (week.get("days") or {}).values():
            warmup = day.get("warmup")
            if warmup:
                new_warmup = [ex for ex in warmup if ex.get("id") != target_id]
                if len(new_warmup) != len(warmup):
                    day["warmup"] = new_warmup
                    changed = True
            for block in day.get("blocks") or []:
                exercises = block.get("exercises") or []
                new_exercises = [ex for ex in exercises if ex.get("id") != target_id]
                if len(new_exercises) != len(exercises):
                    block["exercises"] = new_exercises
                    changed = True
    return changed


def _apply_add(weeks: dict, week_keys: list[str], delta: dict) -> bool:
    """Append a new exercise to the first training block of each mutable week.

    The delta should carry enough fields to build a usable exercise; if it's
    missing required fields (name), we skip it. We intentionally only append to
    the FIRST training day's FIRST block in each week — adding more aggressively
    would muddle the LLM's progressive overload curve.
    """
    exercise_id = delta.get("exercise_id")
    name = delta.get("name") or exercise_id
    sets = delta.get("new_sets") or 3
    reps = delta.get("new_reps") or 8

    if not exercise_id or not name:
        return False

    new_ex = {
        "id": exercise_id,
        "name": name,
        "sets": int(sets),
        "reps": reps,
    }
    if delta.get("rationale"):
        new_ex["notes"] = delta["rationale"]

    changed = False
    for wk in week_keys:
        week = weeks.get(wk) or {}
        days = week.get("days") or {}
        for day_key in sorted(days.keys(), key=lambda k: int(k) if k.isdigit() else 99):
            day = days[day_key]
            if day.get("day_type") in {"rest", "test"}:
                continue
            blocks = day.get("blocks") or []
            if not blocks:
                continue
            first_block = blocks[0]
            exercises = first_block.setdefault("exercises", [])
            if any(ex.get("id") == exercise_id for ex in exercises):
                break  # already present in this week, skip
            exercises.append(dict(new_ex))
            changed = True
            break  # one add per week is enough
    return changed
