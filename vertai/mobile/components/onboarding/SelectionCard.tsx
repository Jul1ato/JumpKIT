import React from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { colors, fonts, spacing, radii } from "../../constants/theme";

interface SelectionCardProps {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
}

export default function SelectionCard({
  label,
  description,
  selected,
  onPress,
}: SelectionCardProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.card, selected && styles.cardSelected]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
      {description && (
        <Text style={[styles.desc, selected && styles.descSelected]}>
          {description}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  cardSelected: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  label: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 18,
    color: colors.ink,
  },
  labelSelected: {
    color: colors.apex,
  },
  desc: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    marginTop: 4,
  },
  descSelected: {
    color: colors.ink2,
  },
});
