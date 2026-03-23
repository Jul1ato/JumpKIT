import { useState, useEffect, useContext } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Polygon, Polyline, Path, Rect, Line } from 'react-native-svg';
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* ── Header: clean screen title, no logo ── */}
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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
                    <BoltIcon />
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
          </>
        ) : !loading ? (
          /* ── NO DATA YET ── */
          <>
            <SectionLabel label="Jump Analysis" />
            <View style={styles.emptyCard}>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', paddingVertical: 12 }}>
                Tap "Analyze New Jump" to upload a video and get your measurements.
              </Text>
            </View>
          </>
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>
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
