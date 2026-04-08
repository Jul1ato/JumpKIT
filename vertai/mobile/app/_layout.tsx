import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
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
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { SubscriptionProvider, useSubscription } from '../contexts/SubscriptionContext';
import { UnitsProvider } from '../contexts/UnitsContext';
import { CoachAnalysisProvider } from '../contexts/CoachAnalysisContext';
import { isOnboardingComplete, setOnboardingComplete, getPushToken, savePushToken } from '../services/storage';
import { checkUserExists, registerPushToken } from '../services/api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// DEV ONLY: expose a global reset so you can call it from the JS debugger
if (__DEV__) {
  (globalThis as any).__resetOnboarding = async () => {
    await AsyncStorage.clear();
    console.log('AsyncStorage cleared - reload the app');
  };
}

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

/** Request permission and register the Expo push token with the backend.
 *  Skips silently if permission is denied or the token hasn't changed. */
async function registerPushTokenIfNeeded(): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const tokenData = await Notifications.getExpoPushTokenAsync();
    const newToken = tokenData.data;

    const storedToken = await getPushToken();
    if (storedToken === newToken) return; // already up to date

    await registerPushToken(newToken);
    await savePushToken(newToken);
  } catch (e) {
    // Keychain entitlement missing in dev builds — safe to ignore
    if (__DEV__) console.log('[push] Skipping token registration (dev build)');
  }
}

function RootNavigator() {
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { isPro } = useSubscription();
  const [checked, setChecked] = useState(false);
  const [destination, setDestination] = useState<'onboarding' | 'paywall-intro' | 'tabs'>('onboarding');

  // Track the previous session so we only re-route on actual login/logout,
  // not when isPro changes during onboarding.
  const prevSession = useRef(session);
  const initialRouted = useRef(false);

  useEffect(() => {
    if (authLoading) return;

    const prevSess = prevSession.current;
    prevSession.current = session;

    if (initialRouted.current) {
      // After initial routing, only re-run on LOGOUT (session → null).
      // Sign-in during onboarding is handled by onboarding's own useFocusEffect.
      // Re-running here on sign-in would call router.replace and destroy the stack.
      const isLogout = prevSess && !session;
      if (!isLogout) return;
    } else {
      setChecked(false);
    }

    (async () => {
      if (!session) {
        setDestination('onboarding');
        setChecked(true);
        return;
      }

      // Session exists — check if onboarding is done locally
      const localDone = await isOnboardingComplete();
      if (localDone) {
        // Ensure push token is registered (no-op if already up to date)
        registerPushTokenIfNeeded().catch(() => {});
        if (!isPro) {
          setDestination('paywall-intro');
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
          // Re-register push token if the user is on a new device or token changed
          registerPushTokenIfNeeded().catch(() => {});
          if (!isPro) {
            setDestination('paywall-intro');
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
  }, [session, authLoading]);

  useEffect(() => {
    if (checked) SplashScreen.hideAsync();
  }, [checked]);

  const lastAppliedDestination = useRef<string | null>(null);

  useEffect(() => {
    if (!checked) return;
    // Only navigate if the destination actually changed — prevents
    // re-routing to onboarding when returning from the paywall.
    if (lastAppliedDestination.current === destination) return;
    lastAppliedDestination.current = destination;
    initialRouted.current = true;
    if (destination === 'tabs') router.replace('/(tabs)');
    else if (destination === 'paywall-intro') router.replace('/paywall-intro');
    else router.replace('/(onboarding)');
  }, [checked, destination]);

  if (!checked) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="paywall-intro" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="paywall" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="session" options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="plan-reasoning" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="privacy" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="support" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="workout-detail" options={{ animation: 'slide_from_right' }} />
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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SubscriptionProvider>
          <UnitsProvider>
            <CoachAnalysisProvider>
              <RootNavigator />
            </CoachAnalysisProvider>
          </UnitsProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
