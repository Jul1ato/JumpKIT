import { useState } from 'react';
import { StyleSheet, ScrollView, View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';

function ProgramHeader() {
  return (
    <View style={styles.programHeader}>
      <Text style={styles.programWeek}>Week 6 of 8 · Plyometric Block</Text>
      <Text style={styles.programName}>Explosive Vertical Program</Text>
      <View style={styles.progressRow}>
        <Text style={styles.eyebrow}>Overall Progress</Text>
        <Text style={styles.progressPct}>75%</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: '75%' }]} />
      </View>
    </View>
  );
}

type DayPillProps = { day: string; num: number; status: 'done' | 'active' | 'rest' | 'upcoming' };

function DayPill({ day, num, status }: DayPillProps) {
  return (
    <View style={[
      styles.dayPill,
      status === 'active' && styles.dayPillActive,
    ]}>
      <Text style={[styles.dayPillDay, status === 'active' && styles.dayPillDayActive]}>{day}</Text>
      <Text style={[
        styles.dayPillNum,
        status === 'active' && styles.dayPillNumActive,
        status === 'rest' && { color: colors.ink3 },
      ]}>{num}</Text>
      {status === 'done' && <View style={styles.dayPillDoneDot} />}
    </View>
  );
}

function WeekSelector() {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.daySelector} contentContainerStyle={styles.daySelectorContent}>
      <DayPill day="Mon" num={3} status="done" />
      <DayPill day="Tue" num={4} status="active" />
      <DayPill day="Wed" num={5} status="upcoming" />
      <DayPill day="Thu" num={6} status="rest" />
      <DayPill day="Fri" num={7} status="upcoming" />
      <DayPill day="Sat" num={8} status="rest" />
      <DayPill day="Sun" num={9} status="upcoming" />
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

export default function TrainScreen() {
  const [calOpen, setCalOpen] = useState(false);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.screenTitle}>Training</Text>
        <ProgramHeader />

        <Pressable style={styles.calHeader} onPress={() => setCalOpen(!calOpen)}>
          <Text style={styles.calMonth}>March 2026</Text>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={calOpen ? { transform: [{ rotate: '180deg' }] } : undefined}>
            <Polyline points="6 9 12 15 18 9" />
          </Svg>
        </Pressable>

        {!calOpen && <WeekSelector />}
        {calOpen && <MonthGrid />}

        <Text style={styles.sectionLabel}>Warm-Up</Text>
        <WorkoutBlock exercises={[
          { name: 'Jump Rope', desc: 'Get blood flowing, prep ankles', sets: '3 MIN' },
          { name: 'Dynamic Leg Swings', desc: 'Front-to-back and lateral', sets: '2 x 15' },
          { name: 'Ankle Bounces', desc: 'Minimal ground contact', sets: '2 x 20' },
        ]} />

        <Text style={styles.sectionLabel}>Main Work</Text>
        <WorkoutBlock title="Plyometric Power" tag="AI Adjusted" exercises={[
          { name: 'Depth Jumps', desc: '18" box · max height', sets: '4 x 5' },
          { name: 'Single-Leg Bounds', desc: 'Focus on knee drive', sets: '3 x 8' },
          { name: 'Tuck Jumps', desc: 'Explosive, minimal ground time', sets: '4 x 6' },
          { name: 'Approach Jumps', desc: '2-step approach, max vert', sets: '5 x 3' },
        ]} />

        <View style={{ height: 80 }} />
      </ScrollView>
      <View style={styles.stickyCta}>
        <Pressable style={styles.startSessionBtn}>
          <Text style={styles.startSessionText}>Start Session</Text>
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

  // Program Header
  programHeader: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 20, marginBottom: 20 },
  programWeek: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 6 },
  programName: { fontFamily: fonts.display700, fontSize: 22, color: colors.ink, marginBottom: 14 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  eyebrow: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3 },
  progressPct: { fontFamily: fonts.data, fontSize: 12, color: colors.apex },
  progressTrack: { height: 6, backgroundColor: colors.surface2, borderRadius: 8 },
  progressFill: { height: '100%', backgroundColor: colors.apex, borderRadius: 8 },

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
  stickyCta: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingVertical: 12, paddingBottom: 0, backgroundColor: colors.bg },
  startSessionBtn: { backgroundColor: colors.apex, borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 20, elevation: 4 },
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
