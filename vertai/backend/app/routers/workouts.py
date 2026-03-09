from fastapi import APIRouter
from app.models import WorkoutLogIn
from app import store
import uuid
from datetime import datetime

router = APIRouter(prefix="/workouts", tags=["workouts"])


@router.post("/log")
def log_workout(workout: WorkoutLogIn):
    workout_id = str(uuid.uuid4())
    record = {
        "id": workout_id,
        "status": "logged",
        "logged_at": datetime.now().isoformat(),
        **workout.model_dump(mode="json"),
    }

    logs = store.WORKOUT_LOGS.setdefault(workout.user_id, [])
    logs.append(record)

    return record
