/**
 * JumpKit API client — talks to the FastAPI backend.
 *
 * All requests include the Supabase JWT for authentication.
 * User identity comes from the JWT — no user_id in URLs or payloads.
 */

import Constants from "expo-constants";
import { supabase } from "./supabase";

// All builds (including dev/simulator) talk to the deployed Railway backend by
// default, so behavior matches production and no local server is required.
//
// To iterate against a local backend instead, flip USE_LOCAL_BACKEND to true:
// dev builds will then auto-detect the Metro LAN IP and hit http://<host>:8000.
const USE_LOCAL_BACKEND = false;

const PROD_API_BASE =
  Constants.expoConfig?.extra?.apiBaseUrl ?? "https://api.vertaiapp.com";

const DEV_API_BASE = (() => {
  const hostUri = Constants.expoConfig?.hostUri; // e.g. "172.20.10.4:8081"
  const host = hostUri?.split(":")[0] ?? "localhost";
  return `http://${host}:8000`;
})();

const API_BASE = __DEV__ && USE_LOCAL_BACKEND ? DEV_API_BASE : PROD_API_BASE;

const DEFAULT_TIMEOUT_MS = 10_000; // 10 seconds

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Auth helper ----------

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function authHeadersMultipart(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ---------- Types matching backend models ----------

// Program types (from LLM-generated program)
export interface ProgramExercise {
  id: string;
  name: string;
  sets: number;
  reps: number | string;
  rest_s?: number;
  load_pct?: number;
  notes?: string;
  instructions?: string;
  muscle_groups?: string[];
}

export interface TrainingBlock {
  name: string;
  exercises: ProgramExercise[];
}

/**
 * Test-jump metadata for scheduled test days inside a program.
 * See plan "inherited-purring-brooks.md" §1 — added by program_gen.py so the
 * LLM can place test days and the mobile client can render a distinct UX.
 */
export interface TestJumpMeta {
  purpose: "baseline" | "mid_check" | "final" | "weekly_check";
  /** true = jump-only day (blocks is empty). false = jump + reduced lifts. */
  replace_workout: boolean;
  /** Short human-readable rationale from the LLM, shown on the hero card. */
  notes?: string;
}

export interface TrainingDay {
  name: string;
  warmup: ProgramExercise[];
  blocks: TrainingBlock[];
  /** Kind of day. Defaults to "training" when absent. */
  day_type?: "training" | "rest" | "test";
  /** Present only when day_type === "test". */
  test_jump?: TestJumpMeta;
}

export interface ProgramReasoning {
  overview: string;
  periodization: string;
  exercise_selection: string;
  injury_adaptation?: string | null;
  progression: string;
}

export interface Program {
  id: string;
  user_id: string;
  name: string;
  total_weeks: number;
  current_week: number;
  exercises_json: {
    weeks: Record<string, { days: Record<string, TrainingDay> }>;
  };
  reasoning?: ProgramReasoning | null;
  created_by: string;
  active: boolean;
  created_at?: string;
}

// Dashboard types
export interface DashboardUser {
  id: string;
  email: string;
  name: string;
  height_inches?: number | null;
  weight_lbs?: number | null;
  age?: number | null;
  experience_level?: string | null;
  vertical_goal_inches?: number | null;
}

export interface DashboardData {
  user: DashboardUser;
  current_vertical_inches: number;
  vertical_goal_inches: number;
  streak_days: number;
  form_grade: string;
  form_score: number;
  program_name: string;
  program_week: number;
  program_day: string;
  nudge_text: string;
  workouts_done_this_week: number;
  workouts_planned_this_week: number;
  sets_done_today: number;
  sets_total_today: number;
  week_calendar: { label: string; date: number; status: string }[];
  recent_activity: { type: string; title: string; subtitle: string; time: string }[];
}

// Progress types
export interface ProgressMilestone {
  id: string;
  user_id: string;
  type: string;
  value: string;
  description?: string | null;
  achieved_at?: string | null;
}

export interface TrainingStats {
  total_workouts: number;
  total_duration_min: number;
  current_week_workouts: number;
  weekly_goal: number;
  current_streak_weeks: number;
  weekly_history: { week_label: string; workouts: number; total_sets: number; total_duration_min: number }[];
}

export interface ProgressData {
  personal_best: number;
  starting_measurement: number;
  total_gain: number;
  jump_history: { week: number; vertical_inches: number; form_grade: string; date: string }[];
  milestones: ProgressMilestone[];
  training_stats: TrainingStats;
}

export interface MeasurementSet {
  id: string;
  session_id: string;
  knee_angle: number | null;
  hip_angle: number | null;
  ankle_angle: number | null;
  trunk_lean: number | null;
  shoulder_angle: number | null;
  arm_swing_delta_ms: number | null;
  ground_contact_ms: number | null;
  force_multiplier: number | null;
  vertical_inches: number | null;
  confidence_scores: Record<string, number> | null;
  annotated_frames?: {
    takeoff?: string;
    peak?: string;
    landing?: string;
  } | null;
}

export interface AnalysisItem {
  category: string;
  status: "optimal" | "needs_work" | "critical";
  narrative: string;
  current_value: number;
  optimal_range: string;
  estimated_gain_inches: number;
}

export interface Recommendation {
  priority: number;
  title: string;
  description: string;
}

export interface ProgramDelta {
  action: "modify" | "add" | "remove";
  exercise_id: string;
  new_sets?: number;
  new_reps?: number;
  rationale?: string;
}

export interface CoachingOutput {
  id: string;
  session_id: string;
  form_grade: string;
  form_score: number;
  analysis: AnalysisItem[];
  recommendations: Recommendation[];
  program_deltas?: ProgramDelta[] | null;
  nudge_text?: string | null;
  model_used?: string;
  prompt_version?: string;
  created_at?: string;
}

export interface JumpSession {
  id: string;
  user_id: string;
  recorded_at: string;
  video_url: string;
  status: "processing" | "complete" | "failed";
  // Optional test-day linkage — set when the jump came from a scheduled training day.
  program_id?: string | null;
  program_week?: number | null;
  program_day?: string | null;
  purpose?: TestJumpMeta["purpose"] | null;
  measurements?: MeasurementSet | null;
  coaching?: CoachingOutput | null;
}

// Chat types
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  reply: string;
  model_used: string;
}

