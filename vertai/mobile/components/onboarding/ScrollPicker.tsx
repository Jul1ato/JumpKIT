import React, { useRef, useEffect, useCallback, useMemo } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedRef,
  Extrapolation,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { colors, fonts } from "../../constants/theme";

const ITEM_HEIGHT = 48;
const VISIBLE_ITEMS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;
const REPEAT_COUNT = 3;
const PAD_COUNT = Math.floor(VISIBLE_ITEMS / 2);

interface ScrollPickerProps {
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  width?: number;
}

/* ─── Animated item: runs entirely on UI thread ─── */

const PickerItem = React.memo(
  ({
    label,
    globalIndex,
    scrollY,
  }: {
    label: string;
    globalIndex: number;
    scrollY: Animated.SharedValue<number>;
  }) => {
    const itemCenter = (globalIndex + PAD_COUNT) * ITEM_HEIGHT + ITEM_HEIGHT / 2;

    const animatedStyle = useAnimatedStyle(() => {
      const viewportCenter = scrollY.value + PICKER_HEIGHT / 2;
      const diff = itemCenter - viewportCenter;

      const fontSize = interpolate(
        diff,
        [-ITEM_HEIGHT, 0, ITEM_HEIGHT],
        [22, 28, 22],
        Extrapolation.CLAMP
      );

      const colorProgress = interpolate(
        diff,
        [-ITEM_HEIGHT * 0.5, 0, ITEM_HEIGHT * 0.5],
        [0, 1, 0],
        Extrapolation.CLAMP
      );

      const color = interpolateColor(
        colorProgress,
        [0, 1],
        [colors.ink3, colors.apex]
      );

      return { fontSize, color };
    });

    return (
      <View style={styles.item}>
        <Animated.Text style={[styles.itemText, animatedStyle]}>
          {label}
        </Animated.Text>
      </View>
    );
  }
);

/* ─── Main picker ─── */

export default function ScrollPicker({
  items,
  selectedIndex,
  onSelect,
  width = 90,
}: ScrollPickerProps) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const mounted = useRef(false);
  const scrollY = useSharedValue(0);
  const lastHapticIdx = useSharedValue(-1);
  const len = items.length;
  const homeOffset = len; // middle copy starts at index `len`

  const repeatedItems = useMemo(() => {
    const result: { label: string; globalIndex: number }[] = [];
    for (let r = 0; r < REPEAT_COUNT; r++) {
      for (let i = 0; i < len; i++) {
        result.push({ label: items[i], globalIndex: r * len + i });
      }
    }
    return result;
  }, [items, len]);

  // Scroll to middle copy on mount
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: (homeOffset + selectedIndex) * ITEM_HEIGHT,
          animated: false,
        });
      }, 50);
    }
  }, [selectedIndex, homeOffset]);

  const triggerHaptic = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const handleSelect = useCallback(
    (realIdx: number) => {
      onSelect(realIdx);
    },
    [onSelect]
  );

  const resetScroll = useCallback(
    (targetY: number) => {
      scrollRef.current?.scrollTo({ y: targetY, animated: false });
    },
    []
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;

      const idx = Math.round(event.contentOffset.y / ITEM_HEIGHT);
      const realIdx = ((idx % len) + len) % len;
      if (realIdx !== lastHapticIdx.value) {
        lastHapticIdx.value = realIdx;
        runOnJS(triggerHaptic)();
      }
    },
    onMomentumEnd: (event) => {
      const y = event.contentOffset.y;
      const idx = Math.round(y / ITEM_HEIGHT);
      const realIdx = ((idx % len) + len) % len;
      runOnJS(handleSelect)(realIdx);

      // Silent reset to center copy
      const targetY = (homeOffset + realIdx) * ITEM_HEIGHT;
      if (Math.abs(y - targetY) > ITEM_HEIGHT * 0.5) {
        runOnJS(resetScroll)(targetY);
      }
    },
  });

  return (
    <View style={[styles.container, { width, height: PICKER_HEIGHT }]}>
      <View style={styles.highlight} pointerEvents="none" />

      <Animated.ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={scrollHandler}
        nestedScrollEnabled
        contentContainerStyle={{
          paddingVertical: PAD_COUNT * ITEM_HEIGHT,
        }}
      >
        {repeatedItems.map((item) => (
          <PickerItem
            key={item.globalIndex}
            label={item.label}
            globalIndex={item.globalIndex}
            scrollY={scrollY}
          />
        ))}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    overflow: "hidden",
  },
  highlight: {
    position: "absolute",
    top: ITEM_HEIGHT * PAD_COUNT,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    backgroundColor: colors.apexLight,
    borderRadius: 10,
    zIndex: 0,
  },
  item: {
    height: ITEM_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  itemText: {
    fontFamily: fonts.data,
    fontSize: 22,
    color: colors.ink3,
  },
});
