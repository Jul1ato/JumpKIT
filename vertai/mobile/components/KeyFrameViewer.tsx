import { useState, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  Dimensions,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line } from 'react-native-svg';
import { colors, fonts, radii, spacing } from '@/constants/theme';
import type { MeasurementSet, AnalysisItem } from '@/services/api';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = SCREEN_WIDTH - spacing.lg * 2;
const CARD_GAP = spacing.sm;

// Which metrics to show as overlays for each phase
const PHASE_METRICS: Record<string, { key: string; label: string; position: { top: string; left: string } }[]> = {
  takeoff: [
    { key: 'knee_angle', label: 'Knee', position: { top: '65%', left: '35%' } },
    { key: 'hip_angle', label: 'Hip', position: { top: '40%', left: '45%' } },
    { key: 'trunk_lean', label: 'Trunk', position: { top: '30%', left: '60%' } },
  ],
  peak: [
    { key: 'shoulder_angle', label: 'Shoulder', position: { top: '25%', left: '40%' } },
    { key: 'vertical_inches', label: 'Vert', position: { top: '50%', left: '65%' } },
  ],
  landing: [
    { key: 'knee_angle', label: 'Knee', position: { top: '65%', left: '35%' } },
    { key: 'force_multiplier', label: 'Force', position: { top: '45%', left: '60%' } },
  ],
};

const PHASE_LABELS: Record<string, string> = {
  takeoff: 'Takeoff',
  peak: 'Peak Height',
  landing: 'Landing',
};

const PHASES = ['takeoff', 'peak', 'landing'] as const;

interface KeyFrameViewerProps {
  frames: {
    takeoff?: string;
    peak?: string;
    landing?: string;
  };
  measurements?: MeasurementSet | null;
  analysis?: AnalysisItem[];
  onMetricTap?: (category: string) => void;
}

export default function KeyFrameViewer({
  frames,
  measurements,
  analysis,
  onMetricTap,
}: KeyFrameViewerProps) {
  const entries = PHASES
    .filter((key) => frames[key])
    .map((key) => ({ key, label: PHASE_LABELS[key], uri: frames[key]! }));

  const [activeIdx, setActiveIdx] = useState(0);
  const [showOverlay, setShowOverlay] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  if (entries.length === 0) return null;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (CARD_WIDTH + CARD_GAP));
    const newIdx = Math.min(idx, entries.length - 1);
    if (newIdx !== activeIdx) {
      setActiveIdx(newIdx);
      setShowOverlay(null);
    }
  };

  const scrollToPhase = (idx: number) => {
    scrollRef.current?.scrollTo({ x: idx * (CARD_WIDTH + CARD_GAP), animated: true });
    setActiveIdx(idx);
    setShowOverlay(null);
  };

  const toggleOverlay = (key: string) => {
    setShowOverlay((prev) => (prev === key ? null : key));
  };

  const getMetricValue = (metricKey: string): string => {
    if (!measurements) return '--';
    const val = (measurements as any)[metricKey];
    if (val == null) return '--';
    if (metricKey === 'vertical_inches') return `${val}"`;
    if (metricKey === 'force_multiplier') return `${val}x`;
    return `${Math.round(val)}°`;
  };

  const getMetricStatus = (metricKey: string): string => {
    if (!analysis) return 'needs_work';
    // Map measurement keys to analysis category names
    const categoryMap: Record<string, string> = {
      knee_angle: 'knee',
      hip_angle: 'hip',
      ankle_angle: 'ankle',
      trunk_lean: 'trunk',
      shoulder_angle: 'shoulder',
      vertical_inches: 'vertical',
      force_multiplier: 'force',
    };
    const cat = categoryMap[metricKey] || metricKey;
    const item = analysis.find((a) =>
      a.category.toLowerCase().includes(cat)
    );
    return item?.status || 'needs_work';
  };

  const statusBg = (status: string) => {
    if (status === 'optimal') return 'rgba(0,168,107,0.85)';
    if (status === 'critical') return 'rgba(255,75,0,0.85)';
    return 'rgba(26,79,255,0.85)';
  };

  return (
    <View style={styles.container}>
      {/* Frame cards */}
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
          <Pressable
            key={entry.key}
            style={styles.card}
            onPress={() => toggleOverlay(entry.key)}
          >
            <View style={styles.imageWrap}>
              <Image source={{ uri: entry.uri }} style={styles.image} resizeMode="contain" />

              {/* Metric overlay */}
              {showOverlay === entry.key && measurements && (
                <View style={styles.overlayContainer}>
                  {(PHASE_METRICS[entry.key] || []).map((metric) => {
                    const value = getMetricValue(metric.key);
                    const status = getMetricStatus(metric.key);
                    return (
                      <Pressable
                        key={metric.key}
                        style={[
                          styles.metricPill,
                          {
                            top: metric.position.top as any,
                            left: metric.position.left as any,
                            backgroundColor: statusBg(status),
                          },
                        ]}
                        onPress={() => onMetricTap?.(metric.label)}
                      >
                        <Text style={styles.metricPillLabel}>{metric.label}</Text>
                        <Text style={styles.metricPillValue}>{value}</Text>
                      </Pressable>
                    );
                  })}

                  {/* Tap hint */}
                  <View style={styles.tapHint}>
                    <Text style={styles.tapHintText}>Tap metric for details</Text>
                  </View>
                </View>
              )}

              {/* Tap to explore hint when no overlay */}
              {showOverlay !== entry.key && (
                <View style={styles.exploreHint}>
                  <Text style={styles.exploreHintText}>Tap to explore</Text>
                </View>
              )}
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {/* Phase timeline */}
      <View style={styles.timeline}>
        <View style={styles.timelineLine} />
        {entries.map((entry, i) => {
          const isActive = i === activeIdx;
          return (
            <Pressable
              key={entry.key}
              style={styles.timelineItem}
              onPress={() => scrollToPhase(i)}
              hitSlop={8}
            >
              <View
                style={[
                  styles.timelineDot,
                  isActive && styles.timelineDotActive,
                ]}
              />
              <Text
                style={[
                  styles.timelineLabel,
                  isActive && styles.timelineLabelActive,
                ]}
              >
                {entry.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
  imageWrap: {
    position: 'relative',
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.ink,
  },

  // Overlay
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  metricPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metricPillLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'uppercase',
  },
  metricPillValue: {
    fontFamily: fonts.data,
    fontSize: 14,
    color: '#fff',
  },
  tapHint: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  tapHintText: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.6)',
    textTransform: 'uppercase',
  },

  // Explore hint
  exploreHint: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  exploreHintText: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.45)',
    textTransform: 'uppercase',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },

  // Phase timeline
  timeline: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    position: 'relative',
    paddingVertical: 4,
  },
  timelineLine: {
    position: 'absolute',
    top: 10,
    left: '15%',
    right: '15%',
    height: 2,
    backgroundColor: colors.border,
    borderRadius: 1,
  },
  timelineItem: {
    alignItems: 'center',
    gap: 6,
    zIndex: 1,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  timelineDotActive: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.signal,
    borderColor: colors.bg,
    borderWidth: 2,
  },
  timelineLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 2,
    color: colors.ink3,
    textTransform: 'uppercase',
  },
  timelineLabelActive: {
    color: colors.signal,
  },
});
