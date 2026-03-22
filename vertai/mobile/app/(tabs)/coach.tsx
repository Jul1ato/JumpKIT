import { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Alert, Modal, Dimensions, FlatList, StatusBar } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Polygon, Polyline, Path, Rect, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radii } from '@/constants/theme';
import { uploadVideo, uploadVideoGuest, pollSession, fetchCoachingTip, type CoachingOutput, type JumpSession } from '@/services/api';
import { isGuestMode, getProfile, saveGuestSession, getGuestSessions, type GuestJumpSession } from '@/services/storage';
import { ChatContext, CoachIcon } from './_layout';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import KeyFrameViewer from '@/components/KeyFrameViewer';

// Lazy-load expo-image-picker to avoid crash if native module isn't available
let ImagePicker: typeof import('expo-image-picker') | null = null;
try {
  ImagePicker = require('expo-image-picker');
} catch {
  // Native module not available (e.g. Expo Go mismatch)
}

// ---------- Sub-components ----------

function GradeRing({ grade, score }: { grade: string; score: number }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(score, 100) / 100;
  const offset = circumference * (1 - pct);
  const gradeColor = score >= 80 ? colors.gain : score >= 60 ? colors.signal : colors.apex;

  return (
    <View style={styles.gradeRing}>
      <Svg width={72} height={72} viewBox="0 0 72 72">
        <Circle cx={36} cy={36} r={radius} fill="none" stroke={colors.surface2} strokeWidth={5} />
        <Circle
          cx={36}
          cy={36}
          r={radius}
          fill="none"
          stroke={gradeColor}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 36 36)"
        />
      </Svg>
      <View style={styles.gradeCenter}>
        <Text style={[styles.gradeVal, { color: gradeColor }]}>{grade}</Text>
        <Text style={styles.gradeLabel}>Form</Text>
      </View>
    </View>
  );
}

