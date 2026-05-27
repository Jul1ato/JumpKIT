import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, fonts, spacing } from "../../constants/theme";
import Svg, { Polyline } from "react-native-svg";

interface StepContainerProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onNext: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  step: number;
  totalSteps: number;
  /** When true, children fill remaining space via flex instead of being inside a ScrollView */
  fillContent?: boolean;
  /** Optional secondary action rendered beneath the Continue button in the footer */
  secondaryAction?: React.ReactNode;
  /** When true, the bottom CTA button is hidden (step handles its own actions) */
  hideNext?: boolean;
}

export default function StepContainer({
  title,
  subtitle,
  children,
  onNext,
  onBack,
  onSkip,
  nextLabel = "Continue",
  nextDisabled = false,
  step,
  totalSteps,
  fillContent = false,
  secondaryAction,
  hideNext = false,
}: StepContainerProps) {
  const progress = Math.max(20, ((step) / totalSteps) * 100);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <LinearGradient
          colors={[colors.apex, "#FF6A26"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressFill, { width: `${progress}%` }]}
        />
      </View>

      {/* Step header */}
      <View style={styles.stepHeader}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.backCircle}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Polyline
                points="15 18 9 12 15 6"
                stroke={colors.ink2}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer38} />
        )}
        <Text style={styles.stepNum}>
          {step <= 6 ? "Getting to know you" : step <= 12 ? "Building your profile" : step <= 18 ? "Setting your targets" : step <= 27 ? "Designing your program" : "Almost done"}
        </Text>
        {onSkip ? (
          <TouchableOpacity onPress={onSkip}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer38} />
        )}
      </View>

      {/* Title pinned at top */}
      {!!title && (
        <View style={styles.titleArea}>
          <Text style={styles.title}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
      )}

      {/* Content centered in remaining space */}
      {fillContent ? (
        <View style={styles.bodyFill}>
          <View style={styles.contentFill}>{children}</View>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>{children}</View>
        </ScrollView>
      )}

      {/* Bottom CTA */}
      {!hideNext && (
        <View style={styles.bottomArea}>
          <TouchableOpacity
            onPress={onNext}
            disabled={nextDisabled}
            style={[styles.ctaBtn, nextDisabled && styles.ctaDisabled]}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaText}>{nextLabel}</Text>
          </TouchableOpacity>
          {secondaryAction && (
            <View style={styles.secondaryActionWrap}>{secondaryAction}</View>
          )}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  progressTrack: {
    height: 3,
    backgroundColor: colors.surface2,
    marginHorizontal: 24,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: 3,
    borderRadius: 3,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNum: {
    fontFamily: fonts.data,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 3,
    color: colors.ink3,
  },
  skipText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 13,
    color: colors.ink3,
  },
  spacer38: {
    width: 38,
    height: 38,
  },
  scroll: {
    flex: 1,
  },
  titleArea: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  bodyFill: {
    flex: 1,
    paddingHorizontal: 24,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    letterSpacing: -0.5,
    color: colors.ink,
    lineHeight: 30,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    lineHeight: 21,
    marginBottom: 0,
  },
  content: {},
  contentFill: {
    flex: 1,
    justifyContent: "center",
  },
  bottomArea: {
    paddingHorizontal: 24,
    paddingBottom: 44,
    paddingTop: 16,
  },
  ctaBtn: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.apex,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaDisabled: {
    opacity: 0.4,
  },
  ctaText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: colors.white,
    // textTransform removed — reserve uppercase for terminal CTAs only
  },
  secondaryActionWrap: {
    alignItems: "center",
    marginBottom: 12,
  },
});
