import { useState, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
  Dimensions,
  Modal,
  StatusBar,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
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
  const [zoomEntry, setZoomEntry] = useState<{ key: string; label: string; uri: string } | null>(null);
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
            onPress={() => setZoomEntry(entry)}
            onLongPress={() => toggleOverlay(entry.key)}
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

              {/* Tap to zoom hint */}
              {showOverlay !== entry.key && (
                <View style={styles.exploreHint}>
                  <Text style={styles.exploreHintText}>Tap to zoom</Text>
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

      {/* Zoom modal */}
      {zoomEntry && (
        <ZoomModal
          entries={entries}
          initialIndex={entries.findIndex((e) => e.key === zoomEntry.key)}
          measurements={measurements}
          analysis={analysis}
          onClose={() => setZoomEntry(null)}
          getMetricValue={getMetricValue}
          getMetricStatus={getMetricStatus}
          statusBg={statusBg}
        />
      )}
    </View>
  );
}

const SCREEN_HEIGHT = Dimensions.get('window').height;

function ZoomModal({
  entries,
  initialIndex,
  measurements,
  onClose,
  getMetricValue,
  getMetricStatus,
  statusBg,
}: {
  entries: { key: string; label: string; uri: string }[];
  initialIndex: number;
  measurements?: MeasurementSet | null;
  analysis?: AnalysisItem[];
  onClose: () => void;
  getMetricValue: (key: string) => string;
  getMetricStatus: (key: string) => string;
  statusBg: (status: string) => string;
}) {
  const insets = useSafeAreaInsets();
  const [currentIdx, setCurrentIdx] = useState(Math.max(0, initialIndex));
  const zoomScrollRef = useRef<ScrollView>(null);
  const didLayout = useRef(false);

  const onLayout = useCallback(() => {
    if (!didLayout.current && initialIndex > 0) {
      didLayout.current = true;
      setTimeout(() => {
        zoomScrollRef.current?.scrollTo({ x: initialIndex * SCREEN_WIDTH, animated: false });
      }, 50);
    }
  }, [initialIndex]);

  const onZoomScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    setCurrentIdx(Math.min(idx, entries.length - 1));
  }, [entries.length]);

  const current = entries[currentIdx];
  const metrics = PHASE_METRICS[current?.key] || [];

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <View style={styles.zoomBg}>
        {/* Header */}
        <View style={[styles.zoomHeader, { paddingTop: insets.top + 8 }]}>
          <Text style={styles.zoomTitle}>{current?.label}</Text>
          <Text style={styles.zoomCounter}>{currentIdx + 1} / {entries.length}</Text>
          <Pressable onPress={onClose} hitSlop={16} style={styles.zoomCloseBtn}>
            <Text style={styles.zoomCloseText}>Done</Text>
          </Pressable>
        </View>

        {/* Swipeable frames */}
        <ScrollView
          ref={zoomScrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onZoomScroll}
          scrollEventThrottle={16}
          onLayout={onLayout}
          style={styles.zoomScroll}
        >
          {entries.map((entry) => (
            <View key={entry.key} style={styles.zoomPage}>
              <Image
                source={{ uri: entry.uri }}
                style={styles.zoomImage}
                resizeMode="contain"
              />
            </View>
          ))}
        </ScrollView>

        {/* Dot indicators */}
        <View style={styles.zoomDots}>
          {entries.map((_, i) => (
            <View key={i} style={[styles.zoomDot, i === currentIdx && styles.zoomDotActive]} />
          ))}
        </View>

        {/* Metrics bar at bottom */}
        {measurements && metrics.length > 0 && (
          <View style={[styles.zoomMetrics, { paddingBottom: insets.bottom + 12 }]}>
            {metrics.map((metric) => {
              const value = getMetricValue(metric.key);
              const status = getMetricStatus(metric.key);
              return (
                <View key={metric.key} style={[styles.zoomMetricChip, { backgroundColor: statusBg(status) }]}>
                  <Text style={styles.zoomMetricLabel}>{metric.label}</Text>
                  <Text style={styles.zoomMetricValue}>{value}</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Swipe hint */}
        <View style={[styles.zoomHint, { bottom: insets.bottom + (metrics.length > 0 ? 80 : 20) }]}>
          <Text style={styles.zoomHintText}>Swipe to see other frames</Text>
        </View>
      </View>
    </Modal>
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

  // Zoom modal
  zoomBg: { flex: 1, backgroundColor: '#000' },
  zoomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  zoomTitle: {
    fontFamily: fonts.display700,
    fontSize: 18,
    color: '#fff',
    flex: 1,
  },
  zoomCounter: {
    fontFamily: fonts.data,
    fontSize: 12,
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.5)',
    marginRight: 12,
  },
  zoomCloseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: radii.full,
  },
  zoomCloseText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: '#fff',
  },
  zoomScroll: {
    flex: 1,
  },
  zoomPage: {
    width: SCREEN_WIDTH,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH * (4 / 3),
  },
  zoomDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  zoomDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  zoomDotActive: {
    backgroundColor: '#fff',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  zoomMetrics: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    paddingTop: 8,
    paddingHorizontal: 20,
  },
  zoomMetricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  zoomMetricLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'uppercase',
  },
  zoomMetricValue: {
    fontFamily: fonts.data,
    fontSize: 16,
    color: '#fff',
  },
  zoomHint: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  zoomHintText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.35)',
    textTransform: 'uppercase',
  },
});
