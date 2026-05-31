/**
 * Paywall intro screen — "We'll send you a reminder" bell illustration.
 *
 * This is the first screen in the paywall flow. Tapping "Continue for FREE"
 * advances to the plan-picker paywall. The back arrow skips the paywall
 * entirely and marks it as seen.
 */

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useState } from "react";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { colors, fonts, spacing, radii } from "@/constants/theme";
import { useSubscription } from "@/contexts/SubscriptionContext";

export default function PaywallIntroScreen() {
  const router = useRouter();
  const { offerings, restorePurchases } = useSubscription();

  // Annual price for the footer — use RevenueCat's localized priceString so it
  // matches the user's App Store country/currency. No hardcoded fallback or
  // derived per-month (that hardcoded a "$" and broke in non-USD locales);
  // the line is hidden until the real localized price loads.
  const yearlyPrice =
    offerings?.current?.annual?.product?.priceString ?? null;

  const [restoring, setRestoring] = useState(false);

  const handleRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const nowPro = await restorePurchases();
      if (nowPro) {
        // Already subscribed — drop them straight into the app.
        router.replace("/(tabs)");
      } else {
        Alert.alert(
          "No purchases found",
          "We couldn't find a previous subscription to restore on this Apple ID.",
        );
      }
    } catch (e) {
      console.warn("Restore error:", e);
      Alert.alert(
        "Restore failed",
        "Something went wrong restoring your purchases. Check your connection and try again.",
      );
    } finally {
      setRestoring(false);
    }
  };

  // JIT permission request — the bell screen is the user's pre-prompt context.
  // Asking here (right after they've seen "we'll send you a reminder") yields
  // ~2x higher grant rates than asking earlier in onboarding. Always proceed
  // to the paywall regardless of the user's choice — the reminder is
  // nice-to-have, not a gate on the purchase flow.
  const handleStartTrial = async () => {
    try {
      const current = await Notifications.getPermissionsAsync();
      if (current.status === "undetermined") {
        await Notifications.requestPermissionsAsync();
      }
    } catch (e) {
      if (__DEV__) console.warn("[trial-intro] permission request failed:", e);
    }
    router.push("/paywall");
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <View style={{ width: 26 }} />
        <TouchableOpacity onPress={handleRestore} hitSlop={12} disabled={restoring}>
          {restoring ? (
            <ActivityIndicator size="small" color={colors.ink3} />
          ) : (
            <Text style={styles.restoreTxt}>Restore</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* ── Center content ── */}
      <View style={styles.center}>
        {/* Title */}
        <Text style={styles.title}>
          We'll send you{"\n"}a reminder before your{"\n"}free trial ends
        </Text>

        {/* Bell illustration */}
        <View style={styles.bellWrap}>
          <Image
            source={require("@/assets/images/bell.gif")}
            style={styles.bellGif}
            autoplay={true}
          />
        </View>

      </View>

      {/* ── Bottom ── */}
      <View style={styles.bottom}>
        {/* No payment due */}
        <View style={styles.checkRow}>
          <Ionicons name="checkmark" size={20} color={colors.ink} />
          <Text style={styles.checkTxt}>No Payment Due Now</Text>
        </View>

        <TouchableOpacity
          style={styles.continueBtn}
          onPress={handleStartTrial}
          activeOpacity={0.85}
        >
          <Text style={styles.continueTxt}>Start Free Trial</Text>
        </TouchableOpacity>

        {yearlyPrice && (
          <Text style={styles.priceTxt}>
            Just {yearlyPrice} per year
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

/* ─── Styles ─── */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  /* Top bar */
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  restoreTxt: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink3,
  },

  /* Center */
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  title: {
    fontFamily: fonts.display700,
    fontSize: 28,
    lineHeight: 36,
    color: colors.ink,
    textAlign: "center",
    marginBottom: -20,
    zIndex: 1,
  },

  /* Bell */
  bellWrap: {
    position: "relative",
    marginBottom: -40,
  },
  bellGif: {
    width: 400,
    height: 400,
    resizeMode: "contain",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.apex,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeTxt: {
    fontFamily: fonts.dataSemiBold,
    fontSize: 14,
    color: colors.white,
  },

  /* Check row */
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 14,
  },
  checkTxt: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink,
  },

  /* Bottom */
  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  continueBtn: {
    backgroundColor: colors.apex,
    borderRadius: radii.md,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  continueTxt: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 17,
    color: colors.white,
  },
  priceTxt: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    textAlign: "center",
  },
});
