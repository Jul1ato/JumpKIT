from fastapi import APIRouter, BackgroundTasks, Depends
from pydantic import BaseModel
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
        "test_jump_session_id": workout.test_jump_session_id,
    })

    background_tasks.add_task(generate_nudge, user_id)

    return record


class BatchHistoryRequest(BaseModel):
    exercise_names: list[str]


@router.post("/batch-history")
def get_batch_history(
    body: BatchHistoryRequest,
    user_id: str = Depends(get_current_user),
):
    history = repo.get_exercise_history(user_id, body.exercise_names)
    return {"history": history}
