import { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Polyline, Path } from 'react-native-svg';
import { colors, fonts, radii } from '@/constants/theme';
import { getWorkoutLogs } from '@/services/storage';
import { useUnits } from '@/contexts/UnitsContext';

interface SetData {
  weight: number | null;
  reps: number | null;
  completed: boolean;
}

interface ExerciseLog {
  id: string;
  name: string;
  sets_done: number;
  sets_total: number;
  sets: SetData[];
}

interface WorkoutLog {
  program_id?: string;
  week: number;
  day: string;
  date: string;
  exercises_completed: ExerciseLog[];
  duration_min: number;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export default function WorkoutDetailScreen() {
  const router = useRouter();
  const { logIndex } = useLocalSearchParams<{ logIndex: string }>();
  const { formatWeight, weightLabel } = useUnits();
  const [log, setLog] = useState<WorkoutLog | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWorkoutLogs().then(logs => {
      const sorted = [...logs].sort((a: any, b: any) =>
        (b.date as string).localeCompare(a.date as string),
      );
      const idx = parseInt(logIndex ?? '0', 10);
      if (sorted[idx]) setLog(sorted[idx] as unknown as WorkoutLog);
      setLoading(false);
    });
  }, [logIndex]);

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  if (!log) {
    return (
      <SafeAreaView style={s.safe}>
        <Pressable style={s.backRow} onPress={() => router.back()}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="15 18 9 12 15 6" />
          </Svg>
          <Text style={s.backText}>Back</Text>
        </Pressable>
        <View style={s.center}>
          <Text style={s.emptyText}>Workout not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalSets = log.exercises_completed.reduce((sum, e) => sum + e.sets_done, 0);
  const totalExercises = log.exercises_completed.length;

  return (
    <SafeAreaView style={s.safe}>
      <Pressable style={s.backRow} onPress={() => router.back()}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <Polyline points="15 18 9 12 15 6" />
        </Svg>
        <Text style={s.backText}>Back</Text>
      </Pressable>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={s.header}>
          <Text style={s.headerDate}>{formatDate(log.date)}</Text>
          <Text style={s.headerMeta}>Week {log.week} · {log.day}</Text>
          <View style={s.statRow}>
            <View style={s.statBadge}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </Svg>
              <Text style={s.statText}>{log.duration_min} min</Text>
            </View>
            <View style={s.statBadge}>
              <Text style={s.statText}>{totalExercises} exercises</Text>
            </View>
            <View style={s.statBadge}>
              <Text style={s.statText}>{totalSets} sets</Text>
            </View>
          </View>
        </View>

        {/* Exercise Cards */}
        <Text style={s.sectionLabel}>Exercises</Text>
        {log.exercises_completed.map((exercise, i) => {
          const allDone = exercise.sets_done === exercise.sets_total;
          return (
            <View key={i} style={s.exerciseCard}>
              <View style={s.exerciseHeader}>
                <Text style={s.exerciseName}>{exercise.name}</Text>
                <View style={[s.completionBadge, allDone && s.completionBadgeDone]}>
                  <Text style={[s.completionText, allDone && s.completionTextDone]}>
                    {exercise.sets_done}/{exercise.sets_total}
                  </Text>
                </View>
              </View>

              {/* Set table header */}
              <View style={s.setHeaderRow}>
                <Text style={[s.setHeaderText, { width: 36 }]}>SET</Text>
                <Text style={[s.setHeaderText, { flex: 1 }]}>WEIGHT</Text>
                <Text style={[s.setHeaderText, { flex: 1 }]}>REPS</Text>
                <View style={{ width: 24 }} />
              </View>

              {/* Set rows */}
              {exercise.sets.map((set, j) => (
                <View key={j} style={[s.setRow, j < exercise.sets.length - 1 && s.setRowBorder]}>
                  <Text style={[s.setNum, { width: 36 }]}>{j + 1}</Text>
                  <Text style={[s.setVal, { flex: 1 }]}>
                    {set.weight != null ? `${formatWeight(set.weight)} ${weightLabel}` : '—'}
                  </Text>
                  <Text style={[s.setVal, { flex: 1 }]}>
                    {set.reps != null ? set.reps : '—'}
                  </Text>
                  <View style={{ width: 24, alignItems: 'center' }}>
                    {set.completed ? (
                      <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.gain} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        <Polyline points="20 6 9 17 4 12" />
                      </Svg>
                    ) : (
                      <View style={s.unchecked} />
                    )}
                  </View>
                </View>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingVertical: 12 },
  backText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink },
  scroll: { flex: 1 },
  content: { padding: 20, paddingTop: 0, paddingBottom: 40 },
  emptyText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink3 },

  // Header
  header: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 20, marginBottom: 20 },
  headerDate: { fontFamily: fonts.display700, fontSize: 20, color: colors.ink, marginBottom: 4 },
  headerMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, marginBottom: 14 },
  statRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  statBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface2, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statText: { fontFamily: fonts.dataSemiBold, fontSize: 12, letterSpacing: 0.5, color: colors.ink2 },

  // Section label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // Exercise card
  exerciseCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, padding: 16, marginBottom: 10 },
  exerciseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  exerciseName: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, flex: 1 },
  completionBadge: { backgroundColor: colors.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  completionBadgeDone: { backgroundColor: colors.gainLight },
  completionText: { fontFamily: fonts.dataSemiBold, fontSize: 11, letterSpacing: 0.5, color: colors.ink3 },
  completionTextDone: { color: colors.gain },

  // Set table
  setHeaderRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.surface2, marginBottom: 2 },
  setHeaderText: { fontFamily: fonts.dataSemiBold, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },
  setRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  setRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.surface2 },
  setNum: { fontFamily: fonts.dataSemiBold, fontSize: 13, color: colors.ink3 },
  setVal: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink },
  unchecked: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border },
});
