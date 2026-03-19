import { useState, useRef } from 'react';
import { StyleSheet, View, Text, Image, ScrollView, Dimensions, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { colors, fonts, radii, spacing } from '@/constants/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = SCREEN_WIDTH - spacing.lg * 2;
const CARD_GAP = spacing.sm;

interface KeyFrameViewerProps {
  frames: {
    takeoff?: string;
    peak?: string;
    landing?: string;
  };
}

const PHASE_LABELS: Record<string, string> = {
  takeoff: 'Takeoff',
  peak: 'Peak Height',
  landing: 'Landing',
};

export default function KeyFrameViewer({ frames }: KeyFrameViewerProps) {
  const entries = (['takeoff', 'peak', 'landing'] as const)
    .filter((key) => frames[key])
    .map((key) => ({ key, label: PHASE_LABELS[key], uri: frames[key]! }));

  const [activeIdx, setActiveIdx] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  if (entries.length === 0) return null;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (CARD_WIDTH + CARD_GAP));
    setActiveIdx(Math.min(idx, entries.length - 1));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled={false}
        snapToInterval={CARD_WIDTH + CARD_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {entries.map((entry) => (
          <View key={entry.key} style={styles.card}>
            <Image source={{ uri: entry.uri }} style={styles.image} resizeMode="contain" />
            <Text style={styles.phaseLabel}>{entry.label}</Text>
          </View>
        ))}
      </ScrollView>

      {entries.length > 1 && (
        <View style={styles.dots}>
          {entries.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === activeIdx && styles.dotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: CARD_GAP,
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.ink,
  },
  phaseLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink2,
    textAlign: 'center',
    paddingVertical: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotActive: {
    backgroundColor: colors.signal,
    width: 18,
    borderRadius: 3,
  },
});
