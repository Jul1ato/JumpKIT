import os
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.routers import users, sessions, programs, workouts, chat, subscriptions
from app.config import UPLOAD_DIR

app = FastAPI(
    title="JumpKit API",
    description="Backend API for JumpKit vertical jump training app",
    version="0.1.0",
)

# Mobile-only API: no legitimate browser origin today.
# Explicit allow-list (empty) blocks cross-origin browser calls while leaving
# native mobile clients (which don't enforce CORS) fully functional.
_cors_origins_env = os.environ.get("CORS_ALLOWED_ORIGINS", "").strip()
_cors_origins = [o.strip() for o in _cors_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(users.router)
app.include_router(sessions.router)
app.include_router(programs.router)
app.include_router(workouts.router)
app.include_router(chat.router)
app.include_router(subscriptions.router)


@app.on_event("startup")
def startup():
    os.makedirs(UPLOAD_DIR, exist_ok=True)


@app.get("/")
def root():
    return {"app": "JumpKit", "version": "0.1.0", "status": "running"}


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
