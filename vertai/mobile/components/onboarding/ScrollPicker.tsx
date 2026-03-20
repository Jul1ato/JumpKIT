import React, { useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts } from "../../constants/theme";

const ITEM_HEIGHT = 48;
const VISIBLE_ITEMS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;

interface ScrollPickerProps {
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  width?: number;
}

export default function ScrollPicker({
  items,
  selectedIndex,
  onSelect,
  width = 90,
}: ScrollPickerProps) {
  const scrollRef = useRef<ScrollView>(null);
  const mounted = useRef(false);
  const lastHapticIndex = useRef<number>(-1);

  // Scroll to initial position
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: selectedIndex * ITEM_HEIGHT,
          animated: false,
        });
      }, 50);
    }
  }, [selectedIndex]);

  const handleScrollHaptic = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const idx = Math.round(y / ITEM_HEIGHT);
      if (idx !== lastHapticIndex.current) {
        lastHapticIndex.current = idx;
        try { Haptics.selectionAsync(); } catch {}
      }
    },
    []
  );

  const handleMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const index = Math.round(y / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(index, items.length - 1));
      onSelect(clamped);
    },
    [items.length, onSelect]
  );

  // Padding items so the first/last can be centered
  const padCount = Math.floor(VISIBLE_ITEMS / 2);

  return (
    <View style={[styles.container, { width, height: PICKER_HEIGHT }]}>
      {/* Selection highlight bar */}
      <View style={styles.highlight} pointerEvents="none" />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={handleScrollHaptic}
        onMomentumScrollEnd={handleMomentumEnd}
        contentContainerStyle={{
          paddingVertical: padCount * ITEM_HEIGHT,
        }}
      >
        {items.map((item, i) => {
          const isSelected = i === selectedIndex;
          return (
            <View key={`${item}-${i}`} style={styles.item}>
              <Text
                style={[
                  styles.itemText,
                  isSelected && styles.itemTextSelected,
                ]}
              >
                {item}
              </Text>
            </View>
          );
        })}
      </ScrollView>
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
    top: ITEM_HEIGHT * Math.floor(VISIBLE_ITEMS / 2),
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
  itemTextSelected: {
    fontSize: 28,
    color: colors.apex,
  },
});
