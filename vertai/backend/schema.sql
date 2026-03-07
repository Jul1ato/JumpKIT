-- VertAI Database Schema for Supabase (PostgreSQL)

-- Enums
CREATE TYPE session_status AS ENUM ('processing', 'complete', 'failed');
CREATE TYPE program_creator AS ENUM ('ai', 'coach', 'user');
CREATE TYPE milestone_type AS ENUM ('pr', 'streak', 'form_grade');

-- Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    height_inches REAL,
    weight_lbs REAL,
    age INTEGER,
    experience_level TEXT CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
    injury_notes TEXT,
    vertical_goal_inches REAL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Jump Sessions
CREATE TABLE jump_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recorded_at TIMESTAMPTZ DEFAULT now(),
    video_url TEXT,
    status session_status DEFAULT 'processing'
);

-- Measurement Sets (one per session)
CREATE TABLE measurement_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID UNIQUE NOT NULL REFERENCES jump_sessions(id) ON DELETE CASCADE,
    knee_angle REAL,
    hip_angle REAL,
    ankle_angle REAL,
    trunk_lean REAL,
    shoulder_angle REAL,
    arm_swing_delta_ms REAL,
    ground_contact_ms REAL,
    force_multiplier REAL,
    vertical_inches REAL,
    confidence_scores JSONB DEFAULT '{}'
);

-- Coaching Outputs (one per session)
CREATE TABLE coaching_outputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID UNIQUE NOT NULL REFERENCES jump_sessions(id) ON DELETE CASCADE,
    form_grade TEXT NOT NULL,
    form_score REAL NOT NULL,
    analysis_json JSONB NOT NULL DEFAULT '[]',
    recommendations_json JSONB NOT NULL DEFAULT '[]',
    program_deltas_json JSONB,
    nudge_text TEXT,
    model_used TEXT,
    prompt_version TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Programs
CREATE TABLE programs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    total_weeks INTEGER NOT NULL DEFAULT 8,
    current_week INTEGER NOT NULL DEFAULT 1,
    exercises_json JSONB NOT NULL DEFAULT '{}',
    created_by program_creator DEFAULT 'ai',
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Workout Logs
CREATE TABLE workout_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    exercises_completed JSONB NOT NULL DEFAULT '[]',
    duration_min INTEGER,
    intensity_tag TEXT CHECK (intensity_tag IN ('low', 'moderate', 'high', 'max'))
);

-- Milestones
CREATE TABLE milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type milestone_type NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    achieved_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_jump_sessions_user ON jump_sessions(user_id);
CREATE INDEX idx_programs_user_active ON programs(user_id, active);
CREATE INDEX idx_workout_logs_user ON workout_logs(user_id);
CREATE INDEX idx_milestones_user ON milestones(user_id);
