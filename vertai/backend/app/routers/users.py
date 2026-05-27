import secrets
import uuid
from datetime import datetime, timedelta, date, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException

from pydantic import BaseModel
from app.models import DashboardData, ProgressData, TrainingStats, OnboardingRequest, OnboardingResponse
from app.program_gen import generate_program, ProgramGenError, _ensure_rest_days
from app.chat import generate_nudge
from app.auth import get_current_user, get_current_user_email
from app.email import send_email
from app import repository as repo


router = APIRouter(prefix="/users", tags=["users"])


@router.post("/onboard", response_model=OnboardingResponse)
def onboard_user(
    req: OnboardingRequest,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
    email: str = Depends(get_current_user_email),
):
    """Create user profile + AI-generated program. user_id comes from JWT."""
    import traceback

    try:
        # Check if user already exists (re-onboarding shouldn't duplicate)
        existing = repo.get_user(user_id)
        if existing:
            # Return existing program
            program = repo.get_active_program(user_id)
            if program:
                return OnboardingResponse(user_id=user_id, program_id=program["id"])
            # User exists but no program — fall through to generate one

        user_data = {
            "email": email,
            "name": req.name,
            "gender": req.gender,
            "height_inches": req.height_inches,
            "weight_lbs": req.weight_lbs,
            "age": req.age,
            "experience_level": req.experience_level,
            "vertical_goal_inches": req.vertical_goal_inches,
            "current_vertical_inches": req.current_vertical_inches,
            "training_days_per_week": req.training_days_per_week,
            "training_days": req.training_days or list(range(1, req.training_days_per_week + 1)),
            "sport": req.sport,
            "equipment": req.equipment,
            "workout_duration_minutes": req.workout_duration_minutes,
            "motivation": req.motivation,
            "training_duration": req.training_duration,
            "position": req.position,
            "competitive_level": req.competitive_level,
            "goal_timeline": req.goal_timeline,
            "barriers": req.barriers,
            "training_environment": req.training_environment,
            "focus_priority": req.focus_priority,
            "plyo_experience": req.plyo_experience,
            "past_programs": req.past_programs,
            "sleep_hours": req.sleep_hours,
            "sleep_quality": req.sleep_quality,
            "nutrition": req.nutrition,
            "coaching_style": req.coaching_style,
            "preferred_training_time": req.preferred_training_time,
            "recovery_habits": req.recovery_habits,
        }

        if not existing:
            repo.create_user(user_id, user_data)

        profile = req.model_dump()
        if not profile.get("training_days"):
            profile["training_days"] = list(range(1, req.training_days_per_week + 1))
        program_data = generate_program(profile)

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
        repo.create_program(program)

        background_tasks.add_task(generate_nudge, user_id)

        return OnboardingResponse(user_id=user_id, program_id=program_id)

    except HTTPException:
        raise
    except Exception as e:
        tb = traceback.format_exc()
        print(f"ONBOARD ERROR for user {user_id}: {tb}")
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {e}") from e



@router.get("/me/check")
def check_user_exists(user_id: str = Depends(get_current_user)):
    """Check if the authenticated user has completed onboarding (has a user row)."""
    user = repo.get_user(user_id)
    if user:
        program = repo.get_active_program(user_id)
        return {
            "exists": True,
            "user_id": user_id,
            "program_id": program["id"] if program else None,
        }
    return {"exists": False, "user_id": user_id, "program_id": None}


class PushTokenRequest(BaseModel):
    token: str | None = None


@router.patch("/me/push-token")
def save_push_token(
    req: PushTokenRequest,
    user_id: str = Depends(get_current_user),
):
    """Save or clear the user's Expo push notification token."""
    repo.update_push_token(user_id, req.token)
    return {"status": "ok"}


