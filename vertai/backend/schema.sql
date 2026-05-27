-- VertAI Database Schema for Supabase (PostgreSQL)

-- Enums
CREATE TYPE session_status AS ENUM ('processing', 'complete', 'failed');
CREATE TYPE program_creator AS ENUM ('ai', 'coach', 'user');
CREATE TYPE milestone_type AS ENUM ('pr', 'streak', 'form_grade');
CREATE TYPE subscription_status AS ENUM ('active', 'expired', 'cancelled', 'trial');

-- Users (linked to Supabase Auth)
CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    gender TEXT,
    height_inches REAL,
    weight_lbs REAL,
    age INTEGER,
    experience_level TEXT CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
    vertical_goal_inches REAL,
    current_vertical_inches REAL,
    training_days_per_week INTEGER DEFAULT 4,
    training_days INTEGER[] DEFAULT '{1,2,3,4,5}',
    sport TEXT,
    equipment JSONB DEFAULT '[]',
    workout_duration_minutes INTEGER,
    motivation TEXT,
    training_duration TEXT,
    position TEXT,
    competitive_level TEXT,
    goal_timeline TEXT,
    barriers JSONB,
    training_environment TEXT,
    focus_priority TEXT,
    commitment_level TEXT,
    plyo_experience TEXT,
    past_programs JSONB,
    sleep_hours REAL,
    sleep_quality TEXT,
    nutrition TEXT,
    coaching_style TEXT,
    preferred_training_time TEXT,
    recovery_habits JSONB,
    push_token TEXT,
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
    reasoning JSONB,
    created_by program_creator DEFAULT 'ai',
    active BOOLEAN DEFAULT true,
    sequence_number INTEGER NOT NULL DEFAULT 1,
    previous_program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Jump session → training program linkage (additive, for test-day flow).
-- NULL for casual/Coach-tab recordings; set when the jump was launched from a scheduled test day.
ALTER TABLE jump_sessions ADD COLUMN program_id UUID REFERENCES programs(id) ON DELETE SET NULL;
ALTER TABLE jump_sessions ADD COLUMN program_week INTEGER;
ALTER TABLE jump_sessions ADD COLUMN program_day TEXT;
ALTER TABLE jump_sessions ADD COLUMN purpose TEXT;  -- 'baseline' | 'mid_check' | 'final' | 'weekly_check'

-- Workout Logs
CREATE TABLE workout_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    exercises_completed JSONB NOT NULL DEFAULT '[]',
    duration_min INTEGER,
    intensity_tag TEXT CHECK (intensity_tag IN ('low', 'moderate', 'high', 'max')),
    logged_at TIMESTAMPTZ DEFAULT now()
);

-- Test-day linkage: points at the jump session recorded as part of this
-- workout log. NULL for normal training-day logs; set when the day's
-- `day_type === 'test'` and the athlete actually recorded a jump.
ALTER TABLE workout_logs ADD COLUMN test_jump_session_id UUID REFERENCES jump_sessions(id) ON DELETE SET NULL;

-- Milestones
CREATE TABLE milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type milestone_type NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    achieved_at TIMESTAMPTZ DEFAULT now()
);

-- Chat Messages
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Nudges (cached per user)
CREATE TABLE nudges (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Coaching tips (cached per user — daily AI tip shown on Coach tab)
CREATE TABLE coaching_tips (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Subscriptions (future payment support)
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
    product_id TEXT NOT NULL,
    original_transaction_id TEXT UNIQUE,
    status subscription_status NOT NULL DEFAULT 'trial',
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Program Generation Jobs (async polling)
CREATE TABLE program_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    profile_json JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    current_phase INTEGER NOT NULL DEFAULT 0,
    total_phases INTEGER NOT NULL DEFAULT 4,
    phase_message TEXT,
    program_id UUID REFERENCES programs(id) ON DELETE SET NULL,
    result_json JSONB,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Deletion Verification Codes
CREATE TABLE deletion_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_jump_sessions_user ON jump_sessions(user_id);
CREATE INDEX idx_programs_user_active ON programs(user_id, active);
CREATE INDEX idx_workout_logs_user ON workout_logs(user_id);
CREATE INDEX idx_workout_logs_date ON workout_logs(user_id, date);
CREATE INDEX idx_milestones_user ON milestones(user_id);
CREATE INDEX idx_chat_messages_user ON chat_messages(user_id);
CREATE INDEX idx_program_jobs_user ON program_jobs(user_id);
CREATE INDEX idx_deletion_codes_user ON deletion_codes(user_id);

-- Row Level Security (enabled but bypassed by service role key from backend).
-- See rls_policies.sql for the rationale behind which tables get which policies.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE jump_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE measurement_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE coaching_outputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE nudges ENABLE ROW LEVEL SECURITY;
ALTER TABLE coaching_tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE deletion_codes ENABLE ROW LEVEL SECURITY;

-- RLS policies: users can only access their own data.
-- INSERT/UPDATE/DELETE policies codify the "user can only write their own rows"
-- invariant at the DB layer, so RLS is a real second line of defense even if
-- the backend is bypassed by a future client-side write.

-- users (DELETE intentionally omitted — deletion goes through verified backend flow)
CREATE POLICY "Users can view own data" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own row" ON users FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own data" ON users FOR UPDATE USING (auth.uid() = id);

-- jump_sessions
CREATE POLICY "Users can view own sessions" ON jump_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own sessions" ON jump_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own sessions" ON jump_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own sessions" ON jump_sessions FOR DELETE USING (auth.uid() = user_id);

-- programs
CREATE POLICY "Users can view own programs" ON programs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own programs" ON programs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own programs" ON programs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own programs" ON programs FOR DELETE USING (auth.uid() = user_id);

-- workout_logs
CREATE POLICY "Users can view own workout_logs" ON workout_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own workout_logs" ON workout_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own workout_logs" ON workout_logs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own workout_logs" ON workout_logs FOR DELETE USING (auth.uid() = user_id);

-- milestones
CREATE POLICY "Users can view own milestones" ON milestones FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own milestones" ON milestones FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own milestones" ON milestones FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own milestones" ON milestones FOR DELETE USING (auth.uid() = user_id);

-- chat_messages
CREATE POLICY "Users can view own chat" ON chat_messages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own chat" ON chat_messages FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own chat" ON chat_messages FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own chat" ON chat_messages FOR DELETE USING (auth.uid() = user_id);

-- nudges
CREATE POLICY "Users can view own nudges" ON nudges FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own nudges" ON nudges FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own nudges" ON nudges FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own nudges" ON nudges FOR DELETE USING (auth.uid() = user_id);

-- subscriptions: SELECT only. Writes are RevenueCat-webhook → backend → service role.
-- Never let mobile self-grant a subscription; default-deny on writes is intentional.
CREATE POLICY "Users can view own subscriptions" ON subscriptions FOR SELECT USING (auth.uid() = user_id);

-- program_jobs: let user read their own job status (mobile polls via backend today,
-- but enables a future direct-poll path safely). Writes are service-role only.
CREATE POLICY "Users can view own program_jobs" ON program_jobs FOR SELECT USING (auth.uid() = user_id);

-- deletion_codes: NO policies. RLS enabled means default-deny. Service role
-- bypass keeps the backend flow working; the public anon key can no longer
-- read another user's deletion code.
