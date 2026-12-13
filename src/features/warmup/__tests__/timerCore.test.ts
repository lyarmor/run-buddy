import { describe, expect, it } from 'vitest';
import type { ExerciseItem } from '../exercises';
import { computeTimerAdvance } from '../timerCore';

const MOCK_EXERCISES: ExerciseItem[] = [
  {
    id: 'ex-1',
    name: '动作一',
    durationSec: 40,
    targetTag: '脚踝',
    cues: ['要点1', '要点2'],
    tip: '提示1',
    switchSidesAtHalf: true,
  },
  {
    id: 'ex-2',
    name: '动作二',
    durationSec: 30,
    targetTag: '核心',
    cues: ['要点1', '要点2'],
    tip: '提示2',
  },
];

describe('computeTimerAdvance', () => {
  it('触发 3-2-1 倒计时与单次半程换边提示', () => {
    const halfStep = computeTimerAdvance({
      exercises: MOCK_EXERCISES,
      currentIndex: 0,
      elapsedMs: 20_500,
      lastHalfwayIdx: -1,
      lastCountdownKey: '',
    });
    expect(halfStep.completed).toBe(false);
    expect(halfStep.triggerHalfway).toBe(true);
    expect(halfStep.newLastHalfwayIdx).toBe(0);
    expect(halfStep.countdownTickSec).toBeNull();

    // 同一动作后半程再次同步不会重复触发 halfway
    const halfRepeat = computeTimerAdvance({
      exercises: MOCK_EXERCISES,
      currentIndex: 0,
      elapsedMs: 25_000,
      lastHalfwayIdx: halfStep.newLastHalfwayIdx,
      lastCountdownKey: '',
    });
    expect(halfRepeat.triggerHalfway).toBe(false);

    // 倒数第 3 秒触发 tick
    const tick3 = computeTimerAdvance({
      exercises: MOCK_EXERCISES,
      currentIndex: 0,
      elapsedMs: 37_200,
      lastHalfwayIdx: 0,
      lastCountdownKey: '',
    });
    expect(tick3.countdownTickSec).toBe(3);
    expect(tick3.newLastCountdownKey).toBe('0:3');
  });

  it('切后台长时间恢复后可跨越多步并正确结算完成态', () => {
    const crossOne = computeTimerAdvance({
      exercises: MOCK_EXERCISES,
      currentIndex: 0,
      elapsedMs: 45_000,
      lastHalfwayIdx: 0,
      lastCountdownKey: '0:1',
    });
    expect(crossOne.completed).toBe(false);
    expect(crossOne.advanced).toBe(true);
    expect(crossOne.nextIndex).toBe(1);
    expect(crossOne.elapsedInExerciseMs).toBe(5_000);

    const finished = computeTimerAdvance({
      exercises: MOCK_EXERCISES,
      currentIndex: 0,
      elapsedMs: 75_000,
      lastHalfwayIdx: 0,
      lastCountdownKey: '0:1',
    });
    expect(finished.completed).toBe(true);
    expect(finished.nextIndex).toBe(1);
    expect(finished.elapsedInExerciseMs).toBe(30_000);
  });
});
