/**
 * Paywall screen — renders RevenueCat's built-in paywall UI full-screen.
 */

import { useEffect } from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RevenueCatUI from "react-native-purchases-ui";
import { colors } from "@/constants/theme";
import { useSubscription } from "@/contexts/SubscriptionContext";

export default function PaywallScreen() {
  const router = useRouter();
  const { isPro, setPaywallSeen } = useSubscription();

  const goBack = () => {
    // Replace to onboarding — it will detect pendingBuild + isPro
    // from the saved draft and trigger AI generation immediately.
    router.replace("/(onboarding)");
  };

  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <RevenueCatUI.Paywall
        options={{
          displayCloseButton: false,
        }}
        onDismiss={goBack}
        onPurchaseCompleted={goBack}
        onRestoreCompleted={async ({ customerInfo }) => {
          const active = typeof customerInfo.entitlements.active["VertAI Pro"] !== "undefined";
          if (active) goBack();
        }}
      />
      <TouchableOpacity
        style={[styles.backButton, { top: insets.top + 8 }]}
        onPress={() => router.back()}
        hitSlop={12}
      >
        <Ionicons name="arrow-back" size={24} color={colors.ink} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  backButton: {
    position: "absolute",
    left: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
});
