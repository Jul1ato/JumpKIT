import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { colors, fonts, radii } from "@/constants/theme";

const WARNING_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Shown at the top of the main app shell during the last 24 hours of a free
 * trial, so users who denied notification permission still get a chance to
 * cancel before being charged. Tap "Manage" to open the RC Customer Center.
 * Self-hides when no trial is active or when outside the warning window.
 */
export function TrialEndingBanner() {
  const { trialEndsAt, presentCustomerCenter } = useSubscription();
  const [dismissed, setDismissed] = useState(false);

  if (!trialEndsAt || dismissed) return null;

  const msLeft = trialEndsAt.getTime() - Date.now();
  if (msLeft <= 0 || msLeft > WARNING_WINDOW_MS) return null;

  const hoursLeft = Math.max(1, Math.ceil(msLeft / (60 * 60 * 1000)));

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.banner}>
        <Ionicons name="alert-circle" size={20} color={colors.white} />
        <Text style={styles.text} numberOfLines={2}>
          Your free trial ends in {hoursLeft}h. Cancel now to avoid being charged.
        </Text>
        <TouchableOpacity style={styles.manageBtn} onPress={presentCustomerCenter} hitSlop={8}>
          <Text style={styles.manageTxt}>Manage</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDismissed(true)} hitSlop={8}>
          <Ionicons name="close" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: colors.apex,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.apex,
  },
  text: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.white,
    lineHeight: 18,
  },
  manageBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  manageTxt: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.white,
  },
});
