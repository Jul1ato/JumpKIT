import * as StoreReview from 'expo-store-review';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REVIEW_STATE_KEY = '@jumpkit/review_state';
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_PROMPTS_PER_YEAR = 3;

type ReviewState = {
  lastPromptAt: number;
  promptCount: number;
  firstPromptAt: number;
};

export type ReviewTrigger = 'first-analysis' | 'first-pr' | 'workout-streak-3';

async function getState(): Promise<ReviewState> {
  const raw = await AsyncStorage.getItem(REVIEW_STATE_KEY);
  if (!raw) return { lastPromptAt: 0, promptCount: 0, firstPromptAt: 0 };
  try {
    return JSON.parse(raw);
  } catch {
    return { lastPromptAt: 0, promptCount: 0, firstPromptAt: 0 };
  }
}

async function setState(state: ReviewState): Promise<void> {
  await AsyncStorage.setItem(REVIEW_STATE_KEY, JSON.stringify(state));
}

export async function maybeRequestReview(trigger: ReviewTrigger): Promise<void> {
  const available = await StoreReview.isAvailableAsync();
  if (!available) return;

  const hasAction = await StoreReview.hasAction();
  if (!hasAction) return;

  const state = await getState();
  const now = Date.now();

  if (state.lastPromptAt > 0 && now - state.lastPromptAt < NINETY_DAYS_MS) return;

  if (state.firstPromptAt > 0 && now - state.firstPromptAt < 365 * 24 * 60 * 60 * 1000) {
    if (state.promptCount >= MAX_PROMPTS_PER_YEAR) return;
  } else if (state.firstPromptAt > 0) {
    state.firstPromptAt = now;
    state.promptCount = 0;
  }

  try {
    await StoreReview.requestReview();
    await setState({
      lastPromptAt: now,
      promptCount: state.promptCount + 1,
      firstPromptAt: state.firstPromptAt > 0 ? state.firstPromptAt : now,
    });
  } catch {
    // Silently ignore — StoreReview can throw on unsupported platforms or sandbox states.
  }
}