@router.post("/me/request-deletion-code")
def request_deletion_code(
    user_id: str = Depends(get_current_user),
    email: str = Depends(get_current_user_email),
):
    """Send a 6-digit verification code to the user's email for account deletion."""
    # Rate limit: one code per 60 seconds
    latest = repo.get_latest_deletion_code(user_id)
    if latest:
        created_at = datetime.fromisoformat(str(latest["created_at"]))
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        elapsed = (datetime.now(timezone.utc) - created_at).total_seconds()
        if elapsed < 60:
            raise HTTPException(status_code=429, detail="Please wait before requesting a new code")

    # Generate 6-digit code
    code = f"{secrets.randbelow(1_000_000):06d}"
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()

    repo.create_deletion_code(user_id, email, code, expires_at)

    # Send email
    body = (
        f"Your VertAI account deletion code is: {code}\n\n"
        f"Enter this code in the app to confirm account deletion. "
        f"This code expires in 10 minutes.\n\n"
        f"If you did not request this, you can safely ignore this email."
    )
    try:
        send_email(email, "VertAI Account Deletion Code", body)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to send verification email") from e

    return {"message": "Verification code sent", "expires_in_seconds": 600}


@router.delete("/me")
def delete_user_account(
    verification_code: str,
    user_id: str = Depends(get_current_user),
):
    """Delete the authenticated user's account after verifying the email code.

    This permanently deletes:
    - User profile
    - Training programs
    - Workout logs
    - Jump sessions and analysis
    - Chat history
    - Subscription data
    """
    from app.db import get_client

    # Verify the deletion code
    code_row = repo.get_valid_deletion_code(user_id, verification_code)
    if not code_row:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code")

    repo.mark_deletion_code_used(code_row["id"])

    # Delete user data from database
    deleted = repo.delete_user(user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="User not found")

    # Clean up deletion codes
    repo.delete_deletion_codes(user_id)

    # Delete user from Supabase Auth using admin API
    try:
        client = get_client()
        client.auth.admin.delete_user(user_id)
    except Exception as e:
        # Log but don't fail - user data is already deleted
        import traceback
        print(f"Warning: Could not delete user from Supabase Auth: {traceback.format_exc()}")

    return {"status": "deleted", "user_id": user_id}


@router.get("/me/data-export")
def export_user_data(user_id: str = Depends(get_current_user)):
    """Return all user data as JSON for GDPR data portability."""
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    program = repo.get_active_program(user_id)
    workout_logs = repo.get_workout_logs(user_id, limit=10000)
    sessions = repo.get_user_sessions(user_id, limit=10000)
    milestones = repo.get_milestones(user_id)
    chat_history = repo.get_chat_history(user_id, limit=10000)

    # Enrich sessions with measurements and coaching
    for session in sessions:
        session["measurements"] = repo.get_measurement(session["id"])
        session["coaching"] = repo.get_coaching(session["id"])
        # Don't include local file paths
        session.pop("video_url", None)

    # Remove sensitive/internal fields from user profile
    user.pop("push_token", None)

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": user,
        "program": program,
        "workout_logs": workout_logs,
        "jump_sessions": sessions,
        "milestones": milestones,
        "chat_history": chat_history,
    }


@router.get("/me/dashboard", response_model=DashboardData)
def get_dashboard(user_id: str = Depends(get_current_user)):
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    program = repo.get_active_program(user_id) or {}
    user_logs = repo.get_workout_logs(user_id)

    form_grade = "—"
    form_score = 0.0
    current_vertical = user.get("current_vertical_inches") or 0.0

    # Calculate streak from workout logs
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

    nudge = repo.get_nudge(user_id)
    if not nudge:
        nudge_text = generate_nudge(user_id)
    else:
        nudge_text = nudge["text"]
        # Regenerate in background if older than 12 hours
        nudge_age = nudge.get("updated_at")
        if nudge_age:
            try:
                updated = datetime.fromisoformat(nudge_age.replace("Z", "+00:00"))
                if datetime.now(timezone.utc) - updated > timedelta(hours=12):
                    background_tasks.add_task(generate_nudge, user_id)
            except (ValueError, TypeError):
                background_tasks.add_task(generate_nudge, user_id)

    today = date.today()
    weekday = today.weekday()
    week_calendar = []
    day_labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]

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

    # Build recent activity from workout logs
    recent_activity = []
    for log in sorted(user_logs, key=lambda l: l.get("logged_at", l.get("date", "")), reverse=True)[:5]:
        total_sets = sum(e.get("sets_done", 0) for e in log.get("exercises_completed", []))
        duration = log.get("duration_min") or 0
        subtitle_parts = []
        if duration:
            subtitle_parts.append(f"{duration} min")
        subtitle_parts.append(f"{total_sets} sets")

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

    # Ring data
    monday = today - timedelta(days=weekday)
    sunday = monday + timedelta(days=6)
    workouts_done_this_week = sum(
        1 for log in user_logs
        if monday <= date.fromisoformat(str(log["date"])) <= sunday
    )
    workouts_planned_this_week = user.get("training_days_per_week", 4)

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
        nudge_text=nudge_text or "",
        workouts_done_this_week=workouts_done_this_week,
        workouts_planned_this_week=workouts_planned_this_week,
        sets_done_today=sets_done_today,
        sets_total_today=sets_total_today,
        week_calendar=week_calendar,
        recent_activity=recent_activity,
    )


