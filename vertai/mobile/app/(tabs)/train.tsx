import { useState, useEffect, useCallback } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Svg, { Polyline, Path, Circle, G, Defs, RadialGradient, Stop } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import { fetchProgram, restoreUser } from '@/services/api';
import type { Program, TrainingDay, TrainingBlock, ProgramExercise } from '@/services/api';
import { getUserId, getProgramData, saveProgramData, getProfile, getWorkoutLogs } from '@/services/storage';
import { estimateDayDuration } from '@/utils/estimateTime';

function formatSets(ex: ProgramExercise): string {
  if (ex.sets && ex.reps != null) {
    return `${ex.sets} x ${ex.reps}`;
  }
  return String(ex.reps ?? ex.sets ?? '');
}

type ProgramHeaderProps = {
  name: string;
  currentWeek: number;
  totalWeeks: number;
  dayName?: string;
  estimatedMinutes?: number;
};

function ProgramHeader({ name, currentWeek, totalWeeks, dayName, estimatedMinutes }: ProgramHeaderProps) {
  const pct = Math.round((currentWeek / totalWeeks) * 100);
  return (
    <View style={styles.programHeader}>
      <Text style={styles.programWeek}>Week {currentWeek} of {totalWeeks}{dayName ? ` · ${dayName}` : ''}{estimatedMinutes ? ` · Est. ${estimatedMinutes} min` : ''}</Text>
      <Text style={styles.programName}>{name}</Text>
      <View style={styles.progressRow}>
        <Text style={styles.eyebrow}>Overall Progress</Text>
        <Text style={styles.progressPct}>{pct}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

type DayPillProps = { day: string; num: number; status: 'done' | 'active' | 'rest' | 'upcoming'; isDone?: boolean; onPress?: () => void };

function DayPill({ day, num, status, isDone, onPress }: DayPillProps) {
  return (
    <Pressable onPress={onPress} style={[
      styles.dayPill,
      status === 'active' && styles.dayPillActive,
    ]}>
      <Text style={[styles.dayPillDay, status === 'active' && styles.dayPillDayActive]}>{day}</Text>
      <Text style={[
        styles.dayPillNum,
        status === 'active' && styles.dayPillNumActive,
        status === 'rest' && { color: colors.ink3 },
      ]}>{num}</Text>
      {(status === 'done' || isDone) && <View style={styles.dayPillDoneDot} />}
    </Pressable>
  );
}

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function isRestDay(dayName?: string, blocks?: TrainingBlock[]): boolean {
  if (!blocks || blocks.length === 0) return true;
  const name = (dayName ?? '').toLowerCase();
  return name.includes('rest') || name.includes('off');
}

type WeekSelectorProps = {
  dayKeys: string[];
  selectedDay: string;
  onSelectDay: (key: string) => void;
  dayData: Record<string, TrainingDay>;
  completedLogs: Map<string, { duration_min: number; exercise_count: number }>;
  currentWeek: number;
};

function WeekSelector({ dayKeys, selectedDay, onSelectDay, dayData, completedLogs, currentWeek }: WeekSelectorProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daySelector} contentContainerStyle={styles.daySelectorContent}>
      {dayKeys.map((key, i) => {
        const day = dayData[key];
        const rest = isRestDay(day?.name, day?.blocks);
        const done = completedLogs.has(`${currentWeek}-${key}`);
        return (
          <DayPill
            key={key}
            day={i < WEEK_LABELS.length ? WEEK_LABELS[i] : `D${key}`}
            num={i + 1}
            status={rest ? 'rest' : key === selectedDay ? 'active' : done ? 'done' : 'upcoming'}
            isDone={done}
            onPress={() => onSelectDay(key)}
          />
        );
      })}
    </ScrollView>
  );
}

type WeekNavProps = {
  currentWeek: number;
  totalWeeks: number;
  onChangeWeek: (week: number) => void;
};

