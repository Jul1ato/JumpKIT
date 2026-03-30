import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import Svg, { Path } from "react-native-svg";
import { colors, fonts } from "../../constants/theme";
import { setEditResult } from "./_editBridge";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const FOCUS_OPTIONS = [
  { value: "max_vertical", label: "Max vertical height", description: "Pure power and explosiveness above all." },
  { value: "explosiveness", label: "Overall explosiveness", description: "Speed, quickness, and reactive power." },
  { value: "strength", label: "Strength foundation", description: "Build raw strength to unlock future gains." },
  { value: "balanced", label: "Balanced program", description: "Equal focus on all athletic qualities." },
];

const COMMITMENT_OPTIONS = [
  { value: "all_in", label: "All in", description: "I'll follow the program exactly as prescribed." },
  { value: "serious", label: "Serious", description: "I'll train consistently but life happens." },
  { value: "exploring", label: "Exploring", description: "I want to see what's possible before going hard." },
];

export default function EditBlueprintScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    card: string;
    trainingDays: string;
    goalVert: string;
    currentVert: string;
    useMetric: string;
    focusPriority: string;
    commitmentLevel: string;
  }>();

  const card = params.card;

  // Local state initialized from params
  const [trainingDays, setTrainingDays] = useState<number[]>(
    params.trainingDays ? JSON.parse(params.trainingDays) : []
  );
  const [goalVert, setGoalVert] = useState(Number(params.goalVert) || 30);
  const currentVert = Number(params.currentVert) || 20;
  const useMetric = params.useMetric === "true";
  const [focusPriority, setFocusPriority] = useState(params.focusPriority || "balanced");
  const [commitmentLevel, setCommitmentLevel] = useState(params.commitmentLevel || "serious");

  const title =
    card === "readiness" ? "Readiness"
    : card === "potential" ? "Potential"
    : card === "focus" ? "Focus Area"
    : "Timeline";

  const subtitle =
    card === "readiness" ? "Select which days you'll train — more days = higher readiness"
    : card === "potential" ? "Set your vertical jump target"
    : card === "focus" ? "Choose your primary training focus"
    : "Your commitment level determines how fast you'll progress";

  const handleDone = () => {
    setEditResult({
      card: card || "",
      trainingDays,
      goalVert,
      focusPriority,
      commitmentLevel,
    });
    router.back();
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.container}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d="M15 18l-6-6 6-6" stroke={colors.ink2} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </TouchableOpacity>
          <Text style={s.headerTitle}>{title}</Text>
          <View style={s.backBtn} />
        </View>

        {/* Content */}
        <View style={s.content}>
          <Text style={s.subtitle}>{subtitle}</Text>

          {/* Readiness: Training days */}
          {card === "readiness" && (
            <View style={s.section}>
              <View style={s.daysGrid}>
                {DAY_LABELS.map((label, i) => {
                  const dayNum = i + 1;
                  const selected = trainingDays.includes(dayNum);
                  return (
                    <TouchableOpacity
                      key={dayNum}
                      onPress={() => {
                        const next = selected
                          ? trainingDays.filter((d) => d !== dayNum)
                          : [...trainingDays, dayNum].sort();
                        if (next.length >= 3 && next.length <= 6) {
                          setTrainingDays(next);
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        }
                      }}
                      style={[s.dayChip, selected && s.dayChipActive]}
                      activeOpacity={0.7}
                    >
                      <Text style={[s.dayChipText, selected && s.dayChipTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={s.hint}>{trainingDays.length} days selected (3-6 required)</Text>
            </View>
          )}

          {/* Potential: Goal vertical */}
          {card === "potential" && (
            <View style={s.section}>
              <View style={s.stepperContainer}>
                <TouchableOpacity
                  style={s.stepperBtn}
                  onPress={() => {
                    setGoalVert(Math.max(goalVert - 1, currentVert + 1));
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={s.stepperBtnText}>−</Text>
                </TouchableOpacity>
                <View style={s.stepperValueWrap}>
                  <Text style={s.stepperValue}>{goalVert}</Text>
                  <Text style={s.stepperUnit}>{useMetric ? "cm" : "inches"}</Text>
                </View>
                <TouchableOpacity
                  style={s.stepperBtn}
                  onPress={() => {
                    setGoalVert(goalVert + 1);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={s.stepperBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Focus: Priority selection */}
          {card === "focus" && (
            <View style={s.section}>
              {FOCUS_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    setFocusPriority(opt.value);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  style={[s.optionRow, focusPriority === opt.value && s.optionRowActive]}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.optionLabel, focusPriority === opt.value && s.optionLabelActive]}>{opt.label}</Text>
                    <Text style={s.optionDesc}>{opt.description}</Text>
                  </View>
                  {focusPriority === opt.value && (
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                      <Path d="M5 13l4 4L19 7" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Timeline: Commitment level */}
          {card === "timeline" && (
            <View style={s.section}>
              {COMMITMENT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    setCommitmentLevel(opt.value);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  style={[s.optionRow, commitmentLevel === opt.value && s.optionRowActive]}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.optionLabel, commitmentLevel === opt.value && s.optionLabelActive]}>{opt.label}</Text>
                    <Text style={s.optionDesc}>{opt.description}</Text>
                  </View>
                  {commitmentLevel === opt.value && (
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                      <Path d="M5 13l4 4L19 7" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Done CTA */}
        <View style={s.footer}>
          <TouchableOpacity style={s.doneBtn} activeOpacity={0.85} onPress={handleDone}>
            <Text style={s.doneBtnText}>Save Changes</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    marginBottom: 28,
    lineHeight: 22,
  },
  section: {
    gap: 12,
  },
  // Training days
  daysGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  dayChip: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    minWidth: 70,
    alignItems: "center",
  },
  dayChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  dayChipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink2,
  },
  dayChipTextActive: {
    color: colors.white,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginTop: 4,
  },
  // Stepper
  stepperContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    paddingVertical: 32,
  },
  stepperBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnText: {
    fontFamily: fonts.data,
    fontSize: 32,
    color: colors.ink,
    lineHeight: 36,
  },
  stepperValueWrap: {
    alignItems: "center",
    minWidth: 100,
  },
  stepperValue: {
    fontFamily: fonts.displayBold,
    fontSize: 56,
    letterSpacing: -2,
    color: colors.ink,
  },
  stepperUnit: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    marginTop: 2,
  },
  // Option rows
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  optionRowActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  optionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.ink2,
  },
  optionLabelActive: {
    color: colors.ink,
  },
  optionDesc: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginTop: 3,
    lineHeight: 18,
  },
  // Footer
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 44,
    paddingTop: 16,
  },
  doneBtn: {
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
  doneBtnText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: colors.white,
  },
});
