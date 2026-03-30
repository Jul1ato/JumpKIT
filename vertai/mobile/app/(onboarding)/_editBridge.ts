// Lightweight bridge for passing edit results back from edit-blueprint screen
// This avoids complex param passing or AsyncStorage overhead

export type EditResult = {
  card: string;
  trainingDays?: number[];
  goalVert?: number;
  focusPriority?: string;
  commitmentLevel?: string;
} | null;

let _pending: EditResult = null;

export function setEditResult(result: EditResult) {
  _pending = result;
}

export function consumeEditResult(): EditResult {
  const r = _pending;
  _pending = null;
  return r;
}
