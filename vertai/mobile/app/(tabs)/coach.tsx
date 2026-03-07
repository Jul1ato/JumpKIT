import { StyleSheet, ScrollView, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Polygon, Path } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';

function GradeRing() {
  const circumference = 2 * Math.PI * 30; // r=30
  const score = 0.85; // A- = 85%
  const offset = circumference * (1 - score);
  return (
    <View style={styles.gradeRing}>
      <Svg width={72} height={72} viewBox="0 0 72 72" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={36} cy={36} r={30} fill="none" stroke={colors.surface2} strokeWidth={5} />
        <Circle cx={36} cy={36} r={30} fill="none" stroke={colors.signal} strokeWidth={5} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} />
      </Svg>
      <View style={styles.gradeCenter}>
        <Text style={styles.gradeVal}>A-</Text>
        <Text style={styles.gradeLabel}>Form</Text>
      </View>
    </View>
  );
}

function StatStrip() {
  const stats = [
    { val: '102°', label: 'Knee', color: colors.apex },
    { val: '78°', label: 'Takeoff', color: colors.signal },
    { val: '2.4x', label: 'Force', color: colors.gain },
    { val: '3', label: 'Jumps', color: colors.ink },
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

export default function CoachScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.headerTop}>
          <View style={styles.titleArea}>
            <Text style={styles.screenTitle}>AI Coach</Text>
            <Text style={styles.subtitle}>Last analyzed: Today, 8:14 AM</Text>
          </View>
          <GradeRing />
        </View>

        <StatStrip />

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <Pressable style={styles.analyzeBtn}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={10} />
              <Polygon points="10 8 16 12 10 16 10 8" fill="#fff" stroke="none" />
            </Svg>
            <Text style={styles.analyzeBtnText}>Analyze Jump</Text>
          </Pressable>
          <Pressable style={styles.historyBtn}>
            <Text style={styles.historyBtnText}>View History</Text>
          </Pressable>
        </View>

        {/* Analysis */}
        <Text style={styles.sectionLabel}>Latest Analysis</Text>
        <InsightCard
          label="TAKEOFF MECHANICS"
          labelColor={colors.signal}
          borderColor={colors.signal}
          text="Your knee angle at takeoff is 102° — the optimal range is 85-95°. You're extending too early, which bleeds power before you leave the ground. Focus on staying loaded longer through the penultimate step."
          metrics={[
            { val: '102°', label: 'Current', color: colors.apex },
            { val: '85-95°', label: 'Optimal', color: colors.gain },
            { val: '+2-3"', label: 'Potential', color: colors.signal },
          ]}
        />
        <InsightCard
          label="ARM SWING"
          labelColor={colors.gain}
          borderColor={colors.gain}
          text="Your arm swing timing is within optimal range. Peak arm velocity occurs 40ms before takeoff — this is correct. No changes needed here."
          tagText="Optimal"
        />

        {/* Recommendations */}
        <Text style={[styles.sectionLabel, { marginTop: 20 }]}>AI Recommendations</Text>
        <FeedbackItem num="01" title="Fix knee angle at takeoff" desc="Add pause squats (3x5 at 70%) to build strength in the deeper position. Your program has been updated." />
        <FeedbackItem num="02" title="Increase penultimate step length" desc='Your second-to-last step is 6" shorter than ideal. Practice approach work with floor markers at 4.5ft spacing.' />
        <FeedbackItem num="03" title="Record more jumps for accuracy" desc="AI accuracy improves with more data. Record at least 3 jump attempts per session for best results." />

        <Pressable style={styles.recordBtn}>
          <Text style={styles.recordBtnText}>Record New Jump</Text>
        </Pressable>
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
  feedbackTitle: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink, marginBottom: 4 },
  feedbackDesc: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, lineHeight: 20 },

  // Record Button
  recordBtn: { backgroundColor: colors.signal, borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 20, marginBottom: 24 },
  recordBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: '#fff' },
});
