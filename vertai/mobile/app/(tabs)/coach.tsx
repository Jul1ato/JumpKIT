import { useState, useEffect, useContext } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Polygon, Polyline, Path } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { uploadVideo, pollSession, fetchCoachingTip, type CoachingOutput, type JumpSession } from '@/services/api';
import { isGuestMode } from '@/services/storage';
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

  // Fetch coaching tip for Pro users
  useEffect(() => {
    if (!isPro) return;
    fetchCoachingTip()
      .then(data => setTip(data.tip))
      .catch(() => {}); // silent fail — tip is supplementary
  }, [isPro]);

  const handleAnalyzeJump = async () => {
    try {
      const guest = await isGuestMode();
      if (guest) {
        Alert.alert('Account Required', 'Create an account to use AI jump analysis. You can do this in Settings.', [
          { text: 'OK' },
        ]);
        return;
      }

      if (!ImagePicker) {
        Alert.alert('Not available', 'Video picker requires a development build. Run: npx expo run:ios');
        return;
      }

      // Request camera/video permissions
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', 'Media library access is required to select a jump video.');
        return;
      }

      // Open video picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 0.8,
        videoMaxDuration: 15,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const videoUri = result.assets[0].uri;
      setLoading(true);
      setLoadingMsg('Uploading video...');

      // Upload
      const { session_id } = await uploadVideo(videoUri);
      setLoadingMsg('Analyzing jump mechanics...');

      // Poll until complete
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
    } catch (err: any) {
      setLoading(false);
      Alert.alert('Error', err.message || 'Something went wrong');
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
