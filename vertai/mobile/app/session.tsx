import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Modal,
  Vibration,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Circle, Polyline, Line, Path } from 'react-native-svg';
import { colors, fonts, radii } from '@/constants/theme';
import type { TrainingDay, ProgramExercise, TrainingBlock, TestJumpMeta, JumpSession } from '@/services/api';
import { logWorkout, fetchExerciseInfo, fetchBatchHistory, getSession } from '@/services/api';
import { getProgramData, saveProgramData, getProgramId, saveWorkoutLog, saveExerciseHistory, getExerciseHistory, getWorkoutLogs } from '@/services/storage';
import { recordSessionCompleted } from '@/services/notifications';
import { estimateDayDuration } from '@/utils/estimateTime';
import { useUnits } from '@/contexts/UnitsContext';
import { useCoachAnalysis } from '@/contexts/CoachAnalysisContext';
import { maybeRequestReview } from '@/utils/reviewPrompt';

// ---------- Helpers ----------

function formatSets(ex: ProgramExercise): string {
  if (ex.sets && ex.reps != null) return `${ex.sets} x ${ex.reps}`;
  return String(ex.reps ?? ex.sets ?? '');
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function exKey(section: string, blockIdx: number, exIdx: number): string {
  return `${section}-${blockIdx}-${exIdx}`;
}

function isNumericReps(reps: number | string | undefined): boolean {
  if (reps == null) return false;
  return typeof reps === 'number' || /^\d+$/.test(String(reps));
}

// ---------- Types ----------

interface SetData {
  weight: number | null;  // lbs
  reps: number | null;
  completed: boolean;
}

type SetTracker = Record<string, SetData[]>;
type PreviousPerformance = Record<string, { weight: number | null; reps: number | null }[]>;

type ExerciseModifications = Record<string, {
  sets?: number;
  reps?: number | string;
  name?: string;
  instructions?: string;
  notes?: string;
}>;

type BlockOrder = Record<string, number[]>;

// ---------- Icons ----------

function CloseIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2.5} strokeLinecap="round">
      <Line x1="18" y1="6" x2="6" y2="18" />
      <Line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  );
}

function CheckIcon({ size = 14, color = '#fff' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="20 6 9 17 4 12" />
    </Svg>
  );
}

function EditIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </Svg>
  );
}

function MinusIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round">
      <Line x1={7} y1={12} x2={17} y2={12} />
    </Svg>
  );
}

function ArrowUpIcon({ disabled }: { disabled: boolean }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={disabled ? colors.borderDark : colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="18 15 12 9 6 15" />
    </Svg>
  );
}

function ArrowDownIcon({ disabled }: { disabled: boolean }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={disabled ? colors.borderDark : colors.ink3} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="6 9 12 15 18 9" />
    </Svg>
  );
}

function InfoIcon({ color = colors.signal }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Circle cx={12} cy={12} r={10} />
      <Line x1={12} y1={16} x2={12} y2={12} />
      <Line x1={12} y1={8} x2={12.01} y2={8} />
    </Svg>
  );
}

function SwapIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="17 1 21 5 17 9" />
      <Line x1="3" y1="5" x2="21" y2="5" />
      <Polyline points="7 23 3 19 7 15" />
      <Line x1="21" y1="19" x2="3" y2="19" />
    </Svg>
  );
}

// ---------- Edit mode helpers ----------

function getEffectiveExercise(key: string, original: ProgramExercise, modifications: ExerciseModifications): ProgramExercise {
  const mod = modifications[key];
  if (!mod) return original;
  const nameChanged = mod.name != null && mod.name !== original.name;
  return {
    ...original,
    sets: mod.sets ?? original.sets,
    reps: mod.reps ?? original.reps,
    name: mod.name ?? original.name,
    // Use fetched instructions/notes for swapped exercises, or clear stale ones
    ...(nameChanged ? { instructions: mod.instructions, notes: mod.notes } : {}),
  };
}

function getOrderedIndices(blockKey: string, length: number, blockOrders: BlockOrder): number[] {
  return blockOrders[blockKey] ?? Array.from({ length }, (_, i) => i);
}

// ---------- Subcomponents ----------

function SetRows({
  exerciseKey,
  totalSets,
  completedSets,
  previousPerformance,
  onToggle,
  onUpdateWeight,
  onUpdateReps,
  onAddSet,
  onRemoveSet,
  prescribedReps,
}: {
  exerciseKey: string;
  totalSets: number;
  completedSets: SetTracker;
  previousPerformance: PreviousPerformance;
  onToggle: (key: string, setIdx: number) => void;
  onUpdateWeight: (key: string, setIdx: number, weight: number | null) => void;
  onUpdateReps: (key: string, setIdx: number, reps: number | null) => void;
  onAddSet: (key: string) => void;
  onRemoveSet: (key: string, setIdx: number) => void;
  prescribedReps?: number | string;
}) {
  const { formatWeight, parseWeightInput, weightLabel } = useUnits();
  const sets = completedSets[exerciseKey] ?? Array(totalSets).fill(null).map(() => ({ weight: null, reps: null, completed: false }));
  const prev = previousPerformance[exerciseKey];
  const repsPlaceholder = prescribedReps != null ? String(prescribedReps) : '';
  const canRemove = sets.length > 1;

  return (
    <View style={s.setRowsContainer}>
      {/* Header */}
      <View style={s.setRowHeader}>
        {canRemove && <View style={{ width: 20 }} />}
        <Text style={[s.setRowHeaderText, { width: 30 }]}>SET</Text>
        <Text style={[s.setRowHeaderText, { flex: 1 }]}>PREVIOUS</Text>
        <Text style={[s.setRowHeaderText, { width: 64 }]}>{weightLabel.toUpperCase()}</Text>
        <Text style={[s.setRowHeaderText, { width: 50 }]}>REPS</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Set rows */}
      {sets.map((setData, i) => {
        const prevSet = prev?.[i];
        const prevText = prevSet && prevSet.weight != null
          ? `${formatWeight(prevSet.weight)} × ${prevSet.reps ?? '?'}`
          : '—';
        const displayWeight = setData.weight != null ? String(formatWeight(setData.weight)) : '';

        return (
          <View key={i} style={[s.setRow, setData.completed && s.setRowDone]}>
            {canRemove && (
              <Pressable style={s.removeSetBtn} onPress={() => onRemoveSet(exerciseKey, i)}>
                <MinusIcon color={colors.ink3} />
              </Pressable>
            )}
            <Text style={[s.setRowNum, setData.completed && s.setRowTextDone]}>{i + 1}</Text>
            <Text style={[s.setRowPrev, setData.completed && s.setRowTextDone]}>{prevText}</Text>
            <TextInput
              style={[s.setRowInput, { width: 64 }, setData.completed && s.setRowInputDone]}
              keyboardType="decimal-pad"
              placeholder="—"
              placeholderTextColor={colors.ink3}
              value={displayWeight}
              onChangeText={(t) => {
                const n = t === '' ? null : parseFloat(t);
                if (t !== '' && isNaN(n!)) return;
                onUpdateWeight(exerciseKey, i, n != null ? parseWeightInput(n) : null);
              }}
              selectTextOnFocus
            />
            <TextInput
              style={[s.setRowInput, { width: 50 }, setData.completed && s.setRowInputDone]}
              keyboardType="number-pad"
              placeholder={repsPlaceholder || '—'}
              placeholderTextColor={colors.ink3}
              value={setData.reps != null ? String(setData.reps) : ''}
              onChangeText={(t) => {
                const n = t === '' ? null : parseInt(t, 10);
                if (t !== '' && isNaN(n!)) return;
                onUpdateReps(exerciseKey, i, n);
              }}
              selectTextOnFocus
            />
            <Pressable
              onPress={() => onToggle(exerciseKey, i)}
              style={[s.setCheckbox, setData.completed && s.setCheckboxDone]}
            >
              {setData.completed ? <CheckIcon size={12} /> : <Text style={s.setCheckboxLabel}>{i + 1}</Text>}
            </Pressable>
          </View>
        );
      })}

      {/* Add set button */}
      <Pressable style={s.addSetBtn} onPress={() => onAddSet(exerciseKey)}>
        <Text style={s.addSetBtnText}>+ Add Set</Text>
      </Pressable>
    </View>
  );
}

function MuscleTag({ name }: { name: string }) {
  return (
    <View style={s.muscleTag}>
      <Text style={s.muscleTagText}>{name}</Text>
    </View>
  );
}

const REST_OPTIONS = [30, 45, 60, 90, 120, 180];

function formatRestLabel(s: number) {
  return s >= 60 && s % 60 === 0 ? `${s / 60}m` : `${s}s`;
}

