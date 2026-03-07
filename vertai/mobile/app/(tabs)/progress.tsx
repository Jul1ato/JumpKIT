import { StyleSheet, ScrollView, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect, Line, Polyline, Path } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';

function HeroStat() {
  return (
    <View style={styles.heroStat}>
      <Text style={styles.eyebrow}>Vertical Jump</Text>
      <Text style={styles.heroVal}>34"</Text>
      <View style={styles.heroTagRow}>
        <View style={styles.tagGain}><Text style={styles.tagGainText}>Personal Best</Text></View>
      </View>
      <Text style={styles.heroDate}>Measured Mar 2, 2026</Text>
    </View>
  );
}

function StatCards() {
  return (
    <View style={styles.statGrid}>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Started</Text>
        <Text style={[styles.statCardVal, { color: colors.ink }]}>28"</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Gained</Text>
        <Text style={[styles.statCardVal, { color: colors.gain }]}>+6"</Text>
      </View>
      <View style={styles.statCard}>
        <Text style={styles.statCardLabel}>Goal</Text>
        <Text style={[styles.statCardVal, { color: colors.apex }]}>38"</Text>
      </View>
    </View>
  );
}

function JumpChart() {
  const barData = [
    { week: 'W1', height: 47, color: colors.border },
    { week: 'W2', height: 47, color: colors.border },
    { week: 'W3', height: 58, color: colors.border },
    { week: 'W4', height: 70, color: colors.border },
    { week: 'W5', height: 82, color: colors.border },
    { week: 'W6', height: 93, color: 'rgba(255,75,0,0.3)' },
    { week: 'W7', height: 105, color: 'rgba(255,75,0,0.5)' },
    { week: 'W8', height: 117, color: colors.apex },
  ];
  const chartHeight = 140;
  const barWidth = 22;
  const gap = 37;
  const startX = 10;

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>Jump History</Text>
        <View style={styles.tagNeutral}><Text style={styles.tagNeutralText}>8 Weeks</Text></View>
      </View>
      <View style={styles.chartArea}>
        <View style={styles.chartYLabels}>
          {['36"', '32"', '28"', '24"'].map((label, i) => (
            <Text key={i} style={styles.chartYLabel}>{label}</Text>
          ))}
        </View>
        <View style={styles.chartBars}>
          <Svg width={300} height={chartHeight + 20} viewBox={`0 0 300 ${chartHeight + 20}`}>
            {[0, 0.33, 0.66, 1].map((pct, i) => (
              <Line key={i} x1={0} y1={chartHeight * pct} x2={300} y2={chartHeight * pct} stroke={colors.border} strokeWidth={1} />
            ))}
            {barData.map((bar, i) => (
              <Rect
                key={i}
                x={startX + i * gap}
                y={chartHeight - bar.height}
                width={barWidth}
                height={bar.height}
                rx={4}
                fill={bar.color}
              />
            ))}
          </Svg>
          <View style={styles.chartXLabels}>
            {barData.map((bar, i) => (
              <Text key={i} style={[styles.chartXLabel, i === 7 && { color: colors.apex }]}>{bar.week}</Text>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

type MilestoneProps = { icon: string; iconBg: string; iconColor: string; title: string; date: string; tag?: string; tagStyle?: 'gain' | 'signal' };

function MilestoneItem({ icon, iconBg, iconColor, title, date, tag, tagStyle }: MilestoneProps) {
  return (
    <View style={styles.milestoneItem}>
      <View style={[styles.milestoneIcon, { backgroundColor: iconBg }]}>
        <Text style={[styles.milestoneIconText, { color: iconColor }]}>{icon}</Text>
      </View>
      <View style={styles.milestoneContent}>
        <Text style={styles.milestoneTitle}>{title}</Text>
        <Text style={styles.milestoneDate}>{date}</Text>
      </View>
      {tag && (
        <View style={[styles.milestoneTag, tagStyle === 'signal' ? styles.tagSignalBg : styles.tagGainBg]}>
          <Text style={[styles.milestoneTagText, tagStyle === 'signal' ? { color: colors.signal } : { color: colors.gain }]}>{tag}</Text>
        </View>
      )}
    </View>
  );
}

export default function ProgressScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Progress</Text>
          <Pressable style={styles.shareBtn}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <Polyline points="16 6 12 2 8 6" />
              <Line x1={12} y1={2} x2={12} y2={15} />
            </Svg>
            <Text style={styles.shareBtnText}>Share</Text>
          </Pressable>
        </View>

        <HeroStat />
        <StatCards />
        <JumpChart />

        <Text style={styles.sectionLabel}>Recent Milestones</Text>
        <MilestoneItem icon="▲" iconBg={colors.gainLight} iconColor={colors.gain} title='New Personal Best: 34"' date="Mar 2, 2026" tag='+2"' tagStyle="gain" />
        <MilestoneItem icon="★" iconBg={colors.apexLight} iconColor={colors.apex} title="10-Day Training Streak" date="Feb 28, 2026" />
        <MilestoneItem icon="◆" iconBg={colors.signalLight} iconColor={colors.signal} title="Form Score: A-" date="Feb 25, 2026" tag="AI Graded" tagStyle="signal" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },

  // Title row
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1.5, borderColor: colors.borderDark, borderRadius: 12 },
  shareBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 12, color: colors.ink },

  // Hero Stat
  heroStat: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 28, alignItems: 'center', marginBottom: 20 },
  eyebrow: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 8 },
  heroVal: { fontFamily: fonts.displayBold, fontSize: 64, color: colors.apex, lineHeight: 68 },
  heroTagRow: { marginTop: 10, marginBottom: 6 },
  tagGain: { backgroundColor: colors.gainLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)' },
  tagGainText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.gain },
  heroDate: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },

  // Stat Grid
  statGrid: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center' },
  statCardLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginBottom: 4 },
  statCardVal: { fontFamily: fonts.display, fontSize: 24 },

  // Chart
  chartCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 20 },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  chartTitle: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink },
  tagNeutral: { backgroundColor: colors.surface2, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: colors.border },
  tagNeutralText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink3 },
  chartArea: { flexDirection: 'row', height: 180 },
  chartYLabels: { width: 32, justifyContent: 'space-between', paddingBottom: 20 },
  chartYLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 1, color: colors.ink3 },
  chartBars: { flex: 1 },
  chartXLabels: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 4 },
  chartXLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1, color: colors.ink3 },

  // Section Label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // Milestones
  milestoneItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, marginBottom: 6 },
  milestoneIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  milestoneIconText: { fontSize: 16 },
  milestoneContent: { flex: 1 },
  milestoneTitle: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },
  milestoneDate: { fontSize: 12, color: colors.ink3, marginTop: 2 },
  milestoneTag: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  milestoneTagText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase' },
  tagGainBg: { backgroundColor: colors.gainLight, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)' },
  tagSignalBg: { backgroundColor: colors.signalLight, borderWidth: 1, borderColor: 'rgba(26,79,255,0.2)' },
});
