import { useState, useEffect, useContext, useRef } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Polygon, Polyline, Path, Rect } from 'react-native-svg';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radii } from '@/constants/theme';
import { fetchCoachingTip, type CoachingOutput, type JumpSession } from '@/services/api';
import { ChatContext, CoachIcon } from './_layout';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useCoachAnalysis } from '@/contexts/CoachAnalysisContext';
import KeyFrameViewer from '@/components/KeyFrameViewer';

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

function BoltIcon({ color = '#fff', size = 13 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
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

function VideoIcon({ color = colors.apex }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M15 10l4.55-2.27A1 1 0 0 1 21 8.74v6.52a1 1 0 0 1-1.45.91L15 14v-4z" />
      <Rect x={3} y={7} width={12} height={10} rx={2} />
    </Svg>
  );
}

function BrainIcon({ color = colors.signal }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.66z" />
      <Path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.66z" />
    </Svg>
  );
}

function TrendUpIcon({ color = colors.gain }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Svg>
  );
}

function MessageIcon({ color = colors.ink2 }: { color?: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </Svg>
  );
}

function ClockIcon({ color = colors.ink2 }: { color?: string }) {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={10} />
      <Path d="M12 6v6l4 2" />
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

// ---------- Helpers ----------

function statusColor(status: string): string {
  if (status === 'optimal') return colors.gain;
  if (status === 'critical') return colors.apex;
  return colors.signal;
}

// ---------- Section Label ----------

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

// ---------- First-time Coach Hero (animated, value-first) ----------

function CoachFirstTimeHero({ onAnalyze, onUpgrade }: { onAnalyze: () => void; onUpgrade: () => void }) {
  const fadeIn = useRef(new Animated.Value(0)).current;
  const slideUp = useRef(new Animated.Value(24)).current;
  const cardFade = useRef(new Animated.Value(0)).current;
  const cardSlide = useRef(new Animated.Value(20)).current;
  const featuresFade = useRef(new Animated.Value(0)).current;
  const featuresSlide = useRef(new Animated.Value(16)).current;
  const ctaFade = useRef(new Animated.Value(0)).current;
  const ctaScale = useRef(new Animated.Value(0.96)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);

    Animated.parallel([
      Animated.timing(fadeIn, { toValue: 1, duration: 500, easing: ease, useNativeDriver: true }),
      Animated.timing(slideUp, { toValue: 0, duration: 500, easing: ease, useNativeDriver: true }),
    ]).start();

    Animated.parallel([
      Animated.timing(cardFade, { toValue: 1, duration: 450, delay: 150, easing: ease, useNativeDriver: true }),
      Animated.timing(cardSlide, { toValue: 0, duration: 450, delay: 150, easing: ease, useNativeDriver: true }),
    ]).start();

    Animated.parallel([
      Animated.timing(featuresFade, { toValue: 1, duration: 400, delay: 300, easing: ease, useNativeDriver: true }),
      Animated.timing(featuresSlide, { toValue: 0, duration: 400, delay: 300, easing: ease, useNativeDriver: true }),
    ]).start();

    Animated.parallel([
      Animated.timing(ctaFade, { toValue: 1, duration: 380, delay: 450, easing: ease, useNativeDriver: true }),
      Animated.spring(ctaScale, { toValue: 1, tension: 80, friction: 7, delay: 450, useNativeDriver: true }),
    ]).start();

    // Gentle pulse on primary CTA
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.025, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <>
      {/* ── Eyebrow + hero headline ── */}
      <Animated.View style={{ opacity: fadeIn, transform: [{ translateY: slideUp }] }}>
        <Text style={styles.heroEyebrow}>POWERED BY AI</Text>
        <Text style={styles.heroHeadline}>
          See exactly{'\n'}
          <Text style={{ color: colors.apex }}>what's holding</Text>
          {'\n'}you back.
        </Text>
        <Text style={styles.heroSubtitle}>
          Record a jump. The AI analyzes your biomechanics in seconds and builds a correction plan built only for you.
        </Text>
      </Animated.View>

      {/* ── Mock analysis preview card (shows value before commitment) ── */}
      <Animated.View style={{ opacity: cardFade, transform: [{ translateY: cardSlide }] }}>
        <View style={styles.previewCard}>
          {/* Card header */}
          <View style={styles.previewCardHeader}>
            <View style={styles.previewCardHeaderLeft}>
              <View style={styles.previewLiveBadge}>
                <View style={styles.previewLiveDot} />
                <Text style={styles.previewLiveBadgeText}>SAMPLE ANALYSIS</Text>
              </View>
            </View>
            <View style={styles.previewGradeChip}>
              <Text style={styles.previewGradeVal}>B+</Text>
              <Text style={styles.previewGradeLabel}>FORM</Text>
            </View>
          </View>

          {/* Stat row */}
          <View style={styles.previewStatRow}>
            {[
              { val: '92°', label: 'KNEE', color: colors.signal, note: 'shallow' },
              { val: '15°', label: 'TRUNK', color: colors.gain, note: 'good' },
              { val: '2.1x', label: 'FORCE', color: colors.gain, note: 'strong' },
              { val: '28"', label: 'VERT', color: colors.ink, note: '' },
            ].map((stat, i) => (
              <View key={i} style={[styles.previewStat, i < 3 && styles.previewStatBorder]}>
                <Text style={[styles.previewStatVal, { color: stat.color }]}>{stat.val}</Text>
                <Text style={styles.previewStatLabel}>{stat.label}</Text>
                {stat.note ? (
                  <Text style={[styles.previewStatNote, { color: stat.color }]}>{stat.note}</Text>
                ) : null}
              </View>
            ))}
          </View>

          {/* Insight row */}
          <View style={styles.previewInsightRow}>
            <View style={styles.previewInsightIcon}>
              <BoltIcon color={colors.apex} size={11} />
            </View>
            <Text style={styles.previewInsightText}>
              <Text style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>Knee angle too shallow.</Text>
              {' '}Deepening to 82° could add +1.5" to your vertical.
            </Text>
          </View>

          {/* Lock overlay on bottom half */}
          <View style={styles.previewLockOverlay} pointerEvents="none">
            <ExpoLinearGradient
              colors={['rgba(247,245,240,0)', 'rgba(247,245,240,0.82)', 'rgba(247,245,240,0.98)']}
              locations={[0, 0.5, 1]}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.previewLockContent}>
              <View style={styles.previewLockIconWrap}>
                <LockIcon color={colors.ink3} size={13} />
              </View>
              <Text style={styles.previewLockText}>Your full analysis unlocks with Pro</Text>
            </View>
          </View>
        </View>
      </Animated.View>

      {/* ── Feature rows ── */}
      <Animated.View style={{ opacity: featuresFade, transform: [{ translateY: featuresSlide }] }}>
        <View style={styles.featureListCard}>
          {[
            {
              icon: <VideoIcon color={colors.apex} />,
              iconBg: colors.apexLight,
              iconBorder: 'rgba(255,75,0,0.15)',
              title: 'Video analysis',
              desc: 'Joint angles, force output, and vertical height from any jump recording.',
            },
            {
              icon: <BrainIcon color={colors.signal} />,
              iconBg: colors.signalLight,
              iconBorder: 'rgba(26,79,255,0.15)',
              title: 'AI form grade',
              desc: 'Instant biomechanical breakdown with a letter grade and specific corrections.',
            },
            {
              icon: <TrendUpIcon color={colors.gain} />,
              iconBg: colors.gainLight,
              iconBorder: 'rgba(0,168,107,0.15)',
              title: 'Personalized corrections',
              desc: 'Ranked recommendations tied directly to your measured weaknesses.',
            },
            {
              icon: <MessageIcon color={colors.ink2} />,
              iconBg: colors.surface2,
              iconBorder: colors.border,
              title: 'AI coaching chat',
              desc: 'Ask your coach anything about your form, training, or programming.',
            },
          ].map((feat, i, arr) => (
            <View key={i}>
              <View style={styles.featureListRow}>
                <View style={[styles.featureListIcon, { backgroundColor: feat.iconBg, borderColor: feat.iconBorder }]}>
                  {feat.icon}
                </View>
                <View style={styles.featureListContent}>
                  <Text style={styles.featureListTitle}>{feat.title}</Text>
                  <Text style={styles.featureListDesc}>{feat.desc}</Text>
                </View>
              </View>
              {i < arr.length - 1 && <View style={styles.featureListDivider} />}
            </View>
          ))}
        </View>
      </Animated.View>

      {/* ── Social proof strip ── */}
      <Animated.View style={{ opacity: featuresFade, transform: [{ translateY: featuresSlide }] }}>
        <View style={styles.socialProofCard}>
          <View style={styles.socialProofStat}>
            <Text style={styles.socialProofVal}>+3.2"</Text>
            <Text style={styles.socialProofLabel}>Avg gain{'\n'}in 8 weeks</Text>
          </View>
          <View style={styles.socialProofDivider} />
          <View style={styles.socialProofStat}>
            <Text style={styles.socialProofVal}>94%</Text>
            <Text style={styles.socialProofLabel}>Form{'\n'}improvement rate</Text>
          </View>
          <View style={styles.socialProofDivider} />
          <View style={styles.socialProofStat}>
            <View style={styles.socialProofIconRow}>
              <ClockIcon color={colors.apex} />
            </View>
            <Text style={styles.socialProofVal}>12s</Text>
            <Text style={styles.socialProofLabel}>Avg analysis{'\n'}time</Text>
          </View>
        </View>
      </Animated.View>

      {/* ── Primary CTA ── */}
      <Animated.View style={{ opacity: ctaFade, transform: [{ scale: ctaScale }] }}>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Pressable
            style={({ pressed }) => [styles.heroCta, pressed && { opacity: 0.9 }]}
            onPress={onAnalyze}
          >
            <ExpoLinearGradient
              colors={[colors.apex, '#E03D00']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <PlayIcon />
            <Text style={styles.heroCtaText}>Analyze My First Jump</Text>
          </Pressable>
        </Animated.View>

        <Pressable
          style={({ pressed }) => [styles.heroCtaSecondary, pressed && { opacity: 0.7 }]}
          onPress={onUpgrade}
        >
          <Text style={styles.heroCtaSecondaryText}>View Pro Features</Text>
          <ChevronRightIcon color={colors.ink3} />
        </Pressable>
      </Animated.View>
    </>
  );
}

