import { useState, useEffect, useCallback, useContext, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, Line, Polyline, Polygon } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { fetchDashboard, logWorkout } from '@/services/api';
import type { DashboardData } from '@/services/api';
import { getProfile, getProgramData, getWorkoutLogs, getUnsyncedWorkoutLogs, markWorkoutLogsSynced } from '@/services/storage';
import { ChatContext, CoachIcon } from './_layout';
import { useUnits } from '@/contexts/UnitsContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCoachAnalysis } from '@/contexts/CoachAnalysisContext';

function JumpLogo() {
  return (
    <View style={styles.logoRow}>
      <Image source={require('@/assets/images/logo.png')} style={[styles.logoImage, { tintColor: '#0d0d0b' }]} resizeMode="contain" />
      <Text style={styles.logoText}>Jump<Text style={styles.logoAccent}>Kit</Text></Text>
    </View>
  );
}

function WeekStrip({ calendar }: { calendar: DashboardData['week_calendar'] }) {
  return (
    <View style={styles.weekStrip}>
      {calendar.map((d, i) => (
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
            ]}>{d.date}</Text>
            {d.status === 'completed' && <View style={styles.weekDayCheck} />}
          </View>
          {d.status === 'today' && <View style={styles.weekDayDot} />}
        </View>
      ))}
    </View>
  );
}