@router.get("/me/progress", response_model=ProgressData)
def get_progress(user_id: str = Depends(get_current_user)):
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    milestones = repo.get_milestones(user_id)

    # Build jump history from sessions
    sessions = repo.get_user_sessions(user_id, status="complete")
    jump_history = []
    for session in sessions:
        measurement = repo.get_measurement(session["id"])
        coaching = repo.get_coaching(session["id"])
        if measurement:
            jump_history.append({
                "vertical_inches": measurement.get("vertical_inches", 0),
                "form_grade": coaching.get("form_grade", "—") if coaching else "—",
                "date": session.get("recorded_at"),
            })

    personal_best = max((j["vertical_inches"] for j in jump_history), default=0.0)
    starting = min((j["vertical_inches"] for j in jump_history), default=0.0)
    total_gain = personal_best - starting if jump_history else 0.0

    # --- Training stats from workout logs ---
    user_logs = repo.get_workout_logs(user_id)
    total_workouts = len(user_logs)
    total_duration_min = sum(log.get("duration_min") or 0 for log in user_logs)
    weekly_goal = user.get("training_days_per_week", 4)

    today = date.today()
    iso_year, iso_week, _ = today.isocalendar()

    # Group logs by ISO week
    weeks_map: dict[tuple[int, int], dict] = {}
    for log in user_logs:
        log_date = date.fromisoformat(str(log["date"]))
        ly, lw, _ = log_date.isocalendar()
        key = (ly, lw)
        if key not in weeks_map:
            weeks_map[key] = {"workouts": 0, "total_sets": 0, "total_duration_min": 0}
        weeks_map[key]["workouts"] += 1
        weeks_map[key]["total_duration_min"] += log.get("duration_min") or 0
        for ex in log.get("exercises_completed", []):
            weeks_map[key]["total_sets"] += ex.get("sets_done", 0)

    current_week_workouts = weeks_map.get((iso_year, iso_week), {}).get("workouts", 0)

    # Build sorted weekly history (last 8 weeks)
    weekly_history = []
    for i in range(7, -1, -1):
        week_date = today - timedelta(weeks=i)
        wy, ww, _ = week_date.isocalendar()
        key = (wy, ww)
        entry = weeks_map.get(key, {"workouts": 0, "total_sets": 0, "total_duration_min": 0})
        weekly_history.append({
            "week_label": f"W{8 - i}",
            "workouts": entry["workouts"],
            "total_sets": entry["total_sets"],
            "total_duration_min": entry["total_duration_min"],
        })

    # Compute streak: consecutive weeks (ending at current or last week) meeting goal
    current_streak_weeks = 0
    for i in range(len(weekly_history) - 1, -1, -1):
        if weekly_history[i]["workouts"] >= weekly_goal:
            current_streak_weeks += 1
        else:
            break

    training_stats = TrainingStats(
        total_workouts=total_workouts,
        total_duration_min=total_duration_min,
        current_week_workouts=current_week_workouts,
        weekly_goal=weekly_goal,
        current_streak_weeks=current_streak_weeks,
        weekly_history=weekly_history,
    )

    return ProgressData(
        personal_best=personal_best,
        starting_measurement=starting,
        total_gain=total_gain,
        jump_history=jump_history,
        milestones=milestones,
        training_stats=training_stats,
    )


