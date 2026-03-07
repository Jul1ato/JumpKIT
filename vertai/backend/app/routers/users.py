from fastapi import APIRouter, HTTPException
from app.mock_data import (
    USER, DEMO_USER_ID, SESSIONS, MEASUREMENTS, COACHING,
    PROGRAM, WORKOUT_LOGS, MILESTONES,
)
from app.models import DashboardData, ProgressData
from datetime import datetime, timedelta, date

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/{user_id}/dashboard", response_model=DashboardData)
def get_dashboard(user_id: str):
    if user_id != DEMO_USER_ID:
        raise HTTPException(status_code=404, detail="User not found")

    latest_coaching = COACHING["aaaa1111-0000-0000-0000-000000000003"]

    today = date.today()
    weekday = today.weekday()  # 0=Mon
    week_calendar = []
    day_labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
    for i in range(7):
        d = today - timedelta(days=weekday - i)
        status = "rest" if i >= 5 else "completed" if d < today else "today" if d == today else "upcoming"
        week_calendar.append({
            "label": day_labels[i],
            "date": d.day,
            "status": status,
        })

    recent_activity = [
        {"type": "workout", "title": "Power Day completed", "subtitle": "65 min · High intensity", "time": "2 days ago"},
        {"type": "analysis", "title": "Jump Analysis: A-", "subtitle": "34\" vertical · 2.4x force", "time": "Yesterday"},
        {"type": "milestone", "title": "New PR: 34 inches", "subtitle": "Up 2\" from starting measurement", "time": "Yesterday"},
    ]

    return DashboardData(
        user=USER,
        current_vertical_inches=34.0,
        vertical_goal_inches=38.0,
        streak_days=12,
        form_grade=latest_coaching["form_grade"],
        form_score=latest_coaching["form_score"],
        program_name=PROGRAM["name"],
        program_week=PROGRAM["current_week"],
        program_day="Day 2",
        nudge_text=latest_coaching["nudge_text"],
        week_calendar=week_calendar,
        recent_activity=recent_activity,
    )


@router.get("/{user_id}/progress", response_model=ProgressData)
def get_progress(user_id: str):
    if user_id != DEMO_USER_ID:
        raise HTTPException(status_code=404, detail="User not found")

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


@router.get("/{user_id}/program")
def get_program(user_id: str):
    if user_id != DEMO_USER_ID:
        raise HTTPException(status_code=404, detail="User not found")
    return PROGRAM
