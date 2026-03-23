import React, { useRef, useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Dimensions } from "react-native";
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
  orientation?: "vertical" | "horizontal";
}

const ITEM_SIZE = 14;
const RULER_SIZE_V = 300;
const SCREEN_WIDTH = Dimensions.get("window").width;
const RULER_SIZE_H = SCREEN_WIDTH - 48;

export default function RulerSlider({
  min,
  max,
  step: stepSize,
  value,
  onChange,
  formatValue,
  unit,
  unitLabel,
  orientation = "vertical",
}: RulerSliderProps) {
  const isHorizontal = orientation === "horizontal";
  const scrollRef = useRef<ScrollView>(null);
  const lastHapticIndex = useRef<number>(-1);
  const steps = Math.round((max - min) / stepSize);

  const contentSize = steps * ITEM_SIZE;
  const rulerSize = isHorizontal ? RULER_SIZE_H : RULER_SIZE_V;
  const halfVisible = rulerSize / 2;

  const lastValueRef = useRef(value);

  const handleScroll = useCallback(
    (event: any) => {
      const offset = isHorizontal
        ? event.nativeEvent.contentOffset.x
        : event.nativeEvent.contentOffset.y;
      const idx = Math.round(offset / ITEM_SIZE);
      const clamped = Math.max(0, Math.min(steps, idx));
      const newVal = min + clamped * stepSize;

      if (idx !== lastHapticIndex.current) {
        lastHapticIndex.current = idx;
        Haptics.selectionAsync().catch(() => {});
      }

      if (newVal !== lastValueRef.current) {
        lastValueRef.current = newVal;
        onChange(newVal);
      }
    },
    [min, stepSize, steps, onChange, isHorizontal]
  );

  const initialOffset = Math.round((value - min) / stepSize) * ITEM_SIZE;
  const displayValue = formatValue ? formatValue(value) : String(value);

  // Build tick marks
  const ticks = [];
  for (let i = 0; i <= steps; i++) {
    const val = min + i * stepSize;
    if (isHorizontal) {
      const isMajor = val % (stepSize * 10) === 0 || i === 0 || i === steps;
      const isMid = !isMajor && val % (stepSize * 5) === 0;
      ticks.push(
        <View
          key={i}
          style={[
            hStyles.tick,
            isMajor ? hStyles.tickMajor : isMid ? hStyles.tickMinor : hStyles.tickMicro,
          ]}
        />
      );
    } else {
      const isMajor = val % (stepSize * 4) === 0 || i === 0 || i === steps;
      const isMinor = !isMajor && val % (stepSize * 2) === 0;
      ticks.push(
        <View
          key={i}
          style={[
            vStyles.tick,
            isMajor ? vStyles.tickMajor : isMinor ? vStyles.tickMinor : vStyles.tickMicro,
          ]}
        />
      );
    }
  }

  // Build labels
  const labelCount = isHorizontal ? 7 : 6;
  const labelStep = Math.max(1, Math.floor(steps / (labelCount - 1)));
  const labels = [];
  for (let i = 0; i < labelCount; i++) {
    const idx = i === labelCount - 1 ? steps : i * labelStep;
    const val = min + idx * stepSize;

    if (isHorizontal) {
      labels.push(
        <Text key={i} style={sharedStyles.rulerLabel}>
          {formatValue ? formatValue(val) : String(val)}
        </Text>
      );
    } else {
      const centerIdx = Math.round((value - min) / stepSize);
      const dist = Math.abs(idx - centerIdx);
      const isFocus = dist === 0;
      const isMid = dist <= 1 && !isFocus;
      labels.push(
        <Text
          key={i}
          style={[
            sharedStyles.rulerLabel,
            isFocus ? vStyles.rlFocus : isMid ? vStyles.rlMid : vStyles.rlDim,
          ]}
        >
          {formatValue ? formatValue(val) : String(val)}
        </Text>
      );
    }
  }

  // ─── Horizontal layout ───
  if (isHorizontal) {
    return (
      <View style={hStyles.container}>
        <View style={hStyles.valueArea}>
          <Text style={hStyles.valueText}>{displayValue}</Text>
          <Text style={sharedStyles.valueUnit}>{unitLabel || unit}</Text>
        </View>

        <View style={[hStyles.rulerWrap, { width: RULER_SIZE_H }]}>
          <ScrollView
            ref={scrollRef}
            horizontal
            style={StyleSheet.absoluteFill}
            contentContainerStyle={{
              width: contentSize + RULER_SIZE_H,
              paddingHorizontal: halfVisible,
            }}
            showsHorizontalScrollIndicator={false}
            snapToInterval={ITEM_SIZE}
            decelerationRate="fast"
            nestedScrollEnabled
            scrollEventThrottle={16}
            onScroll={handleScroll}
            contentOffset={{ x: initialOffset, y: 0 }}
          >
            <View style={hStyles.tickTrack}>{ticks}</View>
          </ScrollView>

          {/* Center pointer */}
          <View style={hStyles.pointerColumn} pointerEvents="none">
            <View style={hStyles.pointerDot} />
            <View style={hStyles.pointer} />
          </View>

          {/* Fade left */}
          <LinearGradient
            colors={[colors.bg, "rgba(247,245,240,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={hStyles.fadeLeft}
            pointerEvents="none"
          />
          {/* Fade right */}
          <LinearGradient
            colors={["rgba(247,245,240,0)", colors.bg]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={hStyles.fadeRight}
            pointerEvents="none"
          />
        </View>

        <View style={[hStyles.labelsRow, { width: RULER_SIZE_H }]}>{labels}</View>
      </View>
    );
  }

  // ─── Vertical layout (default) ───
  return (
    <View style={vStyles.container}>
      <View style={vStyles.rulerWrap}>
        <ScrollView
          ref={scrollRef}
          style={StyleSheet.absoluteFill}
          contentContainerStyle={{
            height: contentSize + RULER_SIZE_V,
            paddingVertical: halfVisible,
          }}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_SIZE}
          decelerationRate="fast"
          nestedScrollEnabled
          scrollEventThrottle={16}
          onScroll={handleScroll}
          contentOffset={{ x: 0, y: initialOffset }}
        >
          <View style={vStyles.tickTrack}>{ticks}</View>
        </ScrollView>

        {/* Pointer with dot */}
        <View style={vStyles.pointerRow} pointerEvents="none">
          <View style={vStyles.pointer} />
          <View style={vStyles.pointerDot} />
        </View>

        {/* Fade top */}
        <LinearGradient
          colors={[colors.bg, "rgba(247,245,240,0)"]}
          style={vStyles.fadeTop}
          pointerEvents="none"
        />
        {/* Fade bottom */}
        <LinearGradient
          colors={["rgba(247,245,240,0)", colors.bg]}
          style={vStyles.fadeBottom}
          pointerEvents="none"
        />

        {/* Labels column */}
        <View style={vStyles.labelsColumn}>{labels}</View>
      </View>

      <View style={vStyles.valueArea}>
        <Text style={vStyles.valueText}>{displayValue}</Text>
        <Text style={sharedStyles.valueUnit}>{unitLabel || unit}</Text>
      </View>
    </View>
  );
}

// ─── Shared styles ───
const sharedStyles = StyleSheet.create({
  rulerLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.ink3,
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

// ─── Vertical styles ───
const vStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingVertical: 10,
    minHeight: RULER_SIZE_V + 20,
  },
  rulerWrap: {
    position: "absolute",
    left: 0,
    top: "50%",
    width: 72,
    height: RULER_SIZE_V,
    marginTop: -(RULER_SIZE_V / 2),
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
  rlDim: {
    color: colors.border,
  },
  rlMid: {
    color: colors.borderDark,
  },
  rlFocus: {
    color: colors.ink3,
  },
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
});

// ─── Horizontal styles ───
const RULER_HEIGHT_H = 80;

const hStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  valueArea: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  valueText: {
    fontFamily: fonts.displayBold,
    fontSize: 72,
    fontWeight: "900",
    color: colors.ink,
    lineHeight: 72,
  },
  rulerWrap: {
    height: RULER_HEIGHT_H,
    position: "relative",
    overflow: "hidden",
  },
  tickTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 56,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  tick: {
    width: 1.5,
    borderRadius: 1,
  },
  tickMajor: {
    backgroundColor: colors.borderDark,
    height: 48,
  },
  tickMinor: {
    backgroundColor: colors.border,
    height: 28,
  },
  tickMicro: {
    backgroundColor: colors.border,
    height: 14,
    opacity: 0.5,
  },
  pointerColumn: {
    position: "absolute",
    left: "50%",
    top: 0,
    alignItems: "center",
    marginLeft: -1.5,
    zIndex: 3,
  },
  pointer: {
    width: 3,
    height: 56,
    backgroundColor: colors.apex,
    borderRadius: 2,
  },
  pointerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.apex,
    marginBottom: -2,
  },
  fadeLeft: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 60,
    zIndex: 2,
  },
  fadeRight: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 60,
    zIndex: 2,
  },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    marginTop: 4,
  },
});
