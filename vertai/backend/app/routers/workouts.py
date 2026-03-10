from fastapi import APIRouter, BackgroundTasks
from app.models import WorkoutLogIn
from app import store
from app.chat import generate_nudge
import uuid
from datetime import datetime

router = APIRouter(prefix="/workouts", tags=["workouts"])


@router.post("/log")
def log_workout(workout: WorkoutLogIn, background_tasks: BackgroundTasks):
    workout_id = str(uuid.uuid4())
    record = {
        "id": workout_id,
        "status": "logged",
        "logged_at": datetime.now().isoformat(),
        **workout.model_dump(mode="json"),
    }

    logs = store.WORKOUT_LOGS.setdefault(workout.user_id, [])
    logs.append(record)

    # Generate a fresh AI nudge in the background (doesn't block the response)
    background_tasks.add_task(generate_nudge, workout.user_id)

    return record
