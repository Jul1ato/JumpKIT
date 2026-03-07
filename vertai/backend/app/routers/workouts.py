from fastapi import APIRouter
from app.models import WorkoutLogIn
import uuid

router = APIRouter(prefix="/workouts", tags=["workouts"])


@router.post("/log")
def log_workout(workout: WorkoutLogIn):
    return {
        "id": str(uuid.uuid4()),
        "status": "logged",
        **workout.model_dump(mode="json"),
    }
