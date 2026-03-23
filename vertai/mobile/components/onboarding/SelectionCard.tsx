import React, { useCallback } from "react";
import { TouchableOpacity, View, Text, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing } from "../../constants/theme";

interface SelectionCardProps {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  iconSize?: "sm" | "md" | "lg";
  compact?: boolean;
  horizontal?: boolean;
}

export default function SelectionCard({
  label,
  description,
  selected,
  onPress,
  icon,
  iconSize = "md",
  compact = false,
  horizontal = false,
}: SelectionCardProps) {
  const handlePress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  }, [onPress]);

  const iconContainerStyle =
    iconSize === "lg"
      ? styles.iconLg
      : iconSize === "sm"
      ? styles.iconSm
      : styles.iconMd;

  return (
    <TouchableOpacity
      onPress={handlePress}
      style={[
        styles.card,
        selected && styles.cardSelected,
        compact && styles.cardCompact,
        horizontal && styles.cardHorizontal,
      ]}
      activeOpacity={0.7}
    >
      {icon && (
        <View
          style={[
            iconContainerStyle,
            selected && styles.iconSelected,
            compact && styles.iconCompactCenter,
            horizontal && styles.iconHorizontal,
          ]}
        >
          {icon}
        </View>
      )}
      <View style={horizontal ? styles.textColumn : undefined}>
        <Text
          style={[
            styles.label,
            compact && styles.labelCompact,
          ]}
        >
          {label}
        </Text>
        {description && !compact && (
          <Text style={styles.desc}>{description}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 18,
    position: "relative",
    overflow: "hidden",
  },
  cardSelected: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  cardCompact: {
    padding: 14,
    alignItems: "center",
    borderWidth: 1.5,
  },
  // Icon containers
  iconLg: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  iconMd: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  iconSm: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  iconSelected: {
    backgroundColor: "rgba(240,78,0,0.1)",
  },
  iconCompactCenter: {
    alignSelf: "center",
  },
  label: {
    fontFamily: fonts.display700,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 3,
  },
  labelCompact: {
    fontSize: 13,
    textAlign: "center",
    marginBottom: 0,
  },
  desc: {
    fontFamily: fonts.body,
    fontSize: 11.5,
    color: colors.ink3,
    lineHeight: 18,
  },
  // Horizontal layout
  cardHorizontal: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
  },
  iconHorizontal: {
    marginBottom: 0,
    marginRight: 14,
  },
  textColumn: {
    flex: 1,
  },
});
