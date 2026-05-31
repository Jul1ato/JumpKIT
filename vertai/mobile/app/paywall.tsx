/**
 * Paywall screen — renders RevenueCat's built-in paywall UI full-screen.
 *
 * Shown AFTER program generation on ProgramReadyScreen.
 * After purchase/restore → navigate to tabs. The program is already generated.
 */

import { View, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import RevenueCatUI from "react-native-purchases-ui";
import { colors } from "@/constants/theme";
import { useSubscription, PRO_ENTITLEMENT } from "@/contexts/SubscriptionContext";

export default function PaywallScreen() {
  const router = useRouter();
  const { setPaywallSeen } = useSubscription();
  const insets = useSafeAreaInsets();

  // Navigate FIRST so a paid user always reaches the app — the has-seen-paywall
  // flag is a best-effort cache write and must not gate entry.
  const enterApp = () => {
    router.replace("/(tabs)");
    setPaywallSeen().catch(() => {});
  };

  return (
    <View style={styles.container}>
      <RevenueCatUI.Paywall
        options={{
          displayCloseButton: false,
        }}
        onDismiss={() => router.back()}
        onPurchaseCompleted={() => enterApp()}
        onRestoreCompleted={({ customerInfo }) => {
          const active =
            typeof customerInfo.entitlements.active[PRO_ENTITLEMENT] !== "undefined";
          if (active) {
            enterApp();
          } else {
            Alert.alert(
              "No purchases found",
              "We couldn't find a previous subscription to restore on this Apple ID.",
            );
          }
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
