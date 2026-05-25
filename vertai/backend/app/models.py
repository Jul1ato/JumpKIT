from pydantic import BaseModel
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
    injury_notes: Optional[str] = None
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
class OnboardingRequest(BaseModel):
    name: str = "Athlete"
    gender: Optional[str] = None
    age: int
    height_inches: float
    weight_lbs: float
    current_vertical_inches: Optional[float] = None
    vertical_goal_inches: Optional[float] = None
    experience_level: str  # beginner | intermediate | advanced
    training_days_per_week: int  # 3-6
    training_days: Optional[list[int]] = None
    equipment: list[str]
    workout_duration_minutes: Optional[int] = None
    injury_notes: Optional[str] = None
    sport: str
    motivation: Optional[str] = None
    training_duration: Optional[str] = None
    position: Optional[str] = None
    competitive_level: Optional[str] = None
    goal_timeline: Optional[str] = None
    barriers: Optional[list[str]] = None
    training_environment: Optional[str] = None
    focus_priority: Optional[str] = None
    commitment_level: Optional[str] = None


class OnboardingResponse(BaseModel):
    user_id: str
    program_id: str


# --- Upload response ---
class UploadResponse(BaseModel):
    session_id: str
    status: str


# --- Chat ---
class ChatMessage(BaseModel):
    role: str  # user | assistant
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []


class ChatResponse(BaseModel):
    reply: str
    model_used: str
