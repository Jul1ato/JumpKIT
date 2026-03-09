import type { ProgramExercise, TrainingBlock } from '@/services/api';

const SET_WORK_SECONDS = 45;
const DEFAULT_REST_SECONDS = 60;
const WARMUP_ITEM_SECONDS = 120;

/** Estimate total workout duration in minutes (rounded to nearest 5, min 5). */
export function estimateDayDuration(
  warmup: ProgramExercise[],
  blocks: TrainingBlock[],
): number {
  let totalSeconds = 0;

  for (const ex of warmup) {
    totalSeconds += WARMUP_ITEM_SECONDS;
  }

  for (const block of blocks) {
    for (const ex of block.exercises) {
      const sets = ex.sets || 1;
      const rest = ex.rest_s ?? DEFAULT_REST_SECONDS;
      totalSeconds += sets * SET_WORK_SECONDS + (sets - 1) * rest;
    }
  }

  const minutes = totalSeconds / 60;
  return Math.max(5, Math.round(minutes / 5) * 5);
}