function StatStrip({ session, formatInches }: { session: JumpSession | null; formatInches: (v: number) => string }) {
  const m = session?.measurements;

  const stats = [
    {
      val: m?.knee_angle != null ? `${Math.round(m.knee_angle)}°` : '--',
      label: 'Knee',
      color: colors.apex,
      bgColor: colors.apexLight,
      borderColor: 'rgba(255,75,0,0.18)',
    },
    {
      val: m?.trunk_lean != null ? `${Math.round(m.trunk_lean)}°` : '--',
      label: 'Trunk',
      color: colors.signal,
      bgColor: colors.signalLight,
      borderColor: 'rgba(26,79,255,0.18)',
    },
    {
      val: m?.force_multiplier != null ? `${m.force_multiplier.toFixed(1)}x` : '--',
      label: 'Force',
      color: colors.gain,
      bgColor: colors.gainLight,
      borderColor: 'rgba(0,168,107,0.18)',
    },
    {
      val: m?.vertical_inches != null ? formatInches(Math.round(m.vertical_inches)) : '--',
      label: 'Vert',
      color: colors.ink,
      bgColor: colors.surface,
      borderColor: colors.border,
    },
  ];

  return (
    <View style={styles.statStrip}>
      {stats.map((s, i) => (
        <View key={i} style={[styles.statChip, { backgroundColor: s.bgColor, borderColor: s.borderColor }]}>
          <Text style={[styles.statChipVal, { color: s.color }]}>{s.val}</Text>
          <Text style={[styles.statChipLabel, { color: s.color === colors.ink ? colors.ink3 : s.color }]}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

type InsightCardProps = {
  label: string;
  labelColor: string;
  borderColor: string;
  text: string;
  metrics?: { val: string; label: string; color: string }[];
  tagText?: string;
};

function InsightCard({ label, labelColor, borderColor, text, metrics, tagText }: InsightCardProps) {
  const bgTint =
    borderColor === colors.gain
      ? colors.gainLight
      : borderColor === colors.apex
      ? colors.apexLight
      : colors.signalLight;

  return (
    <View style={[styles.insightCard, { borderLeftColor: borderColor }]}>
      <View style={styles.insightBody}>
        <View style={[styles.insightLabelBadge, { backgroundColor: bgTint }]}>
          <Text style={[styles.insightLabelText, { color: labelColor }]}>{label}</Text>
        </View>
        <Text style={styles.insightText}>{text}</Text>
        {metrics && (
          <View style={styles.insightMetrics}>
            {metrics.map((m, i) => (
              <View key={i} style={styles.metricItem}>
                <Text style={[styles.metricVal, { color: m.color }]}>{m.val}</Text>
                <Text style={styles.metricLabel}>{m.label}</Text>
              </View>
            ))}
          </View>
        )}
        {tagText && (
          <View style={styles.insightTagRow}>
            <View style={styles.tagGain}>
              <Text style={styles.tagGainText}>{tagText}</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function FeedbackItem({ num, title, desc }: { num: string; title: string; desc: string }) {
  return (
    <View style={styles.feedbackItem}>
      <View style={styles.feedbackNumBadge}>
        <Text style={styles.feedbackNum}>{num}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.feedbackTitle}>{title}</Text>
        <Text style={styles.feedbackDesc}>{desc}</Text>
      </View>
    </View>
  );
}

function BoltIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" />
    </Svg>
  );
}

function LockIcon({ color = '#fff', size = 14 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z" />
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </Svg>
  );
}

function PlayIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} fill="rgba(255,255,255,0.15)" />
      <Polygon points="10 8 16 12 10 16 10 8" fill="#fff" />
    </Svg>
  );
}

function ChevronRightIcon({ color = colors.ink2 }: { color?: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 18l6-6-6-6" />
    </Svg>
  );
}

// ---------- Mock data for free-user preview ----------

const MOCK_SESSION = {
  measurements: {
    knee_angle: 92,
    trunk_lean: 15,
    force_multiplier: 2.1,
    vertical_inches: 28,
  },
} as JumpSession;

const MOCK_ANALYSIS = [
  { category: 'form', status: 'needs_work', narrative: 'Your knee bend is slightly shallow — aim for a deeper squat to store more elastic energy before takeoff.', current_value: '92°', optimal_range: '80-90°', estimated_gain_inches: 1.5 },
  { category: 'power', status: 'optimal', narrative: 'Great force generation through your legs. Your ground contact mechanics are efficient and explosive.', current_value: '2.1x', optimal_range: '1.8-2.5x', estimated_gain_inches: 0 },
];

const MOCK_RECOMMENDATIONS = [
  { priority: 1, title: 'Deepen Your Squat', description: 'Focus on reaching 80-90° knee angle during the loading phase to maximize elastic energy storage.' },
  { priority: 2, title: 'Arm Swing Timing', description: 'Coordinate your arm swing with takeoff to add upward momentum and gain an extra inch.' },
];

// ---------- Recording Instructions ----------

const SEEN_INSTRUCTIONS_KEY = '@vertai_seen_record_instructions';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function IconSideAngle() {
  return (
    <Svg width={140} height={140} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1A4FFF" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#1A4FFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad)" />
      <Circle cx={70} cy={70} r={60} stroke="#1A4FFF" strokeWidth={1.5} strokeOpacity={0.2} />
      <Circle cx={70} cy={34} r={9} fill="#1A4FFF" opacity={0.9} />
      <Path d="M70 43 L70 75" stroke="#1A4FFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      <Path d="M70 53 L58 62 M70 53 L82 62" stroke="#1A4FFF" strokeWidth={3.5} strokeLinecap="round" opacity={0.9} />
      <Path d="M70 75 L60 100 M70 75 L80 100" stroke="#1A4FFF" strokeWidth={4} strokeLinecap="round" opacity={0.9} />
      <Line x1="112" y1="74" x2="104" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="120" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="112" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      <Rect x="105" y="54" width="14" height="22" rx="3" fill="#0E0E0C" />
      <Rect x="107" y="56" width="10" height="16" rx="1.5" fill="#1A4FFF" opacity={0.5} />
      <Circle cx={112} cy={59} r={1.5} fill="#fff" opacity={0.8} />
      <Path d="M105 65 Q88 55 82 60" stroke="#FF4B00" strokeWidth={1.5} strokeDasharray="3 3" strokeLinecap="round" />
      <Circle cx={88} cy={50} r={10} fill="#FF4B00" opacity={0.12} />
      <Path d="M83 50 Q88 44 93 50" stroke="#FF4B00" strokeWidth={1.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function IconFullBody() {
  return (
    <Svg width={140} height={140} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad2" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#00A86B" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#00A86B" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad2)" />
      <Circle cx={70} cy={70} r={60} stroke="#00A86B" strokeWidth={1.5} strokeOpacity={0.2} />
      <Rect x="38" y="18" width="64" height="108" rx={4} stroke="#00A86B" strokeWidth={2} strokeDasharray="5 4" fill="none" opacity={0.7} />
      <Path d="M38 30 L38 18 L50 18" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M90 18 L102 18 L102 30" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M38 112 L38 126 L50 126" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M90 126 L102 126 L102 112" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Circle cx={70} cy={38} r={9} fill="#00A86B" opacity={0.85} />
      <Path d="M70 47 L70 80" stroke="#00A86B" strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <Path d="M70 55 L55 68 M70 55 L85 68" stroke="#00A86B" strokeWidth={3.5} strokeLinecap="round" opacity={0.85} />
      <Path d="M70 80 L60 108 M70 80 L80 108" stroke="#00A86B" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    </Svg>
  );
}

function IconSteadyCam() {
  return (
    <Svg width={140} height={140} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad3" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FF4B00" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#FF4B00" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad3)" />
      <Circle cx={70} cy={70} r={60} stroke="#FF4B00" strokeWidth={1.5} strokeOpacity={0.2} />
      <Rect x="30" y="52" width="64" height="42" rx="8" fill="#0E0E0C" />
      <Circle cx={62} cy={73} r={14} fill="#1a1a1a" />
      <Circle cx={62} cy={73} r={10} fill="#2a2a2a" />
      <Circle cx={62} cy={73} r={6} fill="#FF4B00" opacity={0.8} />
      <Circle cx={59} cy={70} r={2} fill="#fff" opacity={0.5} />
      <Circle cx={84} cy={63} r={5} fill="#FF4B00" opacity={0.9} />
      <Rect x="44" y="44" width="20" height="10" rx={3} fill="#0E0E0C" />
      <Path d="M95 60 L110 70 L95 80 Z" fill="#FF4B00" opacity={0.9} />
      <Line x1="20" y1="62" x2="28" y2="62" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      <Line x1="20" y1="70" x2="28" y2="70" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.9} />
      <Line x1="20" y1="78" x2="28" y2="78" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      <Rect x="40" y="88" width="44" height="18" rx={9} fill="#FF4B00" opacity={0.15} />
      <Path d="M57 95 L57 99 L61 97 Z" fill="#FF4B00" opacity={0.8} />
      <Line x1="63" y1="97" x2="76" y2="97" stroke="#FF4B00" strokeWidth={1.5} strokeLinecap="round" opacity={0.7} />
      <Line x1="63" y1="93.5" x2="70" y2="93.5" stroke="#FF4B00" strokeWidth={1.5} strokeLinecap="round" opacity={0.4} />
    </Svg>
  );
}

type InstructionSlide = {
  IllustrationComponent: React.FC;
  accentColor: string;
  step: string;
  title: string;
  desc: string;
};

const RECORD_INSTRUCTIONS: InstructionSlide[] = [
  {
    IllustrationComponent: IconSideAngle,
    accentColor: colors.signal,
    step: '01',
    title: 'Film from the Side',
    desc: 'Place your phone at waist height, about 3 meters away. The side angle lets the AI accurately measure your joint angles.',
  },
  {
    IllustrationComponent: IconFullBody,
    accentColor: colors.gain,
    step: '02',
    title: 'Full Body in Frame',
    desc: 'Keep your entire body visible from head to toe, with space above for the jump. A clear background improves accuracy.',
  },
  {
    IllustrationComponent: IconSteadyCam,
    accentColor: colors.apex,
    step: '03',
    title: 'One Jump, Steady Camera',
    desc: 'Prop your phone or have someone hold it still. Stand, jump, land — the AI handles the rest. Keep it under 15 seconds.',
  },
];

function RecordInstructionsModal({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      setCurrentSlide(viewableItems[0].index ?? 0);
    }
  }, []);

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const isLast = currentSlide === RECORD_INSTRUCTIONS.length - 1;
  const currentAccent = RECORD_INSTRUCTIONS[currentSlide].accentColor;

  const handleNext = () => {
    if (isLast) {
      onDone();
    } else {
      flatListRef.current?.scrollToIndex({ index: currentSlide + 1, animated: true });
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent>
      <StatusBar barStyle="light-content" backgroundColor="#0A0F1E" />
      <View style={[instrStyles.screen, { paddingTop: insets.top }]}>
        <View style={instrStyles.topBar}>
          <View style={instrStyles.stepBadge}>
            <Text style={instrStyles.stepBadgeText}>HOW TO RECORD</Text>
          </View>
          <Pressable onPress={onDone} hitSlop={16} style={instrStyles.skipBtn}>
            <Text style={instrStyles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <FlatList
          ref={flatListRef}
          data={RECORD_INSTRUCTIONS}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          keyExtractor={(_, i) => String(i)}
          renderItem={({ item }) => {
            const Illustration = item.IllustrationComponent;
            return (
              <View style={instrStyles.slide}>
                <View style={instrStyles.illustrationZone}>
                  <Illustration />
                </View>
                <Text style={[instrStyles.stepNum, { color: item.accentColor }]}>{item.step}</Text>
                <Text style={instrStyles.slideTitle}>{item.title}</Text>
                <Text style={instrStyles.slideDesc}>{item.desc}</Text>
              </View>
            );
          }}
        />

        <View style={[instrStyles.bottomPanel, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={instrStyles.dots}>
            {RECORD_INSTRUCTIONS.map((slide, i) => (
              <Pressable
                key={i}
                onPress={() => flatListRef.current?.scrollToIndex({ index: i, animated: true })}
                hitSlop={8}
              >
                <View
                  style={[
                    instrStyles.dot,
                    i === currentSlide && { backgroundColor: currentAccent, width: 24 },
                  ]}
                />
              </Pressable>
            ))}
          </View>

          <Pressable
            style={[instrStyles.ctaBtn, { backgroundColor: currentAccent }]}
            onPress={handleNext}
          >
            <Text style={instrStyles.ctaBtnText}>{isLast ? 'Start Recording' : 'Next'}</Text>
            {!isLast && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 6 }}>
                <Path d="M5 12h14M12 5l7 7-7 7" />
              </Svg>
            )}
          </Pressable>

          <Text style={instrStyles.progressText}>{currentSlide + 1} of {RECORD_INSTRUCTIONS.length}</Text>
        </View>
      </View>
    </Modal>
  );
}

const instrStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0A0F1E',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  stepBadge: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  stepBadgeText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 3,
    color: 'rgba(255,255,255,0.5)',
  },
  skipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: 'rgba(255,255,255,0.45)',
  },
  slide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 16,
  },
  illustrationZone: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 36,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  stepNum: {
    fontFamily: fonts.data,
    fontSize: 13,
    letterSpacing: 4,
    marginBottom: 10,
    opacity: 0.85,
  },
  slideTitle: {
    fontFamily: fonts.display700,
    fontSize: 28,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 16,
    lineHeight: 34,
  },
  slideDesc: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 300,
  },
  bottomPanel: {
    paddingHorizontal: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    gap: 16,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  ctaBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    paddingVertical: 16,
  },
  ctaBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
    color: '#fff',
    letterSpacing: 0.2,
  },
  progressText: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.3)',
    textTransform: 'uppercase',
  },
});

