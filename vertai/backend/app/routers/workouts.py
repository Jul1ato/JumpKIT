from fastapi import APIRouter, BackgroundTasks, Depends
from app.models import WorkoutLogIn
from app.auth import get_current_user
from app import repository as repo
from app.chat import generate_nudge

router = APIRouter(prefix="/workouts", tags=["workouts"])


@router.post("/log")
def log_workout(
    workout: WorkoutLogIn,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
):
    record = repo.create_workout_log({
        "user_id": user_id,
        "program_id": workout.program_id,
        "date": workout.date,
        "exercises_completed": workout.exercises_completed,
        "duration_min": workout.duration_min,
        "intensity_tag": workout.intensity_tag,
    })

    background_tasks.add_task(generate_nudge, user_id)

    return record