function WeekNav({ currentWeek, totalWeeks, onChangeWeek }: WeekNavProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weekNav} contentContainerStyle={styles.weekNavContent}>
      {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
        <Pressable
          key={w}
          onPress={() => onChangeWeek(w)}
          style={[styles.weekPill, w === currentWeek && styles.weekPillActive]}
        >
          <Text style={[styles.weekPillText, w === currentWeek && styles.weekPillTextActive]}>W{w}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

type ExerciseRowProps = { name: string; desc: string; sets: string; isLast?: boolean };

function ExerciseRow({ name, desc, sets, isLast }: ExerciseRowProps) {
  return (
    <View style={[styles.exerciseRow, isLast && { borderBottomWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.exerciseRowName}>{name}</Text>
        <Text style={styles.exerciseRowDesc}>{desc}</Text>
      </View>
      <Text style={styles.exerciseRowSets}>{sets}</Text>
    </View>
  );
}

type WorkoutBlockProps = {
  title?: string;
  tag?: string;
  exercises: { name: string; desc: string; sets: string }[];
};

function WorkoutBlock({ title, tag, exercises }: WorkoutBlockProps) {
  return (
    <View style={styles.workoutBlock}>
      {title && (
        <View style={styles.workoutBlockHeader}>
          <Text style={styles.workoutBlockTitle}>{title}</Text>
          {tag && (
            <View style={styles.tagApex}>
              <Text style={styles.tagApexText}>{tag}</Text>
            </View>
          )}
        </View>
      )}
      <View style={styles.workoutBlockBody}>
        {exercises.map((ex, i) => (
          <ExerciseRow key={i} {...ex} isLast={i === exercises.length - 1} />
        ))}
      </View>
    </View>
  );
}

function CompletedBanner({ durationMin, exerciseCount }: { durationMin: number; exerciseCount: number }) {
  return (
    <View style={styles.completedBanner}>
      <View style={styles.completedBannerIcon}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <Polyline points="20 6 9 17 4 12" />
        </Svg>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.completedBannerTitle}>Workout Complete</Text>
        <Text style={styles.completedBannerSubtitle}>
          {durationMin > 0 ? `${durationMin} min` : ''}
          {durationMin > 0 && exerciseCount > 0 ? ' · ' : ''}
          {exerciseCount > 0 ? `${exerciseCount} exercise${exerciseCount !== 1 ? 's' : ''}` : ''}
        </Text>
      </View>
    </View>
  );
}

function PlanInsightTeaser({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.teaserCard}>
      <View style={styles.teaserIcon}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 2a7 7 0 0 1 4 12.7V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-2.3A7 7 0 0 1 12 2z" />
          <Path d="M9 21h6" />
        </Svg>
      </View>
      <Text style={styles.teaserText}>See why this plan was built for you</Text>
      <View style={{ flex: 1 }} />
      <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <Polyline points="9 18 15 12 9 6" />
      </Svg>
    </Pressable>
  );
}

export default function TrainScreen() {
  const router = useRouter();
  const [calOpen, setCalOpen] = useState(false);
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedDay, setSelectedDay] = useState('1');
  const [completedLogs, setCompletedLogs] = useState<Map<string, { duration_min: number; exercise_count: number }>>(new Map());

  useEffect(() => {
    loadProgram();
  }, []);

  // Reload cached data and completed status when returning to this screen
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const cached = await getProgramData();
        if (cached) setProgram(cached);

        const logs = await getWorkoutLogs();
        const done = new Map<string, { duration_min: number; exercise_count: number }>();
        for (const log of logs) {
          if (log.week && log.day) {
            done.set(`${log.week}-${log.day}`, {
              duration_min: (log.duration_min as number) ?? 0,
              exercise_count: Array.isArray(log.exercises_completed) ? log.exercises_completed.length : 0,
            });
          }
        }
        setCompletedLogs(done);
      })();
    }, [])
  );

  async function loadProgram() {
    try {
      // Try cached program first
      const cached = await getProgramData();
      if (cached) {
        setProgram(cached);
        setSelectedWeek(cached.current_week ?? 1);
        setLoading(false);
      }

      // Then try to fetch fresh from backend
      const userId = await getUserId();
      if (userId) {
        try {
          const fresh = await fetchProgram(userId);
          setProgram(fresh);
          setSelectedWeek(fresh.current_week ?? 1);
          await saveProgramData(fresh);
        } catch (err: any) {
          // If 404, backend lost the user (in-memory store reset) — restore from cache
          const isNotFound = err?.message?.includes('404');
          if (isNotFound && cached) {
            try {
              const profile = await getProfile();
              if (profile) {
                await restoreUser(userId, profile, cached);
                // After restore, fetch fresh to confirm
                const fresh = await fetchProgram(userId);
                setProgram(fresh);
                setSelectedWeek(fresh.current_week ?? 1);
                await saveProgramData(fresh);
              }
            } catch {
              // Restore failed — keep using cached data
            }
          }
          // Otherwise backend is down — cached data is already set above
        }
      }
    } catch {
      // Silently fail — loading state will show
    } finally {
      setLoading(false);
    }
  }

  // Derive current day data from program
  const weekData = program?.exercises_json?.weeks?.[String(selectedWeek)];
  const dayKeys = weekData?.days ? Object.keys(weekData.days).sort() : [];
  const dayData: TrainingDay | undefined = weekData?.days?.[selectedDay];

  // Reset selectedDay when changing weeks
  useEffect(() => {
    if (dayKeys.length > 0 && !dayKeys.includes(selectedDay)) {
      setSelectedDay(dayKeys[0]);
    }
  }, [selectedWeek, dayKeys.length]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.apex} />
          <Text style={styles.loadingText}>Loading your program...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!program) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingWrap}>
          <Text style={styles.programName}>No program found</Text>
          <Text style={styles.loadingText}>Complete onboarding to generate your training program.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.screenTitle}>Training</Text>
        <ProgramHeader
          name={program.name}
          currentWeek={selectedWeek}
          totalWeeks={program.total_weeks}
          dayName={dayData?.name}
          estimatedMinutes={dayData && !isRestDay(dayData.name, dayData.blocks) ? estimateDayDuration(dayData.warmup ?? [], dayData.blocks ?? []) : undefined}
        />

        {program.reasoning && <PlanInsightTeaser onPress={() => router.push('/plan-reasoning')} />}

        <WeekNav
          currentWeek={selectedWeek}
          totalWeeks={program.total_weeks}
          onChangeWeek={setSelectedWeek}
        />

        <Pressable style={styles.calHeader} onPress={() => setCalOpen(!calOpen)}>
          <Text style={styles.calMonth}>March 2026</Text>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={calOpen ? { transform: [{ rotate: '180deg' }] } : undefined}>
            <Polyline points="6 9 12 15 18 9" />
          </Svg>
        </Pressable>

        {!calOpen && dayKeys.length > 0 && (
          <WeekSelector
            dayKeys={dayKeys}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            dayData={weekData?.days ?? {}}
            completedLogs={completedLogs}
            currentWeek={selectedWeek}
          />
        )}
        {calOpen && <MonthGrid />}

        {completedLogs.has(`${selectedWeek}-${selectedDay}`) && (() => {
          const log = completedLogs.get(`${selectedWeek}-${selectedDay}`)!;
          return <CompletedBanner durationMin={log.duration_min} exerciseCount={log.exercise_count} />;
        })()}

        {dayData?.warmup && dayData.warmup.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Warm-Up</Text>
            <WorkoutBlock exercises={dayData.warmup.map(ex => ({
              name: ex.name,
              desc: ex.notes || '',
              sets: formatSets(ex),
            }))} />
          </>
        )}

        {dayData?.blocks && dayData.blocks.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>Main Work</Text>
            {dayData.blocks.map((block, i) => (
              <WorkoutBlock
                key={i}
                title={block.name}
                tag="AI Generated"
                exercises={block.exercises.map(ex => ({
                  name: ex.name,
                  desc: ex.notes || '',
                  sets: formatSets(ex),
                }))}
              />
            ))}
          </>
        )}

        {dayData && isRestDay(dayData.name, dayData.blocks) && (!dayData.warmup || dayData.warmup.length === 0) && (
          <View style={styles.restDay}>
            <View style={styles.restDayIconWrap}>
              <Svg width={56} height={56} viewBox="0 0 56 56" fill="none">
                <Defs>
                  <RadialGradient id="moonGlow" cx="28" cy="28" r="28" gradientUnits="userSpaceOnUse">
                    <Stop offset="0" stopColor={colors.apex} stopOpacity="0.08" />
                    <Stop offset="1" stopColor={colors.apex} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Circle cx="28" cy="28" r="28" fill="url(#moonGlow)" />
                <Path
                  d="M32.5 16C27.3 16.9 23.5 21.5 23.5 27c0 6.1 4.9 11 11 11 2.4 0 4.6-.8 6.5-2.1C38.9 39.5 35 42 30.5 42 23.6 42 18 36.4 18 29.5S23.6 17 30.5 17c.7 0 1.4.05 2 .15z"
                  fill={colors.borderDark}
                  opacity={0.6}
                />
                <Circle cx="40" cy="17" r="1.2" fill={colors.borderDark} opacity={0.5} />
                <Circle cx="44" cy="23" r="0.8" fill={colors.borderDark} opacity={0.35} />
                <Circle cx="37" cy="13" r="0.9" fill={colors.borderDark} opacity={0.4} />
              </Svg>
            </View>
            <Text style={styles.restDayTitle}>{dayData.name || 'Rest Day'}</Text>
            <Text style={styles.restDayText}>Recovery is part of the program. Let your muscles rebuild and come back stronger.</Text>
            <View style={styles.restDayDivider} />
            <View style={styles.restDayTips}>
              <View style={styles.restDayTip}>
                <View style={styles.restDayTipDot} />
                <Text style={styles.restDayTipText}>Stay hydrated</Text>
              </View>
              <View style={styles.restDayTip}>
                <View style={styles.restDayTipDot} />
                <Text style={styles.restDayTipText}>Light stretching</Text>
              </View>
              <View style={styles.restDayTip}>
                <View style={styles.restDayTipDot} />
                <Text style={styles.restDayTipText}>Prioritize sleep</Text>
              </View>
            </View>
          </View>
        )}

        {!dayData && (
          <View style={styles.emptyDay}>
            <Text style={styles.emptyDayText}>No exercises for this day.</Text>
          </View>
        )}

        {dayData && !isRestDay(dayData.name, dayData.blocks) && (
          <Pressable
            style={styles.customizeBtn}
            onPress={() => {
              router.push({
                pathname: '/session',
                params: { week: String(selectedWeek), day: selectedDay, editMode: 'true' },
              });
            }}
          >
            <Text style={styles.customizeBtnText}>Customize Workout</Text>
          </Pressable>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
      <View style={styles.stickyCta}>
        <Pressable
          style={[
            styles.startSessionBtn,
            isRestDay(dayData?.name, dayData?.blocks) && styles.startSessionBtnDisabled,
          ]}
          disabled={isRestDay(dayData?.name, dayData?.blocks)}
          onPress={() => {
            router.push({
              pathname: '/session',
              params: { week: String(selectedWeek), day: selectedDay },
            });
          }}
        >
          <Text style={styles.startSessionText}>
            {isRestDay(dayData?.name, dayData?.blocks)
              ? 'Rest Day'
              : completedLogs.has(`${selectedWeek}-${selectedDay}`)
                ? 'Redo Session'
                : 'Start Session'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function MonthGrid() {
  type CellStatus = 'dim' | 'done' | 'today' | 'train' | 'rest' | 'normal';
  const weeks: { num: number | null; status: CellStatus }[][] = [
    [{ num: 24, status: 'dim' }, { num: 25, status: 'dim' }, { num: 26, status: 'dim' }, { num: 27, status: 'dim' }, { num: 28, status: 'dim' }, { num: 1, status: 'done' }, { num: 2, status: 'rest' }],
    [{ num: 3, status: 'done' }, { num: 4, status: 'today' }, { num: 5, status: 'train' }, { num: 6, status: 'rest' }, { num: 7, status: 'train' }, { num: 8, status: 'rest' }, { num: 9, status: 'train' }],
    [{ num: 10, status: 'train' }, { num: 11, status: 'train' }, { num: 12, status: 'train' }, { num: 13, status: 'rest' }, { num: 14, status: 'train' }, { num: 15, status: 'rest' }, { num: 16, status: 'train' }],
    [{ num: 17, status: 'train' }, { num: 18, status: 'train' }, { num: 19, status: 'train' }, { num: 20, status: 'rest' }, { num: 21, status: 'train' }, { num: 22, status: 'rest' }, { num: 23, status: 'train' }],
    [{ num: 24, status: 'train' }, { num: 25, status: 'train' }, { num: 26, status: 'train' }, { num: 27, status: 'rest' }, { num: 28, status: 'train' }, { num: 29, status: 'rest' }, { num: 30, status: 'normal' }],
    [{ num: 31, status: 'normal' }, { num: null, status: 'dim' }, { num: null, status: 'dim' }, { num: null, status: 'dim' }, { num: null, status: 'dim' }, { num: null, status: 'dim' }, { num: null, status: 'dim' }],
  ];
  const dayHeaders = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <View style={styles.monthGridWrap}>
      <View style={styles.monthDayHeaders}>
        {dayHeaders.map((d, i) => <Text key={i} style={styles.monthDayHeader}>{d}</Text>)}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.monthRow}>
          {week.map((cell, ci) => (
            <View key={ci} style={styles.monthCell}>
              <View style={[
                styles.monthCellInner,
                cell.status === 'today' && styles.monthCellInnerToday,
                cell.status === 'done' && styles.monthCellInnerDone,
                cell.status === 'rest' && styles.monthCellInnerRest,
                cell.status === 'train' && styles.monthCellInnerTrain,
              ]} />
              <Text style={[
                styles.monthCellText,
                cell.status === 'dim' && { color: colors.borderDark },
                cell.status === 'rest' && { color: colors.ink3 },
                cell.status === 'today' && { color: '#fff' },
              ]}>{cell.num ?? ''}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 0 },
  screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1, marginBottom: 20 },

  // Loading
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  loadingText: { fontFamily: fonts.data, fontSize: 14, color: colors.ink3, marginTop: 12, textAlign: 'center' },

  // Empty day
  emptyDay: { padding: 40, alignItems: 'center' },
  emptyDayText: { fontFamily: fonts.data, fontSize: 14, color: colors.ink3 },
  restDay: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 28, alignItems: 'center', marginBottom: 12 },
  restDayIconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  restDayTitle: { fontFamily: fonts.display700, fontSize: 18, color: colors.ink, marginBottom: 6 },
  restDayText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', lineHeight: 22 },
  restDayDivider: { width: 40, height: 1.5, backgroundColor: colors.border, borderRadius: 1, marginVertical: 18 },
  restDayTips: { gap: 10, alignItems: 'flex-start' },
  restDayTip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  restDayTipDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.borderDark },
  restDayTipText: { fontFamily: fonts.dataMedium, fontSize: 13, letterSpacing: 1, color: colors.ink3 },

  // Program Header
  programHeader: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 20 },
  programWeek: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 6 },
  programName: { fontFamily: fonts.display700, fontSize: 22, color: colors.ink, marginBottom: 14 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  progressPct: { fontFamily: fonts.data, fontSize: 12, color: colors.apex },
  progressTrack: { height: 6, backgroundColor: colors.surface2, borderRadius: 8 },
  progressFill: { height: '100%', backgroundColor: colors.apex, borderRadius: 8 },

  // Plan Insight Teaser
  teaserCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.apexLight, borderWidth: 1, borderColor: 'rgba(255,75,0,0.15)', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 20 },
  teaserIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.apex, alignItems: 'center', justifyContent: 'center' },
  teaserText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink2 },

  // Week Nav
  weekNav: { marginBottom: 14 },
  weekNavContent: { gap: 6 },
  weekPill: { paddingVertical: 6, paddingHorizontal: 14, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10 },
  weekPillActive: { backgroundColor: colors.apex, borderColor: colors.apex },
  weekPillText: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 1, color: colors.ink3 },
  weekPillTextActive: { color: '#fff' },

  // Calendar Toggle
  calHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  calMonth: { fontFamily: fonts.display700, fontSize: 16, color: colors.ink },

  // Day Selector
  daySelector: { marginBottom: 20 },
  daySelectorContent: { gap: 6 },
  dayPill: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, alignItems: 'center', minWidth: 50 },
  dayPillActive: { backgroundColor: colors.apex, borderColor: colors.apex },
  dayPillDay: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginBottom: 2 },
  dayPillDayActive: { color: 'rgba(255,255,255,0.6)' },
  dayPillNum: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  dayPillNumActive: { color: '#fff' },
  dayPillDoneDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: '#7DCBA8' },

  // Completed Banner
  completedBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.gainLight, borderWidth: 1, borderColor: 'rgba(0,168,107,0.2)', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 16 },
  completedBannerIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gain, alignItems: 'center', justifyContent: 'center' },
  completedBannerTitle: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink, marginBottom: 2 },
  completedBannerSubtitle: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 1, color: colors.ink3 },

  // Section Label
  sectionLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12 },

  // Workout Block
  workoutBlock: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, marginBottom: 12, overflow: 'hidden' },
  workoutBlockHeader: { paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border },
  workoutBlockTitle: { fontFamily: fonts.display700, fontSize: 15, color: colors.ink },
  tagApex: { backgroundColor: colors.apexLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(255,75,0,0.2)' },
  tagApexText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: colors.apex },
  workoutBlockBody: { paddingHorizontal: 18, paddingVertical: 4 },

  // Exercise Row
  exerciseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  exerciseRowName: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },
  exerciseRowDesc: { fontSize: 12, color: colors.ink3, marginTop: 2 },
  exerciseRowSets: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 2, color: colors.ink3 },

  // Sticky CTA
  stickyCta: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, backgroundColor: colors.bg },
  customizeBtn: { alignItems: 'center', marginBottom: 16 },
  customizeBtnText: { fontFamily: fonts.dataSemiBold, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },
  startSessionBtn: { backgroundColor: colors.apex, borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 4 },
  startSessionBtnDisabled: { backgroundColor: colors.borderDark, opacity: 0.6 },
  startSessionText: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: '#fff' },

  // Month Grid
  monthGridWrap: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, marginBottom: 20 },
  monthDayHeaders: { flexDirection: 'row', marginBottom: 8 },
  monthDayHeader: { flex: 1, textAlign: 'center', fontFamily: fonts.data, fontSize: 10, letterSpacing: 1, color: colors.ink3 },
  monthRow: { flexDirection: 'row', gap: 4, marginBottom: 4 },
  monthCell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  monthCellInner: { position: 'absolute', top: 3, right: 3, bottom: 3, left: 3, borderRadius: 100 },
  monthCellInnerToday: { backgroundColor: colors.apex },
  monthCellInnerDone: { borderWidth: 2, borderColor: '#7DCBA8' },
  monthCellInnerRest: { borderWidth: 1.5, borderColor: colors.border, borderStyle: 'dashed' },
  monthCellInnerTrain: { borderWidth: 1.5, borderColor: colors.border },
  monthCellText: { fontFamily: fonts.display700, fontSize: 13, color: colors.ink, zIndex: 1 },
});
