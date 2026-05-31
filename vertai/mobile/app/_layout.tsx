import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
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
import * as Notifications from 'expo-notifications';
import { supabase } from '../services/supabase';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { SubscriptionProvider, useSubscription } from '../contexts/SubscriptionContext';
import { UnitsProvider } from '../contexts/UnitsContext';
import { CoachAnalysisProvider } from '../contexts/CoachAnalysisContext';
import { isOnboardingComplete, setOnboardingComplete, getPushToken, savePushToken, clearAllLocalData, getProfile } from '../services/storage';
import { checkUserExists, registerPushToken } from '../services/api';
import {
  scheduleWorkoutReminders,
  scheduleInactivityReminder,
  sessionCompletedToday,
} from '../services/notifications';

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // Suppress the evening streak-save reminder if the user already logged
    // a session today. iOS only invokes this handler when the app is in the
    // foreground — when backgrounded the notification fires as scheduled.
    const data = notification.request.content.data as { type?: string } | undefined;
    if (data?.type === 'streak_save' && (await sessionCompletedToday())) {
      return {
        shouldShowAlert: false,
        shouldShowBanner: false,
        shouldShowList: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      };
    }
    return {
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    };
  },
});

// DEV ONLY: expose a global reset so you can call it from the JS debugger.
// Signs out of Supabase FIRST — the session lives in the iOS Keychain via
// SecureStoreAdapter and survives app reinstalls, so clearAllLocalData() alone
// leaves you "already signed up". supabase.auth.signOut() is what clears it.
if (__DEV__) {
  (globalThis as any).__resetOnboarding = async () => {
    await supabase.auth.signOut().catch(() => {});
    await clearAllLocalData();
    console.log('Session + local data cleared — reload the app for a fresh start');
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

/** Refresh all on-device notification schedules from the saved profile.
 *  Safe to call repeatedly — scheduleWorkoutReminders is idempotent and
 *  no-ops when permission isn't granted. */
async function refreshLocalNotifications(): Promise<void> {
  try {
    const profile = await getProfile();
    await scheduleWorkoutReminders(profile);
    await scheduleInactivityReminder();
  } catch (e) {
    if (__DEV__) console.warn('[notifications] refresh failed:', e);
  }
}

function RootNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { session, loading: authLoading } = useAuth();
  const { isPro } = useSubscription();
  const [checked, setChecked] = useState(false);
  const [destination, setDestination] = useState<'onboarding' | 'paywall-intro' | 'tabs'>('onboarding');

  // Track the previous session so we only re-route on actual login/logout,
  // not when isPro changes during onboarding.
  const prevSession = useRef(session);
  const initialRouted = useRef(false);
  const lastAppliedDestination = useRef<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    const prevSess = prevSession.current;
    prevSession.current = session;

    if (initialRouted.current) {
      // After initial routing, only re-run on LOGOUT or when the user signs
      // in from the (auth) stack. Re-running on every session change would
      // disrupt in-progress onboarding state — but the (auth) stack itself
      // has no state worth preserving, so escaping it on sign-in is safe.
      const isLogout = prevSess && !session;
      const isAuthSignIn = !prevSess && !!session && segments[0] === '(auth)';
      if (!isLogout && !isAuthSignIn) return;
      if (isAuthSignIn) {
        // Force re-application even if destination doesn't change, so we
        // navigate away from (auth) regardless of where the user lands.
        lastAppliedDestination.current = null;
      }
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
        refreshLocalNotifications().catch(() => {});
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
          refreshLocalNotifications().catch(() => {});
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

  // Reschedule the rolling 4-day inactivity reminder every time the app comes
  // back to the foreground. This way it only ever fires if the user genuinely
  // doesn't open the app for 4 full days.
  useEffect(() => {
    if (!session) return;
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        scheduleInactivityReminder().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [session]);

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

  // RevenueCat logs in and syncs entitlements asynchronously AFTER sign-in, so a
  // returning Pro user briefly looks non-Pro and gets routed to the paywall.
  // Once isPro resolves true, promote them into the app instead of stranding
  // them on the paywall. Only affects returning users (destination is only ever
  // 'paywall-intro' for an onboarded, not-yet-Pro user).
  useEffect(() => {
    if (!checked) return;
    if (isPro && destination === 'paywall-intro') {
      setDestination('tabs');
    }
  }, [isPro, checked, destination]);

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
