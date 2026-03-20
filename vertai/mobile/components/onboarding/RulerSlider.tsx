import React, { useRef, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { colors, fonts } from "../../constants/theme";

interface RulerSliderProps {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  unit: string;
  unitLabel?: string;
}

const ITEM_HEIGHT = 14;
const RULER_HEIGHT = 300;

export default function RulerSlider({
  min,
  max,
  step: stepSize,
  value,
  onChange,
  formatValue,
  unit,
  unitLabel,
}: RulerSliderProps) {
  const scrollRef = useRef<ScrollView>(null);
  const lastHapticIndex = useRef<number>(-1);
  const steps = Math.round((max - min) / stepSize);

  const contentHeight = steps * ITEM_HEIGHT;
  const halfVisible = RULER_HEIGHT / 2;

  const handleScrollHaptic = useCallback(
    (event: any) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      const idx = Math.round(offsetY / ITEM_HEIGHT);
      if (idx !== lastHapticIndex.current) {
        lastHapticIndex.current = idx;
        Haptics.selectionAsync().catch(() => {})
      }
    },
    []
  );

  const handleScroll = useCallback(
    (event: any) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      const idx = Math.round(offsetY / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(steps, idx));
      const newVal = min + clamped * stepSize;
      if (newVal !== value) {
        onChange(newVal);
      }
    },
    [min, stepSize, steps, value, onChange]
  );

  // Build tick marks
  const ticks = [];
  for (let i = 0; i <= steps; i++) {
    const val = min + i * stepSize;
    const isMajor = val % (stepSize * 4) === 0 || i === 0 || i === steps;
    const isMinor = !isMajor && val % (stepSize * 2) === 0;
    ticks.push(
      <View
        key={i}
        style={[
          styles.tick,
          isMajor ? styles.tickMajor : isMinor ? styles.tickMinor : styles.tickMicro,
        ]}
      />
    );
  }

  // Build labels (show ~6 evenly spaced)
  const labelCount = 6;
  const labelStep = Math.max(1, Math.floor(steps / (labelCount - 1)));
  const labels = [];
  for (let i = 0; i < labelCount; i++) {
    const idx = i === labelCount - 1 ? steps : i * labelStep;
    const val = min + idx * stepSize;
    const centerIdx = Math.round((value - min) / stepSize);
    const dist = Math.abs(idx - centerIdx);
    const isFocus = dist === 0;
    const isMid = dist <= 1 && !isFocus;

    labels.push(
      <Text
        key={i}
        style={[
          styles.rulerLabel,
          isFocus
            ? styles.rlFocus
            : isMid
            ? styles.rlMid
            : styles.rlDim,
        ]}
      >
        {formatValue ? formatValue(val) : String(val)}
      </Text>
    );
  }

  const initialOffset = Math.round((value - min) / stepSize) * ITEM_HEIGHT;
  const displayValue = formatValue ? formatValue(value) : String(value);

  return (
    <View style={styles.container}>
      {/* Ruler pinned to left — absolutely positioned like HTML */}
      <View style={styles.rulerWrap}>
        <ScrollView
          ref={scrollRef}
          style={StyleSheet.absoluteFill}
          contentContainerStyle={{
            height: contentHeight + RULER_HEIGHT,
            paddingVertical: halfVisible,
          }}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          nestedScrollEnabled
          scrollEventThrottle={16}
          onScroll={handleScrollHaptic}
          onMomentumScrollEnd={handleScroll}
          onScrollEndDrag={handleScroll}
          contentOffset={{ x: 0, y: initialOffset }}
        >
          <View style={styles.tickTrack}>{ticks}</View>
        </ScrollView>

        {/* Pointer with dot */}
        <View style={styles.pointerRow} pointerEvents="none">
          <View style={styles.pointer} />
          <View style={styles.pointerDot} />
        </View>

        {/* Fade top */}
        <LinearGradient
          colors={[colors.bg, "rgba(247,245,240,0)"]}
          style={styles.fadeTop}
          pointerEvents="none"
        />
        {/* Fade bottom */}
        <LinearGradient
          colors={["rgba(247,245,240,0)", colors.bg]}
          style={styles.fadeBottom}
          pointerEvents="none"
        />

        {/* Labels column */}
        <View style={styles.labelsColumn}>{labels}</View>
      </View>

      {/* Value display — centered in the full container width */}
      <View style={styles.valueArea}>
        <Text style={styles.valueText}>{displayValue}</Text>
        <Text style={styles.valueUnit}>
          {unitLabel || unit}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingVertical: 10,
    minHeight: RULER_HEIGHT + 20,
  },
  // Ruler is absolutely positioned on the left, like HTML .ruler-wrap
  rulerWrap: {
    position: "absolute",
    left: 0,
    top: "50%",
    width: 72,
    height: RULER_HEIGHT,
    marginTop: -(RULER_HEIGHT / 2),
  },
  tickTrack: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 48,
    justifyContent: "space-between",
  },
  tick: {
    height: 1.5,
    borderRadius: 1,
  },
  tickMajor: {
    backgroundColor: colors.borderDark,
    width: 48,
  },
  tickMinor: {
    backgroundColor: colors.border,
    width: 28,
    marginLeft: 20,
  },
  tickMicro: {
    backgroundColor: colors.border,
    width: 14,
    marginLeft: 34,
    opacity: 0.5,
  },
  pointerRow: {
    position: "absolute",
    top: "50%",
    left: 48,
    flexDirection: "row",
    alignItems: "center",
    marginTop: -1.5,
    zIndex: 3,
  },
  pointer: {
    width: 28,
    height: 3,
    backgroundColor: colors.apex,
    borderRadius: 2,
  },
  pointerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.apex,
    marginLeft: -2,
  },
  fadeTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 80,
    zIndex: 2,
  },
  fadeBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    zIndex: 2,
  },
  labelsColumn: {
    position: "absolute",
    left: 2,
    top: 0,
    bottom: 0,
    justifyContent: "space-between",
    paddingVertical: 6,
    zIndex: 1,
  },
  rulerLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  rlDim: {
    color: colors.border,
  },
  rlMid: {
    color: colors.borderDark,
  },
  rlFocus: {
    color: colors.ink3,
  },
  // Value is in normal flow, centered by the parent container
  valueArea: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 4,
  },
  valueText: {
    fontFamily: fonts.displayBold,
    fontSize: 80,
    fontWeight: "900",
    color: colors.ink,
    lineHeight: 80,
  },
  valueUnit: {
    fontFamily: fonts.data,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 4,
    textTransform: "uppercase",
    color: colors.ink3,
    marginTop: 8,
  },
});
