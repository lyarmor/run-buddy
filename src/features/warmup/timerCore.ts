import type { ExerciseItem } from './exercises';

export interface TimerAdvanceInput {
  exercises: ExerciseItem[];
  currentIndex: number;
  elapsedMs: number;
  lastHalfwayIdx: number;
  lastCountdownKey: string;
}

export interface TimerAdvanceResult {
  completed: boolean;
  nextIndex: number;
  elapsedInExerciseMs: number;
  advanced: boolean;
  triggerHalfway: boolean;
  newLastHalfwayIdx: number;
  countdownTickSec: number | null;
  newLastCountdownKey: string;
}

export function computeTimerAdvance(
  input: TimerAdvanceInput
): TimerAdvanceResult {
  const { exercises, lastHalfwayIdx, lastCountdownKey } = input;
  if (exercises.length === 0) {
    return {
      completed: true,
      nextIndex: 0,
      elapsedInExerciseMs: 0,
      advanced: false,
      triggerHalfway: false,
      newLastHalfwayIdx: lastHalfwayIdx,
      countdownTickSec: null,
      newLastCountdownKey: lastCountdownKey,
    };
  }

  let idx = Math.max(0, input.currentIndex);
  let totalInExercise = Math.max(0, input.elapsedMs);
  let advanced = false;

  while (
    idx < exercises.length &&
    totalInExercise >= exercises[idx].durationSec * 1000
  ) {
    totalInExercise -= exercises[idx].durationSec * 1000;
    idx += 1;
    advanced = true;
  }

  if (idx >= exercises.length) {
    const lastIdx = exercises.length - 1;
    return {
      completed: true,
      nextIndex: lastIdx,
      elapsedInExerciseMs: exercises[lastIdx].durationSec * 1000,
      advanced,
      triggerHalfway: false,
      newLastHalfwayIdx: lastHalfwayIdx,
      countdownTickSec: null,
      newLastCountdownKey: lastCountdownKey,
    };
  }

  const activeExercise = exercises[idx];
  const durationMs = activeExercise.durationSec * 1000;
  const remainingSec = Math.ceil(Math.max(0, durationMs - totalInExercise) / 1000);

  let triggerHalfway = false;
  let newLastHalfwayIdx = lastHalfwayIdx;
  if (
    activeExercise.switchSidesAtHalf &&
    totalInExercise >= durationMs / 2 &&
    lastHalfwayIdx !== idx
  ) {
    triggerHalfway = true;
    newLastHalfwayIdx = idx;
  }

  let countdownTickSec: number | null = null;
  let newLastCountdownKey = lastCountdownKey;
  if (remainingSec >= 1 && remainingSec <= 3) {
    const key = `${idx}:${remainingSec}`;
    if (lastCountdownKey !== key) {
      newLastCountdownKey = key;
      countdownTickSec = remainingSec;
    }
  }

  return {
    completed: false,
    nextIndex: idx,
    elapsedInExerciseMs: totalInExercise,
    advanced,
    triggerHalfway,
    newLastHalfwayIdx,
    countdownTickSec,
    newLastCountdownKey,
  };
}
