import { StyleSheet, ScrollView, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path, Line, Polyline, Polygon } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';

function VertLogo() {
  return (
    <View style={styles.logoRow}>
      <Svg width={32} height={20} viewBox="0 0 44 28">
        <Path d="M 22 2 L 44 26 L 0 26 Z" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinejoin="round" />
        <Circle cx={22} cy={2} r={3.5} fill={colors.apex} />
        <Line x1={22} y1={2} x2={22} y2={26} stroke={colors.apex} strokeWidth={1} strokeDasharray="3 3" opacity={0.4} />
      </Svg>
      <Text style={styles.logoText}>Vert<Text style={styles.logoAccent}>AI</Text></Text>
    </View>
  );
}

function WeekStrip() {
  const days = [
    { label: 'S', num: 1, status: 'completed' },
    { label: 'M', num: 2, status: 'completed' },
    { label: 'T', num: 3, status: 'completed' },
    { label: 'W', num: 4, status: 'completed' },
    { label: 'T', num: 5, status: 'rest' },
    { label: 'F', num: 6, status: 'today' },
    { label: 'S', num: 7, status: 'upcoming' },
  ];
  return (
    <View style={styles.weekStrip}>
      {days.map((d, i) => (
        <View key={i} style={styles.weekDay}>
          <Text style={[styles.weekDayLabel, d.status === 'today' && styles.weekDayLabelToday]}>{d.label}</Text>
          <View style={[
            styles.weekDayCircle,
            d.status === 'completed' && styles.weekDayCircleCompleted,
            d.status === 'rest' && styles.weekDayCircleRest,
            d.status === 'today' && styles.weekDayCircleToday,
          ]}>
            <Text style={[
              styles.weekDayNum,
              d.status === 'rest' && { color: colors.ink3 },
            ]}>{d.num}</Text>
            {d.status === 'completed' && <View style={styles.weekDayCheck} />}
          </View>
          {d.status === 'today' && <View style={styles.weekDayDot} />}
        </View>
      ))}
    </View>
  );
}

function HeroGrid() {
  const router = useRouter();
  return (
    <View style={styles.heroGrid}>
      <Pressable style={({ pressed }) => [styles.heroLeft, pressed && { transform: [{ scale: 0.98 }] }]} onPress={() => router.push('/coach')}>
        <View style={styles.heroLeftTop}>
          <Text style={styles.eyebrow}>Current Vertical</Text>
        </View>
        <View style={styles.heroLeftCenter}>
          <Text style={styles.heroNumber}>34"</Text>
        </View>
        <Text style={styles.heroDelta}>+4" this month</Text>
        <View style={styles.heroLeftBottom}>
          <View style={styles.heroLeftBottomRow}>
            <View style={styles.tagGain}><Text style={styles.tagGainText}>New PR</Text></View>
            <Text style={styles.heroGoalText}>38"</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: '89%' }]} />
          </View>
        </View>
        <Pressable style={styles.heroMeasureBtn} onPress={() => router.push('/coach')}>
          <Text style={styles.heroMeasureBtnText}>Measure</Text>
          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 18 15 12 9 6" />
          </Svg>
        </Pressable>
      </Pressable>
      <View style={styles.heroRight}>
        <View style={styles.streakRow}>
          <Text style={styles.streakEmoji}>🔥</Text>
          <Text style={styles.streakText}>12 days</Text>
        </View>
        <View style={styles.ringWrap}>
          <Svg width={90} height={90} viewBox="0 0 108 108" style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={54} cy={54} r={46} fill="none" stroke={colors.surface2} strokeWidth={7} />
            <Circle cx={54} cy={54} r={46} fill="none" stroke={colors.apex} strokeWidth={7} strokeLinecap="round" strokeDasharray={289.03} strokeDashoffset={144.51} />
            <Circle cx={54} cy={54} r={36} fill="none" stroke={colors.surface2} strokeWidth={7} />
            <Circle cx={54} cy={54} r={36} fill="none" stroke="#7DCBA8" strokeWidth={7} strokeLinecap="round" strokeDasharray={226.19} strokeDashoffset={32.31} />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.ringCenterVal}>2/4</Text>
            <Text style={styles.ringCenterLabel}>Done</Text>
          </View>
        </View>
        <Text style={styles.heroRightName}>Plyometric Power</Text>
        <Text style={styles.heroRightMeta}>4 exercises · ~20 min</Text>
        <Pressable style={styles.heroRightBtn}>
          <Text style={styles.heroRightBtnText}>Continue</Text>
          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 18 15 12 9 6" />
          </Svg>
        </Pressable>
      </View>
    </View>
  );
}