// ---------- API calls ----------

/** Check if the authenticated user has completed onboarding (has a user row in DB). */
export async function checkUserExists(): Promise<{
  exists: boolean;
  user_id: string;
  program_id: string | null;
}> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/check`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Check user failed (${res.status})`);
  }
  return res.json();
}

/** Onboard a new user — creates profile + generates 8-week program. */
export async function onboardUser(
  payload: import("./types").AthleteProfile,
): Promise<{ user_id: string; program_id: string }> {
  const res = await fetchWithTimeout(`${API_BASE}/users/onboard`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  }, 120_000);
  if (!res.ok) {
    const text = await res.text();
    // FastAPI returns JSON {"detail": "..."} — extract the detail
    let detail = text;
    try {
      const json = JSON.parse(text);
      if (json.detail) detail = json.detail;
    } catch {}
    throw new Error(`Onboarding failed (${res.status}): ${detail}`);
  }
  return res.json();
}

/**
 * Context passed when a jump is recorded as part of a scheduled training day.
 * Absent for casual Coach-tab recordings — the backend treats those as unchanged.
 */
export interface WorkoutContext {
  program_id: string;
  week: number;
  day: string;
  purpose: TestJumpMeta["purpose"];
}

/** Upload a jump video. Returns session_id + status. */
export async function uploadVideo(
  videoUri: string,
  context?: WorkoutContext,
): Promise<{ session_id: string; status: string }> {
  const formData = new FormData();

  formData.append("file", {
    uri: videoUri,
    name: "jump.mp4",
    type: "video/mp4",
  } as any);

  // Forward test-day linkage as multipart form fields when present — the
  // backend /sessions/upload handler expects these as Form() params.
  if (context) {
    formData.append("program_id", context.program_id);
    formData.append("program_week", String(context.week));
    formData.append("program_day", context.day);
    formData.append("purpose", context.purpose);
  }

  const res = await fetchWithTimeout(`${API_BASE}/sessions/upload`, {
    method: "POST",
    headers: await authHeadersMultipart(),
    body: formData,
  }, 60_000);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed (${res.status}): ${text}`);
  }

  return res.json();
}


/** Fetch the user's most recent completed session (with measurements + coaching). */
export async function fetchLatestSession(): Promise<JumpSession | null> {
  const res = await fetchWithTimeout(`${API_BASE}/sessions/latest`, {
    headers: await authHeaders(),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Failed to fetch latest session (${res.status})`);
  return res.json();
}


