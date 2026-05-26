import AsyncStorage from "@react-native-async-storage/async-storage";
import { secureGet, secureSet, secureRemove } from "./secureStorage";
import type { AthleteProfile } from "./types";
import type { Program } from "./api";

const ONBOARDING_KEY = "@jumpkit/onboarding_complete";
const PROFILE_KEY = "@jumpkit/user_profile";
const USER_ID_KEY = "@jumpkit/user_id";
const PROGRAM_ID_KEY = "@jumpkit/program_id";
const PROGRAM_DATA_KEY = "@jumpkit/program_data";
const WORKOUT_LOGS_KEY = "@jumpkit/workout_logs";
const CHAT_HISTORY_KEY = "@jumpkit/chat_history";
const SELECTED_WEEK_KEY = "@jumpkit/selected_week";
const SELECTED_DAY_KEY = "@jumpkit/selected_day";
const EXERCISE_HISTORY_KEY = "@jumpkit/exercise_history";
const PENDING_JOB_KEY = "@jumpkit/pending_job_id";

export async function isOnboardingComplete(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_KEY);
  return value === "true";
}

export async function setOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, "true");
}

export async function saveProfile(profile: AthleteProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export async function getProfile(): Promise<AthleteProfile | null> {
  const raw = await AsyncStorage.getItem(PROFILE_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function saveUserId(id: string): Promise<void> {
  await secureSet(USER_ID_KEY, id);
}

export async function getUserId(): Promise<string | null> {
  return secureGet(USER_ID_KEY);
}

export async function saveProgramId(id: string): Promise<void> {
  await AsyncStorage.setItem(PROGRAM_ID_KEY, id);
}

export async function getProgramId(): Promise<string | null> {
  return AsyncStorage.getItem(PROGRAM_ID_KEY);
}

export async function saveProgramData(program: Program): Promise<void> {
  await AsyncStorage.setItem(PROGRAM_DATA_KEY, JSON.stringify(program));
}

export async function getProgramData(): Promise<Program | null> {
  const raw = await AsyncStorage.getItem(PROGRAM_DATA_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function saveWorkoutLog(log: Record<string, unknown>, synced = false): Promise<void> {
  const existing = await getWorkoutLogs();
  existing.push({ ...log, _synced: synced });
  await AsyncStorage.setItem(WORKOUT_LOGS_KEY, JSON.stringify(existing));
}

export async function getWorkoutLogs(): Promise<Record<string, unknown>[]> {
  const raw = await AsyncStorage.getItem(WORKOUT_LOGS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function getUnsyncedWorkoutLogs(): Promise<Record<string, unknown>[]> {
  const logs = await getWorkoutLogs();
  return logs.filter((l) => !l._synced);
}

export async function markWorkoutLogsSynced(): Promise<void> {
  const logs = await getWorkoutLogs();
  const updated = logs.map((l) => ({ ...l, _synced: true }));
  await AsyncStorage.setItem(WORKOUT_LOGS_KEY, JSON.stringify(updated));
}

export async function saveChatHistory(
  messages: { role: string; content: string }[],
): Promise<void> {
  const trimmed = messages.slice(-50);
  await AsyncStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(trimmed));
}

export async function getChatHistory(): Promise<
  { role: string; content: string }[]
> {
  const raw = await AsyncStorage.getItem(CHAT_HISTORY_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function clearChatHistory(): Promise<void> {
  await AsyncStorage.removeItem(CHAT_HISTORY_KEY);
}

export async function saveSelectedWeek(week: number): Promise<void> {
  await AsyncStorage.setItem(SELECTED_WEEK_KEY, String(week));
}

export async function getSelectedWeek(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(SELECTED_WEEK_KEY);
  return raw ? Number(raw) : null;
}

export async function saveSelectedDay(day: string): Promise<void> {
  await AsyncStorage.setItem(SELECTED_DAY_KEY, day);
}

export async function getSelectedDay(): Promise<string | null> {
  return AsyncStorage.getItem(SELECTED_DAY_KEY);
}

export async function saveExerciseHistory(
  history: Record<string, { date: string; sets: { weight: number | null; reps: number | null; completed: boolean }[] }>,
): Promise<void> {
  // Merge with existing history (keep most recent per exercise)
  const existing = await getExerciseHistory();
  const merged = { ...existing, ...history };
  await AsyncStorage.setItem(EXERCISE_HISTORY_KEY, JSON.stringify(merged));
}

export async function getExerciseHistory(): Promise<
  Record<string, { date: string; sets: { weight: number | null; reps: number | null; completed: boolean }[] }>
> {
  const raw = await AsyncStorage.getItem(EXERCISE_HISTORY_KEY);
  return raw ? JSON.parse(raw) : {};
}


export async function savePendingJobId(jobId: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_JOB_KEY, jobId);
}

export async function getPendingJobId(): Promise<string | null> {
  return AsyncStorage.getItem(PENDING_JOB_KEY);
}

export async function clearPendingJobId(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_JOB_KEY);
}


// ── Onboarding Draft (resume on reopen) ───────────────────────────────

const ONBOARDING_DRAFT_KEY = "@jumpkit/onboarding_draft";

export async function saveOnboardingDraft(draft: Record<string, unknown>): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
}

export async function getOnboardingDraft(): Promise<Record<string, unknown> | null> {
  const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearOnboardingDraft(): Promise<void> {
  await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
}


// ── Progress Section Preferences ──────────────────────────────────────

const PROGRESS_SECTIONS_KEY = "@jumpkit/progress_sections";

export type BenchmarkSection = {
  id: string;
  label: string;
  visible: boolean;
  order: number;
  proOnly?: boolean;
};

export async function saveProgressSections(sections: BenchmarkSection[]): Promise<void> {
  await AsyncStorage.setItem(PROGRESS_SECTIONS_KEY, JSON.stringify(sections));
}

export async function getProgressSections(): Promise<BenchmarkSection[] | null> {
  const raw = await AsyncStorage.getItem(PROGRESS_SECTIONS_KEY);
  return raw ? JSON.parse(raw) : null;
}


// ── Jumps Cache (for All Activity screen) ─────────────────────────────

const JUMPS_CACHE_KEY = "@jumpkit/jumps_cache";

export type CachedJump = {
  date: string;
  vertical_inches: number;
  form_grade: string;
};

export async function getCachedJumps(): Promise<CachedJump[] | null> {
  try {
    const raw = await AsyncStorage.getItem(JUMPS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function setCachedJumps(jumps: CachedJump[]): Promise<void> {
  await AsyncStorage.setItem(JUMPS_CACHE_KEY, JSON.stringify(jumps));
}


// ── Push Notification Token ────────────────────────────────────────────

const PUSH_TOKEN_KEY = "@jumpkit/push_token";

export async function savePushToken(token: string): Promise<void> {
  await secureSet(PUSH_TOKEN_KEY, token);
}

export async function getPushToken(): Promise<string | null> {
  return secureGet(PUSH_TOKEN_KEY);
}

export async function clearPushToken(): Promise<void> {
  await secureRemove(PUSH_TOKEN_KEY);
}


/**
 * Wipe all locally persisted user data (AsyncStorage + SecureStore-backed entries).
 * Use on sign-out, account deletion, and onboarding reset — `AsyncStorage.clear()`
 * alone leaves the Supabase session, user id, and push token in the Keychain.
 *
 * Note: the Supabase session is keyed by the SDK internally
 * (e.g. `sb-<project-ref>-auth-token`); `supabase.auth.signOut()` is the
 * authoritative way to clear it. Call this *after* signOut for sign-out flows.
 */
export async function clearAllLocalData(): Promise<void> {
  await Promise.all([
    AsyncStorage.clear(),
    secureRemove(USER_ID_KEY),
    secureRemove(PUSH_TOKEN_KEY),
  ]);
}
