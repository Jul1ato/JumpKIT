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
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { SubscriptionProvider, useSubscription } from '../contexts/SubscriptionContext';
import { UnitsProvider } from '../contexts/UnitsContext';
import { isOnboardingComplete, setOnboardingComplete, isGuestMode } from '../services/storage';
import { checkUserExists } from '../services/api';

// DEV ONLY: expose a global reset so you can call it from the JS debugger
if (__DEV__) {
  (globalThis as any).__resetOnboarding = async () => {
    await AsyncStorage.clear();
    console.log('AsyncStorage cleared - reload the app');
  };
}

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { hasSeenPaywall, loading: subLoading } = useSubscription();
  const [checked, setChecked] = useState(false);
  const [destination, setDestination] = useState<'onboarding' | 'paywall' | 'tabs'>('onboarding');
  const [timedOut, setTimedOut] = useState(false);

  // Safety net: proceed even if providers hang
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 12_000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if ((authLoading || subLoading) && !timedOut) return;
    setChecked(false);

    (async () => {
      if (!session) {
        const localDone = await isOnboardingComplete();
        const guest = await isGuestMode();
        if (localDone && guest) {
          if (!hasSeenPaywall) {
            setDestination('paywall');
          } else {
            setDestination('tabs');
          }
        } else {
          setDestination('onboarding');
        }
        setChecked(true);
        return;
      }

      // Session exists — check if onboarding is done locally
      const localDone = await isOnboardingComplete();
      if (localDone) {
        if (!hasSeenPaywall) {
          setDestination('paywall');
        } else {
          setDestination('tabs');
        }
        setChecked(true);
        return;
      }

      // Check backend: returning user on new device?
      try {
        const result = await checkUserExists();
        if (result.exists) {
          await setOnboardingComplete();
          if (!hasSeenPaywall) {
            setDestination('paywall');
          } else {
            setDestination('tabs');
          }
          setChecked(true);
          return;
        }
      } catch {
        // Backend unreachable — fall through to onboarding
      }

      // Authenticated but hasn't onboarded yet — stay in onboarding
      setDestination('onboarding');
      setChecked(true);
    })();
  }, [session, authLoading, subLoading, hasSeenPaywall]);

  useEffect(() => {
    if (checked) SplashScreen.hideAsync();
  }, [checked]);

  useEffect(() => {
    if (!checked) return;
    if (destination === 'tabs') router.replace('/(tabs)');
    else if (destination === 'paywall') router.replace('/paywall');
    else router.replace('/(onboarding)');
  }, [checked, destination]);

  if (!checked) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="paywall" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="session" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="plan-reasoning" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="support" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

export default function RootLayout() {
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

  useEffect(() => {
    if (fontError) throw fontError;
  }, [fontError]);

  if (!fontsLoaded) return null;

  return (
    <AuthProvider>
      <SubscriptionProvider>
        <UnitsProvider>
          <RootNavigator />
        </UnitsProvider>
      </SubscriptionProvider>
    </AuthProvider>
  );
}
