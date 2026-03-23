import { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Polyline, Polygon } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { getWorkoutLogs } from '@/services/storage';

interface WorkoutLog {
  date: string;
  duration_min?: number;
  exercises_completed?: { sets_done?: number }[];
}

export default function ActivityScreen() {
  const router = useRouter();
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWorkoutLogs().then((raw) => {
      const sorted = [...raw].sort((a: any, b: any) =>
        (b.date as string).localeCompare(a.date as string),
      );
      setLogs(sorted as WorkoutLog[]);
      setLoading(false);
    });
  }, []);

  function timeAgo(dateStr: string): string {
    const today = new Date();
    const d = new Date(dateStr + 'T00:00:00');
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

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {logs.length === 0 ? (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>No activity yet. Complete a workout to see it here.</Text>
          </View>
        ) : (
          logs.map((log, i) => {
            const totalSets = (log.exercises_completed ?? []).reduce(
              (sum, e) => sum + (e.sets_done ?? 0),
              0,
            );
            const duration = log.duration_min ?? 0;
            const parts: string[] = [];
            if (duration) parts.push(`${duration} min`);
            parts.push(`${totalSets} sets`);

            return (
              <Pressable
                key={i}
                style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
                onPress={() => router.push(`/workout-detail?logIndex=${i}`)}
              >
                <View style={s.cardIcon}>
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </Svg>
                </View>
                <View style={s.cardContent}>
                  <View style={s.cardTop}>
                    <Text style={s.cardTitle}>Workout completed</Text>
                    <View style={s.timeBadge}>
                      <Text style={s.timeText}>{timeAgo(log.date)}</Text>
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
  scroll: { flex: 1 },
  content: { padding: 20, paddingTop: 0, paddingBottom: 40 },

  emptyCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20 },
  emptyText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center' },

  card: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 10, flexDirection: 'row', gap: 14, alignItems: 'center' },
  cardIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.gainLight, alignItems: 'center', justifyContent: 'center' },
  cardContent: { flex: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  cardTitle: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, lineHeight: 18, flex: 1 },
  timeBadge: { backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: 8 },
  timeText: { fontFamily: fonts.dataSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.ink3 },
  cardStat: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink },
});