/** Fetch a session by ID (includes measurements + coaching when ready). */
export async function getSession(sessionId: string): Promise<JumpSession> {
  const res = await fetchWithTimeout(`${API_BASE}/sessions/${sessionId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch session (${res.status})`);
  }
  return res.json();
}

/**
 * Poll a session until it leaves "processing" state.
 * Returns the completed session, or throws after maxAttempts.
 */
export async function pollSession(
  sessionId: string,
  intervalMs = 2000,
  maxAttempts = 60,
): Promise<JumpSession> {
  for (let i = 0; i < maxAttempts; i++) {
    const session = await getSession(sessionId);
    if (session.status !== "processing") {
      return session;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error("Session processing timed out");
}

/** Fetch the user's generated training program. */
export async function fetchProgram(): Promise<Program> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/program`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch program (${res.status})`);
  }
  return res.json();
}

/** Fetch assembled dashboard data for the authenticated user. */
export async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/dashboard`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch dashboard (${res.status})`);
  }
  return res.json();
}

/** Fetch progress stats for the authenticated user. */
export async function fetchProgress(): Promise<ProgressData> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/progress`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch progress (${res.status})`);
  }
  return res.json();
}

/** Log a completed workout session. */
export async function logWorkout(payload: {
  program_id?: string;
  date: string;
  exercises_completed: {
    id: string;
    name: string;
    sets_done: number;
    sets_total: number;
    sets?: { weight: number | null; reps: number | null; completed: boolean }[];
  }[];
  duration_min?: number;
  /** Present only on completed test days — the jump session the athlete recorded. */
  test_jump_session_id?: string;
}): Promise<{ id: string; status: string }> {
  const res = await fetchWithTimeout(`${API_BASE}/workouts/log`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to log workout (${res.status}): ${text}`);
  }
  return res.json();
}

/** Send a message to the AI coach and get a contextual reply. */
export async function sendChatMessage(
  message: string,
  history: ChatMessage[],
): Promise<ChatResponse> {
  const res = await fetchWithTimeout(`${API_BASE}/chat/message`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ message, history }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 429) {
      throw new Error("RATE_LIMIT");
    }
    throw new Error(`Chat failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Fetch chat history from the server. */
export async function fetchChatHistory(): Promise<{
  messages: { role: string; content: string; created_at: string }[];
}> {
  const res = await fetchWithTimeout(`${API_BASE}/chat/history`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch chat history (${res.status})`);
  }
  return res.json();
}

// ── Coaching Tip ────────────────────────────────────────────────────

export interface CoachingTip {
  tip: string;
  generated_at: string;
}

export async function fetchCoachingTip(): Promise<CoachingTip> {
  const res = await fetchWithTimeout(`${API_BASE}/chat/tip`, {
    headers: await authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Tip fetch failed (${res.status})`);
  }
  return res.json();
}

// ── Async Program Generation (Polling) ──────────────────────────────

export interface ProgramJob {
  job_id: string;
  status: "pending" | "generating" | "complete" | "failed";
  current_phase: number;
  total_phases: number;
  phase_message: string | null;
  program_id: string | null;
  error_message: string | null;
  program?: Program;
}

/** Start async program generation (authenticated user). */
export async function startProgramGeneration(
  payload: import("./types").AthleteProfile,
): Promise<{ job_id: string }> {
  const res = await fetchWithTimeout(`${API_BASE}/programs/start-generation`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Start generation failed (${res.status}): ${text}`);
  }
  return res.json();
}


/** Get the status of a program generation job. */
export async function getProgramJobStatus(jobId: string): Promise<ProgramJob> {
  const res = await fetchWithTimeout(`${API_BASE}/programs/jobs/${jobId}`, {
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Job status check failed (${res.status})`);
  }
  return res.json();
}

/**
 * Poll a program generation job until it completes or fails.
 * Calls onProgress on each poll with the current job status.
 */
