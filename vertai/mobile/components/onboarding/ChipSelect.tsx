import React from "react";
import { View, TouchableOpacity, Text, StyleSheet } from "react-native";
import { colors, fonts, spacing, radii } from "../../constants/theme";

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
            onPress={() => onToggle(opt.value)}
            style={[styles.chip, active && styles.chipActive]}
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
    gap: spacing.sm,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  chipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
  },
  chipTextActive: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
  },
});
