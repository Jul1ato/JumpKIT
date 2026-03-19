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
      {/* Full-opacity children behind frosted overlay */}
      <View pointerEvents="none">
        {children}
      </View>

      {/* Frosted overlay with CTA */}
      <View style={StyleSheet.absoluteFill}>
        {/* Gradient fade: transparent at top → opaque towards center */}
        <LinearGradient
          colors={["rgba(247,245,240,0.4)", "rgba(247,245,240,0.92)", "rgba(247,245,240,0.98)"]}
          locations={[0, 0.35, 1]}
          style={StyleSheet.absoluteFillObject}
        />

        {/* CTA centered on top */}
        <View style={styles.ctaOverlay}>
          <View style={styles.lockCircle}>
            <LinearGradient
              colors={["rgba(255,75,0,0.08)", "rgba(255,75,0,0.16)"]}
              style={StyleSheet.absoluteFillObject}
            />
            <LockIcon />
          </View>

          <View style={styles.proBadge}>
            <LinearGradient
              colors={[colors.apex, colors.apexMid]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>

          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

          <Pressable style={styles.upgradeBtn} onPress={() => presentPaywall()}>
            <LinearGradient
              colors={[colors.apex, "#E04300"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <BoltIcon />
            <Text style={styles.upgradeBtnText}>Unlock with Pro</Text>
          </Pressable>
        </View>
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
    minHeight: 280,
  },
  ctaOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  lockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  proBadge: {
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
    overflow: "hidden",
  },
  proBadgeText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
    color: "#fff",
    textTransform: "uppercase",
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink2,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  upgradeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginTop: 4,
    overflow: "hidden",
  },
  upgradeBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: "#fff",
  },
});
