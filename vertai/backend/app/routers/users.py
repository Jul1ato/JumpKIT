import uuid
from datetime import datetime, timedelta, date

from fastapi import APIRouter, BackgroundTasks, HTTPException

from app.mock_data import (
    USER, DEMO_USER_ID, SESSIONS, MEASUREMENTS, COACHING,
    PROGRAM, WORKOUT_LOGS, MILESTONES,
)
from app.models import DashboardData, ProgressData, OnboardingRequest, OnboardingResponse, RestoreRequest
from app.program_gen import generate_program, ProgramGenError, _ensure_rest_days
from app.chat import generate_nudge
from app import store

router = APIRouter(prefix="/users", tags=["users"])


@router.post("/onboard", response_model=OnboardingResponse)
def onboard_user(req: OnboardingRequest, background_tasks: BackgroundTasks):
    user_id = str(uuid.uuid4())

    user = {
        "id": user_id,
        "email": "",
        "name": req.name,
        "gender": req.gender,
        "height_inches": req.height_inches,
        "weight_lbs": req.weight_lbs,
        "age": req.age,
        "experience_level": req.experience_level,
        "injury_notes": req.injury_notes or "",
        "vertical_goal_inches": req.vertical_goal_inches,
        "current_vertical_inches": req.current_vertical_inches,
        "training_days_per_week": req.training_days_per_week,
        "created_at": datetime.now().isoformat(),
    }

    try:
        program_data = generate_program(req.model_dump())
    except ProgramGenError as e:
        raise HTTPException(status_code=500, detail=str(e)) from e

    program_id = str(uuid.uuid4())
    program = {
        "id": program_id,
        "user_id": user_id,
        "name": program_data.get("program_name", "Vertical Jump Program"),
        "total_weeks": 8,
        "current_week": 1,
        "exercises_json": {"weeks": program_data.get("weeks", {})},
        "reasoning": program_data.get("reasoning"),
        "created_by": "ai",
        "active": True,
    }

    store.USERS[user_id] = user
    store.PROGRAMS[user_id] = program

    # Generate a welcome nudge in the background
    background_tasks.add_task(generate_nudge, user_id)

    return OnboardingResponse(user_id=user_id, program_id=program_id)


@router.post("/restore")
def restore_user(req: RestoreRequest):
    """Re-register a user + program from cached mobile data. No LLM call."""
    user_id = req.user_id

    user = {
        "id": user_id,
        "email": "",
        "name": req.profile.name,
        "gender": req.profile.gender,
        "height_inches": req.profile.height_inches,
        "weight_lbs": req.profile.weight_lbs,
        "age": req.profile.age,
        "experience_level": req.profile.experience_level,
        "injury_notes": req.profile.injury_notes or "",
        "vertical_goal_inches": req.profile.vertical_goal_inches,
        "current_vertical_inches": req.profile.current_vertical_inches,
        "training_days_per_week": req.profile.training_days_per_week,
        "created_at": datetime.now().isoformat(),
    }

    # Fix rest days in restored programs that were generated before the fix
    program = req.program
    training_days = req.profile.training_days_per_week
    exercises = program.get("exercises_json", {})
    if exercises.get("weeks"):
        exercises = _ensure_rest_days(exercises, training_days)
        program["exercises_json"] = exercises

    store.USERS[user_id] = user
    store.PROGRAMS[user_id] = program
    if req.workout_logs:
        store.WORKOUT_LOGS[user_id] = req.workout_logs

    return {"status": "restored"}


def _get_user(user_id: str) -> dict:
    """Look up user from store, falling back to demo data."""
    if user_id in store.USERS:
        return store.USERS[user_id]
    if user_id == DEMO_USER_ID:
        return USER
    raise HTTPException(status_code=404, detail="User not found")


def _get_program(user_id: str) -> dict:
    """Look up program from store, falling back to demo data."""
    if user_id in store.PROGRAMS:
        return store.PROGRAMS[user_id]
    if user_id == DEMO_USER_ID:
        return PROGRAM
    return {}


