import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AthleteProfile } from "./types";

const ONBOARDING_KEY = "@vertai/onboarding_complete";
const PROFILE_KEY = "@vertai/user_profile";
const USER_ID_KEY = "@vertai/user_id";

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
  await AsyncStorage.setItem(USER_ID_KEY, id);
}

export async function getUserId(): Promise<string | null> {
  return AsyncStorage.getItem(USER_ID_KEY);
}