function AiNudge() {
  return (
    <Pressable style={styles.aiNudge}>
      <View style={styles.aiNudgeIcon}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="rgba(26,79,255,0.6)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z" />
          <Path d="M16 14H8a4 4 0 0 0-4 4v2h16v-2a4 4 0 0 0-4-4z" />
          <Line x1={12} y1={2} x2={12} y2={0} />
          <Line x1={8} y1={3} x2={7} y2={1} />
          <Line x1={16} y1={3} x2={17} y2={1} />
        </Svg>
      </View>
      <View style={styles.aiNudgeContent}>
        <Text style={styles.aiNudgeLabel}>AI COACH</Text>
        <Text style={styles.aiNudgeText}>
          Knee angle at <Text style={styles.aiNudgeBold}>102°</Text> — correcting to 90° could add <Text style={styles.aiNudgeBold}>2-3"</Text>. Today's depth jumps target this.
        </Text>
      </View>
      <View style={styles.aiNudgeArrow}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Polyline points="9 18 15 12 9 6" />
        </Svg>
      </View>
    </Pressable>
  );
}

type LogCardProps = {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  time: string;
  stat: string;
  statColor?: string;
  tags: string[];
};

function LogCard({ icon, iconBg, title, time, stat, statColor, tags }: LogCardProps) {
  return (
    <View style={styles.logCard}>
      <View style={[styles.logCardIcon, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.logCardContent}>
        <View style={styles.logCardTop}>
          <Text style={styles.logCardName}>{title}</Text>
          <View style={styles.logCardTimeBadge}><Text style={styles.logCardTime}>{time}</Text></View>
        </View>
        <Text style={[styles.logCardStat, statColor ? { color: statColor } : undefined]}>{stat}</Text>
        <View style={styles.logCardTags}>
          {tags.map((t, i) => <Text key={i} style={styles.logTag}>{t}</Text>)}
        </View>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.logoPad}><VertLogo /></View>
      <WeekStrip />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <HeroGrid />
        <AiNudge />
        <Text style={styles.sectionLabel}>Recent Activity</Text>
        <LogCard
          icon={<Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></Svg>}
          iconBg={colors.gainLight}
          title="Plyometric Power"
          time="Yesterday"
          stat="✓ 4/4 completed"
          tags={["⏱ 38 min", "⚡ High intensity"]}
        />
        <LogCard
          icon={<Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><Circle cx={12} cy={12} r={10} /><Polyline points="12 6 12 12 16 14" /></Svg>}
          iconBg={colors.gainLight}
          title="Strength · Lower Body"
          time="Wed"
          stat="✓ 5/5 completed"
          tags={["⏱ 42 min", "⚡ Medium"]}
        />
        <LogCard
          icon={<Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="rgba(26,79,255,0.7)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><Path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z" /><Path d="M16 14H8a4 4 0 0 0-4 4v2h16v-2a4 4 0 0 0-4-4z" /></Svg>}
          iconBg={colors.signalLight}
          title="Jump Analysis"
          time="Tue"
          stat="A- · 3 jumps recorded"
          statColor={colors.apex}
          tags={["⬡ AI graded"]}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  logoPad: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoText: { fontFamily: fonts.display, fontSize: 24, color: colors.ink, letterSpacing: -0.5 },
  logoAccent: { color: colors.apex },
  scroll: { flex: 1 },
  content: { padding: 20, paddingTop: 0, paddingBottom: 40 },

  // Week Strip
  weekStrip: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 14 },
  weekDay: { alignItems: 'center', gap: 6 },
  weekDayLabel: { fontFamily: fonts.dataSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.ink3 },
  weekDayLabelToday: { color: colors.apex, fontFamily: fonts.data },
  weekDayCircle: { width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  weekDayCircleCompleted: { borderColor: '#7DCBA8', borderWidth: 2 },
  weekDayCircleRest: { borderStyle: 'dashed', borderColor: colors.border },
  weekDayCircleToday: { borderColor: colors.apex, borderWidth: 2 },
  weekDayNum: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  weekDayCheck: { position: 'absolute', bottom: -2, right: -2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#7DCBA8', borderWidth: 2, borderColor: colors.bg },
  weekDayDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.apex, marginTop: -2 },

  // Hero Grid
  heroGrid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  heroLeft: { flex: 1, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, overflow: 'hidden' },
  heroLeftTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  heroMeasureBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 10 },
  heroMeasureBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 12, color: colors.ink3 },
  heroLeftCenter: { flex: 1, justifyContent: 'center' },
  heroNumber: { fontFamily: fonts.displayBold, fontSize: 54, color: colors.apex, lineHeight: 58 },
  heroDelta: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: '#7DCBA8', marginTop: 4 },
  heroLeftBottom: { paddingTop: 12 },
  heroLeftBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  tagGain: { backgroundColor: colors.gainLight, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)' },
  tagGainText: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.gain },
  heroGoalText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },
  progressTrack: { height: 6, backgroundColor: colors.surface2, borderRadius: 8 },
  progressFill: { height: '100%', backgroundColor: colors.apex, borderRadius: 8 },

  // Hero Right
  heroRight: { flex: 1, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingTop: 14, paddingHorizontal: 14, paddingBottom: 12, alignItems: 'center' },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 },
  streakEmoji: { fontSize: 11 },
  streakText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: colors.apexMid },
  ringWrap: { width: 90, height: 90, marginBottom: 8, alignItems: 'center', justifyContent: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center' },
  ringCenterVal: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.ink },
  ringCenterLabel: { fontFamily: fonts.data, fontSize: 8, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },
  heroRightName: { fontFamily: fonts.display, fontSize: 13, color: colors.ink, marginBottom: 1, textAlign: 'center' },
  heroRightMeta: { fontFamily: fonts.body, fontSize: 10, color: colors.ink3, marginBottom: 8 },
  heroRightBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 'auto' },
  heroRightBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 12, color: colors.ink3 },

  // AI Nudge
  aiNudge: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 18, marginBottom: 14, flexDirection: 'row', gap: 14, alignItems: 'flex-start', borderLeftWidth: 3, borderLeftColor: 'rgba(26,79,255,0.45)' },
  aiNudgeIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.signalLight, alignItems: 'center', justifyContent: 'center' },
  aiNudgeContent: { flex: 1 },
  aiNudgeLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, color: 'rgba(26,79,255,0.7)', marginBottom: 4 },
  aiNudgeText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink2, lineHeight: 21 },
  aiNudgeBold: { color: colors.ink, fontFamily: fonts.bodySemiBold },
  aiNudgeArrow: { marginTop: 8 },

  // Section Label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12, marginTop: 6 },

  // Log Cards
  logCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 10, flexDirection: 'row', gap: 14, alignItems: 'center' },
  logCardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  logCardContent: { flex: 1 },
  logCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  logCardName: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, lineHeight: 18, flex: 1 },
  logCardTimeBadge: { backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 8 },
  logCardTime: { fontFamily: fonts.dataSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.ink3 },
  logCardStat: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink, marginBottom: 8 },
  logCardTags: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  logTag: { fontFamily: fonts.body, fontSize: 11, color: colors.ink3 },
});