@router.get("/{user_id}/dashboard", response_model=DashboardData)
def get_dashboard(user_id: str):
    user = _get_user(user_id)
    program = _get_program(user_id)

    # For new users, use defaults; for demo user, use mock coaching
    if user_id == DEMO_USER_ID:
        latest_coaching = COACHING["aaaa1111-0000-0000-0000-000000000003"]
        form_grade = latest_coaching["form_grade"]
        form_score = latest_coaching["form_score"]
        nudge_text = latest_coaching["nudge_text"]
        current_vertical = 34.0
        streak_days = 12
    else:
        form_grade = "—"
        form_score = 0.0
        current_vertical = user.get("current_vertical_inches") or 0.0

        # Calculate streak from real workout logs
        user_logs = store.WORKOUT_LOGS.get(user_id, [])
        if user_logs:
            workout_dates = sorted(
                {date.fromisoformat(str(log["date"])) for log in user_logs},
                reverse=True,
            )
            streak_days = 1
            for i in range(1, len(workout_dates)):
                if (workout_dates[i - 1] - workout_dates[i]).days == 1:
                    streak_days += 1
                else:
                    break
        else:
            streak_days = 0

        # Use cached nudge if available, otherwise generate one live
        nudge_text = store.NUDGES.get(user_id)
        if not nudge_text:
            nudge_text = generate_nudge(user_id)

    today = date.today()
    weekday = today.weekday()
    week_calendar = []
    day_labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]

    # Collect dates the user actually worked out this week
    user_logs = store.WORKOUT_LOGS.get(user_id, [])
    workout_date_set = {date.fromisoformat(str(log["date"])) for log in user_logs}

    for i in range(7):
        d = today - timedelta(days=weekday - i)
        if d in workout_date_set:
            status = "completed"
        elif d == today:
            status = "today"
        elif d > today:
            status = "upcoming"
        else:
            status = "rest"
        week_calendar.append({
            "label": day_labels[i],
            "date": d.day,
            "status": status,
        })

    # Build recent activity from real workout logs
    recent_activity = []
    if user_id == DEMO_USER_ID:
        recent_activity = [
            {"type": "workout", "title": "Power Day completed", "subtitle": "65 min · High intensity", "time": "2 days ago"},
            {"type": "analysis", "title": "Jump Analysis: A-", "subtitle": "34\" vertical · 2.4x force", "time": "Yesterday"},
            {"type": "milestone", "title": "New PR: 34 inches", "subtitle": "Up 2\" from starting measurement", "time": "Yesterday"},
        ]
    elif user_logs:
        for log in sorted(user_logs, key=lambda l: l.get("logged_at", ""), reverse=True)[:5]:
            total_sets = sum(e.get("sets_done", 0) for e in log.get("exercises_completed", []))
            duration = log.get("duration_min") or 0
            subtitle_parts = []
            if duration:
                subtitle_parts.append(f"{duration} min")
            subtitle_parts.append(f"{total_sets} sets")

            # Friendly relative time
            log_date = date.fromisoformat(str(log["date"]))
            days_ago = (today - log_date).days
            if days_ago == 0:
                time_str = "Today"
            elif days_ago == 1:
                time_str = "Yesterday"
            else:
                time_str = f"{days_ago} days ago"

            recent_activity.append({
                "type": "workout",
                "title": "Workout completed",
                "subtitle": " · ".join(subtitle_parts),
                "time": time_str,
            })

    # Ring data: workouts completed this week vs planned
    monday = today - timedelta(days=weekday)
    sunday = monday + timedelta(days=6)
    workouts_done_this_week = sum(
        1 for log in user_logs
        if monday <= date.fromisoformat(str(log["date"])) <= sunday
    )
    workouts_planned_this_week = user.get("training_days_per_week", 4)

    # Today's set progress for inner ring
    today_logs = [log for log in user_logs if date.fromisoformat(str(log["date"])) == today]
    sets_done_today = 0
    sets_total_today = 0
    for log in today_logs:
        for ex in log.get("exercises_completed", []):
            sets_done_today += ex.get("sets_done", 0)
            sets_total_today += ex.get("sets_total", 0)

    return DashboardData(
        user=user,
        current_vertical_inches=current_vertical,
        vertical_goal_inches=user.get("vertical_goal_inches", 0.0),
        streak_days=streak_days,
        form_grade=form_grade,
        form_score=form_score,
        program_name=program.get("name", "No program"),
        program_week=program.get("current_week", 1),
        program_day="Day 1",
        nudge_text=nudge_text,
        workouts_done_this_week=workouts_done_this_week,
        workouts_planned_this_week=workouts_planned_this_week,
        sets_done_today=sets_done_today,
        sets_total_today=sets_total_today,
        week_calendar=week_calendar,
        recent_activity=recent_activity,
    )


@router.get("/{user_id}/progress", response_model=ProgressData)
def get_progress(user_id: str):
    _get_user(user_id)  # validates user exists

    if user_id == DEMO_USER_ID:
        jump_history = [
            {"week": 1, "vertical_inches": 32.0, "form_grade": "B-", "date": (datetime.now() - timedelta(days=14)).isoformat()},
            {"week": 2, "vertical_inches": 33.0, "form_grade": "B", "date": (datetime.now() - timedelta(days=7)).isoformat()},
            {"week": 3, "vertical_inches": 34.0, "form_grade": "A-", "date": (datetime.now() - timedelta(days=1)).isoformat()},
        ]
        return ProgressData(
            personal_best=34.0,
            starting_measurement=32.0,
            total_gain=2.0,
            jump_history=jump_history,
            milestones=MILESTONES,
        )

    # New user — no data yet
    return ProgressData(
        personal_best=0.0,
        starting_measurement=0.0,
        total_gain=0.0,
        jump_history=[],
        milestones=[],
    )


@router.get("/{user_id}/program")
def get_program(user_id: str):
    user = _get_user(user_id)
    program = _get_program(user_id)
    if not program:
        raise HTTPException(status_code=404, detail="No program found")

    # Retroactively fix programs missing rest days
    training_days = user.get("training_days_per_week", 4)
    exercises = program.get("exercises_json", {})
    if exercises.get("weeks"):
        program["exercises_json"] = _ensure_rest_days(exercises, training_days)

    return program
