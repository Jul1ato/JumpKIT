import { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Alert, Modal, Dimensions, FlatList, StatusBar } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Polygon, Polyline, Path, Rect, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { uploadVideo, uploadVideoGuest, pollSession, fetchCoachingTip, type CoachingOutput, type JumpSession } from '@/services/api';
import { isGuestMode, getProfile, saveGuestSession, getGuestSessions, type GuestJumpSession } from '@/services/storage';
import { ChatContext, CoachIcon } from './_layout';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import ProTeaser from '@/components/ProTeaser';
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
  const circumference = 2 * Math.PI * 30;
  const pct = Math.min(score, 100) / 100;
  const offset = circumference * (1 - pct);
  return (
    <View style={styles.gradeRing}>
      <Svg width={72} height={72} viewBox="0 0 72 72" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={36} cy={36} r={30} fill="none" stroke={colors.surface2} strokeWidth={5} />
        <Circle cx={36} cy={36} r={30} fill="none" stroke={colors.signal} strokeWidth={5} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} />
      </Svg>
      <View style={styles.gradeCenter}>
        <Text style={styles.gradeVal}>{grade}</Text>
        <Text style={styles.gradeLabel}>Form</Text>
      </View>
    </View>
  );
}

function StatStrip({ session, formatInches }: { session: JumpSession | null; formatInches: (v: number) => string }) {
  const m = session?.measurements;
  const stats = [
    { val: m?.knee_angle != null ? `${Math.round(m.knee_angle)}°` : '--', label: 'Knee', color: colors.apex },
    { val: m?.trunk_lean != null ? `${Math.round(m.trunk_lean)}°` : '--', label: 'Trunk', color: colors.signal },
    { val: m?.force_multiplier != null ? `${m.force_multiplier.toFixed(1)}x` : '--', label: 'Force', color: colors.gain },
    { val: m?.vertical_inches != null ? formatInches(Math.round(m.vertical_inches)) : '--', label: 'Vert', color: colors.ink },
  ];
  return (
    <View style={styles.statStrip}>
      {stats.map((s, i) => (
        <View key={i} style={styles.statChip}>
          <Text style={[styles.statChipVal, { color: s.color }]}>{s.val}</Text>
          <Text style={styles.statChipLabel}>{s.label}</Text>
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
  return (
    <View style={[styles.insightCard, { borderLeftColor: borderColor }]}>
      <Text style={[styles.insightLabel, { color: labelColor }]}>{label}</Text>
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
          <View style={styles.tagGain}><Text style={styles.tagGainText}>{tagText}</Text></View>
        </View>
      )}
    </View>
  );
}

function FeedbackItem({ num, title, desc }: { num: string; title: string; desc: string }) {
  return (
    <View style={styles.feedbackItem}>
      <Text style={styles.feedbackNum}>{num}</Text>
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

// SVG Illustration components — one per instruction slide

function IconSideAngle() {
  // A simplified side-view silhouette with a phone on a stand and angle lines
  return (
    <Svg width={140} height={140} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1A4FFF" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#1A4FFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {/* Background circle */}
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad)" />
      <Circle cx={70} cy={70} r={60} stroke="#1A4FFF" strokeWidth={1.5} strokeOpacity={0.2} />

      {/* Person silhouette (side view) */}
      {/* Head */}
      <Circle cx={70} cy={34} r={9} fill="#1A4FFF" opacity={0.9} />
      {/* Body */}
      <Path d="M70 43 L70 75" stroke="#1A4FFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      {/* Arms */}
      <Path d="M70 53 L58 62 M70 53 L82 62" stroke="#1A4FFF" strokeWidth={3.5} strokeLinecap="round" opacity={0.9} />
      {/* Legs */}
      <Path d="M70 75 L60 100 M70 75 L80 100" stroke="#1A4FFF" strokeWidth={4} strokeLinecap="round" opacity={0.9} />

      {/* Phone on tripod at right */}
      {/* Tripod legs */}
      <Line x1="112" y1="74" x2="104" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="120" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="112" y2="100" stroke="#9A9690" strokeWidth={2} strokeLinecap="round" />
      {/* Phone body */}
      <Rect x="105" y="54" width="14" height="22" rx="3" fill="#0E0E0C" />
      <Rect x="107" y="56" width="10" height="16" rx={1.5} fill="#1A4FFF" opacity={0.5} />
      {/* Lens dot */}
      <Circle cx={112} cy={59} r={1.5} fill="#fff" opacity={0.8} />

      {/* Angle arc dashed line from phone to person */}
      <Path d="M105 65 Q88 55 82 60" stroke="#FF4B00" strokeWidth={1.5} strokeDasharray="3 3" strokeLinecap="round" />
      {/* Angle label */}
      <Circle cx={88} cy={50} r={10} fill="#FF4B00" opacity={0.12} />
      <Path d="M83 50 Q88 44 93 50" stroke="#FF4B00" strokeWidth={1.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function IconFullBody() {
  // Full body framing indicator — person with dashed bounding box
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

      {/* Dashed framing rectangle */}
      <Rect x="38" y="18" width="64" height="108" rx={4} stroke="#00A86B" strokeWidth={2} strokeDasharray="5 4" fill="none" opacity={0.7} />

      {/* Corner brackets — top left */}
      <Path d="M38 30 L38 18 L50 18" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      {/* top right */}
      <Path d="M90 18 L102 18 L102 30" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      {/* bottom left */}
      <Path d="M38 112 L38 126 L50 126" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      {/* bottom right */}
      <Path d="M90 126 L102 126 L102 112" stroke="#00A86B" strokeWidth={2.5} strokeLinecap="round" fill="none" />

      {/* Person silhouette (front view) */}
      {/* Head */}
      <Circle cx={70} cy={38} r={9} fill="#00A86B" opacity={0.85} />
      {/* Body */}
      <Path d="M70 47 L70 80" stroke="#00A86B" strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      {/* Arms */}
      <Path d="M70 55 L55 68 M70 55 L85 68" stroke="#00A86B" strokeWidth={3.5} strokeLinecap="round" opacity={0.85} />
      {/* Legs */}
      <Path d="M70 80 L60 108 M70 80 L80 108" stroke="#00A86B" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    </Svg>
  );
}

function IconSteadyCam() {
  // A video camera with stability lines (suggesting stillness)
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

      {/* Camera body */}
      <Rect x="30" y="52" width="64" height="42" rx="8" fill="#0E0E0C" />
      {/* Lens circle */}
      <Circle cx={62} cy={73} r={14} fill="#1a1a1a" />
      <Circle cx={62} cy={73} r={10} fill="#2a2a2a" />
      <Circle cx={62} cy={73} r={6} fill="#FF4B00" opacity={0.8} />
      <Circle cx={59} cy={70} r={2} fill="#fff" opacity={0.5} />
      {/* Record button */}
      <Circle cx={84} cy={63} r={5} fill="#FF4B00" opacity={0.9} />
      {/* Viewfinder bump top */}
      <Rect x="44" y="44" width="20" height="10" rx={3} fill="#0E0E0C" />
      {/* Video triangle / play */}
      <Path d="M95 60 L110 70 L95 80 Z" fill="#FF4B00" opacity={0.9} />

      {/* Stability lines — small horizontal tick marks indicating steady hold */}
      <Line x1="20" y1="62" x2="28" y2="62" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      <Line x1="20" y1="70" x2="28" y2="70" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.9} />
      <Line x1="20" y1="78" x2="28" y2="78" stroke="#FF4B00" strokeWidth={2} strokeLinecap="round" opacity={0.6} />

      {/* Timer badge */}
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
        {/* Top bar */}
        <View style={instrStyles.topBar}>
          <View style={instrStyles.stepBadge}>
            <Text style={instrStyles.stepBadgeText}>HOW TO RECORD</Text>
          </View>
          <Pressable onPress={onDone} hitSlop={16} style={instrStyles.skipBtn}>
            <Text style={instrStyles.skipText}>Skip</Text>
          </Pressable>
        </View>

        {/* Slide area */}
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
                {/* Illustration zone */}
                <View style={instrStyles.illustrationZone}>
                  <Illustration />
                </View>
                {/* Step number + heading */}
                <Text style={[instrStyles.stepNum, { color: item.accentColor }]}>{item.step}</Text>
                <Text style={instrStyles.slideTitle}>{item.title}</Text>
                <Text style={instrStyles.slideDesc}>{item.desc}</Text>
              </View>
            );
          }}
        />

        {/* Bottom panel */}
        <View style={[instrStyles.bottomPanel, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          {/* Dot indicators */}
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

          {/* CTA */}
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

          {/* Progress fraction */}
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

  // Slide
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

  // Bottom panel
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
    borderRadius: 16,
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
  return colors.signal; // needs_work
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

  // Fetch coaching tip for Pro users
  useEffect(() => {
    if (!isPro) return;
    fetchCoachingTip()
      .then(data => setTip(data.tip))
      .catch(() => {}); // silent fail — tip is supplementary
  }, [isPro]);

  // Load cached guest session on mount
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
        // Guest Pro path: synchronous upload, results returned directly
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
        // Authenticated path: upload + poll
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
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Header — always visible */}
        <View style={styles.headerTop}>
          <View style={styles.titleArea}>
            <Text style={styles.screenTitle}>AI Coach</Text>
            <Text style={styles.subtitle}>
              {isPro && session?.recorded_at
                ? `Last analyzed: ${new Date(session.recorded_at).toLocaleDateString()}`
                : 'Powered by VertAI'}
            </Text>
          </View>
          {isPro && <GradeRing grade={grade} score={score} />}
        </View>

        {/* ── Free users: frosted preview of coach experience ── */}
        {!isPro ? (
          <ProTeaser
            title="AI Jump Coach"
            subtitle="Get personalized jump analysis, AI coaching recommendations, and real-time form feedback."
          >
            <View style={{ padding: 16 }}>
              <StatStrip session={MOCK_SESSION} formatInches={formatInches} />

              <View style={styles.actionRow}>
                <View style={styles.analyzeBtn}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <Circle cx={12} cy={12} r={10} />
                    <Polygon points="10 8 16 12 10 16 10 8" fill="#fff" stroke="none" />
                  </Svg>
                  <Text style={styles.analyzeBtnText}>Analyze Jump</Text>
                </View>
                <View style={styles.historyBtn}>
                  <Text style={styles.historyBtnText}>View History</Text>
                </View>
              </View>

              <Text style={styles.sectionLabel}>Latest Analysis</Text>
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

              <Text style={[styles.sectionLabel, { marginTop: 20 }]}>AI Recommendations</Text>
              {MOCK_RECOMMENDATIONS.map((rec) => (
                <FeedbackItem
                  key={rec.priority}
                  num={String(rec.priority).padStart(2, '0')}
                  title={rec.title}
                  desc={rec.description}
                />
              ))}
            </View>
          </ProTeaser>
        ) : (
          <>
            {/* ── Pro users: full coach experience ── */}
            <StatStrip session={session} formatInches={formatInches} />

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <Pressable style={styles.analyzeBtn} onPress={handleAnalyzeJump} disabled={loading}>
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <Circle cx={12} cy={12} r={10} />
                    <Polygon points="10 8 16 12 10 16 10 8" fill="#fff" stroke="none" />
                  </Svg>
                )}
                <Text style={styles.analyzeBtnText}>{loading ? loadingMsg : 'Analyze Jump'}</Text>
              </Pressable>
              <Pressable style={styles.historyBtn}>
                <Text style={styles.historyBtnText}>View History</Text>
              </Pressable>
            </View>

            {/* Ask AI Coach */}
            <Pressable style={styles.askCoachBtn} onPress={() => openChat()}>
              <CoachIcon color={colors.apex} size={18} />
              <Text style={styles.askCoachBtnText}>Ask AI Coach</Text>
            </Pressable>

            {/* Coaching Tip — always shown for Pro */}
            {tip && (
              <>
                <Text style={styles.sectionLabel}>Today's Coaching Tip</Text>
                <View style={styles.tipCard}>
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              </>
            )}

            {/* Loading state */}
            {loading && (
              <View style={styles.loadingCard}>
                <ActivityIndicator size="large" color={colors.signal} />
                <Text style={styles.loadingText}>{loadingMsg}</Text>
                <Text style={styles.loadingSubtext}>This usually takes 10-20 seconds</Text>
              </View>
            )}

            {/* Annotated key frames */}
            {!loading && session?.measurements?.annotated_frames && (
              <>
                <Text style={styles.sectionLabel}>Key Frames</Text>
                <KeyFrameViewer frames={session.measurements.annotated_frames} />
              </>
            )}

            {/* Analysis — driven by real coaching data */}
            {!loading && analysis.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Latest Analysis</Text>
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
                <Text style={[styles.sectionLabel, { marginTop: 20 }]}>AI Recommendations</Text>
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

            {/* Nudge text */}
            {!loading && coaching?.nudge_text && (
              <View style={styles.nudgeCard}>
                <Text style={styles.nudgeText}>{coaching.nudge_text}</Text>
              </View>
            )}

            {/* Empty state */}
            {!loading && !coaching && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>No analysis yet</Text>
                <Text style={styles.emptyDesc}>
                  Tap "Analyze Jump" to select a jump video and get AI-powered coaching feedback.
                </Text>
              </View>
            )}

            <Pressable style={styles.recordBtn} onPress={handleAnalyzeJump} disabled={loading}>
              <Text style={styles.recordBtnText}>{loading ? 'Processing...' : 'Record New Jump'}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <RecordInstructionsModal visible={showInstructions} onDone={handleInstructionsDone} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },

  // Header
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  titleArea: {},
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1, marginBottom: 4 },
  subtitle: { fontFamily: fonts.body, fontSize: 12, color: colors.ink3 },

  // Grade Ring
  gradeRing: { width: 72, height: 72 },
  gradeCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  gradeVal: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.signal, lineHeight: 24 },
  gradeLabel: { fontFamily: fonts.data, fontSize: 7, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },

  // Stat Strip
  statStrip: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statChip: { flex: 1, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 10, alignItems: 'center' },
  statChipVal: { fontFamily: fonts.display, fontSize: 18, lineHeight: 20, marginBottom: 3 },
  statChipLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },

  // Action Buttons
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  analyzeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.signal, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16 },
  analyzeBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#fff' },
  historyBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.borderDark, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16 },
  historyBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },

  // Section Label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // Insight Card
  insightCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 12, borderLeftWidth: 3 },
  insightLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 8 },
  insightText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 24 },
  insightMetrics: { flexDirection: 'row', gap: 20, marginTop: 12 },
  metricItem: {},
  metricVal: { fontFamily: fonts.data, fontSize: 24, lineHeight: 26 },
  metricLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink3, marginTop: 4 },
  insightTagRow: { marginTop: 10 },
  tagGain: { backgroundColor: colors.gainLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)', alignSelf: 'flex-start' },
  tagGainText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: colors.gain },

  // Feedback
  feedbackItem: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, paddingHorizontal: 18, marginBottom: 8, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  feedbackNum: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.apex, lineHeight: 22, minWidth: 28 },
  feedbackTitle: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink, marginBottom: 4 },
  feedbackDesc: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, lineHeight: 20 },

  // Loading
  loadingCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 32, alignItems: 'center', marginBottom: 20 },
  loadingText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink, marginTop: 16 },
  loadingSubtext: { fontFamily: fonts.body, fontSize: 12, color: colors.ink3, marginTop: 4 },

  // Nudge
  nudgeCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.signal, borderRadius: 16, padding: 16, marginTop: 16 },
  nudgeText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 22, fontStyle: 'italic' },

  // Coaching Tip
  tipCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.signal, borderRadius: 16, padding: 16, marginBottom: 18 },
  tipText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 22, fontStyle: 'italic' },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink, marginBottom: 8 },
  emptyDesc: { fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', lineHeight: 22, paddingHorizontal: 20 },

  // Ask AI Coach
  askCoachBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.apexLight, borderWidth: 1.5, borderColor: colors.apex, borderRadius: 12, paddingVertical: 12, marginBottom: 18 },
  askCoachBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.apex },

  // Record Button
  recordBtn: { backgroundColor: colors.signal, borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 20, marginBottom: 24 },
  recordBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: '#fff' },
});
