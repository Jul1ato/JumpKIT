import os
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.routers import users, sessions, programs, workouts, chat, support, subscriptions
from app.config import UPLOAD_DIR

app = FastAPI(
    title="VertAI API",
    description="Backend API for VertAI vertical jump training app",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(sessions.router)
app.include_router(programs.router)
app.include_router(workouts.router)
app.include_router(chat.router)
app.include_router(support.router)
app.include_router(subscriptions.router)


@app.on_event("startup")
def startup():
    os.makedirs(UPLOAD_DIR, exist_ok=True)


@app.get("/")
def root():
    return {"app": "VertAI", "version": "0.1.0", "status": "running"}


@app.post("/internal/send-workout-reminders")
def trigger_workout_reminders(x_cron_secret: str = Header(default="")):
    """Cron-triggered endpoint to send workout reminder push notifications.

    Protect with CRON_SECRET env var. Call daily at a fixed time (e.g. 08:00 UTC).
    """
    from app.job_runner import send_workout_reminders
    expected = os.environ.get("CRON_SECRET", "")
    if expected and x_cron_secret != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")
    result = send_workout_reminders()
    return result