@router.get("/me/program")
def get_program(user_id: str = Depends(get_current_user)):
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    program = repo.get_active_program(user_id)
    if not program:
        raise HTTPException(status_code=404, detail="No program found")

    # If user still has a premade/guest program, upgrade to AI-generated
    if program.get("created_by") != "ai":
        try:
            program = _upgrade_program_to_ai(user_id, user, program)
        except Exception:
            import traceback
            print(f"PRO UPGRADE ERROR for user {user_id}: {traceback.format_exc()}")
            # Fall through with old program so user isn't blocked

    # Check if program is completed (past 8 weeks) and auto-renew
    created_at = program.get("created_at")
    total_weeks = program.get("total_weeks", 8)
    if created_at:
        from datetime import timezone
        created = datetime.fromisoformat(str(created_at))
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        elapsed_days = (now - created).days
        program_duration_days = total_weeks * 7

        if elapsed_days >= program_duration_days:
            try:
                program = _renew_program(user_id, user, program)
            except Exception as e:
                import traceback
                print(f"PROGRAM RENEWAL ERROR for user {user_id}: {traceback.format_exc()}")
                # Fall through and return the old program so the user isn't blocked

    # Fix programs missing rest days (skip if user manually customized)
    exercises = program.get("exercises_json", {})
    if exercises.get("weeks") and not exercises.get("_customized"):
        tdpw = user.get("training_days_per_week", 4)
        td_list = user.get("training_days")
        program["exercises_json"] = _ensure_rest_days(exercises, tdpw, td_list)

    return program


class UpdateTrainingDaysRequest(BaseModel):
    training_days: list[int]


@router.patch("/me/training-days")
def update_training_days(
    req: UpdateTrainingDaysRequest,
    user_id: str = Depends(get_current_user),
):
    """Update which specific days the user trains. Reshuffles the active program in-place."""
    # Validate
    days = sorted(set(req.training_days))
    if not all(1 <= d <= 7 for d in days):
        raise HTTPException(status_code=422, detail="Each day must be between 1 and 7")
    if not (3 <= len(days) <= 6):
        raise HTTPException(status_code=422, detail="Must select between 3 and 6 training days")

    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Update user record
    repo.update_user(user_id, {
        "training_days": days,
        "training_days_per_week": len(days),
    })

    # Reshuffle active program's rest days
    program = repo.get_active_program(user_id)
    if program:
        exercises = program.get("exercises_json", {})
        if exercises.get("weeks"):
            updated = _ensure_rest_days(exercises, len(days), days)
            repo.update_program(program["id"], {"exercises_json": updated})

    return {"status": "updated", "training_days": days}


class CustomizeProgramRequest(BaseModel):
    exercises_json: dict


@router.patch("/me/program/customize")
def customize_program(
    req: CustomizeProgramRequest,
    user_id: str = Depends(get_current_user),
):
    """Save user-customized rest day assignments for the active program."""
    user = repo.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    program = repo.get_active_program(user_id)
    if not program:
        raise HTTPException(status_code=404, detail="No active program found")

    exercises = req.exercises_json
    exercises["_customized"] = True
    repo.update_program(program["id"], {"exercises_json": exercises})

    return {"status": "updated"}


