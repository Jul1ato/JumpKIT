import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DraggableFlatList, { RenderItemParams, ScaleDecorator } from 'react-native-draggable-flatlist';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radii } from '@/constants/theme';
import { getProgramData, saveProgramData, isGuestMode } from '@/services/storage';
import { customizeProgram } from '@/services/api';
import type { Program, TrainingDay, TrainingBlock } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function isRestDay(dayName?: string, blocks?: TrainingBlock[]): boolean {
  if (!blocks || blocks.length === 0) return true;
  const name = (dayName ?? '').toLowerCase();
  return name.includes('rest') || name.includes('off');
}

function countExercises(day: TrainingDay): number {
  let count = (day.warmup ?? []).length;
  for (const block of day.blocks ?? []) {
    count += (block.exercises ?? []).length;
  }
  return count;
}

type DaySlot = {
  key: string;       // unique key for FlatList
  dayKey: string;     // "1"-"7" position in week
  dayLabel: string;   // "Mon", "Tue", etc.
  training: TrainingDay | null; // null = rest day
};

export default function CustomizePlanScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [guest, setGuest] = useState(false);
  const [slots, setSlots] = useState<DaySlot[]>([]);

  useEffect(() => {
    (async () => {
      setGuest(await isGuestMode());
      const data = await getProgramData();
      if (data) {
        setProgram(data);
        setSelectedWeek(data.current_week ?? 1);
      }
      setLoading(false);
    })();
  }, []);

  const programStart = useMemo(() => {
    return program?.created_at ? new Date(program.created_at) : new Date();
  }, [program?.created_at]);

  // Build slots whenever week or program changes
  useEffect(() => {
    if (!program) return;
    const weekData = program.exercises_json?.weeks?.[String(selectedWeek)];
    if (!weekData?.days) return;

    const dayKeys = Object.keys(weekData.days).sort();
    const newSlots: DaySlot[] = dayKeys.map((dk, i) => {
      const day = weekData.days[dk];
      const dayOffset = (selectedWeek - 1) * 7 + i;
      const date = new Date(programStart);
      date.setDate(date.getDate() + dayOffset);
      const weekDay = date.getDay() === 0 ? 6 : date.getDay() - 1;
      const rest = !day || isRestDay(day.name, day.blocks);

      return {
        key: `${selectedWeek}-${dk}`,
        dayKey: dk,
        dayLabel: WEEK_LABELS[weekDay] ?? `D${dk}`,
        training: rest ? null : day,
      };
    });

    setSlots(newSlots);
  }, [program, selectedWeek, programStart]);

  const handleDragEnd = useCallback(({ data }: { data: DaySlot[] }) => {
    setSlots(data);
    setDirty(true);
  }, []);

  const handleSave = async () => {
    if (!program) return;
    setSaving(true);
    try {
      // Rebuild the week's days from the reordered slots
      const newProgram = JSON.parse(JSON.stringify(program)) as Program;
      const weekKey = String(selectedWeek);
      const newDays: Record<string, TrainingDay> = {};

      slots.forEach((slot, i) => {
        const dayKey = String(i + 1);
        if (slot.training) {
          newDays[dayKey] = slot.training;
        } else {
          newDays[dayKey] = { name: 'Rest Day', warmup: [], blocks: [] };
        }
      });

      newProgram.exercises_json.weeks[weekKey] = { days: newDays };
      (newProgram.exercises_json as any)._customized = true;

      await saveProgramData(newProgram);
      if (!guest && session) {
        await customizeProgram(newProgram.exercises_json);
      }
      setProgram(newProgram);
      setDirty(false);
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = useCallback(({ item, drag, isActive }: RenderItemParams<DaySlot>) => {
    const isTraining = item.training !== null;
    const exerciseCount = isTraining ? countExercises(item.training!) : 0;

    return (
      <ScaleDecorator>
        <Pressable
          onLongPress={() => {
            if (isTraining) {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              drag();
            }
          }}
          disabled={isActive}
          style={[
            styles.dayCard,
            isTraining ? styles.dayCardTraining : styles.dayCardRest,
            isActive && styles.dayCardDragging,
          ]}
        >
          <View style={styles.dayCardLeft}>
            <Text style={[styles.dayCardLabel, !isTraining && styles.dayCardLabelRest]}>
              {item.dayLabel}
            </Text>
            <View style={styles.dayCardInfo}>
              <Text
                style={[styles.dayCardName, !isTraining && styles.dayCardNameRest]}
                numberOfLines={1}
              >
                {isTraining ? item.training!.name : 'Rest Day'}
              </Text>
              {isTraining && (
                <Text style={styles.dayCardMeta}>
                  {exerciseCount} exercise{exerciseCount !== 1 ? 's' : ''}
                </Text>
              )}
            </View>
          </View>
          {isTraining && (
            <View style={styles.dragHandle}>
              <Ionicons name="reorder-three" size={22} color={colors.ink3} />
            </View>
          )}
        </Pressable>
      </ScaleDecorator>
    );
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  if (!program) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          <Text style={styles.headerTitle}>Customize Plan</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingWrap}>
          <Text style={styles.emptyText}>No program found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Customize Plan</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Week selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.weekScroll}
        contentContainerStyle={styles.weekRow}
      >
        {Array.from({ length: program.total_weeks }, (_, i) => i + 1).map((w) => (
          <Pressable
            key={w}
            style={[styles.weekPill, w === selectedWeek && styles.weekPillActive]}
            onPress={() => setSelectedWeek(w)}
          >
            <Text style={[styles.weekPillText, w === selectedWeek && styles.weekPillTextActive]}>
              W{w}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.hint}>Hold and drag to reorder your workouts</Text>

      {/* Draggable day list */}
      <DraggableFlatList
        data={slots}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        onDragEnd={handleDragEnd}
        contentContainerStyle={styles.listContent}
        containerStyle={styles.listContainer}
      />

      {/* Save button */}
      {dirty && (
        <View style={styles.saveBar}>
          <Pressable
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save Changes</Text>
            )}
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  weekScroll: {
    flexGrow: 0,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  weekPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weekPillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  weekPillText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink3,
  },
  weekPillTextActive: {
    color: colors.white,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    textAlign: 'center',
    paddingVertical: 10,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  dayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 8,
  },
  dayCardTraining: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  dayCardRest: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  dayCardDragging: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    borderColor: colors.apex,
  },
  dayCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  dayCardLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink2,
    width: 32,
  },
  dayCardLabelRest: {
    color: colors.ink3,
  },
  dayCardInfo: {
    flex: 1,
  },
  dayCardName: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink,
  },
  dayCardNameRest: {
    color: colors.ink3,
    fontStyle: 'italic',
  },
  dayCardMeta: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
    marginTop: 2,
  },
  dragHandle: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    paddingBottom: 36,
    backgroundColor: colors.bg,
  },
  saveBtn: {
    height: 52,
    backgroundColor: colors.apex,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: '#fff',
  },
});