// ---------- Helpers ----------

function statusColor(status: string): string {
  if (status === 'optimal') return colors.gain;
  if (status === 'critical') return colors.apex;
  return colors.signal;
}

// ---------- Section Label (matches home/progress pattern exactly) ----------

function SectionLabel({ label, action, onAction }: { label: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={styles.sectionLabel}>{label}</Text>
      {action && onAction && (
        <Pressable onPress={onAction} hitSlop={8} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <ChevronRightIcon color={colors.ink3} />
        </Pressable>
      )}
    </View>
  );
}

// ---------- Free User: Feature Preview Row ----------

type FeatureRowProps = {
  iconBg: string;
  iconColor: string;
  title: string;
  desc: string;
  value?: string;
  valueColor?: string;
};

function FeaturePreviewRow({ iconBg, iconColor, title, desc, value, valueColor }: FeatureRowProps) {
  return (
    <View style={styles.featureRow}>
      <View style={[styles.featureIcon, { backgroundColor: iconBg }]}>
        <LockIcon color={iconColor} size={16} />
      </View>
      <View style={styles.featureContent}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDesc}>{desc}</Text>
      </View>
      {value && (
        <Text style={[styles.featureValue, valueColor ? { color: valueColor } : {}]}>{value}</Text>
      )}
    </View>
  );
}

