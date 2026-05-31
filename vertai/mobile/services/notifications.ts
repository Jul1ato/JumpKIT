/**
 * Local notification scheduling for JumpKit.
 *
 * All notifications scheduled here are on-device — no server required.
 * Server-pushed notifications (e.g. program-ready) are sent from the backend
 * via the Expo Push API directly to the user's stored push_token.
 *
 * Identifiers are stable so re-scheduling replaces prior instances rather than
 * stacking duplicates.
 */

import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AthleteProfile } from "./types";

const DAILY_WORKOUT_PREFIX = "jk-workout-";       // jk-workout-1 .. jk-workout-7
const STREAK_SAVE_PREFIX = "jk-streak-save-";     // jk-streak-save-1 .. jk-streak-save-7
const INACTIVITY_ID = "jk-inactivity";

const LAST_SESSION_DATE_KEY = "@jumpkit/last_session_date";

/** Map onboarding preferred-training-time labels to a local hour-of-day. */
function preferredHour(time: string | null | undefined): number {
  switch ((time || "").toLowerCase().replace(/\s+/g, "_")) {
    case "early_morning":
    case "morning":
      return 6;
    case "midday":
    case "noon":
      return 12;
    case "afternoon":
      return 16;
    case "evening":
    case "night":
      return 18;
    default:
      return 8;
  }
}

/**
 * Convert ISO weekday (1=Mon..7=Sun) to the expo-notifications WEEKLY trigger
 * convention which follows Apple's `DateComponents.weekday` (1=Sun..7=Sat).
 */
function isoToExpoWeekday(iso: number): number {
  return iso === 7 ? 1 : iso + 1;
}

function sportLabel(sport: string | undefined): string {
  if (!sport) return "training";
  const trimmed = sport.trim();
  if (!trimmed) return "training";
  // Lowercase common values, leave others as-is (already title-cased from onboarding).
  return trimmed.toLowerCase() === "general fitness" ? "training" : trimmed;
}

async function permissionGranted(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
}

async function cancelAllScheduled(): Promise<void> {
  await Promise.all(
    [1, 2, 3, 4, 5, 6, 7].flatMap((d) => [
      Notifications.cancelScheduledNotificationAsync(`${DAILY_WORKOUT_PREFIX}${d}`).catch(() => {}),
      Notifications.cancelScheduledNotificationAsync(`${STREAK_SAVE_PREFIX}${d}`).catch(() => {}),
    ]),
  );
  await Notifications.cancelScheduledNotificationAsync(INACTIVITY_ID).catch(() => {});
}

/**
 * Schedule weekly-repeating local reminders for each of the user's training days.
 *
 * Two reminders per training day:
 *   - Workout reminder at the user's preferred training hour (gentle nudge).
 *   - Streak-save reminder at 20:00 local (last call for the day).
 *
 * Idempotent — cancels and re-schedules every call. Silently no-ops if
 * notification permission isn't granted.
 */
export async function scheduleWorkoutReminders(
  profile: Pick<AthleteProfile, "training_days" | "preferred_training_time" | "sport"> | null | undefined,
): Promise<void> {
  // Cancel prior workout/streak reminders (but not inactivity — that has its own lifecycle).
  await Promise.all(
    [1, 2, 3, 4, 5, 6, 7].flatMap((d) => [
      Notifications.cancelScheduledNotificationAsync(`${DAILY_WORKOUT_PREFIX}${d}`).catch(() => {}),
      Notifications.cancelScheduledNotificationAsync(`${STREAK_SAVE_PREFIX}${d}`).catch(() => {}),
    ]),
  );

  if (!profile) return;
  if (!(await permissionGranted())) return;

  const days = (profile.training_days || []).filter(
    (d) => typeof d === "number" && d >= 1 && d <= 7,
  );
  if (days.length === 0) return;

  const hour = preferredHour(profile.preferred_training_time);
  const sport = sportLabel(profile.sport);

  for (const isoDay of days) {
    const weekday = isoToExpoWeekday(isoDay);

    await Notifications.scheduleNotificationAsync({
      identifier: `${DAILY_WORKOUT_PREFIX}${isoDay}`,
      content: {
        title: "Today's training day",
        body: `Your ${sport} session is ready when you are.`,
        sound: "default",
        data: { type: "workout_reminder", screen: "train" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday,
        hour,
        minute: 0,
      },
    });

    // Evening streak-save reminder — only fires if the user hasn't completed
    // today's session (handled by the foreground notification handler, and
    // suppressed by recordSessionCompleted updating LAST_SESSION_DATE_KEY).
    if (hour < 20) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${STREAK_SAVE_PREFIX}${isoDay}`,
        content: {
          title: "Last call",
          body: "Train today to keep your streak alive.",
          sound: "default",
          data: { type: "streak_save", screen: "train" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: 20,
          minute: 0,
        },
      });
    }
  }
}

/**
 * Schedule a single one-shot reminder for 4 days from now. Call on every app
 * foreground transition — re-scheduling resets the timer, so it only fires if
 * the app genuinely goes unopened for 4 full days.
 *
 * Idempotent — cancels prior instance before scheduling.
 */
export async function scheduleInactivityReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(INACTIVITY_ID).catch(() => {});

  if (!(await permissionGranted())) return;

  const fireMs = Date.now() + 4 * 24 * 60 * 60 * 1000;
  await Notifications.scheduleNotificationAsync({
    identifier: INACTIVITY_ID,
    content: {
      title: "Your program is waiting",
      body: "Gains compound when you stay consistent — pick up where you left off.",
      sound: "default",
      data: { type: "inactivity", screen: "train" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(fireMs),
    },
  });
}

/**
 * Record that the user logged a training session today. Used by the foreground
 * notification handler to suppress the streak-save reminder when the session
 * is already done. Caller passes a Date (default: now).
 */
export async function recordSessionCompleted(when: Date = new Date()): Promise<void> {
  const iso = when.toISOString().slice(0, 10); // YYYY-MM-DD in UTC; fine for our day-granularity check
  await AsyncStorage.setItem(LAST_SESSION_DATE_KEY, iso);
}

/**
 * Returns true if the user has already logged a session "today" (UTC date).
 * Used to suppress the streak-save reminder in foreground.
 */
export async function sessionCompletedToday(): Promise<boolean> {
  const stored = await AsyncStorage.getItem(LAST_SESSION_DATE_KEY);
  if (!stored) return false;
  const today = new Date().toISOString().slice(0, 10);
  return stored === today;
}

/** Cancel every JumpKit-scheduled local notification — call on sign-out / opt-out. */
export async function cancelAllJumpKitNotifications(): Promise<void> {
  await cancelAllScheduled();
}
