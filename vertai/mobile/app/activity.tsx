import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Polyline, Polygon, Path, Line } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { getWorkoutLogs, getCachedJumps, setCachedJumps } from '@/services/storage';
import { fetchProgress } from '@/services/api';
import { useUnits } from '@/contexts/UnitsContext';
import { useAuth } from '@/contexts/AuthContext';

interface WorkoutLog {
  date: string;
  duration_min?: number;
  exercises_completed?: { sets_done?: number }[];
}

interface JumpEntry {
  date: string;
  vertical_inches: number;
  form_grade: string;
}

type ActivityItem =
  | { kind: 'workout'; date: string; logIndex: number; log: WorkoutLog }
  | { kind: 'jump'; date: string; jump: JumpEntry };

type Filter = 'all' | 'workouts' | 'jumps';
type Direction = 'desc' | 'asc';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'jumps', label: 'Jumps' },
];

export default function ActivityScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { formatInches } = useUnits();
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [jumps, setJumps] = useState<JumpEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [jumpsPending, setJumpsPending] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [direction, setDirection] = useState<Direction>('desc');

  useEffect(() => {
    let cancelled = false;

    // 1. Hydrate from local logs + cached jumps in parallel — both are instant.
    Promise.all([getWorkoutLogs(), getCachedJumps()]).then(([rawLogs, cached]) => {
      if (cancelled) return;
      setLogs(rawLogs as WorkoutLog[]);
      if (cached && cached.length > 0) setJumps(cached);
      setLoading(false);
    });

    // 2. Revalidate jumps in the background — doesn't block the spinner.
    if (session) {
      setJumpsPending(true);
      fetchProgress()
        .then((progress) => {
          if (cancelled) return;
          const jh = (progress.jump_history ?? [])
            .filter((j) => j && j.date)
            .map((j: any) => ({
              date: j.date as string,
              vertical_inches: Number(j.vertical_inches ?? 0),
              form_grade: j.form_grade ?? '—',
            }));
          setJumps(jh);
          setCachedJumps(jh).catch(() => {});
        })
        .catch(() => {
          // Silently keep cached or empty state
        })
        .finally(() => {
          if (!cancelled) setJumpsPending(false);
        });
    }

    return () => { cancelled = true; };
  }, [session]);

  const items = useMemo<ActivityItem[]>(() => {
    const workoutItems: ActivityItem[] = logs.map((log, logIndex) => ({
      kind: 'workout' as const,
      date: log.date,
      logIndex,
      log,
    }));
    const jumpItems: ActivityItem[] = jumps.map((jump) => ({
      kind: 'jump' as const,
      date: jump.date,
      jump,
    }));

    let merged: ActivityItem[];
    if (filter === 'workouts') merged = workoutItems;
    else if (filter === 'jumps') merged = jumpItems;
    else merged = [...workoutItems, ...jumpItems];

    const asTime = (d: string) => new Date(d).getTime();
    merged.sort((a, b) => {
      const ta = asTime(a.date);
      const tb = asTime(b.date);
      return direction === 'asc' ? ta - tb : tb - ta;
    });
    return merged;
  }, [logs, jumps, filter, direction]);

  function timeAgo(dateStr: string): string {
    const today = new Date();
    const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
    const days = Math.round((today.getTime() - d.getTime()) / 86400000);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
  }

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  const countLabel = `${items.length} ${items.length === 1 ? 'entry' : 'entries'}`;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topRow}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="15 18 9 12 15 6" />
          </Svg>
          <Text style={s.backText}>Back</Text>
        </Pressable>
        <Text style={s.title}>All Activity</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* ── Control Row: Segmented filter + Sort direction ── */}
      <View style={s.controlRow}>
        <View style={s.segment}>
          {FILTERS.map((opt) => {
            const active = filter === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setFilter(opt.id)}
                style={[s.segmentItem, active && s.segmentItemActive]}
                hitSlop={4}
              >
                <Text style={[s.segmentText, active && s.segmentTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => setDirection((d) => (d === 'desc' ? 'asc' : 'desc'))}
          style={({ pressed }) => [s.sortBtn, pressed && { opacity: 0.6 }]}
          hitSlop={4}
        >
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            {direction === 'desc' ? (
              <>
                <Line x1={4} y1={6} x2={20} y2={6} />
                <Line x1={4} y1={12} x2={14} y2={12} />
                <Line x1={4} y1={18} x2={8} y2={18} />
              </>
            ) : (
              <>
                <Line x1={4} y1={6} x2={8} y2={6} />
                <Line x1={4} y1={12} x2={14} y2={12} />
                <Line x1={4} y1={18} x2={20} y2={18} />
              </>
            )}
          </Svg>
          <Text style={s.sortBtnText}>{direction === 'desc' ? 'Newest' : 'Oldest'}</Text>
        </Pressable>
      </View>

      <Text style={s.countLabel}>{countLabel}</Text>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {items.length === 0 && !(jumpsPending && filter !== 'workouts') ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>
              {filter === 'jumps'
                ? 'No jump analyses yet. Record a jump on the Coach tab.'
                : filter === 'workouts'
                ? 'No workouts yet. Complete a workout to see it here.'
                : 'No activity yet. Complete a workout or record a jump to see it here.'}
            </Text>
          </View>
        ) : (
          items.map((item, i) => {
            if (item.kind === 'workout') {
              const totalSets = (item.log.exercises_completed ?? []).reduce(
                (sum, e) => sum + (e.sets_done ?? 0),
                0,
              );
              const duration = item.log.duration_min ?? 0;
              const parts: string[] = [];
              if (duration) parts.push(`${duration} min`);
              parts.push(`${totalSets} sets`);

              return (
                <Pressable
                  key={`w-${item.logIndex}-${i}`}
                  style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
                  onPress={() => router.push(`/workout-detail?logIndex=${item.logIndex}`)}
                >
                  <View style={[s.cardIcon, { backgroundColor: colors.gainLight }]}>
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </Svg>
                  </View>
                  <View style={s.cardContent}>
                    <View style={s.cardTop}>
                      <Text style={s.cardTitle}>Workout completed</Text>
                      <View style={s.timeBadge}>
                        <Text style={s.timeText}>{timeAgo(item.date)}</Text>
                      </View>
                    </View>
                    <Text style={s.cardStat}>{parts.join(' · ')}</Text>
                  </View>
                  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <Polyline points="9 18 15 12 9 6" />
                  </Svg>
                </Pressable>
              );
            }

            // Jump item
            const vert = item.jump.vertical_inches > 0
              ? formatInches(Math.round(item.jump.vertical_inches))
              : '—';
            const parts = [vert, `Form ${item.jump.form_grade}`];
            return (
              <Pressable
                key={`j-${i}-${item.date}`}
                style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
                onPress={() => router.push('/(tabs)/coach')}
              >
                <View style={[s.cardIcon, { backgroundColor: colors.signalLight }]}>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="rgba(26,79,255,0.85)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z" />
                    <Path d="M16 14H8a4 4 0 0 0-4 4v2h16v-2a4 4 0 0 0-4-4z" />
                  </Svg>
                </View>
                <View style={s.cardContent}>
                  <View style={s.cardTop}>
                    <Text style={s.cardTitle}>Jump analysis completed</Text>
                    <View style={s.timeBadge}>
                      <Text style={s.timeText}>{timeAgo(item.date)}</Text>
                    </View>
                  </View>
                  <Text style={s.cardStat}>{parts.join(' · ')}</Text>
                </View>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <Polyline points="9 18 15 12 9 6" />
                </Svg>
              </Pressable>
            );
          })
        )}

        {jumps.length === 0 && jumpsPending && session && filter !== 'workouts' && (
          <View style={s.pendingRow}>
            <ActivityIndicator size="small" color={colors.ink3} />
            <Text style={s.pendingText}>Loading jumps…</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 60 },
  backText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink },
  title: { fontFamily: fonts.display700, fontSize: 18, color: colors.ink },

  // Control row
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 12,
  },

  // Segmented control
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface2,
    borderRadius: 10,
    padding: 3,
    flex: 1,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  segmentText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 12,
    color: colors.ink3,
    letterSpacing: 0.1,
  },
  segmentTextActive: { color: colors.ink },

  // Sort button
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sortBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 12,
    color: colors.ink,
    letterSpacing: 0.1,
  },

  countLabel: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    fontFamily: fonts.dataSemiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.ink3,
  },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40 },

  emptyCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20 },
  emptyText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' },

  card: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 10, flexDirection: 'row', gap: 14, alignItems: 'center' },
  cardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardContent: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, lineHeight: 18, flex: 1 },
  timeBadge: { backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 8 },
  timeText: { fontFamily: fonts.dataSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.ink3 },
  cardStat: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink },

  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  pendingText: {
    fontFamily: fonts.dataSemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.ink3,
  },
});
