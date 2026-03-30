import React, { useRef, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  Animated,
  LayoutChangeEvent,
} from "react-native";
import * as Haptics from "expo-haptics";
import Svg, { Path, Circle as SvgCircle } from "react-native-svg";
import { colors, fonts } from "../../constants/theme";

// Hourglass — taking your time
function SlowIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 22h14" />
      <Path d="M5 2h14" />
      <Path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
      <Path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
    </Svg>
  );
}

// Crosshair / target — precision, sweet spot
function RecommendedIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <SvgCircle cx={12} cy={12} r={10} />
      <SvgCircle cx={12} cy={12} r={6} />
      <SvgCircle cx={12} cy={12} r={2} />
    </Svg>
  );
}

// Rocket — speed, acceleration
function FastIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <Path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <Path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <Path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </Svg>
  );
}

interface TimelineOption {
  value: string;
  verticalGain: string;
  months: string;
  description: string;
  trainingDays: string;
}

interface TimelineSliderProps {
  options: TimelineOption[];
  selectedValue: string;
  onChange: (value: string) => void;
  useMetric?: boolean;
}

const THUMB_SIZE = 32;
const TRACK_HEIGHT = 8;

export default function TimelineSlider({
  options,
  selectedValue,
  onChange,
  useMetric = false,
}: TimelineSliderProps) {
  const trackWidth = useRef(280);
  const trackX = useRef(0);
  const lastSnappedIndex = useRef(-1);
  const animatedThumb = useRef(new Animated.Value(0)).current;
  const animatedFill = useRef(new Animated.Value(0)).current;
  const [displayIndex, setDisplayIndex] = useState(-1);

  const maxIndex = options.length - 1;

  const selectedIndex = options.findIndex((o) => o.value === selectedValue);
  const currentIndex =
    selectedIndex >= 0 ? selectedIndex : Math.floor(options.length / 2);

  const indexToFraction = (index: number) =>
    maxIndex === 0 ? 0 : index / maxIndex;

  const fractionToIndex = (fraction: number) =>
    Math.round(Math.max(0, Math.min(1, fraction)) * maxIndex);

  const getThumbPosition = (fraction: number, width: number) =>
    fraction * (width - THUMB_SIZE);

  const isDragging = useRef(false);

  const animateTo = (fraction: number) => {
    // Stop any running animations before starting new ones
    animatedThumb.stopAnimation();
    animatedFill.stopAnimation();
    const w = trackWidth.current;
    const thumbPos = getThumbPosition(fraction, w);
    const fillWidth = thumbPos + THUMB_SIZE / 2;
    Animated.parallel([
      Animated.spring(animatedThumb, {
        toValue: thumbPos,
        useNativeDriver: false,
        friction: 8,
        tension: 120,
      }),
      Animated.spring(animatedFill, {
        toValue: fillWidth,
        useNativeDriver: false,
        friction: 8,
        tension: 120,
      }),
    ]).start();
  };

  const snapRef = useRef<(x: number) => void>(() => {});
  snapRef.current = (locationX: number) => {
    const w = trackWidth.current;
    const fraction = Math.max(0, Math.min(1, locationX / w));
    const snappedIndex = fractionToIndex(fraction);

    // Stop any spring animations so they don't fight with setValue
    animatedThumb.stopAnimation();
    animatedFill.stopAnimation();

    const thumbPos = getThumbPosition(fraction, w);
    const fillWidth = thumbPos + THUMB_SIZE / 2;
    animatedThumb.setValue(thumbPos);
    animatedFill.setValue(fillWidth);

    if (snappedIndex !== lastSnappedIndex.current) {
      lastSnappedIndex.current = snappedIndex;
      setDisplayIndex(snappedIndex);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const opt = options[snappedIndex];
      if (opt) onChange(opt.value);
    }
  };

  const snapToNearest = useRef<() => void>(() => {});
  snapToNearest.current = () => {
    const idx =
      lastSnappedIndex.current >= 0 ? lastSnappedIndex.current : currentIndex;
    const fraction = indexToFraction(idx);
    animateTo(fraction);
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          isDragging.current = true;
          animatedThumb.stopAnimation();
          animatedFill.stopAnimation();
          const x = evt.nativeEvent.pageX - trackX.current;
          snapRef.current(x);
        },
        onPanResponderMove: (evt) => {
          const x = evt.nativeEvent.pageX - trackX.current;
          snapRef.current(x);
        },
        onPanResponderRelease: () => {
          isDragging.current = false;
          snapToNearest.current();
        },
        onPanResponderTerminate: () => {
          isDragging.current = false;
          snapToNearest.current();
        },
      }),
    []
  );

  const onTrackLayout = (e: LayoutChangeEvent) => {
    trackWidth.current = e.nativeEvent.layout.width;
    (e.target as any)?.measureInWindow?.((x: number) => {
      trackX.current = x;
    });
    const fraction = indexToFraction(currentIndex);
    const thumbPos = getThumbPosition(fraction, e.nativeEvent.layout.width);
    const fillWidth = thumbPos + THUMB_SIZE / 2;
    animatedThumb.setValue(thumbPos);
    animatedFill.setValue(fillWidth);
  };

  useEffect(() => {
    if (selectedValue === "") {
      const midIdx = Math.floor(options.length / 2);
      onChange(options[midIdx].value);
      setDisplayIndex(midIdx);
      lastSnappedIndex.current = midIdx;
    } else {
      setDisplayIndex(currentIndex);
      lastSnappedIndex.current = currentIndex;
    }
  }, []);

  useEffect(() => {
    if (selectedIndex >= 0) {
      animateTo(indexToFraction(selectedIndex));
    }
  }, [selectedIndex]);

  const activeIndex = displayIndex >= 0 ? displayIndex : currentIndex;
  const selected = options[activeIndex];

  const SLIDER_LABELS = [
    { text: "Slow", Icon: SlowIcon, activeRange: [0, 1, 2, 3] },
    { text: "Recommended", Icon: RecommendedIcon, activeRange: [4, 5, 6] },
    { text: "Fast", Icon: FastIcon, activeRange: [7, 8, 9, 10] },
  ];

  return (
    <View style={styles.container}>
      {/* Prominent metric display */}
      <View style={styles.metricDisplay}>
        <Text style={styles.metricLabel}>Vertical gain per week</Text>
        <Text style={styles.metricValue}>{useMetric ? (parseFloat(selected.verticalGain) * 2.54).toFixed(1) : selected.verticalGain}{useMetric ? " cm" : '"'}</Text>
      </View>

      {/* Slider track */}
      <View
        style={styles.sliderArea}
        onLayout={onTrackLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.track}>
          <Animated.View
            style={[styles.trackFill, { width: animatedFill }]}
          />
        </View>

        {/* Tick marks */}
        {options.map((_, i) => {
          const fraction = indexToFraction(i);
          const tickLeft =
            fraction * (trackWidth.current - THUMB_SIZE) + THUMB_SIZE / 2 - 3;
          return (
            <View
              key={i}
              style={[
                styles.tick,
                { left: tickLeft },
                i <= activeIndex && styles.tickActive,
              ]}
            />
          );
        })}

        {/* Animated thumb */}
        <Animated.View style={[styles.thumb, { left: animatedThumb }]}>
          <View style={styles.thumbInner} />
        </Animated.View>
      </View>

      {/* Labels with icons */}
      <View style={styles.labelsRow}>
        {SLIDER_LABELS.map((item, i) => {
          const isActive = item.activeRange.includes(activeIndex);
          const iconColor = isActive ? colors.apex : colors.ink3;
          return (
            <View key={i} style={styles.labelColumn}>
              <Text
                style={[styles.labelText, isActive && styles.labelTextActive]}
              >
                {item.text}
              </Text>
              <View
                style={[styles.labelIcon, isActive && styles.labelIconActive]}
              >
                <item.Icon color={iconColor} />
              </View>
            </View>
          );
        })}
      </View>

      {/* Info card with left border */}
      <View style={styles.infoCard}>
        <View style={styles.infoCardLeftBorder} />
        <View style={styles.infoCardContent}>
          <Text style={styles.infoTitle}>
            You will reach your goal in{" "}
            <Text style={styles.infoHighlight}>
              {selected.months} months
            </Text>
          </Text>
          <Text style={styles.infoDescription}>{selected.description}</Text>
          <Text style={styles.infoSecondary}>
            Recommended training: {selected.trainingDays}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingHorizontal: 4,
    paddingTop: 16,
  },

  // Metric display
  metricDisplay: {
    alignItems: "center",
    marginBottom: 36,
    paddingTop: 8,
  },
  metricLabel: {
    fontFamily: fonts.data,
    fontSize: 13,
    letterSpacing: 2,
    textTransform: "uppercase",
    color: colors.ink3,
    marginBottom: 8,
  },
  metricValue: {
    fontFamily: fonts.display,
    fontSize: 48,
    color: colors.ink,
    textAlign: "center",
  },

  // Slider
  sliderArea: {
    width: "100%",
    height: 56,
    justifyContent: "center",
    position: "relative",
  },
  track: {
    height: TRACK_HEIGHT,
    backgroundColor: colors.surface2,
    borderRadius: TRACK_HEIGHT / 2,
    width: "100%",
    overflow: "hidden",
  },
  trackFill: {
    height: TRACK_HEIGHT,
    backgroundColor: colors.apex,
    borderRadius: TRACK_HEIGHT / 2,
  },
  tick: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    top: (56 - 6) / 2,
  },
  tickActive: {
    backgroundColor: colors.apex,
  },
  thumb: {
    position: "absolute",
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.white,
    top: (56 - THUMB_SIZE) / 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.apex,
  },

  // Labels with icons
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 10,
  },
  labelColumn: {
    alignItems: "center",
    gap: 6,
  },
  labelText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.ink3,
  },
  labelTextActive: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
  },
  labelIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  labelIconActive: {
    backgroundColor: colors.apexLight,
  },

  // Info card
  infoCard: {
    marginTop: 28,
    width: "100%",
    backgroundColor: colors.surface,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
  },
  infoCardLeftBorder: {
    width: 4,
    backgroundColor: colors.apex,
  },
  infoCardContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  infoTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 6,
  },
  infoHighlight: {
    fontFamily: fonts.display,
    color: colors.apex,
    textDecorationLine: "underline",
  },
  infoDescription: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    lineHeight: 20,
  },
  infoSecondary: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.ink2,
    marginTop: 6,
  },
});
