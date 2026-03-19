import React from "react";
import { StyleSheet, View, Text, Pressable } from "react-native";
import Svg, { Path, Polyline } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { colors, fonts, radii } from "@/constants/theme";
import { useSubscription } from "@/contexts/SubscriptionContext";

function LockIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z" />
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </Svg>
  );
}

function BoltIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" />
    </Svg>
  );
}

interface ProTeaserProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export default function ProTeaser({ children, title, subtitle }: ProTeaserProps) {
  const { isPro, presentPaywall } = useSubscription();

  if (isPro) return <>{children}</>;

  return (
    <View style={styles.wrapper}>
      {/* Clipped faded preview of the content */}
      <View style={styles.previewClip} pointerEvents="none">
        <View style={styles.blurredContent}>
          {children}
        </View>
        <LinearGradient
          colors={["transparent", colors.surface]}
          style={styles.gradient}
        />
      </View>

      {/* CTA section */}
      <View style={styles.cta}>
        <View style={styles.lockCircle}>
          <LockIcon />
        </View>
        <Text style={styles.badge}>PRO</Text>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        <Pressable style={styles.upgradeBtn} onPress={() => presentPaywall()}>
          <BoltIcon />
          <Text style={styles.upgradeBtnText}>Unlock with Pro</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
    marginBottom: 20,
  },
  previewClip: {
    maxHeight: 180,
    overflow: "hidden",
    position: "relative",
  },
  blurredContent: {
    opacity: 0.35,
  },
  gradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
  },
  cta: {
    alignItems: "center",
    paddingHorizontal: 32,
    paddingTop: 20,
    paddingBottom: 28,
  },
  lockCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.apexLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  badge: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
    color: colors.apex,
    marginBottom: 6,
  },
  title: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 18,
    color: colors.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 14,
  },
  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.apex,
    borderRadius: radii.md,
    paddingVertical: 12,
    paddingHorizontal: 22,
    marginTop: 4,
  },
  upgradeBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: "#fff",
  },
});
