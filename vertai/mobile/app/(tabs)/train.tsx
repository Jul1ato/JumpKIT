import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable, ActivityIndicator, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Svg, { Polyline, Path, Circle, G, Defs, RadialGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '@/constants/theme';
import { fetchProgram } from '@/services/api';
import type { Program, TrainingDay, TrainingBlock, ProgramExercise, ProgramReasoning } from '@/services/api';
import { getProgramData, saveProgramData, getProfile, getWorkoutLogs, saveSelectedWeek, getSelectedWeek, saveSelectedDay, getSelectedDay } from '@/services/storage';
import { estimateDayDuration } from '@/utils/estimateTime';


function formatSets(ex: ProgramExercise): string {
  if (ex.sets && ex.reps != null) {
    return `${ex.sets} x ${ex.reps}`;
  }
  return String(ex.reps ?? ex.sets ?? '');
}

const CARD_WIDTH = Dimensions.get('window').width - 40;

function BoltIcon() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" />
    </Svg>
  );
}

type ProgramCardCarouselProps = {
  name: string;
  currentWeek: number;
  totalWeeks: number;
  dayName?: string;
  estimatedMinutes?: number;
  reasoning?: ProgramReasoning | null;
};

function ProgramCardCarousel({ name, currentWeek, totalWeeks, dayName, estimatedMinutes, reasoning }: ProgramCardCarouselProps) {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <View style={styles.carouselWrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / CARD_WIDTH);
          setActiveIndex(idx);
        }}
      >
        <Pressable
          style={{ width: CARD_WIDTH }}
          onPress={() => {
            if (reasoning) router.push('/plan-reasoning');
          }}
        >
          <View style={styles.programHeader}>
            <Text style={styles.programWeek}>Week {currentWeek} of {totalWeeks}{dayName ? ` · ${dayName}` : ''}{estimatedMinutes ? ` · Est. ${estimatedMinutes} min` : ''}</Text>
            <Text style={styles.programName}>{name}</Text>
            <View style={styles.progressRow}>
              <Text style={styles.eyebrow}>Overall Progress</Text>
              <Text style={styles.progressPct}>{Math.round((currentWeek / totalWeeks) * 100)}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round((currentWeek / totalWeeks) * 100)}%` }]} />
            </View>
            {reasoning && <Text style={styles.tapHint}>Tap for plan details</Text>}
          </View>
        </Pressable>

        <View style={{ width: CARD_WIDTH }}>
          <View style={styles.programHeader}>
            <Text style={styles.programWeek}>Up Next</Text>
            <Text style={[styles.programName, { color: colors.ink3 }]}>New Program</Text>
            <View style={styles.progressRow}>
              <Text style={styles.eyebrow}>Continuous Training</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: '0%', backgroundColor: colors.border }]} />
            </View>
            <View style={styles.lockedInfoRow}>
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M23 4v6h-6" />
                <Path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </Svg>
              <Text style={styles.lockedInfoText}>Auto-generated when this program wraps up</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.dotRow}>
        <Pressable
          style={styles.chevronBtn}
          disabled={activeIndex === 0}
          onPress={() => scrollRef.current?.scrollTo({ x: 0, animated: true })}
        >
          <Svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke={activeIndex === 1 ? colors.ink3 : colors.border} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="15 18 9 12 15 6" />
          </Svg>
        </Pressable>
        <View style={[styles.dot, activeIndex === 0 ? styles.dotActive : styles.dotInactive]} />
        <View style={[styles.dot, activeIndex === 1 ? styles.dotActive : styles.dotInactive]} />
        <Pressable
          style={styles.chevronBtn}
          disabled={activeIndex === 1}
          onPress={() => scrollRef.current?.scrollTo({ x: CARD_WIDTH, animated: true })}
        >
          <Svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke={activeIndex === 0 ? colors.ink3 : colors.border} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 6 15 12 9 18" />
          </Svg>
        </Pressable>
      </View>
    </View>
  );
}

type DayPillProps = {
  day: string;
  num: number;
  status: 'done' | 'active' | 'rest' | 'upcoming';
  isDone?: boolean;
  isTest?: boolean;
  onPress?: () => void;
};

function DayPill({ day, num, status, isDone, isTest, onPress }: DayPillProps) {
  return (
    <Pressable onPress={onPress} style={[
      styles.dayPill,
      status === 'active' && styles.dayPillActive,
      isTest && status !== 'active' && styles.dayPillTest,
    ]}>
      <Text style={[
        styles.dayPillDay,
        status === 'active' && styles.dayPillDayActive,
        isTest && status !== 'active' && styles.dayPillDayTest,
      ]}>{isTest ? 'TEST' : day}</Text>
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

function isRestDay(dayName?: string, blocks?: TrainingBlock[], dayType?: string): boolean {
  // Test days are NOT rest days — they count as training even when blocks are empty
  if (dayType === 'test') return false;
  if (!blocks || blocks.length === 0) return true;
  const name = (dayName ?? '').toLowerCase();
  return name.includes('rest') || name.includes('off');
}

function isTestDay(day?: TrainingDay): boolean {
  return day?.day_type === 'test' && !!day?.test_jump;
}

type WeekSelectorProps = {
  dayKeys: string[];
  selectedDay: string;
  onSelectDay: (key: string) => void;
  dayData: Record<string, TrainingDay>;
  completedLogs: Map<string, { duration_min: number; exercise_count: number }>;
  currentWeek: number;
  programCreatedAt?: string;
};

function WeekSelector({ dayKeys, selectedDay, onSelectDay, dayData, completedLogs, currentWeek, programCreatedAt }: WeekSelectorProps) {
  const programStart = programCreatedAt ? new Date(programCreatedAt) : new Date();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daySelector} contentContainerStyle={styles.daySelectorContent}>
      {dayKeys.map((key, i) => {
        const day = dayData[key];
        const rest = isRestDay(day?.name, day?.blocks, day?.day_type);
        const test = isTestDay(day);
        const done = completedLogs.has(`${currentWeek}-${key}`);
        // Calculate actual calendar date for this day
        const dayOffset = (currentWeek - 1) * 7 + i;
        const actualDate = new Date(programStart);
        actualDate.setDate(actualDate.getDate() + dayOffset);
        const dayLabel = WEEK_LABELS[actualDate.getDay() === 0 ? 6 : actualDate.getDay() - 1] ?? `D${key}`;
        return (
          <DayPill
            key={key}
            day={dayLabel}
            num={actualDate.getDate()}
            status={key === selectedDay ? 'active' : rest ? 'rest' : done ? 'done' : 'upcoming'}
            isDone={done}
            isTest={test}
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
        {desc ? <Text style={styles.exerciseRowDesc}>{desc}</Text> : null}
      </View>
      <Text style={styles.exerciseRowSets}>{sets}</Text>
    </View>
  );
}

type WorkoutBlockProps = {
  title?: string;
  exercises: { name: string; desc: string; sets: string }[];
};

function WorkoutBlock({ title, exercises }: WorkoutBlockProps) {
  return (
    <View style={styles.workoutBlock}>
      {title && (
        <View style={styles.workoutBlockHeader}>
          <Text style={styles.workoutBlockTitle}>{title}</Text>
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


export default function TrainScreen() {
  const router = useRouter();
  const [calOpen, setCalOpen] = useState(false);
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedWeek, setSelectedWeekRaw] = useState(1);
  const [selectedDay, setSelectedDayRaw] = useState('1');
  const [completedLogs, setCompletedLogs] = useState<Map<string, { duration_min: number; exercise_count: number }>>(new Map());

  const setSelectedWeek = useCallback((week: number) => {
    setSelectedWeekRaw(week);
    saveSelectedWeek(week);
  }, []);

  const setSelectedDay = useCallback((day: string) => {
    setSelectedDayRaw(day);
    saveSelectedDay(day);
  }, []);

  useEffect(() => {
    (async () => {
      const [savedWeek, savedDay] = await Promise.all([getSelectedWeek(), getSelectedDay()]);
      if (savedWeek != null) setSelectedWeekRaw(savedWeek);
      if (savedDay != null) setSelectedDayRaw(savedDay);
    })();
    loadProgram();
    loadCompletedLogs();
  }, []);

  const loadCompletedLogs = useCallback(async () => {
    try {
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
    } catch {
      // Storage read failed — keep current state
    }
  }, []);

  // Reload cached data and completed status when returning to this screen
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const cached = await getProgramData();
          if (cached) setProgram(cached);
        } catch {
          // Program cache read failed — keep current state
        }
      })();
      loadCompletedLogs();
    }, [loadCompletedLogs])
  );

  async function loadProgram() {
    try {
      const savedWeek = await getSelectedWeek();

      // Try cached program first
      const cached = await getProgramData();
      if (cached) {
        setProgram(cached);
        if (savedWeek == null) setSelectedWeekRaw(cached.current_week ?? 1);
        setLoading(false);
      }

      // Then try to fetch fresh from backend
      try {
        const fresh = await fetchProgram();

        // Detect if a new program was generated (auto-renewal after week 8)
        if (cached && fresh.id !== cached.id) {
          setSelectedWeekRaw(1);
          setSelectedDay('1');
          await saveSelectedWeek(1);
          await saveSelectedDay('1');
        } else if (savedWeek == null) {
          setSelectedWeekRaw(fresh.current_week ?? 1);
        }

        setProgram(fresh);
        await saveProgramData(fresh);
      } catch {
        // Backend down — cached data is already set above
      }
    } catch {
      // Silently fail — loading state will show
    } finally {
      setLoading(false);
    }
  }

  // Compute today's week and day within the program (date-only, no time-of-day drift)
  const today = useMemo(() => {
    if (!program?.created_at) return null;
    const created = new Date(program.created_at);
    const now = new Date();
    // Normalize to midnight local time to avoid hour/minute drift
    const createdDate = new Date(created.getFullYear(), created.getMonth(), created.getDate());
    const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((nowDate.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    const week = Math.min(Math.floor(diffDays / 7) + 1, program.total_weeks);
    const day = String((diffDays % 7) + 1);
    return week > 0 ? { week, day } : null;
  }, [program?.created_at, program?.total_weeks]);

  // Navigate to today's week and day when program loads
  useEffect(() => {
    if (today) {
      setSelectedWeekRaw(today.week);
      setSelectedDayRaw(today.day);
    }
  }, [today?.week, today?.day]);

  const isViewingTodayWeek = today != null && selectedWeek === today.week;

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
        <ProgramCardCarousel
          name={program.name}
          currentWeek={selectedWeek}
          totalWeeks={program.total_weeks}
          dayName={dayData?.name}
          estimatedMinutes={dayData && !isRestDay(dayData.name, dayData.blocks) ? estimateDayDuration(dayData.warmup ?? [], dayData.blocks ?? []) : undefined}
          reasoning={program.reasoning}
        />

        <WeekNav
          currentWeek={selectedWeek}
          totalWeeks={program.total_weeks}
          onChangeWeek={setSelectedWeek}
        />

        <View style={styles.calHeaderRow}>
          <Pressable style={styles.calHeader} onPress={() => setCalOpen(!calOpen)}>
            <Text style={styles.calMonth}>{(() => {
              const start = program?.created_at ? new Date(program.created_at) : new Date();
              const weekStart = new Date(start);
              weekStart.setDate(weekStart.getDate() + (selectedWeek - 1) * 7);
              return weekStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            })()}</Text>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={calOpen ? { transform: [{ rotate: '180deg' }] } : undefined}>
              <Polyline points="6 9 12 15 18 9" />
            </Svg>
          </Pressable>
          {!isViewingTodayWeek && today && (
            <Pressable
              style={styles.todayBtn}
              onPress={() => {
                setSelectedWeek(today.week);
                setSelectedDay(today.day);
                setCalOpen(false);
              }}
            >
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <Polyline points="15 18 9 12 15 6" />
              </Svg>
              <Text style={styles.todayBtnText}>Back to Today</Text>
            </Pressable>
          )}
        </View>

        {!calOpen && dayKeys.length > 0 && (
          <WeekSelector
            dayKeys={dayKeys}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            dayData={weekData?.days ?? {}}
            completedLogs={completedLogs}
            currentWeek={selectedWeek}
            programCreatedAt={program?.created_at}
          />
        )}
        {calOpen && <MonthGrid
          programCreatedAt={program?.created_at}
          totalWeeks={program?.total_weeks ?? 8}
          completedLogs={completedLogs}
          selectedWeek={selectedWeek}
          onSelectDate={(week, day) => {
            setSelectedWeek(week);
            setSelectedDay(day);
            setCalOpen(false);
          }}
        />}

        {completedLogs.has(`${selectedWeek}-${selectedDay}`) && (() => {
          const log = completedLogs.get(`${selectedWeek}-${selectedDay}`)!;
          return <CompletedBanner durationMin={log.duration_min} exerciseCount={log.exercise_count} />;
        })()}

        {/* Test-day preview card — shown in place of (or above) the normal
            workout block listing. Gives the athlete context before they tap
            "Start Session" and land inside session.tsx's test-day hero. */}
        {dayData && isTestDay(dayData) && (
          <View style={styles.testPreviewCard}>
            <View style={styles.testPreviewBadge}>
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <Circle cx={12} cy={12} r={10} />
                <Circle cx={12} cy={12} r={6} />
                <Circle cx={12} cy={12} r={2} fill="#fff" />
              </Svg>
              <Text style={styles.testPreviewBadgeText}>
                {dayData.test_jump?.purpose === 'baseline' ? 'BASELINE TEST'
                  : dayData.test_jump?.purpose === 'final' ? 'FINAL TEST'
                  : dayData.test_jump?.purpose === 'mid_check' ? 'MID-PROGRAM CHECK'
                  : 'JUMP TEST'}
              </Text>
            </View>
            <Text style={styles.testPreviewTitle}>{dayData.name || 'Test Day'}</Text>
            {dayData.test_jump?.notes && (
              <Text style={styles.testPreviewNotes}>{dayData.test_jump.notes}</Text>
            )}
            <Text style={styles.testPreviewMeta}>
              {dayData.test_jump?.replace_workout
                ? 'Jump-only day · no lifts'
                : 'Jump test up front · reduced lifts afterwards'}
            </Text>
          </View>
        )}

        {dayData?.warmup && dayData.warmup.length > 0 && !(isTestDay(dayData) && dayData.test_jump?.replace_workout) && (
          <>
            <Text style={styles.sectionLabel}>Warm-Up</Text>
            <WorkoutBlock exercises={dayData.warmup.map(ex => ({
              name: ex.name,
              desc: '',
              sets: formatSets(ex),
            }))} />
          </>
        )}

        {dayData?.blocks && dayData.blocks.length > 0 && !(isTestDay(dayData) && dayData.test_jump?.replace_workout) && (
          <>
            <Text style={styles.sectionLabel}>Main Work</Text>
            {dayData.blocks.map((block, i) => (
              <WorkoutBlock
                key={i}
                title={block.name}

                exercises={block.exercises.map(ex => ({
                  name: ex.name,
                  desc: '',
                  sets: formatSets(ex),
                }))}
              />
            ))}
          </>
        )}

        {dayData && isRestDay(dayData.name, dayData.blocks, dayData.day_type) && (!dayData.warmup || dayData.warmup.length === 0) && (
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

        {dayData && !isRestDay(dayData.name, dayData.blocks, dayData.day_type) && !isTestDay(dayData) && (
          <Pressable
            style={styles.customizeBtn}
            onPress={() => {
              router.push({
                pathname: '/session',
                params: { week: String(selectedWeek), day: selectedDay, editMode: 'true' },
              });
            }}
          >
            <View style={styles.customizeBtnInner}>
              <Text style={styles.customizeBtnText}>Customize Workout</Text>
            </View>
          </Pressable>
        )}

        {dayData && (
          <Pressable
            style={styles.adjustRestBtn}
            onPress={() => router.push('/customize-plan')}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.ink3} />
            <Text style={styles.adjustRestText}>Adjust rest days</Text>
          </Pressable>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
      <View style={styles.stickyCta}>
        <Pressable
          style={[
            styles.startSessionBtn,
            isRestDay(dayData?.name, dayData?.blocks, dayData?.day_type) && styles.startSessionBtnDisabled,
          ]}
          disabled={isRestDay(dayData?.name, dayData?.blocks, dayData?.day_type)}
          onPress={() => {
            router.push({
              pathname: '/session',
              params: { week: String(selectedWeek), day: selectedDay },
            });
          }}
        >
          <Text style={styles.startSessionText}>
            {isRestDay(dayData?.name, dayData?.blocks, dayData?.day_type)
              ? 'Rest Day'
              : isTestDay(dayData)
                ? (completedLogs.has(`${selectedWeek}-${selectedDay}`) ? 'Review Test Day' : 'Start Test Day')
                : completedLogs.has(`${selectedWeek}-${selectedDay}`)
                  ? 'Redo Session'
                  : 'Start Session'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function MonthGrid({ programCreatedAt, totalWeeks, completedLogs, selectedWeek, onSelectDate }: {
  programCreatedAt?: string;
  totalWeeks: number;
  completedLogs: Map<string, { duration_min: number; exercise_count: number }>;
  selectedWeek: number;
  onSelectDate: (week: number, day: string) => void;
}) {
  type CellStatus = 'dim' | 'done' | 'today' | 'train' | 'rest' | 'normal';
  type Cell = { num: number | null; status: CellStatus; programWeek?: number; programDay?: string };
  const dayHeaders = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  const programStart = programCreatedAt ? new Date(programCreatedAt) : new Date();
  // Show the month that the selected week falls in
  const weekStartDate = new Date(programStart);
  weekStartDate.setDate(weekStartDate.getDate() + (selectedWeek - 1) * 7);
  const year = weekStartDate.getFullYear();
  const month = weekStartDate.getMonth();
  const today = new Date();

  const programEnd = new Date(programStart);
  programEnd.setDate(programEnd.getDate() + totalWeeks * 7 - 1);

  // Build completed dates set from logs
  const completedDates = new Set<string>();
  completedLogs.forEach((_, key) => {
    const [w, d] = key.split('-').map(Number);
    if (w && d) {
      const logDate = new Date(programStart);
      logDate.setDate(logDate.getDate() + (w - 1) * 7 + (d - 1));
      completedDates.add(`${logDate.getFullYear()}-${logDate.getMonth()}-${logDate.getDate()}`);
    }
  });

  // First day of the month and days in month
  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;

  // Helper: map a date to program week + day
  function dateToProgramWeekDay(d: Date): { week: number; day: string } | null {
    const programStartDate = new Date(programStart.getFullYear(), programStart.getMonth(), programStart.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round((target.getTime() - programStartDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays >= totalWeeks * 7) return null;
    const week = Math.floor(diffDays / 7) + 1;
    const day = String((diffDays % 7) + 1);
    return { week, day };
  }

  // Build grid
  const weeks: Cell[][] = [];
  let row: Cell[] = [];

  // Previous month filler
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = 0; i < startWeekday; i++) {
    row.push({ num: prevMonthDays - startWeekday + 1 + i, status: 'dim' });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    const dateKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const isToday = d.toDateString() === today.toDateString();
    const inProgram = d >= new Date(programStart.getFullYear(), programStart.getMonth(), programStart.getDate()) && d <= programEnd;
    const isDone = completedDates.has(dateKey);

    let status: CellStatus = 'normal';
    if (isToday) status = 'today';
    else if (isDone) status = 'done';
    else if (inProgram && d < today) status = 'rest';
    else if (inProgram) status = 'train';

    const wd = dateToProgramWeekDay(d);
    row.push({ num: day, status, programWeek: wd?.week, programDay: wd?.day });
    if (row.length === 7) {
      weeks.push(row);
      row = [];
    }
  }

  // Next month filler
  if (row.length > 0) {
    let nextDay = 1;
    while (row.length < 7) {
      row.push({ num: nextDay++, status: 'dim' });
    }
    weeks.push(row);
  }

  return (
    <View style={styles.monthGridWrap}>
      <View style={styles.monthDayHeaders}>
        {dayHeaders.map((d, i) => <Text key={i} style={styles.monthDayHeader}>{d}</Text>)}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.monthRow}>
          {week.map((cell, ci) => (
            <Pressable
              key={ci}
              style={styles.monthCell}
              onPress={() => {
                if (cell.programWeek && cell.programDay) {
                  onSelectDate(cell.programWeek, cell.programDay);
                }
              }}
              disabled={!cell.programWeek}
            >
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
            </Pressable>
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

  // Carousel
  carouselWrap: { marginBottom: 20 },
  lockedInfoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 6 },
  lockedInfoText: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.ink3, lineHeight: 20 },
  dotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { backgroundColor: colors.apex },
  dotInactive: { backgroundColor: colors.borderDark },
  chevronBtn: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },

  // Program Header
  programHeader: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 0 },
  programWeek: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 6 },
  programName: { fontFamily: fonts.display700, fontSize: 22, color: colors.ink, marginBottom: 14 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  progressPct: { fontFamily: fonts.data, fontSize: 12, color: colors.apex },
  progressTrack: { height: 6, backgroundColor: colors.surface2, borderRadius: 8 },
  progressFill: { height: '100%', backgroundColor: colors.apex, borderRadius: 8 },
  tapHint: { fontFamily: fonts.data, fontSize: 10, color: colors.borderDark, textAlign: 'center', marginTop: 10 },
  tapHintRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 10 },

  // Basic Badge
  basicBadge: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, color: '#fff', backgroundColor: colors.apex, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, alignSelf: 'flex-start', marginBottom: 6, overflow: 'hidden' },

  // Pro Teaser Card (2nd carousel slide for free users)
  proTeaserCard: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  proTeaserLockCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.apexLight, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  proTeaserEyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, color: colors.apex, marginBottom: 6 },
  proTeaserTitle: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink, textAlign: 'center', marginBottom: 4 },
  proTeaserSubtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.ink3, textAlign: 'center', lineHeight: 20, marginBottom: 14 },
  proTeaserBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.apex, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 18 },
  proTeaserBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#fff' },

  // Upgrade Banner
  upgradeBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.apexLight, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 20 },
  upgradeBannerLeft: { flex: 1 },
  upgradeBannerLabel: { fontFamily: fonts.data, fontSize: 9, letterSpacing: 3, color: colors.apex, marginBottom: 2 },
  upgradeBannerTitle: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },
  upgradeBannerBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.apex, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  upgradeBannerBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 13, color: '#fff' },

  // Week Nav
  weekNav: { marginBottom: 14 },
  weekNavContent: { gap: 6 },
  weekPill: { paddingVertical: 6, paddingHorizontal: 14, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10 },
  weekPillActive: { backgroundColor: colors.apex, borderColor: colors.apex },
  weekPillText: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 1, color: colors.ink3 },
  weekPillTextActive: { color: '#fff' },

  // Calendar Toggle
  calHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, position: 'relative' },
  calHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  calMonth: { fontFamily: fonts.display700, fontSize: 16, color: colors.ink },
  todayBtn: { position: 'absolute', right: 0, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, backgroundColor: colors.apexLight },
  todayBtnText: { fontFamily: fonts.dataMedium, fontSize: 12, color: colors.apex, letterSpacing: 0.5 },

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
  dayPillTest: { borderColor: colors.apex, borderStyle: 'dashed' },
  dayPillDayTest: { color: colors.apex },

  // Test-day preview card (in the day view)
  testPreviewCard: { backgroundColor: colors.apexLight, borderWidth: 1.5, borderColor: colors.apex, borderRadius: 16, padding: 18, marginBottom: 16 },
  testPreviewBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.apex, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, alignSelf: 'flex-start', marginBottom: 10 },
  testPreviewBadgeText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, color: '#fff' },
  testPreviewTitle: { fontFamily: fonts.display700, fontSize: 18, color: colors.ink, marginBottom: 6 },
  testPreviewNotes: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 20, marginBottom: 8 },
  testPreviewMeta: { fontFamily: fonts.dataMedium, fontSize: 11, letterSpacing: 1.5, color: colors.apex, textTransform: 'uppercase' as const },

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
  workoutBlockBody: { paddingHorizontal: 18, paddingVertical: 4 },

  // Exercise Row
  exerciseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  exerciseRowName: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },
  exerciseRowDesc: { fontSize: 12, color: colors.ink3, marginTop: 2 },
  exerciseRowSets: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 2, color: colors.ink3 },

  // Sticky CTA
  stickyCta: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, backgroundColor: colors.bg },
  customizeBtn: { alignItems: 'center', marginBottom: 16 },
  customizeBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  customizeBtnText: { fontFamily: fonts.dataSemiBold, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },
  adjustRestBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginBottom: 8 },
  adjustRestText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink3 },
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
