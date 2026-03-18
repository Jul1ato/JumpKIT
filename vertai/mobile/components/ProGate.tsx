import React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import Svg, { Path, Polyline } from "react-native-svg";
import { colors, fonts, radii } from "@/constants/theme";
import { useSubscription } from "@/contexts/SubscriptionContext";

function LockIcon() {
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z" />
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </Svg>
  );
}

function BoltIcon() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" />
    </Svg>
  );
}

interface ProGateProps {
  children: React.ReactNode;
  feature: string;
  description?: string;
}

export default function ProGate({ children, feature, description }: ProGateProps) {
  const { isPro, presentPaywall } = useSubscription();

  if (isPro) return <>{children}</>;

  return (
    <View style={styles.container}>
      <View style={styles.lockCircle}>
        <LockIcon />
      </View>
      <Text style={styles.badge}>PRO FEATURE</Text>
      <Text style={styles.feature}>{feature}</Text>
      {description && <Text style={styles.desc}>{description}</Text>}
      <Pressable style={styles.upgradeBtn} onPress={() => presentPaywall()}>
        <BoltIcon />
        <Text style={styles.upgradeBtnText}>Upgrade to Pro</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    backgroundColor: colors.bg,
  },
  lockCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.apexLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  badge: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
    color: colors.apex,
    marginBottom: 8,
  },
  feature: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 22,
    color: colors.ink,
    textAlign: "center",
    marginBottom: 8,
  },
  desc: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },
  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.apex,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginTop: 8,
  },
  upgradeBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 15,
    color: "#fff",
  },
});