// ---------- Free User: Blurred Stat Strip ----------

function LockedStatStrip({ formatInches }: { formatInches: (v: number) => string }) {
  const stats = [
    { val: '92°', label: 'Knee', color: colors.apex, bgColor: colors.apexLight, borderColor: 'rgba(255,75,0,0.18)' },
    { val: '15°', label: 'Trunk', color: colors.signal, bgColor: colors.signalLight, borderColor: 'rgba(26,79,255,0.18)' },
    { val: '2.1x', label: 'Force', color: colors.gain, bgColor: colors.gainLight, borderColor: 'rgba(0,168,107,0.18)' },
    { val: formatInches(28), label: 'Vert', color: colors.ink, bgColor: colors.surface, borderColor: colors.border },
  ];

  return (
    <View style={[styles.statStrip, { opacity: 0.28 }]}>
      {stats.map((s, i) => (
        <View key={i} style={[styles.statChip, { backgroundColor: s.bgColor, borderColor: s.borderColor }]}>
          <Text style={[styles.statChipVal, { color: s.color }]}>{s.val}</Text>
          <Text style={[styles.statChipLabel, { color: s.color === colors.ink ? colors.ink3 : s.color }]}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

// ---------- Main Screen ----------

export default function CoachScreen() {
  const { openChat } = useContext(ChatContext);
  const { formatInches } = useUnits();
  const { isPro, presentPaywall } = useSubscription();
  const [session, setSession] = useState<JumpSession | null>(null);
  const [coaching, setCoaching] = useState<CoachingOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [tip, setTip] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const pendingAnalyzeRef = useRef(false);

  useEffect(() => {
    if (!isPro) return;
    fetchCoachingTip()
      .then(data => setTip(data.tip))
      .catch(() => {});
  }, [isPro]);

  useEffect(() => {
    (async () => {
      const guest = await isGuestMode();
      if (guest) {
        const sessions = await getGuestSessions();
        if (sessions.length > 0) {
          const latest = sessions[0];
          setSession({ id: latest.id, user_id: 'guest', status: 'complete', recorded_at: latest.recorded_at, measurements: latest.measurements, coaching: latest.coaching } as JumpSession);
          setCoaching(latest.coaching as CoachingOutput);
        }
      }
    })();
  }, []);

  const proceedToVideoPicker = async () => {
    try {
      if (!ImagePicker) {
        Alert.alert('Not available', 'Video picker requires a development build. Run: npx expo run:ios');
        return;
      }

      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Media library access is required to select a jump video.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 0.8,
        videoMaxDuration: 15,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const videoUri = result.assets[0].uri;
      setLoading(true);
      setLoadingMsg('Uploading video...');

      const guest = await isGuestMode();

      if (guest) {
        setLoadingMsg('Analyzing jump mechanics...');

        let Purchases: any;
        try { Purchases = require('react-native-purchases').default; } catch { }
        const rcAppUserId = Purchases ? await Purchases.getAppUserID() : '';
        const profile = await getProfile();
        const heightInches = profile?.height_inches ?? 70;
        const weightLbs = profile?.weight_lbs ?? 170;

        const { measurements, coaching: coachingResult } = await uploadVideoGuest(videoUri, rcAppUserId, heightInches, weightLbs);

        const guestSession: GuestJumpSession = {
          id: `guest_${Date.now()}`,
          recorded_at: new Date().toISOString(),
          measurements: measurements as any,
          coaching: coachingResult as any,
        };
        await saveGuestSession(guestSession);

        setSession({ id: guestSession.id, user_id: 'guest', status: 'complete', recorded_at: guestSession.recorded_at, measurements, coaching: coachingResult } as JumpSession);
        setCoaching(coachingResult as CoachingOutput);
        setLoading(false);

        if (!coachingResult || Object.keys(coachingResult).length === 0) {
          Alert.alert('Partial Results', 'Measurements captured but AI coaching is unavailable right now.');
        }
      } else {
        const { session_id } = await uploadVideo(videoUri);
        setLoadingMsg('Analyzing jump mechanics...');

        const completed = await pollSession(session_id);

        if (completed.status === 'failed') {
          Alert.alert('Analysis Failed', 'The video could not be processed. Try recording again with better lighting.');
          setLoading(false);
          return;
        }

        setSession(completed);
        setCoaching(completed.coaching ?? null);
        setLoading(false);

        if (!completed.coaching) {
          Alert.alert('Partial Results', 'Measurements captured but AI coaching is unavailable right now.');
        }
      }
    } catch (err: any) {
      setLoading(false);
      Alert.alert('Error', err.message || 'Something went wrong');
    }
  };

  const handleAnalyzeJump = async () => {
    const seen = await AsyncStorage.getItem(SEEN_INSTRUCTIONS_KEY);
    if (!seen) {
      pendingAnalyzeRef.current = true;
      setShowInstructions(true);
      return;
    }
    proceedToVideoPicker();
  };

  const handleInstructionsDone = async () => {
    await AsyncStorage.setItem(SEEN_INSTRUCTIONS_KEY, 'true');
    setShowInstructions(false);
    if (pendingAnalyzeRef.current) {
      pendingAnalyzeRef.current = false;
      proceedToVideoPicker();
    }
  };

  const grade = coaching?.form_grade ?? '--';
  const score = coaching?.form_score ?? 0;
  const analysis = coaching?.analysis ?? [];
  const recommendations = coaching?.recommendations ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* ── Header: clean screen title, no logo ── */}
      <View style={styles.headerPad}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>AI Coach</Text>
          {isPro && session?.recorded_at && (
            <GradeRing grade={grade} score={score} />
          )}
          {!isPro && (
            <View style={styles.proBadge}>
              <ExpoLinearGradient
                colors={[colors.apex, colors.apexMid]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.proBadgeText}>PRO</Text>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── FREE USER EXPERIENCE ── */}
        {!isPro ? (
          <>
            {/* Hero value proposition card */}
            <View style={styles.freeHeroCard}>
              {/* Blurred stat strip as tantalizing background */}
              <LockedStatStrip formatInches={formatInches} />

              {/* Gradient overlay with CTA */}
              <View style={StyleSheet.absoluteFill}>
                <ExpoLinearGradient
                  colors={['rgba(247,245,240,0.15)', 'rgba(247,245,240,0.88)', 'rgba(247,245,240,0.98)']}
                  locations={[0, 0.3, 1]}
                  style={StyleSheet.absoluteFillObject}
                />
                <View style={styles.freeHeroOverlay}>
                  <View style={styles.freeHeroLockCircle}>
                    <ExpoLinearGradient
                      colors={['rgba(255,75,0,0.08)', 'rgba(255,75,0,0.18)']}
                      style={StyleSheet.absoluteFillObject}
                    />
                    <LockIcon color={colors.apex} size={22} />
                  </View>
                  <Text style={styles.freeHeroTitle}>Unlock AI Jump Coach</Text>
                  <Text style={styles.freeHeroSubtitle}>
                    Upload a jump video and get biomechanical analysis, form scores, and coaching recs in seconds.
                  </Text>
                  <Pressable
                    style={styles.freeHeroBtn}
                    onPress={() => presentPaywall()}
                  >
                    <ExpoLinearGradient
                      colors={[colors.apex, '#E04300']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <BoltIcon />
                    <Text style={styles.freeHeroBtnText}>Start Free Trial</Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* What you unlock — feature list */}
            <SectionLabel label="What's Included" />

            <View style={styles.featureCard}>
              <FeaturePreviewRow
                iconBg={colors.signalLight}
                iconColor={colors.signal}
                title="Video Jump Analysis"
                desc="AI measures knee angle, trunk lean, force output from any jump video."
                value="Instant"
                valueColor={colors.signal}
              />
              <View style={styles.featureDivider} />
              <FeaturePreviewRow
                iconBg={colors.apexLight}
                iconColor={colors.apex}
                title="Form Grade & Score"
                desc="Receive a letter grade with a 0–100 form score after every analysis."
                value="A–F"
                valueColor={colors.apex}
              />
              <View style={styles.featureDivider} />
              <FeaturePreviewRow
                iconBg={colors.gainLight}
                iconColor={colors.gain}
                title="Personalized Coaching"
                desc="Prioritised recommendations to fix your weaknesses and add inches."
                value={'+2\u20134"'}
                valueColor={colors.gain}
              />
              <View style={styles.featureDivider} />
              <FeaturePreviewRow
                iconBg={colors.apexLight}
                iconColor={colors.apex}
                title="AI Chat Coach"
                desc="Ask any question about your training, form, or progress. Available 24/7."
              />
            </View>

            {/* Sample analysis preview — locked */}
            <SectionLabel label="Sample Analysis" />

            <View style={styles.lockedPreviewWrap}>
              {/* Real-looking locked analysis cards behind overlay */}
              <View pointerEvents="none">
                {MOCK_ANALYSIS.map((item, i) => (
                  <InsightCard
                    key={i}
                    label={item.category.toUpperCase()}
                    labelColor={statusColor(item.status)}
                    borderColor={statusColor(item.status)}
                    text={item.narrative}
                    metrics={
                      item.status !== 'optimal'
                        ? [
                            { val: `${item.current_value}`, label: 'Current', color: colors.apex },
                            { val: item.optimal_range, label: 'Optimal', color: colors.gain },
                            { val: item.estimated_gain_inches > 0 ? `+${formatInches(item.estimated_gain_inches)}` : '--', label: 'Potential', color: colors.signal },
                          ]
                        : undefined
                    }
                    tagText={item.status === 'optimal' ? 'Optimal' : undefined}
                  />
                ))}
                <View style={{ marginBottom: 6 }}>
                  {MOCK_RECOMMENDATIONS.map((rec) => (
                    <FeedbackItem
                      key={rec.priority}
                      num={String(rec.priority).padStart(2, '0')}
                      title={rec.title}
                      desc={rec.description}
                    />
                  ))}
                </View>
              </View>

              {/* Gradient fade + lock overlay */}
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <ExpoLinearGradient
                  colors={['rgba(247,245,240,0)', 'rgba(247,245,240,0.75)', 'rgba(247,245,240,0.97)']}
                  locations={[0, 0.45, 1]}
                  style={StyleSheet.absoluteFillObject}
                />
              </View>
              <View style={styles.lockedPreviewCta}>
                <View style={styles.lockedCtaLockWrap}>
                  <LockIcon color={colors.ink3} size={14} />
                </View>
                <Text style={styles.lockedCtaText}>Unlock to see your real analysis</Text>
                <Pressable style={styles.lockedCtaBtn} onPress={() => presentPaywall()}>
                  <Text style={styles.lockedCtaBtnText}>Upgrade to Pro</Text>
                  <ChevronRightIcon color="#fff" />
                </Pressable>
              </View>
            </View>

            {/* Social proof strip */}
            <View style={styles.socialProofCard}>
              <View style={styles.socialProofStat}>
                <Text style={styles.socialProofVal}>+3.2"</Text>
                <Text style={styles.socialProofLabel}>Avg gain in 8 weeks</Text>
              </View>
              <View style={styles.socialProofDivider} />
              <View style={styles.socialProofStat}>
                <Text style={styles.socialProofVal}>94%</Text>
                <Text style={styles.socialProofLabel}>Form improvement rate</Text>
              </View>
              <View style={styles.socialProofDivider} />
              <View style={styles.socialProofStat}>
                <Text style={styles.socialProofVal}>12s</Text>
                <Text style={styles.socialProofLabel}>Avg analysis time</Text>
              </View>
            </View>

            <View style={{ height: 32 }} />
          </>
        ) : (
          <>
            {/* ── PRO USER EXPERIENCE ── */}

            {/* Last analyzed meta */}
            {session?.recorded_at && (
              <Text style={styles.eyebrow}>
                Last analyzed {new Date(session.recorded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </Text>
            )}

            {/* Stat Strip */}
            <StatStrip session={session} formatInches={formatInches} />

            {/* Primary CTA */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.primaryBtnSignal,
                styles.primaryBtnFull,
                pressed && { opacity: 0.88 },
                loading && { opacity: 0.7 },
              ]}
              onPress={handleAnalyzeJump}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <PlayIcon />
              )}
              <Text style={styles.primaryBtnText}>
                {loading ? loadingMsg : 'Analyze New Jump'}
              </Text>
            </Pressable>

            {/* Secondary Actions */}
            <View style={styles.secondaryRow}>
              <Pressable style={styles.secondaryBtn} onPress={() => openChat()}>
                <CoachIcon color={colors.apex} size={15} />
                <Text style={styles.secondaryBtnText}>Ask Coach</Text>
              </Pressable>
              <View style={styles.secondaryDivider} />
              <Pressable style={styles.secondaryBtn}>
                <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.ink2} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M12 20h9" /><Path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                </Svg>
                <Text style={styles.secondaryBtnText}>History</Text>
              </Pressable>
            </View>

            {/* Today's Coaching Tip */}
            {tip && (
              <>
                <SectionLabel label="Today's Tip" />
                <View style={styles.tipCard}>
                  <View style={styles.tipIconWrap}>
                    <BoltIcon />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tipLabel}>AI COACH</Text>
                    <Text style={styles.tipText}>{tip}</Text>
                  </View>
                </View>
              </>
            )}

            {/* Loading State */}
            {loading && (
              <View style={styles.loadingCard}>
                <View style={styles.loadingIconWrap}>
                  <ActivityIndicator size="large" color={colors.signal} />
                </View>
                <Text style={styles.loadingText}>{loadingMsg}</Text>
                <Text style={styles.loadingSubtext}>This usually takes 10–20 seconds</Text>
              </View>
            )}

            {/* Annotated Key Frames */}
            {!loading && session?.measurements?.annotated_frames && (
              <>
                <SectionLabel label="Key Frames" />
                <KeyFrameViewer frames={session.measurements.annotated_frames} />
              </>
            )}

            {/* Analysis */}
            {!loading && analysis.length > 0 && (
              <>
                <SectionLabel label="Latest Analysis" />
                {analysis.map((item, i) => (
                  <InsightCard
                    key={i}
                    label={item.category.toUpperCase()}
                    labelColor={statusColor(item.status)}
                    borderColor={statusColor(item.status)}
                    text={item.narrative}
                    metrics={
                      item.status !== 'optimal'
                        ? [
                            { val: `${item.current_value}`, label: 'Current', color: colors.apex },
                            { val: item.optimal_range, label: 'Optimal', color: colors.gain },
                            { val: item.estimated_gain_inches > 0 ? `+${formatInches(item.estimated_gain_inches)}` : '--', label: 'Potential', color: colors.signal },
                          ]
                        : undefined
                    }
                    tagText={item.status === 'optimal' ? 'Optimal' : undefined}
                  />
                ))}
              </>
            )}

            {/* Recommendations */}
            {!loading && recommendations.length > 0 && (
              <>
                <SectionLabel label="Recommendations" />
                {recommendations.map((rec) => (
                  <FeedbackItem
                    key={rec.priority}
                    num={String(rec.priority).padStart(2, '0')}
                    title={rec.title}
                    desc={rec.description}
                  />
                ))}
              </>
            )}

            {/* Nudge */}
            {!loading && coaching?.nudge_text && (
              <View style={styles.nudgeCard}>
                <Text style={styles.nudgeText}>{coaching.nudge_text}</Text>
              </View>
            )}

            {/* Empty State */}
            {!loading && !coaching && (
              <>
                <SectionLabel label="Jump Analysis" />
                <View style={styles.emptyCard}>
                  <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', paddingVertical: 12 }}>
                    Tap "Analyze New Jump" to upload a video and get AI-powered coaching.
                  </Text>
                </View>
              </>
            )}

            <View style={{ height: 32 }} />
          </>
        )}
      </ScrollView>
      <RecordInstructionsModal visible={showInstructions} onDone={handleInstructionsDone} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

  // ── Header — clean title, matches progress.tsx pattern ──
  headerPad: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1 },

  // Pro badge (in header for free users)
  proBadge: {
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  proBadgeText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
    color: '#fff',
    textTransform: 'uppercase',
  },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 0, paddingBottom: 48 },

  // ── Eyebrow meta ──
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // ── Grade Ring ──
  gradeRing: { width: 72, height: 72, position: 'relative' },
  gradeCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  gradeVal: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 22 },
  gradeLabel: { fontFamily: fonts.data, fontSize: 7, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },

  // ── Stat Strip — bordered chips matching app card language ──
  statStrip: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statChip: { flex: 1, borderRadius: radii.md, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center' },
  statChipVal: { fontFamily: fonts.data, fontSize: 20, lineHeight: 22, marginBottom: 4 },
  statChipLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', opacity: 0.75 },

  // ── Primary CTA Button ──
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radii.lg, paddingVertical: 14, paddingHorizontal: 16 },
  primaryBtnFull: { marginBottom: 12 },
  primaryBtnSignal: { backgroundColor: colors.signal },
  primaryBtnText: { fontFamily: fonts.display700, fontSize: 15, color: '#fff', letterSpacing: 0.1 },

  // ── Secondary Actions Row (matches home logCard style) ──
  secondaryRow: { flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.md, marginBottom: 20, overflow: 'hidden' },
  secondaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 13 },
  secondaryBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.ink2 },
  secondaryDivider: { width: 1, backgroundColor: colors.border, marginVertical: 10 },

  // ── Section Label Row (matches home sectionLabel) ──
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, marginTop: 6 },
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionActionText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.ink3 },

  // ── Insight Card (matches aiNudge left-border pattern from home) ──
  insightCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderLeftWidth: 3, borderRadius: radii.lg, marginBottom: 10, overflow: 'hidden' },
  insightBody: { padding: 16 },
  insightLabelBadge: { alignSelf: 'flex-start', borderRadius: radii.full, paddingHorizontal: 10, paddingVertical: 3, marginBottom: 10 },
  insightLabelText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase' },
  insightText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 22 },
  insightMetrics: { flexDirection: 'row', gap: 24, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  metricItem: {},
  metricVal: { fontFamily: fonts.data, fontSize: 22, lineHeight: 24 },
  metricLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2.5, textTransform: 'uppercase', color: colors.ink3, marginTop: 3 },
  insightTagRow: { marginTop: 10 },
  tagGain: { backgroundColor: colors.gainLight, borderRadius: radii.full, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)', alignSelf: 'flex-start' },
  tagGainText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2.5, textTransform: 'uppercase', color: colors.gain },

  // ── Feedback / Recommendation Items (matches logCard from home) ──
  feedbackItem: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginBottom: 10, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  feedbackNumBadge: { width: 36, height: 36, borderRadius: radii.sm, backgroundColor: colors.apexLight, alignItems: 'center', justifyContent: 'center' },
  feedbackNum: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.apex, lineHeight: 16 },
  feedbackTitle: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink, marginBottom: 4, marginTop: 2 },
  feedbackDesc: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, lineHeight: 20 },

  // ── Loading Card (matches logCard shell) ──
  loadingCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 32, alignItems: 'center', marginVertical: 8 },
  loadingIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.signalLight, borderWidth: 1.5, borderColor: 'rgba(26,79,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  loadingText: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, marginBottom: 4 },
  loadingSubtext: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3 },

  // ── Tip Card (matches aiNudge from home exactly) ──
  tipCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: 'rgba(26,79,255,0.45)', borderRadius: radii.lg, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 20, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  tipIconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.signal, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  tipLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, color: 'rgba(26,79,255,0.7)', marginBottom: 4 },
  tipText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink2, lineHeight: 21 },

  // ── Nudge Card ──
  nudgeCard: { backgroundColor: colors.surface2, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginTop: 8 },
  nudgeText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink2, lineHeight: 22, fontStyle: 'italic', textAlign: 'center' },

  // ── Empty Card ──
  emptyCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginBottom: 10 },

  // ── FREE USER STYLES ──

  // Hero paywall card
  freeHeroCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    overflow: 'hidden',
    marginBottom: 20,
    minHeight: 260,
    padding: 16,
    paddingTop: 20,
  },
  freeHeroOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  freeHeroLockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,75,0,0.2)',
  },
  freeHeroTitle: {
    fontFamily: fonts.display700,
    fontSize: 22,
    color: colors.ink,
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  freeHeroSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  freeHeroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 28,
    overflow: 'hidden',
  },
  freeHeroBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 15,
    color: '#fff',
    letterSpacing: 0.1,
  },

  // Feature list card
  featureCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    marginBottom: 20,
    overflow: 'hidden',
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  featureIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureContent: { flex: 1 },
  featureTitle: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink, marginBottom: 2 },
  featureDesc: { fontFamily: fonts.body, fontSize: 12, color: colors.ink3, lineHeight: 18 },
  featureValue: {
    fontFamily: fonts.data,
    fontSize: 16,
    letterSpacing: 0.5,
    color: colors.ink3,
    flexShrink: 0,
  },
  featureDivider: { height: 1, backgroundColor: colors.border, marginHorizontal: 16 },

  // Locked preview
  lockedPreviewWrap: {
    marginBottom: 20,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  lockedPreviewCta: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    gap: 10,
  },
  lockedCtaLockWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface2,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedCtaText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
    textAlign: 'center',
  },
  lockedCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.ink,
    borderRadius: radii.md,
    paddingVertical: 11,
    paddingHorizontal: 22,
  },
  lockedCtaBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: '#fff',
  },

  // Social proof strip
  socialProofCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    flexDirection: 'row',
    marginBottom: 20,
    overflow: 'hidden',
  },
  socialProofStat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  socialProofVal: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    color: colors.apex,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  socialProofLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.ink3,
    textAlign: 'center',
    lineHeight: 13,
  },
  socialProofDivider: { width: 1, backgroundColor: colors.border, marginVertical: 16 },
});
