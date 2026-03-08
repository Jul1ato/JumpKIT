import React from "react";
import { View, TextInput, Text, StyleSheet } from "react-native";
import { colors, fonts, spacing, radii } from "../../constants/theme";

interface NumericInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  unit?: string;
  label?: string;
}

export default function NumericInput({
  value,
  onChangeText,
  placeholder,
  unit,
  label,
}: NumericInputProps) {
  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          keyboardType="numeric"
          placeholder={placeholder}
          placeholderTextColor={colors.ink3}
        />
        {unit && <Text style={styles.unit}>{unit}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.md,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink2,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.data,
    fontSize: 24,
    color: colors.ink,
  },
  unit: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    color: colors.ink3,
    marginLeft: spacing.sm,
  },
});
