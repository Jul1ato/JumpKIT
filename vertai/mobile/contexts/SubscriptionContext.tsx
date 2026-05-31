/**
 * Subscription context — wraps the app and provides Pro subscription state.
 *
 * Uses RevenueCat (react-native-purchases + react-native-purchases-ui)
 * to manage in-app subscriptions with built-in Paywall and Customer Center.
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Alert } from "react-native";
import Purchases, {
  type CustomerInfo,
  type PurchasesOfferings,
  type PurchasesPackage,
  LOG_LEVEL,
} from "react-native-purchases";
import RevenueCatUI from "react-native-purchases-ui";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useAuth } from "./AuthContext";

const IS_PRO_KEY = "@jumpkit/is_pro";
const HAS_SEEN_PAYWALL_KEY = "@jumpkit/has_seen_paywall";
const TRIAL_REMINDER_ID = "trial-end-reminder";
const TRIAL_REMINDER_LEAD_MS = 24 * 60 * 60 * 1000; // 24h before expiration

/**
 * Schedule a local notification 24 hours before the user's free trial ends,
 * fulfilling the promise made on the paywall intro ("We'll send you a reminder
 * before your free trial ends"). Idempotent — replaces any prior reminder.
 *
 * Silently no-ops if: not in trial, expiration missing, lead time already
 * passed, or notification permission not granted.
 */
async function scheduleTrialEndReminder(info: CustomerInfo): Promise<void> {
  try {
    const entitlement = info.entitlements.active[PRO_ENTITLEMENT];
    if (!entitlement) return;
    if (entitlement.periodType !== "TRIAL") return;
    if (!entitlement.expirationDate) return;

    const expirationMs = new Date(entitlement.expirationDate).getTime();
    const fireMs = expirationMs - TRIAL_REMINDER_LEAD_MS;
    if (fireMs <= Date.now()) return;

    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return;

    await Notifications.cancelScheduledNotificationAsync(TRIAL_REMINDER_ID).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: TRIAL_REMINDER_ID,
      content: {
        title: "Your free trial ends tomorrow",
        body: "You'll be charged unless you cancel. Tap to manage your subscription.",
        sound: "default",
        data: { type: TRIAL_REMINDER_ID },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(fireMs),
      },
    });
  } catch (e) {
    if (__DEV__) console.warn("[trial-reminder] schedule failed:", e);
  }
}

async function cancelTrialEndReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(TRIAL_REMINDER_ID).catch(() => {});
}

// RevenueCat API key — reads from app.json > extra.revenueCatApiKey.
// Must be a production iOS key (starts with "appl_") before App Store submission.
// No fallback by design: a missing key fails loudly so prod builds can't silently ship with test config.
const REVENUECAT_API_KEY: string | undefined =
  Constants.expoConfig?.extra?.revenueCatApiKey;

export const PRO_ENTITLEMENT = "pro";

interface SubscriptionContextType {
  isPro: boolean;
  loading: boolean;
  offerings: PurchasesOfferings | null;
  trialEndsAt: Date | null;
  purchaseMonthly: () => Promise<void>;
  purchaseAnnual: () => Promise<void>;
  purchaseLifetime: () => Promise<void>;
  presentPaywall: () => Promise<boolean>;
  presentCustomerCenter: () => Promise<void>;
  restorePurchases: () => Promise<boolean>;
  hasSeenPaywall: boolean;
  setPaywallSeen: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextType>({
  isPro: false,
  loading: true,
  offerings: null,
  trialEndsAt: null,
  purchaseMonthly: async () => {},
  purchaseAnnual: async () => {},
  purchaseLifetime: async () => {},
  presentPaywall: async () => false,
  presentCustomerCenter: async () => {},
  restorePurchases: async () => false,
  hasSeenPaywall: false,
  setPaywallSeen: async () => {},
});

export function useSubscription() {
  return useContext(SubscriptionContext);
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [isPro, setIsPro] = useState(false);
  const [loading, setLoading] = useState(true);
  const [offerings, setOfferings] = useState<PurchasesOfferings | null>(null);
  const [hasSeenPaywall, setHasSeenPaywall] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [trialEndsAt, setTrialEndsAt] = useState<Date | null>(null);

  // Load cached state on mount
  useEffect(() => {
    (async () => {
      const [cachedPro, cachedPaywall] = await Promise.all([
        AsyncStorage.getItem(IS_PRO_KEY),
        AsyncStorage.getItem(HAS_SEEN_PAYWALL_KEY),
      ]);
      if (cachedPro === "true") setIsPro(true);
      if (cachedPaywall === "true") setHasSeenPaywall(true);
    })();
  }, []);

  // Configure RevenueCat
  useEffect(() => {
    if (configured) return;

    try {
      if (!REVENUECAT_API_KEY) {
        throw new Error(
          "RevenueCat API key missing — set extra.revenueCatApiKey in app.json (must start with 'appl_' for production iOS)",
        );
      }
      Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.VERBOSE : LOG_LEVEL.ERROR);
      Purchases.configure({ apiKey: REVENUECAT_API_KEY });
      setConfigured(true);
    } catch (e) {
      console.warn("RevenueCat configuration failed:", e);
      setLoading(false);
    }
  }, [configured]);