def _renew_program(user_id: str, user: dict, old_program: dict) -> dict:
    """Archive the completed program and generate a new one with progression."""
    # Build profile from user record
    profile = {
        "name": user.get("name", "Athlete"),
        "gender": user.get("gender"),
        "age": user.get("age"),
        "height_inches": user.get("height_inches"),
        "weight_lbs": user.get("weight_lbs"),
        "experience_level": user.get("experience_level"),
        "current_vertical_inches": user.get("current_vertical_inches"),
        "vertical_goal_inches": user.get("vertical_goal_inches"),
        "training_days_per_week": user.get("training_days_per_week", 4),
        "training_days": user.get("training_days"),
        "equipment": user.get("equipment", []),
        "workout_duration_minutes": user.get("workout_duration_minutes"),
        "sport": user.get("sport"),
        "motivation": user.get("motivation"),
        "training_duration": user.get("training_duration"),
        "position": user.get("position"),
        "competitive_level": user.get("competitive_level"),
        "goal_timeline": user.get("goal_timeline"),
        "barriers": user.get("barriers"),
        "training_environment": user.get("training_environment"),
        "focus_priority": user.get("focus_priority"),
        "plyo_experience": user.get("plyo_experience"),
        "past_programs": user.get("past_programs"),
        "sleep_hours": user.get("sleep_hours"),
        "sleep_quality": user.get("sleep_quality"),
        "nutrition": user.get("nutrition"),
        "coaching_style": user.get("coaching_style"),
        "preferred_training_time": user.get("preferred_training_time"),
        "recovery_habits": user.get("recovery_habits"),
    }

    # Generate new program with previous program context for progression
    program_data = generate_program(profile, previous_program=old_program)

    # Archive old program
    repo.deactivate_program(old_program["id"])

    # Create new program
    new_sequence = (old_program.get("sequence_number") or 1) + 1
    new_program = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "name": program_data.get("program_name", "Vertical Jump Program"),
        "total_weeks": 8,
        "current_week": 1,
        "exercises_json": {"weeks": program_data.get("weeks", {})},
        "reasoning": program_data.get("reasoning"),
        "created_by": "ai",
        "active": True,
        "sequence_number": new_sequence,
        "previous_program_id": old_program["id"],
    }
    repo.create_program(new_program)

    return repo.get_active_program(user_id)


def _upgrade_program_to_ai(user_id: str, user: dict, old_program: dict) -> dict:
    """Replace a premade/guest program with a personalized AI program upon Pro upgrade."""
    profile = {
        "name": user.get("name", "Athlete"),
        "gender": user.get("gender"),
        "age": user.get("age"),
        "height_inches": user.get("height_inches"),
        "weight_lbs": user.get("weight_lbs"),
        "experience_level": user.get("experience_level"),
        "current_vertical_inches": user.get("current_vertical_inches"),
        "vertical_goal_inches": user.get("vertical_goal_inches"),
        "training_days_per_week": user.get("training_days_per_week", 4),
        "training_days": user.get("training_days"),
        "equipment": user.get("equipment", []),
        "workout_duration_minutes": user.get("workout_duration_minutes"),
        "sport": user.get("sport"),
        "motivation": user.get("motivation"),
        "training_duration": user.get("training_duration"),
        "position": user.get("position"),
        "competitive_level": user.get("competitive_level"),
        "goal_timeline": user.get("goal_timeline"),
        "barriers": user.get("barriers"),
        "training_environment": user.get("training_environment"),
        "focus_priority": user.get("focus_priority"),
        "plyo_experience": user.get("plyo_experience"),
        "past_programs": user.get("past_programs"),
        "sleep_hours": user.get("sleep_hours"),
        "sleep_quality": user.get("sleep_quality"),
        "nutrition": user.get("nutrition"),
        "coaching_style": user.get("coaching_style"),
        "preferred_training_time": user.get("preferred_training_time"),
        "recovery_habits": user.get("recovery_habits"),
    }

    program_data = generate_program(profile)

    repo.deactivate_program(old_program["id"])

    new_program = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "name": program_data.get("program_name", "Vertical Jump Program"),
        "total_weeks": 8,
        "current_week": 1,
        "exercises_json": {"weeks": program_data.get("weeks", {})},
        "reasoning": program_data.get("reasoning"),
        "created_by": "ai",
        "active": True,
        "created_at": old_program.get("created_at"),  # preserve original start date
    }
    repo.create_program(new_program)

    return repo.get_active_program(user_id)
