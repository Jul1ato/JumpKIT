import React from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing } from "../../constants/theme";

interface ChipSelectProps {
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}

export default function ChipSelect({
  options,
  selected,
  onToggle,
}: ChipSelectProps) {
  return (
    <View style={styles.container}>
      {options.map((opt) => {
        const active = selected.includes(opt.value);
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
              onToggle(opt.value);
            }}
            style={[styles.chip, active && styles.chipActive]}
            activeOpacity={0.7}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 50,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.apex,
    borderColor: colors.apex,
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  chipText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 13,
    color: colors.ink2,
  },
  chipTextActive: {
    color: colors.white,
  },
});