  // Login/logout with RevenueCat when auth changes
  useEffect(() => {
    if (!configured) return;

    (async () => {
      try {
        if (user?.id) {
          const { customerInfo } = await Purchases.logIn(user.id);
          updateProStatus(customerInfo);
        } else {
          const isAnonymous = await Purchases.isAnonymous();
          if (!isAnonymous) {
            await Purchases.logOut();
          }
        }
      } catch (e) {
        console.warn("RevenueCat login/logout error:", e);
      }
    })();
  }, [user?.id, configured]);

  // Fetch offerings and initial customer info
  useEffect(() => {
    if (!configured) return;

    const RC_TIMEOUT_MS = 3_000;

    (async () => {
      try {
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("RevenueCat timeout")), RC_TIMEOUT_MS),
        );
        const [offeringsResult, customerInfo] = await Promise.race([
          Promise.all([
            Purchases.getOfferings(),
            Purchases.getCustomerInfo(),
          ]),
          timeout,
        ]);
        setOfferings(offeringsResult);
        updateProStatus(customerInfo);
      } catch (e) {
        console.warn("RevenueCat fetch error:", e);
      } finally {
        setLoading(false);
      }
    })();

    // Listen for subscription changes
    const listener = (info: CustomerInfo) => {
      updateProStatus(info);
    };
    Purchases.addCustomerInfoUpdateListener(listener);

    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [configured]);

  const updateProStatus = useCallback(async (info: CustomerInfo) => {
    const entitlement = info.entitlements.active[PRO_ENTITLEMENT];
    const active = typeof entitlement !== "undefined";
    setIsPro(active);
    await AsyncStorage.setItem(IS_PRO_KEY, String(active));

    const inTrial = active && entitlement?.periodType === "TRIAL" && !!entitlement.expirationDate;
    setTrialEndsAt(inTrial ? new Date(entitlement!.expirationDate!) : null);

    if (inTrial) {
      await scheduleTrialEndReminder(info);
    } else {
      await cancelTrialEndReminder();
    }
  }, []);

  const purchasePackage = useCallback(async (pkg: PurchasesPackage) => {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    updateProStatus(customerInfo);
  }, [updateProStatus]);

  const purchaseMonthly = useCallback(async () => {
    const monthly = offerings?.current?.monthly;
    if (!monthly) throw new Error("Monthly package not available");
    await purchasePackage(monthly);
  }, [offerings, purchasePackage]);

  const purchaseAnnual = useCallback(async () => {
    const annual = offerings?.current?.annual;
    if (!annual) throw new Error("Annual package not available");
    await purchasePackage(annual);
  }, [offerings, purchasePackage]);

  const purchaseLifetime = useCallback(async () => {
    const lifetime = offerings?.current?.lifetime;
    if (!lifetime) throw new Error("Lifetime package not available");
    await purchasePackage(lifetime);
  }, [offerings, purchasePackage]);

  /**
   * Present RevenueCat's built-in Paywall UI.
   * Returns true if the user purchased/restored (now has Pro), false otherwise.
   */
  const presentPaywall = useCallback(async (): Promise<boolean> => {
    try {
      await RevenueCatUI.presentPaywallIfNeeded({
        requiredEntitlementIdentifier: PRO_ENTITLEMENT,
        displayCloseButton: true,
      });
      // After paywall dismisses, check entitlement status
      const customerInfo = await Purchases.getCustomerInfo();
      const nowPro = typeof customerInfo.entitlements.active[PRO_ENTITLEMENT] !== "undefined";
      updateProStatus(customerInfo);
      return nowPro;
    } catch (e: any) {
      console.warn("Paywall presentation error:", e);
      Alert.alert(
        "Paywall Unavailable",
        "Could not load the subscription paywall. Please make sure you have an internet connection and try again.",
      );
      return false;
    }
  }, [updateProStatus]);

  /**
   * Present RevenueCat's built-in Customer Center for subscription management.
   */
  const presentCustomerCenter = useCallback(async () => {
    try {
      await RevenueCatUI.presentCustomerCenter();
    } catch (e) {
      console.warn("Customer Center error:", e);
      Alert.alert(
        "Unavailable",
        "Could not open subscription management. Please try again later.",
      );
    }
  }, []);

  const restorePurchases = useCallback(async (): Promise<boolean> => {
    const info = await Purchases.restorePurchases();
    await updateProStatus(info);
    return typeof info.entitlements.active[PRO_ENTITLEMENT] !== "undefined";
  }, [updateProStatus]);

  const setPaywallSeen = useCallback(async () => {
    setHasSeenPaywall(true);
    await AsyncStorage.setItem(HAS_SEEN_PAYWALL_KEY, "true");
  }, []);

  // When the trial-end reminder is tapped, open the Customer Center so the
  // user can cancel in one tap. The hook reacts to both warm taps (app
  // running) and cold-start taps (notification launched the app).
  const lastNotificationResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = lastNotificationResponse?.notification.request.content.data;
    if (
      typeof data === "object" &&
      data !== null &&
      (data as { type?: unknown }).type === TRIAL_REMINDER_ID
    ) {
      presentCustomerCenter();
    }
  }, [lastNotificationResponse, presentCustomerCenter]);

  return (
    <SubscriptionContext.Provider
      value={{
        isPro,
        loading,
        offerings,
        trialEndsAt,
        purchaseMonthly,
        purchaseAnnual,
        purchaseLifetime,
        presentPaywall,
        presentCustomerCenter,
        restorePurchases,
        hasSeenPaywall,
        setPaywallSeen,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}
