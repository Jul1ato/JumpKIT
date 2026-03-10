import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import {
  Exo2_500Medium,
  Exo2_600SemiBold,
  Exo2_700Bold,
  Exo2_800ExtraBold,
  Exo2_900Black,
} from '@expo-google-fonts/exo-2';
import {
  BarlowCondensed_500Medium,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
} from '@expo-google-fonts/barlow-condensed';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnboardingComplete } from '../services/storage';

// DEV ONLY: expose a global reset so you can call it from the JS debugger
// or shake menu → "Run JS" → __resetOnboarding()
if (__DEV__) {
  (globalThis as any).__resetOnboarding = async () => {
    await AsyncStorage.clear();
    console.log('✅ AsyncStorage cleared — reload the app');
  };
}

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    Exo2_500Medium,
    Exo2_600SemiBold,
    Exo2_700Bold,
    Exo2_800ExtraBold,
    Exo2_900Black,
    BarlowCondensed_500Medium,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
  });

  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);

  useEffect(() => {
    if (fontError) throw fontError;
  }, [fontError]);

  // Check onboarding status
  useEffect(() => {
    isOnboardingComplete().then(setOnboardingDone);
  }, []);

  // Wait for both fonts and onboarding check
  const ready = fontsLoaded && onboardingDone !== null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Route to correct screen once ready
  useEffect(() => {
    if (!ready) return;
    if (onboardingDone) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(onboarding)');
    }
  }, [ready, onboardingDone]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="session" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="plan-reasoning" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