// ---------- Main Screen ----------

export default function CoachScreen() {
  const { openChat } = useContext(ChatContext);
  const { formatInches } = useUnits();
  const { isPro, presentPaywall } = useSubscription();
  const { session, coaching, loading, loadingMsg, startAnalysis } = useCoachAnalysis();
  const [tip, setTip] = useState<string | null>(null);

  useEffect(() => {
    if (!isPro) return;
    fetchCoachingTip()
      .then(data => setTip(data.tip))
      .catch(() => {});
  }, [isPro]);

  const grade = coaching?.form_grade ?? '--';
  const score = coaching?.form_score ?? 0;
  const analysis = coaching?.analysis ?? [];
  const recommendations = coaching?.recommendations ?? [];
  const hasMeasurements = !!session?.measurements;
  const hasCoaching = !!coaching && Object.keys(coaching).length > 0;

  // First-time free user: no measurements yet, not loading
  const isFirstTimeView = !hasMeasurements && !loading && !hasCoaching;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* ── Header ── */}
      <View style={styles.headerPad}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>AI Coach</Text>
          {hasCoaching && session?.recorded_at && (
            <GradeRing grade={grade} score={score} />
          )}
          {!isPro && !hasCoaching && (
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
        contentContainerStyle={[
          styles.content,
          isFirstTimeView && styles.contentFirstTime,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── FIRST-TIME VIEW: full hero onboarding experience ── */}
        {isFirstTimeView ? (
          <CoachFirstTimeHero
            onAnalyze={startAnalysis}
            onUpgrade={presentPaywall}
          />
        ) : (
          <>
            {/* ── MEASUREMENTS (visible to all users who have them) ── */}
            {hasMeasurements && (
              <>
                {session?.recorded_at && (
                  <Text style={styles.eyebrow}>
                    Last analyzed {new Date(session.recorded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                )}
                <StatStrip session={session} formatInches={formatInches} />
              </>
            )}

            {/* Primary CTA */}
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.primaryBtnSignal,
                styles.primaryBtnFull,
                pressed && { opacity: 0.88 },
                loading && { opacity: 0.7 },
              ]}
              onPress={startAnalysis}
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

            {/* ── COACHING (Pro only) ── */}
            {hasCoaching ? (
              <>
                {/* Today's Coaching Tip */}
                {tip && (
                  <>
                    <SectionLabel label="Today's Tip" />
                    <View style={styles.tipCard}>
                      <View style={styles.tipIconWrap}>
                        <BoltIcon color="#fff" size={13} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tipLabel}>AI COACH</Text>
                        <Text style={styles.tipText}>{tip}</Text>
                      </View>
                    </View>
                  </>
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
              </>
            ) : hasMeasurements && !loading ? (
              /* ── FREE USER: has measurements but no coaching ── */
              <>
                <SectionLabel label="AI Coaching" />

                <View style={styles.lockedPreviewWrap}>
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
                  </View>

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
                    <Text style={styles.lockedCtaText}>Unlock AI coaching to improve your form</Text>
                    <Pressable style={styles.lockedCtaBtn} onPress={() => presentPaywall()}>
                      <Text style={styles.lockedCtaBtnText}>Upgrade to Pro</Text>
                      <ChevronRightIcon color="#fff" />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.socialProofCard}>
                  <View style={styles.socialProofStat}>
                    <Text style={styles.socialProofVal}>+3.2"</Text>
                    <Text style={styles.socialProofLabel}>Avg gain{'\n'}in 8 weeks</Text>
                  </View>
                  <View style={styles.socialProofDivider} />
                  <View style={styles.socialProofStat}>
                    <Text style={styles.socialProofVal}>94%</Text>
                    <Text style={styles.socialProofLabel}>Form{'\n'}improvement rate</Text>
                  </View>
                  <View style={styles.socialProofDivider} />
                  <View style={styles.socialProofStat}>
                    <Text style={styles.socialProofVal}>12s</Text>
                    <Text style={styles.socialProofLabel}>Avg analysis{'\n'}time</Text>
                  </View>
                </View>
              </>
            ) : null}
          </>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },

  // ── Header ──
  headerPad: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1 },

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
  contentFirstTime: { paddingTop: 4 },

  // ── Eyebrow meta ──
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // ── Grade Ring ──
  gradeRing: { width: 72, height: 72, position: 'relative' },
  gradeCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  gradeVal: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 22 },
  gradeLabel: { fontFamily: fonts.data, fontSize: 7, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },

  // ── Stat Strip ──
  statStrip: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statChip: { flex: 1, borderRadius: radii.md, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center' },
  statChipVal: { fontFamily: fonts.data, fontSize: 20, lineHeight: 22, marginBottom: 4 },
  statChipLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', opacity: 0.75 },

  // ── Primary CTA Button ──
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radii.lg, paddingVertical: 14, paddingHorizontal: 16 },
  primaryBtnFull: { marginBottom: 12 },
  primaryBtnSignal: { backgroundColor: colors.signal },
  primaryBtnText: { fontFamily: fonts.display700, fontSize: 15, color: '#fff', letterSpacing: 0.1 },

  // ── Secondary Actions Row ──
  secondaryRow: { flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.md, marginBottom: 20, overflow: 'hidden' },
  secondaryBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 13 },
  secondaryBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.ink2 },
  secondaryDivider: { width: 1, backgroundColor: colors.border, marginVertical: 10 },

  // ── Section Label Row ──
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, marginTop: 6 },
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionActionText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.ink3 },

  // ── Insight Card ──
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

  // ── Feedback Items ──
  feedbackItem: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginBottom: 10, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  feedbackNumBadge: { width: 36, height: 36, borderRadius: radii.sm, backgroundColor: colors.apexLight, alignItems: 'center', justifyContent: 'center' },
  feedbackNum: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.apex, lineHeight: 16 },
  feedbackTitle: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink, marginBottom: 4, marginTop: 2 },
  feedbackDesc: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, lineHeight: 20 },

  // ── Loading Card ──
  loadingCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 32, alignItems: 'center', marginVertical: 8 },
  loadingIconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.signalLight, borderWidth: 1.5, borderColor: 'rgba(26,79,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  loadingText: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, marginBottom: 4 },
  loadingSubtext: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3 },

  // ── Tip Card ──
  tipCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: 'rgba(26,79,255,0.45)', borderRadius: radii.lg, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 20, flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  tipIconWrap: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.signal, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  tipLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, color: 'rgba(26,79,255,0.7)', marginBottom: 4 },
  tipText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink2, lineHeight: 21 },

  // ── Nudge Card ──
  nudgeCard: { backgroundColor: colors.surface2, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginTop: 8 },
  nudgeText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink2, lineHeight: 22, fontStyle: 'italic', textAlign: 'center' },

  // ── Locked preview ──
  lockedPreviewWrap: { marginBottom: 20, borderRadius: radii.lg, overflow: 'hidden' },
  lockedPreviewCta: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 24, gap: 10 },
  lockedCtaLockWrap: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  lockedCtaText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink2, textAlign: 'center' },
  lockedCtaBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.ink, borderRadius: radii.md, paddingVertical: 11, paddingHorizontal: 22 },
  lockedCtaBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#fff' },

  // ── Social proof strip ──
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
    gap: 2,
  },
  socialProofIconRow: {
    marginBottom: 2,
  },
  socialProofVal: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    color: colors.apex,
    letterSpacing: -0.5,
  },
  socialProofLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.ink3,
    textAlign: 'center',
    lineHeight: 13,
    marginTop: 3,
  },
  socialProofDivider: { width: 1, backgroundColor: colors.border, marginVertical: 16 },

  // ══════════════════════════════════════════
  // FIRST-TIME HERO STYLES
  // ══════════════════════════════════════════

  // ── Hero headline block ──
  heroEyebrow: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
    textTransform: 'uppercase',
    color: colors.apex,
    marginBottom: 10,
    marginTop: 4,
  },
  heroHeadline: {
    fontFamily: fonts.displayBold,
    fontSize: 38,
    letterSpacing: -1.5,
    lineHeight: 42,
    color: colors.ink,
    marginBottom: 14,
  },
  heroSubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink2,
    lineHeight: 24,
    marginBottom: 28,
  },

  // ── Sample analysis preview card ──
  previewCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 20,
  },
  previewCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  previewCardHeaderLeft: {
    gap: 4,
  },
  previewLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  previewLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.ink3,
  },
  previewLiveBadgeText: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 2,
    color: colors.ink3,
  },
  previewGradeChip: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.signalLight,
    borderWidth: 2,
    borderColor: 'rgba(26,79,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewGradeVal: {
    fontFamily: fonts.displayBold,
    fontSize: 16,
    color: colors.signal,
    lineHeight: 18,
  },
  previewGradeLabel: {
    fontFamily: fonts.data,
    fontSize: 7,
    letterSpacing: 1.5,
    color: colors.signal,
    opacity: 0.7,
  },
  previewStatRow: {
    flexDirection: 'row',
    paddingVertical: 16,
  },
  previewStat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  previewStatBorder: {
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  previewStatVal: {
    fontFamily: fonts.data,
    fontSize: 22,
    lineHeight: 24,
    marginBottom: 3,
  },
  previewStatLabel: {
    fontFamily: fonts.data,
    fontSize: 8,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.ink3,
    marginBottom: 3,
  },
  previewStatNote: {
    fontFamily: fonts.data,
    fontSize: 8,
    letterSpacing: 1,
    textTransform: 'uppercase',
    opacity: 0.8,
  },
  previewInsightRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.apexLight,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,75,0,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  previewInsightIcon: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: colors.apex,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  previewInsightText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink2,
    lineHeight: 20,
    flex: 1,
  },
  previewLockOverlay: {
    height: 80,
    justifyContent: 'flex-end',
  },
  previewLockContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  previewLockIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  previewLockText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.ink3,
  },

  // ── Feature list card ──
  featureListCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
  },
  featureListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 18,
  },
  featureListIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureListContent: {
    flex: 1,
  },
  featureListTitle: {
    fontFamily: fonts.display700,
    fontSize: 14,
    color: colors.ink,
    marginBottom: 3,
  },
  featureListDesc: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
    lineHeight: 18,
  },
  featureListDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: 18,
  },

  // ── First-time CTAs ──
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: radii.lg,
    paddingVertical: 17,
    overflow: 'hidden',
    marginBottom: 12,
  },
  heroCtaText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.3,
  },
  heroCtaSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 13,
    marginBottom: 24,
  },
  heroCtaSecondaryText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink3,
  },
});