function RestTimeModal({
  restTime,
  onSelect,
  onStart,
  onDismiss,
}: {
  restTime: number;
  onSelect: (seconds: number) => void;
  onStart: (seconds: number) => void;
  onDismiss: () => void;
}) {
  const [selected, setSelected] = useState(restTime);

  return (
    <Modal transparent animationType="fade" visible>
      <Pressable style={s.restModalOverlay} onPress={onDismiss}>
        <Pressable style={s.restModal} onPress={(e) => e.stopPropagation()}>
          <View style={s.restModalHandle} />
          <Text style={s.restModalLabel}>Rest Timer</Text>
          <View style={s.restModalGrid}>
            {REST_OPTIONS.map(opt => (
              <Pressable
                key={opt}
                style={[s.restModalPill, opt === selected && s.restModalPillActive]}
                onPress={() => { setSelected(opt); onSelect(opt); }}
              >
                <Text style={[s.restModalPillText, opt === selected && s.restModalPillTextActive]}>
                  {formatRestLabel(opt)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={s.restModalStartBtn} onPress={() => onStart(selected)}>
            <Text style={s.restModalStartBtnText}>Start Rest</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ExerciseCard({
  exercise,
  exerciseKey,
  completedSets,
  previousPerformance,
  onToggleSet,
  onUpdateWeight,
  onUpdateReps,
  onAddSet,
  onRemoveSet,
  isExpanded,
  onToggleExpand,
  restTime,
  onOpenRestModal,
  isSkipped,
  isActive,
}: {
  exercise: ProgramExercise;
  exerciseKey: string;
  completedSets: SetTracker;
  previousPerformance: PreviousPerformance;
  onToggleSet: (key: string, setIdx: number) => void;
  onUpdateWeight: (key: string, setIdx: number, weight: number | null) => void;
  onUpdateReps: (key: string, setIdx: number, reps: number | null) => void;
  onAddSet: (key: string) => void;
  onRemoveSet: (key: string, setIdx: number) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
  restTime: number;
  onOpenRestModal: () => void;
  isSkipped: boolean;
  isActive?: boolean;
}) {
  const sets = completedSets[exerciseKey] ?? [];
  const doneCount = sets.filter(sd => sd.completed).length;
  const allDone = !isSkipped && doneCount === sets.length && sets.length > 0;

  if (isSkipped) {
    return (
      <View style={[s.exerciseCard, { opacity: 0.4 }]}>
        <View style={s.exerciseCardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[s.exerciseName, { textDecorationLine: 'line-through', color: colors.ink3 }]}>{exercise.name}</Text>
            <Text style={s.exerciseMeta}>Skipped</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.exerciseCard, allDone && s.exerciseCardDone, isActive && !allDone && s.exerciseCardActive]}>
      <Pressable onPress={onToggleExpand} style={s.exerciseCardHeader}>
        <View style={{ flex: 1 }}>
          <View style={s.exerciseNameRow}>
            {allDone && (
              <View style={s.exerciseDoneIcon}>
                <CheckIcon size={10} />
              </View>
            )}
            <Text style={[s.exerciseName, allDone && s.exerciseNameDone]}>{exercise.name}</Text>
          </View>
          <View style={s.exerciseMetaRow}>
            <Text style={s.exerciseMeta}>{formatSets(exercise)}</Text>
            {exercise.load_pct != null && (
              <View style={s.loadPill}>
                <Text style={s.loadPillText}>{exercise.load_pct}% 1RM</Text>
              </View>
            )}
          </View>
        </View>
        <View style={[s.infoBtn, isExpanded && s.infoBtnExpanded]}>
          <InfoIcon color={isExpanded ? colors.white : colors.signal} />
        </View>
      </Pressable>

      {exercise.muscle_groups && exercise.muscle_groups.length > 0 && (
        <View style={s.muscleTagRow}>
          {exercise.muscle_groups.map((mg, i) => <MuscleTag key={i} name={mg} />)}
        </View>
      )}

      <View style={s.exerciseCardBody}>
        <SetRows
          exerciseKey={exerciseKey}
          totalSets={exercise.sets || 1}
          completedSets={completedSets}
          previousPerformance={previousPerformance}
          onToggle={onToggleSet}
          onUpdateWeight={onUpdateWeight}
          onUpdateReps={onUpdateReps}
          onAddSet={onAddSet}
          onRemoveSet={onRemoveSet}
          prescribedReps={exercise.reps}
        />
        {restTime > 0 && (
          <Pressable style={s.restIndicator} onPress={onOpenRestModal}>
            <Text style={s.restIndicatorText}>{formatRestLabel(restTime)} rest</Text>
          </Pressable>
        )}
      </View>

      {isExpanded && (
        <View style={s.exerciseExpanded}>
          {exercise.instructions && (
            <>
              <Text style={s.expandedLabel}>How to perform</Text>
              <Text style={s.expandedText}>{exercise.instructions}</Text>
            </>
          )}
          {exercise.notes && (
            <>
              <Text style={[s.expandedLabel, { marginTop: 12 }]}>Coach notes</Text>
              <Text style={s.expandedText}>{exercise.notes}</Text>
            </>
          )}
          {!exercise.instructions && !exercise.notes && (
            <>
              <Text style={s.expandedText}>No instructions provided for this exercise.</Text>
              <Text style={s.noInstructionsTip}>
                Tip: Focus on controlled movement through full range of motion. If unsure about form, reduce the load and prioritize technique.
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

// ---------- Edit Exercise Row ----------

function Stepper({
  label,
  value,
  onDecrement,
  onIncrement,
  disabled,
}: {
  label: string;
  value: string | number;
  onDecrement: () => void;
  onIncrement: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={s.stepper}>
      <Text style={s.stepperLabel}>{label}</Text>
      <View style={s.stepperRow}>
        <Pressable
          style={[s.stepperBtn, disabled && s.stepperBtnDisabled]}
          onPress={onDecrement}
          disabled={disabled}
        >
          <Text style={[s.stepperBtnText, disabled && { color: colors.borderDark }]}>-</Text>
        </Pressable>
        <Text style={s.stepperValue}>{value}</Text>
        <Pressable
          style={[s.stepperBtn, disabled && s.stepperBtnDisabled]}
          onPress={onIncrement}
          disabled={disabled}
        >
          <Text style={[s.stepperBtnText, disabled && { color: colors.borderDark }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

function EditExerciseRow({
  exercise,
  exerciseKey,
  isSkipped,
  onToggleSkip,
  onAdjustSets,
  onAdjustReps,
  onMoveUp,
  onMoveDown,
  onSwap,
}: {
  exercise: ProgramExercise;
  exerciseKey: string;
  isSkipped: boolean;
  onToggleSkip: () => void;
  onAdjustSets: (delta: number) => void;
  onAdjustReps: (delta: number) => void;
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
  onSwap: () => void;
}) {
  const numericReps = isNumericReps(exercise.reps);

  return (
    <View style={[s.editRow, isSkipped && { opacity: 0.4 }]}>
      {/* Top row: skip toggle, name, swap */}
      <View style={s.editRowTop}>
        <Pressable style={[s.skipToggle, !isSkipped && s.skipToggleActive]} onPress={onToggleSkip}>
          {!isSkipped && <CheckIcon size={12} />}
        </Pressable>
        <Text
          style={[s.editRowName, isSkipped && { textDecorationLine: 'line-through', color: colors.ink3 }]}
          numberOfLines={1}
        >
          {exercise.name}
        </Text>
        <Pressable style={s.editIconBtn} onPress={onSwap} disabled={isSkipped}>
          <SwapIcon />
        </Pressable>
      </View>

      {/* Steppers + reorder (hidden when skipped) */}
      {!isSkipped && (
        <View style={s.editRowBottom}>
          <Stepper
            label="Sets"
            value={exercise.sets}
            onDecrement={() => onAdjustSets(-1)}
            onIncrement={() => onAdjustSets(1)}
          />
          <Stepper
            label="Reps"
            value={exercise.reps ?? '-'}
            onDecrement={() => onAdjustReps(-1)}
            onIncrement={() => onAdjustReps(1)}
            disabled={!numericReps}
          />
          <View style={s.reorderBtns}>
            <Pressable
              style={s.reorderBtn}
              onPress={onMoveUp ?? undefined}
              disabled={!onMoveUp}
            >
              <ArrowUpIcon disabled={!onMoveUp} />
            </Pressable>
            <Pressable
              style={s.reorderBtn}
              onPress={onMoveDown ?? undefined}
              disabled={!onMoveDown}
            >
              <ArrowDownIcon disabled={!onMoveDown} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

// ---------- Rest Timer Overlay ----------

function RestTimerOverlay({
  remaining,
  total,
  onDismiss,
}: {
  remaining: number;
  total: number;
  onDismiss: () => void;
}) {
  const progress = total > 0 ? (total - remaining) / total : 0;
  const circumference = 2 * Math.PI * 54;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <Modal transparent animationType="fade" visible>
      <View style={s.restOverlay}>
        <View style={s.restTimerCard}>
          <Text style={s.restTimerLabel}>Rest</Text>
          <View style={s.restTimerCircle}>
            <Svg width={128} height={128} viewBox="0 0 128 128">
              <Circle cx={64} cy={64} r={54} stroke={colors.surface2} strokeWidth={8} fill="none" />
              <Circle
                cx={64} cy={64} r={54}
                stroke={colors.apex}
                strokeWidth={8}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 64 64)"
              />
            </Svg>
            <Text style={s.restTimerValue}>{formatTime(remaining)}</Text>
          </View>
          <Pressable style={s.restDismissBtn} onPress={onDismiss}>
            <Text style={s.restDismissBtnText}>Skip</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Swap Exercise Modal ----------

function SwapExerciseModal({
  currentName,
  onConfirm,
  onCancel,
}: {
  currentName: string;
  onConfirm: (newName: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');

  return (
    <Modal transparent animationType="fade" visible>
      <View style={s.restOverlay}>
        <View style={s.swapCard}>
          <Text style={s.swapLabel}>Replace exercise</Text>
          <Text style={s.swapCurrentName}>{currentName}</Text>
          <TextInput
            style={s.swapInput}
            placeholder="New exercise name"
            placeholderTextColor={colors.ink3}
            value={text}
            onChangeText={setText}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => text.trim() && onConfirm(text.trim())}
          />
          <View style={s.swapBtnRow}>
            <Pressable style={s.swapCancelBtn} onPress={onCancel}>
              <Text style={s.swapCancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[s.swapConfirmBtn, !text.trim() && { opacity: 0.4 }]}
              onPress={() => text.trim() && onConfirm(text.trim())}
              disabled={!text.trim()}
            >
              <Text style={s.swapConfirmBtnText}>Swap</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Add Exercise Modal ----------

function AddExerciseModal({
  onConfirm,
  onCancel,
}: {
  onConfirm: (name: string, sets: number, reps: number) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);

  return (
    <Modal transparent animationType="fade" visible>
      <View style={s.restOverlay}>
        <View style={s.swapCard}>
          <Text style={s.swapLabel}>Add exercise</Text>
          <TextInput
            style={s.swapInput}
            placeholder="Exercise name"
            placeholderTextColor={colors.ink3}
            value={name}
            onChangeText={setName}
            autoFocus
          />
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 16 }}>
            <Stepper label="Sets" value={sets} onDecrement={() => setSets(Math.max(1, sets - 1))} onIncrement={() => setSets(sets + 1)} />
            <Stepper label="Reps" value={reps} onDecrement={() => setReps(Math.max(1, reps - 1))} onIncrement={() => setReps(reps + 1)} />
          </View>
          <View style={s.swapBtnRow}>
            <Pressable style={s.swapCancelBtn} onPress={onCancel}>
              <Text style={s.swapCancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[s.swapConfirmBtn, !name.trim() && { opacity: 0.4 }]}
              onPress={() => name.trim() && onConfirm(name.trim(), sets, reps)}
              disabled={!name.trim()}
            >
              <Text style={s.swapConfirmBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Add Exercise Button ----------

function AddExerciseButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={s.addExerciseBtn} onPress={onPress}>
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.apex} strokeWidth={2.5} strokeLinecap="round">
        <Line x1={12} y1={5} x2={12} y2={19} />
        <Line x1={5} y1={12} x2={19} y2={12} />
      </Svg>
      <Text style={s.addExerciseBtnText}>Add Exercise</Text>
    </Pressable>
  );
}

// ---------- Main Screen ----------

export default function SessionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    week: string;
    day: string;
    editMode: string;
    jumpPending: string;
  }>();
  const week = params.week ?? '1';
  const day = params.day ?? '1';

  // Test-day integration with CoachAnalysisContext. When this screen is a test
  // day, we launch the recorder with a workout context and wait for the
  // context's `session` to come back with a matching program_day.
  const {
    session: coachSession,
    coaching: coachCoaching,
    loading: coachLoading,
  } = useCoachAnalysis();

  const [dayData, setDayData] = useState<TrainingDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [completedSets, setCompletedSets] = useState<SetTracker>({});
  const [previousPerformance, setPreviousPerformance] = useState<PreviousPerformance>({});
  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restTimer, setRestTimer] = useState<{ active: boolean; remaining: number; total: number }>({
    active: false, remaining: 0, total: 0,
  });
  const [restOverrides, setRestOverrides] = useState<Record<string, number>>({});
  const [completing, setCompleting] = useState(false);
  const [showComplete, setShowComplete] = useState<{ duration: number; exerciseCount: number; setCount: number } | null>(null);

  // Edit mode state
  const [editMode, setEditMode] = useState(params.editMode === 'true');
  const [skippedExercises, setSkippedExercises] = useState<Set<string>>(new Set());
  const [modifications, setModifications] = useState<ExerciseModifications>({});
  const [blockOrders, setBlockOrders] = useState<BlockOrder>({});
  const [swapTarget, setSwapTarget] = useState<string | null>(null);
  const [swapTargetName, setSwapTargetName] = useState('');
  const [addedExercises, setAddedExercises] = useState<Record<string, ProgramExercise[]>>({});
  const [addTarget, setAddTarget] = useState<string | null>(null); // block key like 'block-0' or 'warmup'
  const [restModalKey, setRestModalKey] = useState<string | null>(null);

  // Snapshot for cancel
  const editSnapshot = useRef<{
    skipped: Set<string>;
    mods: ExerciseModifications;
    orders: BlockOrder;
    added: Record<string, ProgramExercise[]>;
  } | null>(null);

  const startTime = useRef(Date.now());

  // ── Test-day state ────────────────────────────────────────────────────
  // The jump result captured for this specific test day. Hydrated either from
  // a fresh analysis (via CoachAnalysisContext) or a historical completed log.
  const [testJumpResult, setTestJumpResult] = useState<JumpSession | null>(null);
  // Delta modal visibility — shown once after a fresh test-day analysis
  // returns applied program_deltas from the backend.
  const [showDeltaModal, setShowDeltaModal] = useState(false);
  // Latch so we only consume the coach context once per mounted session.
  const consumedCoachSessionIdRef = useRef<string | null>(null);

  const isTestDay = dayData?.day_type === 'test' && !!dayData?.test_jump;
  const testMeta: TestJumpMeta | undefined = dayData?.test_jump;
  const jumpReplacesWorkout = testMeta?.replace_workout === true;
  const jumpIsPending = params.jumpPending === '1' && !testJumpResult && coachLoading;

  // Launch the recorder with full workout context so the backend can persist
  // the linkage and apply program_deltas on return.
  const startTestJump = useCallback(async () => {
    if (!isTestDay || !testMeta) return;
    const programId = await getProgramId();
    if (!programId) return;
    router.push({
      pathname: '/record',
      params: {
        source: 'workout',
        program_id: programId,
        week: String(week),
        day,
        purpose: testMeta.purpose,
      },
    } as any);
  }, [isTestDay, testMeta, router, week, day]);

  // Load day data from cached program
  useEffect(() => {
    (async () => {
      try {
        const program = await getProgramData();
        if (program) {
          const d = program.exercises_json?.weeks?.[week]?.days?.[day];
          if (d) {
            setDayData(d);
            const tracker: SetTracker = {};
            const makeEmptySets = (n: number): SetData[] =>
              Array(n).fill(null).map(() => ({ weight: null, reps: null, completed: false }));
            d.warmup?.forEach((ex, ei) => {
              tracker[exKey('warmup', 0, ei)] = makeEmptySets(ex.sets || 1);
            });
            d.blocks?.forEach((block, bi) => {
              block.exercises.forEach((ex, ei) => {
                tracker[exKey('block', bi, ei)] = makeEmptySets(ex.sets || 1);
              });
            });
            setCompletedSets(tracker);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Load previous performance data for each exercise
  useEffect(() => {
    if (!dayData) return;
    const allExercises: { name: string; key: string }[] = [];
    dayData.warmup?.forEach((ex, ei) => {
      allExercises.push({ name: ex.name, key: exKey('warmup', 0, ei) });
    });
    dayData.blocks?.forEach((block, bi) => {
      block.exercises.forEach((ex, ei) => {
        allExercises.push({ name: ex.name, key: exKey('block', bi, ei) });
      });
    });
    const uniqueNames = [...new Set(allExercises.map(e => e.name))];

    const buildPrevPerf = (history: Record<string, { sets: { weight: number | null; reps: number | null; completed: boolean }[] }>) => {
      const prev: PreviousPerformance = {};
      for (const { name, key } of allExercises) {
        const h = history[name];
        if (h?.sets?.length) {
          prev[key] = h.sets
            .filter(sd => sd.completed)
            .map(sd => ({ weight: sd.weight, reps: sd.reps }));
        }
      }
      return prev;
    };

    // Try local cache first (offline-first)
    getExerciseHistory().then(local => {
      if (Object.keys(local).length > 0) {
        setPreviousPerformance(buildPrevPerf(local));
      }
    }).catch(() => {});

    // Then try API for fresher data
    fetchBatchHistory(uniqueNames).then(history => {
      setPreviousPerformance(buildPrevPerf(history));
    }).catch(() => {});
  }, [dayData]);

  // ── Test-day: hydrate historical jump result from workout_logs ────────
  // When reopening a previously-completed test day, look up the stored
  // workout log entry for this week+day, pull test_jump_session_id, and
  // fetch the full jump session via GET /sessions/{id}.
  useEffect(() => {
    if (!isTestDay) return;
    if (testJumpResult) return; // already hydrated (fresh or cached)
    let cancelled = false;
    (async () => {
      try {
        // Narrow shape of the workout log records we actually care about
        // here — storage.ts returns Record<string, unknown>[] so we narrow
        // locally instead of sprinkling `as any` through the closure.
        type LogLike = {
          week?: number | string;
          day?: string | number;
          test_jump_session_id?: string | null;
        };
        const logs = (await getWorkoutLogs()) as LogLike[];
        const match = logs.find((l) =>
          Number(l.week) === Number(week)
          && String(l.day) === String(day)
          && typeof l.test_jump_session_id === 'string'
          && l.test_jump_session_id.length > 0,
        );
        if (!match?.test_jump_session_id) return;
        const session = await getSession(match.test_jump_session_id);
        if (!cancelled && session) {
          setTestJumpResult(session);
        }
      } catch {
        // Best-effort hydration — silent failure is fine.
      }
    })();
    return () => { cancelled = true; };
  }, [isTestDay, week, day, testJumpResult]);

  // ── Test-day: pick up fresh analysis from CoachAnalysisContext ────────
  // When the recorder was launched from this screen, the user is bounced back
  // here with jumpPending=1. Watch the coach context for a completed session
  // whose program_day matches the current day, then hydrate testJumpResult.
  useEffect(() => {
    if (!isTestDay) return;
    if (!coachSession) return;
    if (coachLoading) return;
    if (coachSession.status !== 'complete') return;
    // Verify the session belongs to this specific test day
    if (coachSession.program_week != null && Number(coachSession.program_week) !== Number(week)) return;
    if (coachSession.program_day && String(coachSession.program_day) !== String(day)) return;
    if (consumedCoachSessionIdRef.current === coachSession.id) return;

    consumedCoachSessionIdRef.current = coachSession.id;
    setTestJumpResult(coachSession);

    // Show the "we adjusted your program" modal if deltas were applied
    const deltas = coachCoaching?.program_deltas;
    if (deltas && deltas.length > 0) {
      setShowDeltaModal(true);
    }
  }, [isTestDay, coachSession, coachCoaching, coachLoading, week, day]);

  // Elapsed timer (paused in edit mode)
  useEffect(() => {
    if (editMode) return;
    const id = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime.current) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [editMode]);

  // Rest timer countdown
  useEffect(() => {
    if (!restTimer.active || restTimer.remaining <= 0) return;
    const id = setInterval(() => {
      setRestTimer(prev => {
        const next = prev.remaining - 1;
        if (next <= 0) {
          Vibration.vibrate(500);
          return { ...prev, remaining: 0, active: false };
        }
        return { ...prev, remaining: next };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restTimer.active]);

  // ---------- Edit mode handlers ----------

  const enterEditMode = useCallback(() => {
    editSnapshot.current = {
      skipped: new Set(skippedExercises),
      mods: { ...modifications },
      orders: { ...blockOrders },
      added: { ...addedExercises },
    };
    setEditMode(true);
  }, [skippedExercises, modifications, blockOrders, addedExercises]);

  const cancelEdit = useCallback(() => {
    // If opened directly in edit mode from train screen, go back instead of entering session
    if (params.editMode === 'true') {
      router.back();
      return;
    }
    if (editSnapshot.current) {
      setSkippedExercises(editSnapshot.current.skipped);
      setModifications(editSnapshot.current.mods);
      setBlockOrders(editSnapshot.current.orders);
      setAddedExercises(editSnapshot.current.added);
    }
    setEditMode(false);
  }, [params.editMode, router]);

  const confirmEdit = useCallback(async () => {
    // If opened from train screen in edit mode, persist changes and go back
    if (params.editMode === 'true' && dayData) {
      const program = await getProgramData();
      if (program) {
        const weekDays = program.exercises_json?.weeks?.[week]?.days;
        if (weekDays?.[day]) {
          const updated = { ...weekDays[day] };

          // Apply modifications to warmup
          if (updated.warmup) {
            const warmupOrder = getOrderedIndices('warmup', updated.warmup.length, blockOrders);
            updated.warmup = [
              ...warmupOrder
                .filter(i => !skippedExercises.has(exKey('warmup', 0, i)))
                .map(i => {
                  const ex = updated.warmup![i];
                  const mod = modifications[exKey('warmup', 0, i)];
                  if (!mod) return ex;
                  const nameChanged = mod.name != null && mod.name !== ex.name;
                  return {
                    ...ex,
                    sets: mod.sets ?? ex.sets,
                    reps: mod.reps ?? ex.reps,
                    name: mod.name ?? ex.name,
                    ...(nameChanged ? { instructions: mod.instructions, notes: mod.notes } : {}),
                  };
                }),
              ...(addedExercises['warmup'] ?? []),
            ];
          }

          // Apply modifications to blocks
          if (updated.blocks) {
            updated.blocks = updated.blocks.map((block, bi) => {
              const blockKey = `block-${bi}`;
              const order = getOrderedIndices(blockKey, block.exercises.length, blockOrders);
              const exercises = [
                ...order
                  .filter(i => !skippedExercises.has(exKey('block', bi, i)))
                  .map(i => {
                    const ex = block.exercises[i];
                    const mod = modifications[exKey('block', bi, i)];
                    if (!mod) return ex;
                    const nameChanged = mod.name != null && mod.name !== ex.name;
                    return {
                      ...ex,
                      sets: mod.sets ?? ex.sets,
                      reps: mod.reps ?? ex.reps,
                      name: mod.name ?? ex.name,
                      ...(nameChanged ? { instructions: mod.instructions, notes: mod.notes } : {}),
                    };
                  }),
                ...(addedExercises[blockKey] ?? []),
              ];
              return { ...block, exercises };
            });
          }

          weekDays[day] = updated;
          await saveProgramData(program);
        }
      }
      router.back();
      return;
    }

    // In-session edit: sync completedSets with modifications
    setCompletedSets(prev => {
      const next = { ...prev };
      const emptySet = (): SetData => ({ weight: null, reps: null, completed: false });
      for (const key of skippedExercises) {
        delete next[key];
      }
      for (const [key, mod] of Object.entries(modifications)) {
        if (mod.sets != null && next[key]) {
          const current = next[key];
          if (mod.sets > current.length) {
            next[key] = [...current, ...Array(mod.sets - current.length).fill(null).map(emptySet)];
          } else if (mod.sets < current.length) {
            next[key] = current.slice(0, mod.sets);
          }
        }
        if (mod.name != null && next[key]) {
          next[key] = Array(next[key].length).fill(null).map(emptySet);
        }
      }
      // Init set trackers for added exercises
      for (const [, exercises] of Object.entries(addedExercises)) {
        for (const ex of exercises) {
          const addedKey = `added-${ex.id}`;
          if (!next[addedKey]) {
            next[addedKey] = Array(ex.sets || 1).fill(null).map(emptySet);
          }
        }
      }
      return next;
    });
    setEditMode(false);
  }, [skippedExercises, modifications, addedExercises, params.editMode, dayData, blockOrders, week, day, router]);

  const toggleSkip = useCallback((key: string) => {
    setSkippedExercises(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const adjustSets = useCallback((key: string, original: ProgramExercise, delta: number) => {
    setModifications(prev => {
      const current = prev[key]?.sets ?? original.sets;
      const newSets = Math.max(1, current + delta);
      return { ...prev, [key]: { ...prev[key], sets: newSets } };
    });
  }, []);

  const adjustReps = useCallback((key: string, original: ProgramExercise, delta: number) => {
    const currentReps = modifications[key]?.reps ?? original.reps;
    if (!isNumericReps(currentReps)) return;
    const numVal = typeof currentReps === 'number' ? currentReps : parseInt(String(currentReps), 10);
    const newReps = Math.max(1, numVal + delta);
    setModifications(prev => ({ ...prev, [key]: { ...prev[key], reps: newReps } }));
  }, [modifications]);

  const moveExercise = useCallback((blockKey: string, exercises: ProgramExercise[], fromVisualIdx: number, direction: 'up' | 'down') => {
    setBlockOrders(prev => {
      const order = prev[blockKey] ?? Array.from({ length: exercises.length }, (_, i) => i);
      const toIdx = direction === 'up' ? fromVisualIdx - 1 : fromVisualIdx + 1;
      if (toIdx < 0 || toIdx >= order.length) return prev;
      const newOrder = [...order];
      [newOrder[fromVisualIdx], newOrder[toIdx]] = [newOrder[toIdx], newOrder[fromVisualIdx]];
      return { ...prev, [blockKey]: newOrder };
    });
  }, []);

  const confirmSwap = useCallback((newName: string) => {
    if (!swapTarget) return;
    const targetKey = swapTarget;
    // Set the name immediately, clear old instructions
    setModifications(prev => ({
      ...prev,
      [targetKey]: { ...prev[targetKey], name: newName, instructions: undefined, notes: undefined },
    }));
    setSwapTarget(null);
    setSwapTargetName('');
    // Fetch new instructions in the background
    fetchExerciseInfo(newName)
      .then(({ instructions, notes }) => {
        setModifications(prev => ({
          ...prev,
          [targetKey]: { ...prev[targetKey], instructions, notes },
        }));
      })
      .catch(() => {
        // Silently fail — user just won't see generated instructions
      });
  }, [swapTarget]);

  const confirmAdd = useCallback((name: string, sets: number, reps: number) => {
    if (!addTarget) return;
    const exercise: ProgramExercise = {
      id: `added-${Date.now()}`,
      name,
      sets,
      reps,
    };
    setAddedExercises(prev => ({
      ...prev,
      [addTarget]: [...(prev[addTarget] ?? []), exercise],
    }));
    setAddTarget(null);
    // Fetch instructions in background
    fetchExerciseInfo(name)
      .then(({ instructions, notes }) => {
        setAddedExercises(prev => {
          const list = prev[addTarget!] ?? [];
          return {
            ...prev,
            [addTarget!]: list.map(ex => ex.id === exercise.id ? { ...ex, instructions, notes } : ex),
          };
        });
      })
      .catch(() => {});
  }, [addTarget]);

  // ---------- Session mode handlers ----------

  const toggleSet = useCallback((key: string, setIdx: number) => {
    setCompletedSets(prev => {
      const sets = [...(prev[key] ?? [])].map(sd => ({ ...sd }));
      if (!sets[setIdx]) return prev;
      sets[setIdx].completed = !sets[setIdx].completed;
      // Auto-fill weight/reps if completing and fields are empty
      if (sets[setIdx].completed) {
        if (sets[setIdx].weight == null) {
          const prevSet = sets[setIdx - 1];
          const prevPerf = previousPerformance[key]?.[setIdx];
          sets[setIdx].weight = prevSet?.weight ?? prevPerf?.weight ?? null;
        }
        if (sets[setIdx].reps == null) {
          const prevSet = sets[setIdx - 1];
          const prevPerf = previousPerformance[key]?.[setIdx];
          sets[setIdx].reps = prevSet?.reps ?? prevPerf?.reps ?? null;
        }
      }
      return { ...prev, [key]: sets };
    });
  }, [previousPerformance]);

  const updateSetWeight = useCallback((key: string, setIdx: number, weight: number | null) => {
    setCompletedSets(prev => {
      const sets = [...(prev[key] ?? [])].map(sd => ({ ...sd }));
      if (!sets[setIdx]) return prev;
      sets[setIdx].weight = weight;
      return { ...prev, [key]: sets };
    });
  }, []);

  const updateSetReps = useCallback((key: string, setIdx: number, reps: number | null) => {
    setCompletedSets(prev => {
      const sets = [...(prev[key] ?? [])].map(sd => ({ ...sd }));
      if (!sets[setIdx]) return prev;
      sets[setIdx].reps = reps;
      return { ...prev, [key]: sets };
    });
  }, []);

  const addSet = useCallback((key: string) => {
    setCompletedSets(prev => {
      const sets = [...(prev[key] ?? [])];
      sets.push({ weight: null, reps: null, completed: false });
      return { ...prev, [key]: sets };
    });
  }, []);

  const removeSet = useCallback((key: string, setIdx: number) => {
    setCompletedSets(prev => {
      const sets = [...(prev[key] ?? [])];
      if (sets.length <= 1) return prev;
      sets.splice(setIdx, 1);
      return { ...prev, [key]: sets };
    });
  }, []);

  const toggleExpand = useCallback((key: string) => {
    setExpandedExercise(prev => prev === key ? null : key);
  }, []);

  const startRest = useCallback((seconds: number) => {
    setRestTimer({ active: true, remaining: seconds, total: seconds });
  }, []);

  const setRestForExercise = useCallback((key: string, seconds: number) => {
    setRestOverrides(prev => ({ ...prev, [key]: seconds }));
  }, []);

  // ---------- Derived data ----------

  // Build effective exercise lists respecting modifications and order
  const effectiveWarmup = useMemo(() => {
    if (!dayData?.warmup) return [];
    const order = getOrderedIndices('warmup', dayData.warmup.length, blockOrders);
    const original = order.map(origIdx => {
      const key = exKey('warmup', 0, origIdx);
      return { exercise: getEffectiveExercise(key, dayData.warmup[origIdx], modifications), key, origIdx };
    });
    // Append added exercises
    const added = (addedExercises['warmup'] ?? []).map((ex, i) => ({
      exercise: ex,
      key: `added-warmup-${i}`,
      origIdx: -1,
    }));
    return [...original, ...added];
  }, [dayData, modifications, blockOrders, addedExercises]);

  const effectiveBlocks = useMemo(() => {
    if (!dayData?.blocks) return [];
    return dayData.blocks.map((block, bi) => {
      const blockKey = `block-${bi}`;
      const order = getOrderedIndices(blockKey, block.exercises.length, blockOrders);
      const original = order.map(origIdx => {
        const key = exKey('block', bi, origIdx);
        return { exercise: getEffectiveExercise(key, block.exercises[origIdx], modifications), key, origIdx };
      });
      // Append added exercises
      const added = (addedExercises[blockKey] ?? []).map((ex, i) => ({
        exercise: ex,
        key: `added-${blockKey}-${i}`,
        origIdx: -1,
      }));
      return { ...block, exercises: [...original, ...added], blockIdx: bi };
    });
  }, [dayData, modifications, blockOrders, addedExercises]);

  // Estimated time (recalculates with modifications)
  const estimatedMinutes = useMemo(() => {
    const warmup = effectiveWarmup
      .filter(({ key }) => !skippedExercises.has(key))
      .map(({ exercise }) => exercise);
    const blocks = effectiveBlocks.map(block => ({
      exercises: block.exercises
        .filter(({ key }) => !skippedExercises.has(key))
        .map(({ exercise }) => exercise),
    }));
    return estimateDayDuration(warmup, blocks as TrainingBlock[]);
  }, [effectiveWarmup, effectiveBlocks, skippedExercises]);

  const remainingMinutes = Math.max(0, estimatedMinutes - Math.floor(elapsedSeconds / 60));

  // Progress counting (excluding skipped)
  const activeKeys = useMemo(() => {
    const keys: string[] = [];
    for (const { key } of effectiveWarmup) {
      if (!skippedExercises.has(key)) keys.push(key);
    }
    for (const block of effectiveBlocks) {
      for (const { key } of block.exercises) {
        if (!skippedExercises.has(key)) keys.push(key);
      }
    }
    return keys;
  }, [effectiveWarmup, effectiveBlocks, skippedExercises]);

  const totalSets = activeKeys.reduce((acc, key) => acc + (completedSets[key]?.length ?? 0), 0);
  const doneSets = activeKeys.reduce((acc, key) => acc + (completedSets[key]?.filter(sd => sd.completed).length ?? 0), 0);
  const completedExerciseCount = activeKeys.filter(key => {
    const sets = completedSets[key];
    return sets && sets.length > 0 && sets.every(sd => sd.completed);
  }).length;

  // Top muscle groups for header subtitle
  const focusMuscles = useMemo(() => {
    const counts = new Map<string, number>();
    dayData?.warmup?.forEach(ex => ex.muscle_groups?.forEach(mg => counts.set(mg, (counts.get(mg) ?? 0) + 1)));
    dayData?.blocks?.forEach(b => b.exercises.forEach(ex => ex.muscle_groups?.forEach(mg => counts.set(mg, (counts.get(mg) ?? 0) + 1))));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]);
  }, [dayData]);

  // First exercise with incomplete sets (active highlight)
  const currentExerciseKey = useMemo(() => {
    return activeKeys.find(key => {
      const sets = completedSets[key];
      return sets && sets.some(sd => !sd.completed);
    }) ?? null;
  }, [activeKeys, completedSets]);

  // ---------- Complete handler ----------

  const handleComplete = async () => {
    setCompleting(true);
    try {
      const programId = await getProgramId();
      const durationMin = Math.round(elapsedSeconds / 60);

      const exercisesCompleted: { id: string; name: string; sets_done: number; sets_total: number; sets: { weight: number | null; reps: number | null; completed: boolean }[] }[] = [];

      for (const { exercise, key } of effectiveWarmup) {
        if (skippedExercises.has(key)) continue;
        const sets = completedSets[key] ?? [];
        exercisesCompleted.push({
          id: exercise.id ?? `warmup-${key}`,
          name: exercise.name,
          sets_done: sets.filter(sd => sd.completed).length,
          sets_total: sets.length,
          sets: sets.map(sd => ({ weight: sd.weight, reps: sd.reps, completed: sd.completed })),
        });
      }

      for (const block of effectiveBlocks) {
        for (const { exercise, key } of block.exercises) {
          if (skippedExercises.has(key)) continue;
          const sets = completedSets[key] ?? [];
          exercisesCompleted.push({
            id: exercise.id,
            name: exercise.name,
            sets_done: sets.filter(sd => sd.completed).length,
            sets_total: sets.length,
            sets: sets.map(sd => ({ weight: sd.weight, reps: sd.reps, completed: sd.completed })),
          });
        }
      }

      // Build the log payload; test_jump_session_id is a real top-level column
      // on workout_logs now (added alongside the test-day integration), so we
      // stamp it directly when this is a test day with a captured jump.
      const logPayload: Parameters<typeof logWorkout>[0] & { week: number; day: string } = {
        program_id: programId ?? undefined,
        week: Number(week),
        day,
        date: new Date().toISOString().split('T')[0],
        exercises_completed: exercisesCompleted,
        duration_min: durationMin,
      };
      if (isTestDay && testJumpResult?.id) {
        logPayload.test_jump_session_id = testJumpResult.id;
      }
      let synced = false;
      try {
        await logWorkout(logPayload);
        synced = true;
      } catch {
        // Backend may be unavailable — will be synced on next dashboard load
      }
      await saveWorkoutLog(logPayload, synced);
      recordSessionCompleted().catch(() => {});

      // Update local exercise history cache for future sessions
      const historyUpdate: Record<string, { date: string; sets: { weight: number | null; reps: number | null; completed: boolean }[] }> = {};
      for (const ex of exercisesCompleted) {
        historyUpdate[ex.name] = {
          date: logPayload.date,
          sets: ex.sets,
        };
      }
      await saveExerciseHistory(historyUpdate);
    } finally {
      setCompleting(false);
      setShowComplete({
        duration: Math.round(elapsedSeconds / 60),
        exerciseCount: completedExerciseCount,
        setCount: doneSets,
      });
      setTimeout(() => { maybeRequestReview('workout-streak-3'); }, 3000);
    }
  };

  // ---------- Render ----------

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.apex} />
        </View>
      </SafeAreaView>
    );
  }

  if (!dayData) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.errorText}>Could not load workout data.</Text>
          <Pressable style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backBtnText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (showComplete) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={s.completeScreen}>
          <View style={s.completeIconWrap}>
            <Svg width={48} height={48} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <Polyline points="20 6 9 17 4 12" />
            </Svg>
          </View>
          <Text style={s.completeTitle}>Workout Complete</Text>
          <Text style={s.completeSubtitle}>Great work pushing through today.</Text>

          <View style={s.completeStats}>
            <View style={s.completeStat}>
              <Text style={s.completeStatValue}>{showComplete.duration}</Text>
              <Text style={s.completeStatLabel}>min</Text>
            </View>
            <View style={s.completeStatDivider} />
            <View style={s.completeStat}>
              <Text style={s.completeStatValue}>{showComplete.exerciseCount}</Text>
              <Text style={s.completeStatLabel}>exercises</Text>
            </View>
            <View style={s.completeStatDivider} />
            <View style={s.completeStat}>
              <Text style={s.completeStatValue}>{showComplete.setCount}</Text>
              <Text style={s.completeStatLabel}>sets</Text>
            </View>
          </View>

          <Pressable
            style={s.completeDoneBtn}
            onPress={() => router.replace('/(tabs)/')}
          >
            <Text style={s.completeDoneBtnText}>Done</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        {editMode ? (
          <View style={s.headerTopRow}>
            <Pressable onPress={cancelEdit} hitSlop={12}>
              <Text style={s.headerCancelText}>Cancel</Text>
            </Pressable>
            <Text style={[s.headerTitle, { textAlign: 'center' }]} numberOfLines={1}>Customize</Text>
            <Pressable onPress={confirmEdit} hitSlop={12}>
              <Text style={s.headerDoneText}>Done</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={s.headerTopRow}>
              <Pressable onPress={() => router.back()} hitSlop={12}>
                <CloseIcon />
              </Pressable>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable onPress={enterEditMode} hitSlop={12}>
                  <EditIcon />
                </Pressable>
                <View style={s.headerTimerPill}>
                  <Text style={s.headerTimer}>{formatTime(elapsedSeconds)}</Text>
                </View>
              </View>
            </View>
            <Text style={s.headerDayName} numberOfLines={1}>{dayData.name}</Text>
            {focusMuscles.length > 0 && (
              <Text style={s.headerSubtitle}>{focusMuscles.join(' · ')}</Text>
            )}
          </>
        )}
      </View>

      {/* Progress bar + estimated time (hidden while customizing) */}
      {!editMode && (
        <View style={s.progressWrap}>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: totalSets > 0 ? `${(doneSets / totalSets) * 100}%` : '0%' }]} />
          </View>
          <View style={s.progressRow}>
            <Text style={s.progressLabel}>{totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0}% — {completedExerciseCount}/{activeKeys.length} exercises</Text>
            <Text style={s.progressLabel}>~{remainingMinutes} min left</Text>
          </View>
        </View>
      )}

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
        {/* Test-day hero — either a call-to-action to record the jump or a
            completed card showing the result. For replace_workout=true this is
            the entire day; for replace_workout=false it sits above the
            regular warmup/blocks list. */}
        {isTestDay && testMeta && !editMode && (
          <View style={s.testHeroCard}>
            <View style={s.testHeroBadgeRow}>
              <View style={s.testHeroBadge}>
                <Text style={s.testHeroBadgeText}>
                  {testMeta.purpose === 'baseline' ? 'BASELINE TEST'
                    : testMeta.purpose === 'final' ? 'FINAL TEST'
                    : testMeta.purpose === 'mid_check' ? 'MID-PROGRAM CHECK'
                    : 'JUMP TEST'}
                </Text>
              </View>
            </View>
            <Text style={s.testHeroTitle}>
              {testJumpResult ? 'Test Complete' : jumpIsPending ? 'Analyzing jump…' : 'Record Test Jump'}
            </Text>
            {testMeta.notes && !testJumpResult && (
              <Text style={s.testHeroNotes}>{testMeta.notes}</Text>
            )}

            {testJumpResult?.measurements && (
              <View style={s.testResultRow}>
                <View style={s.testResultStat}>
                  <Text style={s.testResultValue}>
                    {testJumpResult.measurements.vertical_inches != null
                      ? `${testJumpResult.measurements.vertical_inches.toFixed(1)}"`
                      : '—'}
                  </Text>
                  <Text style={s.testResultLabel}>Vertical</Text>
                </View>
                <View style={s.testResultDivider} />
                <View style={s.testResultStat}>
                  <Text style={s.testResultValue}>
                    {testJumpResult.coaching?.form_grade ?? '—'}
                  </Text>
                  <Text style={s.testResultLabel}>Form</Text>
                </View>
              </View>
            )}

            {!testJumpResult && !jumpIsPending && (
              <Pressable style={s.testHeroCta} onPress={startTestJump}>
                <Text style={s.testHeroCtaText}>
                  {jumpReplacesWorkout ? 'Record Test Jump' : 'Start with Test Jump'}
                </Text>
              </Pressable>
            )}
            {jumpIsPending && (
              <View style={s.testHeroPending}>
                <ActivityIndicator color={colors.apex} />
                <Text style={s.testHeroPendingText}>Hang tight — coaching analysis in progress.</Text>
              </View>
            )}
          </View>
        )}

        {/* Warmup */}
        {effectiveWarmup.length > 0 && !(isTestDay && jumpReplacesWorkout) && (
          <>
            <Text style={s.sectionLabel}>Warm-Up</Text>
            {effectiveWarmup.map(({ exercise, key, origIdx }, visualIdx) =>
              editMode ? (
                <EditExerciseRow
                  key={key}
                  exercise={exercise}
                  exerciseKey={key}
                  isSkipped={skippedExercises.has(key)}
                  onToggleSkip={() => origIdx >= 0 ? toggleSkip(key) : undefined}
                  onAdjustSets={(d) => origIdx >= 0 ? adjustSets(key, dayData.warmup[origIdx], d) : undefined}
                  onAdjustReps={(d) => origIdx >= 0 ? adjustReps(key, dayData.warmup[origIdx], d) : undefined}
                  onMoveUp={visualIdx > 0 && origIdx >= 0 ? () => moveExercise('warmup', dayData.warmup, visualIdx, 'up') : null}
                  onMoveDown={visualIdx < effectiveWarmup.length - 1 && origIdx >= 0 ? () => moveExercise('warmup', dayData.warmup, visualIdx, 'down') : null}
                  onSwap={() => { setSwapTarget(key); setSwapTargetName(exercise.name); }}
                />
              ) : (
                <ExerciseCard
                  key={key}
                  exercise={exercise}
                  exerciseKey={key}
                  completedSets={completedSets}
                  previousPerformance={previousPerformance}
                  onToggleSet={toggleSet}
                  onUpdateWeight={updateSetWeight}
                  onUpdateReps={updateSetReps}
                  onAddSet={addSet}
                  onRemoveSet={removeSet}
                  isExpanded={expandedExercise === key}
                  onToggleExpand={() => toggleExpand(key)}
                  restTime={restOverrides[key] ?? exercise.rest_s ?? 0}
                  onOpenRestModal={() => setRestModalKey(key)}
                  isSkipped={skippedExercises.has(key)}
                  isActive={key === currentExerciseKey}
                />
              )
            )}
            {editMode && <AddExerciseButton onPress={() => setAddTarget('warmup')} />}
          </>
        )}

        {/* Training blocks — hidden for jump-only test days */}
        {!(isTestDay && jumpReplacesWorkout) && effectiveBlocks.map((block) => (
          <View key={block.blockIdx}>
            <Text style={s.sectionLabel}>{block.name}</Text>
            {block.exercises.map(({ exercise, key, origIdx }, visualIdx) =>
              editMode ? (
                <EditExerciseRow
                  key={key}
                  exercise={exercise}
                  exerciseKey={key}
                  isSkipped={skippedExercises.has(key)}
                  onToggleSkip={() => origIdx >= 0 ? toggleSkip(key) : undefined}
                  onAdjustSets={(d) => origIdx >= 0 ? adjustSets(key, dayData.blocks[block.blockIdx].exercises[origIdx], d) : undefined}
                  onAdjustReps={(d) => origIdx >= 0 ? adjustReps(key, dayData.blocks[block.blockIdx].exercises[origIdx], d) : undefined}
                  onMoveUp={visualIdx > 0 && origIdx >= 0 ? () => moveExercise(`block-${block.blockIdx}`, dayData.blocks[block.blockIdx].exercises, visualIdx, 'up') : null}
                  onMoveDown={visualIdx < block.exercises.length - 1 && origIdx >= 0 ? () => moveExercise(`block-${block.blockIdx}`, dayData.blocks[block.blockIdx].exercises, visualIdx, 'down') : null}
                  onSwap={() => { setSwapTarget(key); setSwapTargetName(exercise.name); }}
                />
              ) : (
                <ExerciseCard
                  key={key}
                  exercise={exercise}
                  exerciseKey={key}
                  completedSets={completedSets}
                  previousPerformance={previousPerformance}
                  onToggleSet={toggleSet}
                  onUpdateWeight={updateSetWeight}
                  onUpdateReps={updateSetReps}
                  onAddSet={addSet}
                  onRemoveSet={removeSet}
                  isExpanded={expandedExercise === key}
                  onToggleExpand={() => toggleExpand(key)}
                  restTime={restOverrides[key] ?? exercise.rest_s ?? 0}
                  onOpenRestModal={() => setRestModalKey(key)}
                  isSkipped={skippedExercises.has(key)}
                  isActive={key === currentExerciseKey}
                />
              )
            )}
            {editMode && <AddExerciseButton onPress={() => setAddTarget(`block-${block.blockIdx}`)} />}
          </View>
        ))}
      </ScrollView>

      {/* Bottom CTA */}
      {!editMode && (() => {
        // Test-day specific disable: jump-only days become completable as soon
        // as the test jump result is in; augment days still require at least
        // one set done OR the jump done.
        const jumpOnly = isTestDay && jumpReplacesWorkout;
        const hasJump = !!testJumpResult;
        const disabled = jumpOnly
          ? (!hasJump || completing)
          : (doneSets === 0 && !(isTestDay && hasJump)) || completing;
        return (
          <View style={[s.stickyCta, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={s.ctaStatsRow}>
              <Text style={s.ctaStat}>{formatTime(elapsedSeconds)}</Text>
              <Text style={s.ctaStatDivider}>|</Text>
              <Text style={s.ctaStat}>
                {jumpOnly
                  ? (hasJump ? 'Jump recorded' : 'Jump pending')
                  : `${doneSets}/${totalSets} sets`}
              </Text>
            </View>
            <Pressable
              style={[s.completeBtn, disabled && s.completeBtnDisabled]}
              disabled={disabled}
              onPress={handleComplete}
            >
              {completing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={s.completeBtnText}>
                  {jumpOnly ? 'Complete Test Day' : isTestDay ? 'Complete Workout' : 'Complete Workout'}
                </Text>
              )}
            </Pressable>
          </View>
        );
      })()}

      {/* Overlays */}
      {restModalKey != null && (() => {
        const allEx = [...(effectiveWarmup ?? []), ...(effectiveBlocks ?? []).flatMap(b => b.exercises)];
        const found = allEx.find(e => e.key === restModalKey);
        const currentRest = restOverrides[restModalKey] ?? found?.exercise.rest_s ?? 60;
        return (
          <RestTimeModal
            restTime={currentRest}
            onSelect={(sec) => setRestForExercise(restModalKey, sec)}
            onStart={(sec) => { startRest(sec); setRestModalKey(null); }}
            onDismiss={() => setRestModalKey(null)}
          />
        );
      })()}

      {restTimer.active && !editMode && (
        <RestTimerOverlay
          remaining={restTimer.remaining}
          total={restTimer.total}
          onDismiss={() => setRestTimer({ active: false, remaining: 0, total: 0 })}
        />
      )}

      {swapTarget && (
        <SwapExerciseModal
          currentName={swapTargetName}
          onConfirm={confirmSwap}
          onCancel={() => { setSwapTarget(null); setSwapTargetName(''); }}
        />
      )}

      {addTarget != null && (
        <AddExerciseModal
          onConfirm={confirmAdd}
          onCancel={() => setAddTarget(null)}
        />
      )}

      {/* Program-delta modal: shown once after a fresh test-day analysis
          returns applied deltas from the backend. */}
      {showDeltaModal && coachCoaching?.program_deltas && coachCoaching.program_deltas.length > 0 && (
        <Modal transparent animationType="fade" visible>
          <View style={s.restOverlay}>
            <View style={s.deltaCard}>
              <Text style={s.deltaLabel}>Program Updated</Text>
              <Text style={s.deltaTitle}>Based on your test, we adjusted your plan</Text>
              <ScrollView style={s.deltaList}>
                {coachCoaching.program_deltas.map((d, i) => (
                  <View key={i} style={s.deltaItem}>
                    <Text style={s.deltaAction}>{d.action.toUpperCase()} · {d.exercise_id}</Text>
                    {d.rationale && <Text style={s.deltaRationale}>{d.rationale}</Text>}
                    {(d.new_sets != null || d.new_reps != null) && (
                      <Text style={s.deltaNewValue}>
                        {d.new_sets != null ? `Sets: ${d.new_sets}` : ''}
                        {d.new_sets != null && d.new_reps != null ? ' · ' : ''}
                        {d.new_reps != null ? `Reps: ${d.new_reps}` : ''}
                      </Text>
                    )}
                  </View>
                ))}
              </ScrollView>
              <Pressable style={s.deltaDoneBtn} onPress={() => setShowDeltaModal(false)}>
                <Text style={s.deltaDoneBtnText}>Got it</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

// ---------- Styles ----------

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  errorText: { fontFamily: fonts.body, fontSize: 16, color: colors.ink3, textAlign: 'center', marginBottom: 20 },
  backBtn: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: 24 },
  backBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },

  // Header (two-row layout)
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerTitle: { flex: 1, fontFamily: fonts.display700, fontSize: 18, color: colors.ink },
  headerDayName: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  headerSubtitle: { fontFamily: fonts.dataMedium, fontSize: 13, letterSpacing: 2, color: colors.ink3, textTransform: 'uppercase', marginTop: 2 },
  headerTimerPill: { backgroundColor: colors.apexLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.sm },
  headerTimer: { fontFamily: fonts.data, fontSize: 14, letterSpacing: 2, color: colors.apex },
  headerCancelText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink3 },
  headerDoneText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.apex },

  // Progress
  progressWrap: { paddingHorizontal: 20, marginBottom: 8 },
  progressTrack: { height: 8, backgroundColor: colors.surface2, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.gain, borderRadius: 4 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  progressLabel: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3 },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 12 },

  // Section
  sectionLabel: { fontFamily: fonts.data, fontSize: 13, letterSpacing: 3, textTransform: 'uppercase', color: colors.ink3, marginBottom: 10, marginTop: 20 },

  // Exercise card (session mode)
  exerciseCard: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, marginBottom: 12, overflow: 'hidden' },
  exerciseCardDone: { borderColor: colors.gain, backgroundColor: colors.gainLight },
  exerciseCardActive: { borderLeftWidth: 3, borderLeftColor: colors.apex },
  exerciseCardHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6 },
  exerciseNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  exerciseDoneIcon: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.gain, alignItems: 'center', justifyContent: 'center' },
  exerciseName: { fontFamily: fonts.display700, fontSize: 16, color: colors.ink },
  exerciseNameDone: { color: colors.ink3, textDecorationLine: 'line-through' },
  exerciseMeta: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 2, color: colors.ink3 },
  exerciseMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  loadPill: { backgroundColor: colors.apexLight, borderRadius: radii.full, paddingHorizontal: 8, paddingVertical: 2 },
  loadPillText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 1, color: colors.apex },

  // Info button (replaces chevron)
  infoBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.signalLight, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  infoBtnExpanded: { backgroundColor: colors.signal },

  // Muscle tags
  muscleTagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
  muscleTag: { backgroundColor: colors.surface2, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2 },
  muscleTagText: { fontFamily: fonts.dataMedium, fontSize: 10, letterSpacing: 1, color: colors.ink3, textTransform: 'lowercase' },

  // Set rows
  exerciseCardBody: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  setRowsContainer: { gap: 0 },
  setRowHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  setRowHeaderText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' as const, color: colors.ink3, textAlign: 'center' as const },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderRadius: 8 },
  setRowDone: { backgroundColor: colors.gainLight, borderLeftWidth: 3, borderLeftColor: colors.gain },
  setRowNum: { width: 30, fontFamily: fonts.data, fontSize: 13, color: colors.ink3, textAlign: 'center' as const },
  setRowPrev: { flex: 1, fontFamily: fonts.data, fontSize: 12, color: colors.ink3 },
  setRowTextDone: { color: colors.gain },
  setRowInput: { backgroundColor: colors.surface2, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 8, fontFamily: fonts.data, fontSize: 14, color: colors.ink, textAlign: 'center' as const },
  setRowInputDone: { backgroundColor: colors.gainLight, color: colors.gain },
  removeSetBtn: { width: 20, height: 20, borderRadius: 10, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.surface2 },
  addSetBtn: { alignSelf: 'center' as const, paddingVertical: 6, paddingHorizontal: 16, marginTop: 4 },
  addSetBtnText: { fontFamily: fonts.dataSemiBold, fontSize: 11, letterSpacing: 1, color: colors.apex },
  setCheckbox: { width: 32, height: 32, borderRadius: 8, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  setCheckboxDone: { backgroundColor: colors.apex, borderColor: colors.apex },
  setCheckboxLabel: { fontFamily: fonts.data, fontSize: 12, color: colors.ink3 },

  // Rest indicator (inline on exercise card)
  restIndicator: { alignSelf: 'center', backgroundColor: colors.surface2, borderRadius: 20, paddingVertical: 5, paddingHorizontal: 14, marginBottom: 4 },
  restIndicatorText: { fontFamily: fonts.dataMedium, fontSize: 11, letterSpacing: 1.5, color: colors.ink3, textTransform: 'uppercase' },

  // Rest time modal (bottom sheet)
  restModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  restModal: { backgroundColor: colors.surface, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, paddingHorizontal: 24, paddingBottom: 40, paddingTop: 12, alignItems: 'center' },
  restModalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 20 },
  restModalLabel: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 20 },
  restModalGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, width: '100%', marginBottom: 24 },
  restModalPill: { width: '30%', backgroundColor: colors.surface2, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center' },
  restModalPillActive: { backgroundColor: colors.apex },
  restModalPillText: { fontFamily: fonts.displaySemiBold, fontSize: 18, color: colors.ink },
  restModalPillTextActive: { color: colors.white },
  restModalStartBtn: { width: '100%', backgroundColor: colors.apex, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center' },
  restModalStartBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.white, letterSpacing: 1, textTransform: 'uppercase' },

  // Expanded section
  exerciseExpanded: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 14, marginTop: 6, backgroundColor: colors.signalLight, borderTopWidth: 1, borderTopColor: colors.border },
  expandedLabel: { fontFamily: fonts.dataSemiBold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: colors.signal, marginBottom: 6 },
  expandedText: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 22 },
  noInstructionsTip: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.signal, lineHeight: 20, marginTop: 8, fontStyle: 'italic' },

  // Edit exercise row
  editRow: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.lg, marginBottom: 10, padding: 14 },
  editRowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  editRowName: { flex: 1, fontFamily: fonts.displaySemiBold, fontSize: 15, color: colors.ink },
  editRowBottom: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 12 },
  editIconBtn: { padding: 4 },

  // Skip toggle
  skipToggle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  skipToggleActive: { backgroundColor: colors.apex, borderColor: colors.apex },

  // Stepper
  stepper: { alignItems: 'center' },
  stepperLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginBottom: 4 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  stepperBtnDisabled: { borderColor: colors.surface2 },
  stepperBtnText: { fontFamily: fonts.display700, fontSize: 14, color: colors.ink },
  stepperValue: { fontFamily: fonts.data, fontSize: 16, letterSpacing: 1, color: colors.ink, minWidth: 28, textAlign: 'center' },

  // Reorder
  reorderBtns: { marginLeft: 'auto', flexDirection: 'row', gap: 4 },
  reorderBtn: { padding: 4 },

  // Rest timer overlay
  restOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  restTimerCard: { backgroundColor: colors.surface, borderRadius: radii.xl, padding: 32, alignItems: 'center', width: 240 },
  restTimerLabel: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 16 },
  restTimerCircle: { alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  restTimerValue: { position: 'absolute', fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  restDismissBtn: { backgroundColor: colors.surface2, borderRadius: radii.md, paddingVertical: 10, paddingHorizontal: 32 },
  restDismissBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },

  // Swap modal
  swapCard: { backgroundColor: colors.surface, borderRadius: radii.xl, padding: 24, width: 300, alignItems: 'center' },
  swapLabel: { fontFamily: fonts.data, fontSize: 12, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 8 },
  swapCurrentName: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: colors.ink, marginBottom: 16 },
  swapInput: { width: '100%', backgroundColor: colors.surface2, borderRadius: radii.sm, paddingVertical: 10, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 14, color: colors.ink, marginBottom: 16 },
  swapBtnRow: { flexDirection: 'row', gap: 12, width: '100%' },
  swapCancelBtn: { flex: 1, backgroundColor: colors.surface2, borderRadius: radii.md, paddingVertical: 10, alignItems: 'center' },
  swapCancelBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: colors.ink },
  swapConfirmBtn: { flex: 1, backgroundColor: colors.apex, borderRadius: radii.md, paddingVertical: 10, alignItems: 'center' },
  swapConfirmBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#fff' },

  // Sticky CTA (in flow, not absolute)
  stickyCta: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 8 },
  ctaStatsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginBottom: 8 },
  ctaStat: { fontFamily: fonts.data, fontSize: 13, letterSpacing: 2, color: colors.ink3, textTransform: 'uppercase' },
  ctaStatDivider: { color: colors.border, fontSize: 13 },
  completeBtn: { backgroundColor: colors.gain, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  completeBtnDisabled: { backgroundColor: colors.borderDark, opacity: 0.6 },
  completeBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: '#fff' },

  // Complete screen
  completeScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  completeIconWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.gain, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  completeTitle: { fontFamily: fonts.display700, fontSize: 28, color: colors.ink, marginBottom: 8, letterSpacing: -0.5 },
  completeSubtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.ink3, textAlign: 'center', marginBottom: 32 },
  completeStats: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingVertical: 20, paddingHorizontal: 24, gap: 20, marginBottom: 40 },
  completeStat: { alignItems: 'center', flex: 1 },
  completeStatValue: { fontFamily: fonts.display700, fontSize: 28, color: colors.ink, letterSpacing: -0.5 },
  completeStatLabel: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },
  completeStatDivider: { width: 1, height: 32, backgroundColor: colors.border },
  completeDoneBtn: { backgroundColor: colors.apex, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 64, alignItems: 'center' },
  completeDoneBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 16, color: '#fff' },

  // Add exercise button
  addExerciseBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderWidth: 1.5, borderColor: colors.border, borderRadius: radii.md, borderStyle: 'dashed', marginBottom: 10 },
  addExerciseBtnText: { fontFamily: fonts.dataSemiBold, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: colors.apex },

  // Test-day hero card
  testHeroCard: { backgroundColor: colors.apexLight, borderWidth: 1.5, borderColor: colors.apex, borderRadius: radii.lg, padding: 20, marginBottom: 16 },
  testHeroBadgeRow: { flexDirection: 'row', marginBottom: 10 },
  testHeroBadge: { backgroundColor: colors.apex, borderRadius: radii.full, paddingHorizontal: 10, paddingVertical: 4 },
  testHeroBadgeText: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, color: '#fff' },
  testHeroTitle: { fontFamily: fonts.display700, fontSize: 22, color: colors.ink, marginBottom: 6 },
  testHeroNotes: { fontFamily: fonts.body, fontSize: 14, color: colors.ink2, lineHeight: 20, marginBottom: 14 },
  testHeroCta: { backgroundColor: colors.apex, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  testHeroCtaText: { fontFamily: fonts.displaySemiBold, fontSize: 15, color: '#fff', letterSpacing: 0.5 },
  testHeroPending: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  testHeroPendingText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink2 },
  testResultRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: 14, paddingHorizontal: 16, gap: 16, marginTop: 6 },
  testResultStat: { flex: 1, alignItems: 'center' },
  testResultValue: { fontFamily: fonts.display700, fontSize: 26, color: colors.ink, letterSpacing: -0.5 },
  testResultLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: colors.ink3, marginTop: 2 },
  testResultDivider: { width: 1, height: 40, backgroundColor: colors.border },

  // Delta modal
  deltaCard: { backgroundColor: colors.surface, borderRadius: radii.xl, padding: 24, width: 320, maxHeight: '75%' },
  deltaLabel: { fontFamily: fonts.data, fontSize: 10, letterSpacing: 3, textTransform: 'uppercase', color: colors.apex, marginBottom: 4, textAlign: 'center' },
  deltaTitle: { fontFamily: fonts.display700, fontSize: 17, color: colors.ink, textAlign: 'center', marginBottom: 16, lineHeight: 22 },
  deltaList: { marginBottom: 16 },
  deltaItem: { backgroundColor: colors.surface2, borderRadius: radii.md, padding: 12, marginBottom: 8 },
  deltaAction: { fontFamily: fonts.data, fontSize: 11, letterSpacing: 1, color: colors.apex, marginBottom: 4 },
  deltaRationale: { fontFamily: fonts.body, fontSize: 13, color: colors.ink2, lineHeight: 19 },
  deltaNewValue: { fontFamily: fonts.dataMedium, fontSize: 12, color: colors.ink3, marginTop: 4 },
  deltaDoneBtn: { backgroundColor: colors.apex, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center' },
  deltaDoneBtnText: { fontFamily: fonts.displaySemiBold, fontSize: 14, color: '#fff' },
});
