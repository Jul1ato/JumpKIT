/**
 * Paywall screen — presents RevenueCat's built-in Paywall UI.
 *
 * After the paywall is dismissed (purchased or cancelled), we mark
 * the paywall as seen and navigate to the main tabs.
 */

import { useEffect, useRef } from "react";
import { View, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { colors } from "@/constants/theme";
import { useSubscription } from "@/contexts/SubscriptionContext";

export default function PaywallScreen() {
  const router = useRouter();
  const { presentPaywall, setPaywallSeen, isPro } = useSubscription();
  const presented = useRef(false);

  useEffect(() => {
    if (presented.current) return;
    presented.current = true;

    (async () => {
      await presentPaywall();
      await setPaywallSeen();
      router.replace("/(tabs)");
    })();
  }, []);

  // If already pro (e.g. restored), skip straight to tabs
  useEffect(() => {
    if (isPro) {
      setPaywallSeen();
      router.replace("/(tabs)");
    }
  }, [isPro]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.apex} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