function HeroGrid({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { units, formatInches } = useUnits();
  const isCm = units === 'cm';
  const goal = data.vertical_goal_inches || 1;
  const current = data.current_vertical_inches;
  const progressPct = goal > 0 ? Math.min(Math.round((current / goal) * 100), 100) : 0;

  const done = data.workouts_done_this_week ?? 0;
  const planned = data.workouts_planned_this_week ?? 0;

  return (
    <View style={styles.heroGrid}>
      <Pressable style={({ pressed }) => [styles.heroLeft, pressed && { transform: [{ scale: 0.98 }] }]} onPress={() => router.push('/coach')}>
        <View style={styles.heroLeftTop}>
          <Text style={styles.eyebrow}>Current Vertical</Text>
        </View>
        <View style={styles.heroLeftCenter}>
          <Text style={styles.heroNumber}>{current > 0 ? formatInches(current) : '—'}</Text>
        </View>
        {current > 0 && <Text style={styles.heroDelta}>Goal: {isCm ? `${Math.round(goal * 2.54)} cm` : `${goal}"`}</Text>}
        <View style={styles.heroLeftBottom}>
          <View style={styles.heroLeftBottomRow}>
            {current > 0 && <View style={styles.tagGain}><Text style={styles.tagGainText}>Tracking</Text></View>}
            <Text style={styles.heroGoalText}>{formatInches(goal)}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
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
          <Text style={styles.streakText}>{data.streak_days} days</Text>
        </View>
        <View style={styles.workoutCount}>
          <Text style={styles.workoutCountVal}>{done}<Text style={styles.workoutCountSlash}>/{planned}</Text></Text>
          <Text style={styles.workoutCountLabel}>Workouts</Text>
        </View>
        <Text style={styles.heroRightName}>{data.program_name}</Text>
        <Text style={styles.heroRightMeta}>Week {data.program_week} · {data.program_day}</Text>
        <Pressable style={styles.heroRightBtn}>
          <Text style={styles.heroRightBtnText}>Start</Text>
          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 18 15 12 9 6" />
          </Svg>
        </Pressable>
      </View>
    </View>
  );
}

function AiNudge({ text }: { text: string }) {
  const { openChat } = useContext(ChatContext);
  return (
    <Pressable style={styles.aiNudge} onPress={openChat}>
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
        <Text style={styles.aiNudgeText}>{text}</Text>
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
  onPress?: () => void;
};

function LogCard({ icon, iconBg, title, time, stat, statColor, tags, onPress }: LogCardProps) {
  const inner = (
    <>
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
      {onPress && (
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Polyline points="9 18 15 12 9 6" />
        </Svg>
      )}
    </>
  );

  if (onPress) {
    return (
      <Pressable style={({ pressed }) => [styles.logCard, pressed && { opacity: 0.7 }]} onPress={onPress}>
        {inner}
      </Pressable>
    );
  }
  return <View style={styles.logCard}>{inner}</View>;
}

function ActivityIcon({ type }: { type: string }) {
  if (type === 'analysis') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="rgba(26,79,255,0.7)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z" />
        <Path d="M16 14H8a4 4 0 0 0-4 4v2h16v-2a4 4 0 0 0-4-4z" />
      </Svg>
    );
  }
  if (type === 'milestone') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <Polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </Svg>
    );
  }
  // Default: workout
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </Svg>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { formatInches } = useUnits();
  const { session: analysisSession, coaching: analysisCoaching } = useCoachAnalysis();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const dashboardRef = useRef<DashboardData | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [session])
  );

  async function buildLocalDashboard(nudge: string) {
    const profile = await getProfile();
    const program = await getProgramData();
    const logs = await getWorkoutLogs();
    const today = new Date();
    const dayLabels = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const weekday = (today.getDay() + 6) % 7; // Mon=0

    const todayStr = today.toISOString().split('T')[0];
    const monday = new Date(today);
    monday.setDate(today.getDate() - weekday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const logDates = new Set(logs.map((l: any) => l.date));
    const workoutsDone = logs.filter((l: any) => {
      const d = new Date(l.date);
      return d >= monday && d <= sunday;
    }).length;

    // Build recent_activity from local logs
    const recentActivity = [...logs]
      .sort((a: any, b: any) => (b.date as string).localeCompare(a.date as string))
      .slice(0, 5)
      .map((log: any) => {
        const totalSets = (log.exercises_completed ?? []).reduce(
          (sum: number, e: any) => sum + (e.sets_done ?? 0),
          0,
        );
        const duration = log.duration_min ?? 0;
        const subtitleParts: string[] = [];
        if (duration) subtitleParts.push(`${duration} min`);
        subtitleParts.push(`${totalSets} sets`);

        const logDate = new Date(log.date + 'T00:00:00');
        const daysAgo = Math.round((today.getTime() - logDate.getTime()) / 86400000);
        let timeStr: string;
        if (daysAgo <= 0) timeStr = 'Today';
        else if (daysAgo === 1) timeStr = 'Yesterday';
        else timeStr = `${daysAgo} days ago`;

        return {
          type: 'workout',
          title: 'Workout completed',
          subtitle: subtitleParts.join(' · '),
          time: timeStr,
        };
      });

    const built: DashboardData = {
      user: { id: '', email: '', name: (profile as any)?.name ?? 'Athlete', vertical_goal_inches: profile?.vertical_goal_inches ?? null },
      current_vertical_inches: profile?.current_vertical_inches ?? 0,
      vertical_goal_inches: profile?.vertical_goal_inches ?? 0,
      streak_days: 0,
      form_grade: '—',
      form_score: 0,
      program_name: program?.name ?? 'Your Program',
      program_week: program?.current_week ?? 1,
      program_day: 'Day 1',
      nudge_text: nudge,
      workouts_done_this_week: workoutsDone,
      workouts_planned_this_week: profile?.training_days_per_week ?? 0,
      sets_done_today: 0,
      sets_total_today: 0,
      week_calendar: dayLabels.map((label, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const dStr = d.toISOString().split('T')[0];
        return {
          label,
          date: d.getDate(),
          status: logDates.has(dStr) ? 'completed' : dStr === todayStr ? 'today' : 'rest',
        };
      }),
      recent_activity: recentActivity,
    };
    dashboardRef.current = built;
    setDashboard(built);
  }

  async function loadDashboard() {
    try {
      // Only build local fallback on first load — on refocus, keep the
      // existing dashboard so the AI Coach nudge doesn't flash the default text.
      if (!dashboardRef.current) {
        const program = await getProgramData();
        const nudge = program
          ? "Keep pushing — consistency is everything."
          : "Head to the Train tab to start your program.";
        await buildLocalDashboard(nudge);
        setLoading(false);
      }

      // No session → done, skip API calls
      if (!session) return;

      // Sync any locally-saved workout logs in the background (non-blocking)
      getUnsyncedWorkoutLogs().then(async (unsynced) => {
        if (unsynced.length > 0) {
          const results = await Promise.allSettled(
            unsynced.map((log) => logWorkout(log)),
          );
          if (results.some((r) => r.status === 'fulfilled')) {
            await markWorkoutLogsSynced();
          }
        }
      }).catch(() => {});

      // Fetch fresh data from API in the background
      try {
        const data = await fetchDashboard();
        dashboardRef.current = data;
        setDashboard(data);
      } catch {
        // API failed — local data is already showing
      }
    } catch {
      // Silently fail — local data may already be showing
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.logoPad}><JumpLogo /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  if (!dashboard) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.logoPad}><JumpLogo /></View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }}>
          <Text style={{ fontFamily: fonts.display700, fontSize: 18, color: colors.ink, textAlign: 'center' }}>Welcome to JumpKit</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', marginTop: 8 }}>Complete onboarding to get started.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.logoPad}><JumpLogo /></View>
      <WeekStrip calendar={dashboard.week_calendar} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <HeroGrid data={dashboard} />
        <AiNudge text={dashboard.nudge_text} />

        <Text style={[styles.sectionLabel, { marginBottom: 12, marginTop: 6 }]}>Your Biomechanics</Text>
        {analysisSession?.measurements ? (
          <View style={styles.biomechanicsCard}>
            <View style={styles.biomechanicsRow}>
              <View style={styles.biomechanicsStat}>
                <Text style={[styles.biomechanicsVal, { color: colors.ink }]}>
                  {analysisSession.measurements.vertical_inches != null ? formatInches(Math.round(analysisSession.measurements.vertical_inches)) : '--'}
                </Text>
                <Text style={styles.biomechanicsLabel}>Vertical</Text>
              </View>
              <View style={styles.biomechanicsStat}>
                <Text style={[styles.biomechanicsVal, { color: colors.apex }]}>
                  {analysisSession.measurements.knee_angle != null ? `${Math.round(analysisSession.measurements.knee_angle)}°` : '--'}
                </Text>
                <Text style={styles.biomechanicsLabel}>Knee</Text>
              </View>
              <View style={styles.biomechanicsStat}>
                <Text style={[styles.biomechanicsVal, { color: colors.signal }]}>
                  {analysisSession.measurements.trunk_lean != null ? `${Math.round(analysisSession.measurements.trunk_lean)}°` : '--'}
                </Text>
                <Text style={styles.biomechanicsLabel}>Trunk</Text>
              </View>
              <View style={styles.biomechanicsStat}>
                <Text style={[styles.biomechanicsVal, { color: colors.gain }]}>
                  {analysisSession.measurements.force_multiplier != null ? `${analysisSession.measurements.force_multiplier.toFixed(1)}x` : '--'}
                </Text>
                <Text style={styles.biomechanicsLabel}>Force</Text>
              </View>
            </View>
            {analysisCoaching?.form_grade && (
              <View style={styles.biomechanicsGrade}>
                <Text style={styles.biomechanicsGradeLabel}>Form Grade</Text>
                <Text style={[styles.biomechanicsGradeVal, { color: (analysisCoaching.form_score ?? 0) >= 80 ? colors.gain : (analysisCoaching.form_score ?? 0) >= 60 ? colors.signal : colors.apex }]}>
                  {analysisCoaching.form_grade}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.logCard}>
            <View style={styles.logCardContent}>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', paddingVertical: 12 }}>
                Tap the Coach button to analyze a jump and see your biomechanics.
              </Text>
            </View>
          </View>
        )}

        {(() => {
          // Merge analysis session into recent activity
          const allActivity = [...dashboard.recent_activity];
          if (analysisSession?.measurements && analysisSession.recorded_at) {
            const m = analysisSession.measurements;
            const daysAgo = Math.round((Date.now() - new Date(analysisSession.recorded_at).getTime()) / 86400000);
            const timeStr = daysAgo <= 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`;
            const vertStr = m.vertical_inches != null ? formatInches(Math.round(m.vertical_inches)) : '';
            const kneeStr = m.knee_angle != null ? `Knee ${Math.round(m.knee_angle)}°` : '';
            const stat = [vertStr, kneeStr].filter(Boolean).join(' · ');
            allActivity.unshift({
              type: 'analysis',
              title: 'Jump analysis completed',
              subtitle: stat,
              time: timeStr,
            });
          }
          return allActivity.length > 0 ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionLabel}>Recent Activity</Text>
                <Pressable style={styles.seeAllBtn} onPress={() => router.push('/activity')}>
                  <Text style={styles.seeAllText}>See all</Text>
                  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <Polyline points="9 18 15 12 9 6" />
                  </Svg>
                </Pressable>
              </View>
              {allActivity.map((item, i) => (
                <LogCard
                  key={i}
                  icon={<ActivityIcon type={item.type} />}
                  iconBg={item.type === 'analysis' ? colors.signalLight : colors.gainLight}
                  title={item.title}
                  time={item.time}
                  stat={item.subtitle}
                  tags={[]}
                  onPress={
                    item.type === 'analysis'
                      ? () => router.push('/(tabs)/coach')
                      : item.type === 'workout'
                      ? () => router.push(`/workout-detail?logIndex=${i}`)
                      : undefined
                  }
                />
              ))}
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionLabel}>Recent Activity</Text>
              </View>
              <View style={styles.logCard}>
                <View style={styles.logCardContent}>
                  <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', paddingVertical: 12 }}>
                    Complete your first workout to see activity here.
                  </Text>
                </View>
              </View>
            </>
          );
        })()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  logoPad: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  logoImage: { width: 40, height: 40 },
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
  workoutCount: { alignItems: 'center', marginBottom: 8, paddingVertical: 10 },
  workoutCountVal: { fontFamily: fonts.displayBold, fontSize: 32, color: colors.apex, letterSpacing: -1 },
  workoutCountSlash: { fontFamily: fonts.display, fontSize: 20, color: colors.ink3 },
  workoutCountLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },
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

  // Biomechanics Grid
  bioGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  bioCard: { flex: 1, minWidth: '45%', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, padding: 14 },
  bioIconWrap: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.apexLight, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  bioValue: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, letterSpacing: -0.5 },
  bioLabel: { fontFamily: fonts.dataMedium, fontSize: 11, letterSpacing: 1, color: colors.ink3, textTransform: 'uppercase', marginTop: 2 },
  bioHint: { fontFamily: fonts.body, fontSize: 11, color: colors.borderDark, marginTop: 1 },

  // Section Label
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 6 },
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontFamily: fonts.dataSemiBold, fontSize: 11, color: colors.ink3 },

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

  // Biomechanics Card
  biomechanicsCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 10 },
  biomechanicsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  biomechanicsStat: { alignItems: 'center', flex: 1 },
  biomechanicsVal: { fontFamily: fonts.data, fontSize: 20, lineHeight: 22, marginBottom: 4 },
  biomechanicsLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.ink3, opacity: 0.75 },
  biomechanicsGrade: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  biomechanicsGradeLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },
  biomechanicsGradeVal: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 22 },
});
