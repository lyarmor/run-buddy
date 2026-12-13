import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExerciseItem } from './exercises';
import { playCueSound, triggerHaptic, unlockAudio } from './audio';
import { computeTimerAdvance } from './timerCore';
import { speakCue, stopSpeech } from './voice';

export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

interface UseIntervalTimerOptions {
  exercises: ExerciseItem[];
  soundEnabled: boolean;
  voiceEnabled: boolean;
  hapticsEnabled: boolean;
  onComplete?: () => void;
}

export function useIntervalTimer({
  exercises,
  soundEnabled,
  voiceEnabled,
  hapticsEnabled,
  onComplete,
}: UseIntervalTimerOptions) {
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [elapsedInExerciseMs, setElapsedInExerciseMs] = useState(0);

  const statusRef = useRef<TimerStatus>('idle');
  const indexRef = useRef(0);
  const segmentStartMsRef = useRef(0);
  const accumulatedBeforeSegmentRef = useRef(0);

  const lastCountdownKeyRef = useRef('');
  const lastHalfwayIdxRef = useRef(-1);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const totalDurationSec = exercises.reduce((acc, item) => acc + item.durationSec, 0);

  const reset = useCallback(() => {
    statusRef.current = 'idle';
    indexRef.current = 0;
    accumulatedBeforeSegmentRef.current = 0;
    segmentStartMsRef.current = 0;
    lastCountdownKeyRef.current = '';
    lastHalfwayIdxRef.current = -1;
    stopSpeech();
    setStatus('idle');
    setCurrentIndex(0);
    setElapsedInExerciseMs(0);
  }, []);

  // Reset if exercise list switches mode or preset
  useEffect(() => {
    reset();
  }, [exercises, reset]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const announceExercise = useCallback(
    (exercise?: ExerciseItem) => {
      if (!exercise) return;
      speakCue(`下一个动作，${exercise.name}，${exercise.cues[0]}`, voiceEnabled);
    },
    [voiceEnabled]
  );

  const handleCompletion = useCallback(() => {
    const lastIdx = Math.max(0, exercises.length - 1);
    statusRef.current = 'completed';
    indexRef.current = lastIdx;
    accumulatedBeforeSegmentRef.current = 0;
    setStatus('completed');
    setCurrentIndex(lastIdx);
    setElapsedInExerciseMs((exercises[lastIdx]?.durationSec ?? 0) * 1000);
    playCueSound('complete', soundEnabled);
    triggerHaptic([120, 80, 180], hapticsEnabled);
    speakCue('全部动作已完成，干得漂亮！', voiceEnabled);
    onCompleteRef.current?.();
  }, [exercises, hapticsEnabled, soundEnabled, voiceEnabled]);

  const syncFromClock = useCallback(() => {
    if (statusRef.current !== 'running') return;
    const now = Date.now();
    const rawElapsed =
      accumulatedBeforeSegmentRef.current + (now - segmentStartMsRef.current);

    const step = computeTimerAdvance({
      exercises,
      currentIndex: indexRef.current,
      elapsedMs: rawElapsed,
      lastHalfwayIdx: lastHalfwayIdxRef.current,
      lastCountdownKey: lastCountdownKeyRef.current,
    });

    if (step.completed) {
      handleCompletion();
      return;
    }

    if (step.advanced) {
      indexRef.current = step.nextIndex;
      accumulatedBeforeSegmentRef.current = step.elapsedInExerciseMs;
      segmentStartMsRef.current = now;
      setCurrentIndex(step.nextIndex);
      playCueSound('next', soundEnabled);
      triggerHaptic([80, 40, 80], hapticsEnabled);
      announceExercise(exercises[step.nextIndex]);
    }

    setElapsedInExerciseMs(step.elapsedInExerciseMs);

    if (step.triggerHalfway) {
      lastHalfwayIdxRef.current = step.newLastHalfwayIdx;
      playCueSound('halfway', soundEnabled);
      triggerHaptic(70, hapticsEnabled);
      speakCue('时间过半，记得换边', voiceEnabled);
    }

    if (step.countdownTickSec !== null) {
      lastCountdownKeyRef.current = step.newLastCountdownKey;
      playCueSound('tick', soundEnabled);
    }
  }, [announceExercise, exercises, handleCompletion, hapticsEnabled, soundEnabled, voiceEnabled]);

  useEffect(() => {
    if (status !== 'running') return;
    const id = window.setInterval(syncFromClock, 150);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncFromClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [status, syncFromClock]);

  const start = useCallback(
    (startIndex = 0) => {
      unlockAudio();
      const clampedIdx = Math.max(0, Math.min(startIndex, exercises.length - 1));
      statusRef.current = 'running';
      indexRef.current = clampedIdx;
      accumulatedBeforeSegmentRef.current = 0;
      segmentStartMsRef.current = Date.now();
      lastCountdownKeyRef.current = '';
      lastHalfwayIdxRef.current = -1;
      setCurrentIndex(clampedIdx);
      setElapsedInExerciseMs(0);
      setStatus('running');
      playCueSound('start', soundEnabled);
      triggerHaptic(60, hapticsEnabled);
      const first = exercises[clampedIdx];
      if (first) {
        speakCue(`开始，${first.name}，${first.cues[0]}`, voiceEnabled);
      }
    },
    [exercises, hapticsEnabled, soundEnabled, voiceEnabled]
  );

  const pause = useCallback(() => {
    if (statusRef.current !== 'running') return;
    const now = Date.now();
    const elapsed =
      accumulatedBeforeSegmentRef.current + (now - segmentStartMsRef.current);
    accumulatedBeforeSegmentRef.current = elapsed;
    statusRef.current = 'paused';
    stopSpeech();
    setElapsedInExerciseMs(elapsed);
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    unlockAudio();
    segmentStartMsRef.current = Date.now();
    statusRef.current = 'running';
    setStatus('running');
  }, []);

  const togglePause = useCallback(() => {
    if (statusRef.current === 'running') {
      pause();
    } else if (statusRef.current === 'paused') {
      resume();
    }
  }, [pause, resume]);

  const jumpTo = useCallback(
    (idx: number) => {
      if (idx >= exercises.length) {
        handleCompletion();
        return;
      }
      const clamped = Math.max(0, idx);
      indexRef.current = clamped;
      accumulatedBeforeSegmentRef.current = 0;
      segmentStartMsRef.current = Date.now();
      lastCountdownKeyRef.current = '';
      lastHalfwayIdxRef.current = -1;
      setCurrentIndex(clamped);
      setElapsedInExerciseMs(0);
      if (statusRef.current === 'running') {
        playCueSound('next', soundEnabled);
        triggerHaptic(50, hapticsEnabled);
        announceExercise(exercises[clamped]);
      }
    },
    [announceExercise, exercises, handleCompletion, hapticsEnabled, soundEnabled]
  );

  const next = useCallback(() => {
    jumpTo(indexRef.current + 1);
  }, [jumpTo]);

  const prev = useCallback(() => {
    jumpTo(Math.max(0, indexRef.current - 1));
  }, [jumpTo]);

  const currentExercise = exercises[currentIndex] ?? exercises[0];
  const currentDurationMs = (currentExercise?.durationSec ?? 40) * 1000;
  const clampedElapsedMs = Math.min(elapsedInExerciseMs, currentDurationMs);
  const exerciseRemainingSec = Math.ceil(
    Math.max(0, currentDurationMs - clampedElapsedMs) / 1000
  );
  const exerciseProgress = currentDurationMs > 0 ? clampedElapsedMs / currentDurationMs : 0;

  const completedPreviousSec = exercises
    .slice(0, currentIndex)
    .reduce((acc, item) => acc + item.durationSec, 0);
  const totalElapsedSec =
    status === 'completed'
      ? totalDurationSec
      : Math.min(totalDurationSec, completedPreviousSec + clampedElapsedMs / 1000);
  const totalRemainingSec = Math.max(0, Math.ceil(totalDurationSec - totalElapsedSec));
  const isHalfwayReached =
    Boolean(currentExercise?.switchSidesAtHalf) &&
    clampedElapsedMs >= currentDurationMs / 2;

  return {
    status,
    currentIndex,
    currentExercise,
    exerciseRemainingSec,
    exerciseProgress,
    totalDurationSec,
    totalRemainingSec,
    totalProgress: totalDurationSec > 0 ? totalElapsedSec / totalDurationSec : 0,
    isHalfwayReached,
    start,
    pause,
    resume,
    togglePause,
    next,
    prev,
    reset,
    jumpTo,
  };
}
