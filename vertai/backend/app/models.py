from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, date


# --- User ---
class User(BaseModel):
    id: str
    email: Optional[str] = ""
    name: str
    gender: Optional[str] = None
    height_inches: Optional[float] = None
    weight_lbs: Optional[float] = None
    age: Optional[int] = None
    experience_level: Optional[str] = None
    vertical_goal_inches: Optional[float] = None
    current_vertical_inches: Optional[float] = None
    training_days_per_week: Optional[int] = 4
    training_days: Optional[list[int]] = None
    sport: Optional[str] = None
    created_at: Optional[datetime] = None


# --- Measurements ---
class MeasurementSet(BaseModel):
    id: str
    session_id: str
    knee_angle: Optional[float] = None
    hip_angle: Optional[float] = None
    ankle_angle: Optional[float] = None
    trunk_lean: Optional[float] = None
    shoulder_angle: Optional[float] = None
    arm_swing_delta_ms: Optional[float] = None
    ground_contact_ms: Optional[float] = None
    force_multiplier: Optional[float] = None
    vertical_inches: Optional[float] = None
    confidence_scores: Optional[dict] = None
    annotated_frames: Optional[dict] = None


# --- Coaching ---
class AnalysisItem(BaseModel):
    category: str
    status: str  # optimal | needs_work | critical
    narrative: str
    current_value: float
    optimal_range: str
    estimated_gain_inches: float


class Recommendation(BaseModel):
    priority: int
    title: str
    description: str


class ProgramDelta(BaseModel):
    action: str  # modify | add | remove
    exercise_id: str
    new_sets: Optional[int] = None
    new_reps: Optional[int] = None
    rationale: Optional[str] = None


class CoachingOutput(BaseModel):
    id: str
    session_id: str
    form_grade: str
    form_score: float
    analysis: list[AnalysisItem]
    recommendations: list[Recommendation]
    program_deltas: Optional[list[ProgramDelta]] = None
    nudge_text: Optional[str] = None
    model_used: Optional[str] = None
    prompt_version: Optional[str] = None
    created_at: Optional[datetime] = None


# --- Session ---
class JumpSession(BaseModel):
    id: str
    user_id: str
    recorded_at: Optional[datetime] = None
    video_url: Optional[str] = None
    status: str  # processing | complete | failed
    # Optional linkage to a scheduled test day inside a training program.
    # NULL for casual/Coach-tab recordings.
    program_id: Optional[str] = None
    program_week: Optional[int] = None
    program_day: Optional[str] = None
    purpose: Optional[str] = None  # baseline | mid_check | final | weekly_check
    measurements: Optional[MeasurementSet] = None
    coaching: Optional[CoachingOutput] = None


# --- Program Reasoning ---
class ProgramReasoning(BaseModel):
    overview: str
    periodization: str
    exercise_selection: str
    injury_adaptation: Optional[str] = None
    progression: str


# --- Program ---
class Program(BaseModel):
    id: str
    user_id: str
    name: str
    total_weeks: int
    current_week: int
    exercises_json: dict
    reasoning: Optional[dict] = None
    created_by: str
    active: bool


# --- Workout Log ---
class WorkoutLogIn(BaseModel):
    program_id: Optional[str] = None
    date: date
    exercises_completed: list[dict]
    duration_min: Optional[int] = None
    intensity_tag: Optional[str] = None
    # Present only when this log wraps a scheduled test day — points at the
    # jump_sessions row the athlete recorded during the day.
    test_jump_session_id: Optional[str] = None


class WorkoutLog(WorkoutLogIn):
    id: str


# --- Milestone ---
class Milestone(BaseModel):
    id: str
    user_id: str
    type: str  # pr | streak | form_grade
    value: str
    description: Optional[str] = None
    achieved_at: Optional[datetime] = None


# --- Dashboard (assembled) ---
class DashboardData(BaseModel):
    user: User
    current_vertical_inches: float
    vertical_goal_inches: float
    streak_days: int
    form_grade: str
    form_score: float
    program_name: str
    program_week: int
    program_day: str
    nudge_text: str
    workouts_done_this_week: int
    workouts_planned_this_week: int
    sets_done_today: int
    sets_total_today: int
    week_calendar: list[dict]
    recent_activity: list[dict]


# --- Training Stats ---
class TrainingStats(BaseModel):
    total_workouts: int
    total_duration_min: int
    current_week_workouts: int
    weekly_goal: int
    current_streak_weeks: int
    weekly_history: list[dict]  # [{week_label, workouts, total_sets, total_duration_min}]


# --- Progress (assembled) ---
class ProgressData(BaseModel):
    personal_best: float
    starting_measurement: float
    total_gain: float
    jump_history: list[dict]
    milestones: list[Milestone]
    training_stats: TrainingStats


# --- Onboarding ---
# Length caps on free-text fields are the primary defense against LLM prompt-injection:
# every string below is later concatenated into a Claude/OpenAI system prompt in
# program_gen.py / chat.py. Caps are sized for legitimate input + a safety margin;
# anything over the cap is rejected at the API boundary with HTTP 422.
class OnboardingRequest(BaseModel):
    name: str = Field(default="Athlete", max_length=80)
    gender: Optional[str] = Field(default=None, max_length=32)
    age: int
    height_inches: float
    weight_lbs: float
    current_vertical_inches: Optional[float] = None
    vertical_goal_inches: Optional[float] = None
    experience_level: str = Field(max_length=32)  # beginner | intermediate | advanced
    training_days_per_week: int  # 3-6
    training_days: Optional[list[int]] = None
    equipment: list[str] = Field(default_factory=list, max_length=20)
    workout_duration_minutes: Optional[int] = None
    sport: str = Field(max_length=40)
    motivation: Optional[str] = Field(default=None, max_length=200)
    training_duration: Optional[str] = Field(default=None, max_length=80)
    position: Optional[str] = Field(default=None, max_length=60)
    competitive_level: Optional[str] = Field(default=None, max_length=60)
    goal_timeline: Optional[str] = Field(default=None, max_length=80)
    barriers: Optional[list[str]] = Field(default=None, max_length=20)
    training_environment: Optional[str] = Field(default=None, max_length=100)
    focus_priority: Optional[str] = Field(default=None, max_length=80)
    commitment_level: Optional[str] = Field(default=None, max_length=80)
    plyo_experience: Optional[str] = Field(default=None, max_length=32)
    past_programs: Optional[list[str]] = Field(default=None, max_length=10)
    sleep_hours: Optional[float] = Field(default=None, ge=0, le=24)
    sleep_quality: Optional[str] = Field(default=None, max_length=32)
    nutrition: Optional[str] = Field(default=None, max_length=32)
    coaching_style: Optional[str] = Field(default=None, max_length=32)
    preferred_training_time: Optional[str] = Field(default=None, max_length=32)
    recovery_habits: Optional[list[str]] = Field(default=None, max_length=10)


class OnboardingResponse(BaseModel):
    user_id: str
    program_id: str


# --- Upload response ---
class UploadResponse(BaseModel):
    session_id: str
    status: str


# --- Chat ---
# 4 KB cap on chat content limits prompt-injection payload size and accidental
# huge messages. History list is capped at 50 turns (the mobile client only sends
# the last 50 anyway — see services/storage.ts saveChatHistory).
class ChatMessage(BaseModel):
    role: str = Field(max_length=16)  # user | assistant
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=50)


class ChatResponse(BaseModel):
    reply: str
    model_used: str
