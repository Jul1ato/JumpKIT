/**
 * VertAI API client — talks to the FastAPI backend.
 *
 * In development, the backend runs on your machine's LAN IP so Expo Go
 * on a physical device can reach it.  Update API_BASE as needed.
 */

// Change this to your machine's LAN IP when testing on a physical device.
// For simulators: "http://localhost:8000" usually works.
const API_BASE = "http://localhost:8000";

// ---------- Types matching backend models ----------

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
  measurements?: MeasurementSet | null;
  coaching?: CoachingOutput | null;
}

// ---------- API calls ----------

/** Onboard a new user — creates profile + generates 8-week program. */
export async function onboardUser(
  payload: import("./types").AthleteProfile,
): Promise<{ user_id: string; program_id: string }> {
  const res = await fetch(`${API_BASE}/users/onboard`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Onboarding failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Upload a jump video. Returns session_id + status. */
export async function uploadVideo(
  videoUri: string,
  userId: string,
): Promise<{ session_id: string; status: string }> {
  const formData = new FormData();

  // React Native FormData accepts this shape for file uploads
  formData.append("file", {
    uri: videoUri,
    name: "jump.mp4",
    type: "video/mp4",
  } as any);
  formData.append("user_id", userId);

  const res = await fetch(`${API_BASE}/sessions/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upload failed (${res.status}): ${text}`);
  }

  return res.json();
}

/** Fetch a session by ID (includes measurements + coaching when ready). */
export async function getSession(sessionId: string): Promise<JumpSession> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}`);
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