export async function pollProgramJob(
  jobId: string,
  onProgress?: (job: ProgramJob) => void,
  intervalMs = 2000,
  maxAttempts = 180,
): Promise<ProgramJob> {
  // Tolerate transient network errors (common on mobile) so a single dropped
  // status check doesn't surface as a spurious failure. Only give up after
  // several consecutive errors.
  let consecutiveErrors = 0;
  const maxConsecutiveErrors = 5;

  for (let i = 0; i < maxAttempts; i++) {
    try {
      const job = await getProgramJobStatus(jobId);
      consecutiveErrors = 0;
      onProgress?.(job);

      if (job.status === "complete" || job.status === "failed") {
        return job;
      }
    } catch (err) {
      consecutiveErrors += 1;
      if (consecutiveErrors >= maxConsecutiveErrors) {
        throw new Error(
          "Lost connection to the server while building your program. Check your internet and try again.",
        );
      }
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(
    "Your program is taking longer than expected. Please try again.",
  );
}


/** Update which specific days the user trains. Reshuffles program rest days. */
export async function updateTrainingDays(
  days: number[],
): Promise<{ status: string; training_days: number[] }> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/training-days`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify({ training_days: days }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Update training days failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Save customized program rest days. */
export async function customizeProgram(
  exercisesJson: Program['exercises_json'],
): Promise<{ status: string }> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/program/customize`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify({ exercises_json: exercisesJson }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Customize program failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Fetch previous performance data for a batch of exercises. */
export async function fetchBatchHistory(
  exerciseNames: string[],
): Promise<Record<string, { date: string; sets: { weight: number | null; reps: number | null; completed: boolean }[]; sets_done: number; sets_total: number }>> {
  const res = await fetchWithTimeout(`${API_BASE}/workouts/batch-history`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ exercise_names: exerciseNames }),
  });
  if (!res.ok) throw new Error(`Batch history failed (${res.status})`);
  const data = await res.json();
  return data.history;
}

/** Generate instructions and notes for a swapped exercise. */
export async function fetchExerciseInfo(
  exerciseName: string,
): Promise<{ instructions: string; notes: string }> {
  const res = await fetchWithTimeout(`${API_BASE}/programs/exercises/info`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ exercise_name: exerciseName }),
  });
  if (!res.ok) {
    throw new Error(`Exercise info failed (${res.status})`);
  }
  return res.json();
}

/** Get subscription status for the authenticated user. */
export async function getSubscriptionStatus(): Promise<{
  is_pro: boolean;
  status: string;
  product_id?: string;
  expires_at?: string;
}> {
  const res = await fetchWithTimeout(`${API_BASE}/subscriptions/status`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(`Subscription check failed (${res.status})`);
  return res.json();
}


/** Request a 6-digit deletion verification code to be sent to the user's email. */
export async function requestDeletionCode(): Promise<{ message: string; expires_in_seconds: number }> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/request-deletion-code`, {
    method: "POST",
    headers: await authHeaders(),
  });
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try { const json = JSON.parse(text); if (json.detail) detail = json.detail; } catch {}
    throw new Error(detail);
  }
  return res.json();
}

/** Save or clear the user's Expo push notification token on the backend. */
export async function registerPushToken(token: string | null): Promise<void> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/push-token`, {
    method: "PATCH",
    headers: await authHeaders(),
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Push token registration failed (${res.status}): ${text}`);
  }
}


/** Export all user data as JSON (GDPR data portability). */
export async function exportUserData(): Promise<Record<string, unknown>> {
  const res = await fetchWithTimeout(`${API_BASE}/users/me/data-export`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Failed to export data");
  return res.json();
}


/** Delete the authenticated user's account after verifying the email code. */
export async function deleteAccount(verificationCode: string): Promise<{ status: string; user_id: string }> {
  const res = await fetchWithTimeout(
    `${API_BASE}/users/me?verification_code=${encodeURIComponent(verificationCode)}`,
    {
      method: "DELETE",
      headers: await authHeaders(),
    },
  );
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try { const json = JSON.parse(text); if (json.detail) detail = json.detail; } catch {}
    throw new Error(detail);
  }
  return res.json();
}
