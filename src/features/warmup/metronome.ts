import { useCallback, useEffect, useRef, useState } from 'react';
import { unlockAudio } from './audio';

export function useCadenceMetronome(bpm: number, soundEnabled: boolean) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [beatStep, setBeatStep] = useState(0); // 0 = left, 1 = right

  const ctxRef = useRef<AudioContext | null>(null);
  const nextNoteTimeRef = useRef(0);
  const stepRef = useRef(0);
  const timerIdRef = useRef<number | null>(null);
  const bpmRef = useRef(bpm);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    bpmRef.current = bpm;
  }, [bpm]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const stop = useCallback(() => {
    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const scheduleClick = useCallback((time: number, isDownbeat: boolean) => {
    if (!soundEnabledRef.current) return;
    const ctx = ctxRef.current;
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isDownbeat ? 920 : 720, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(isDownbeat ? 0.16 : 0.11, time + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(time);
      osc.stop(time + 0.05);
    } catch {
      // Ignore oscillator schedule errors
    }
  }, []);

  const start = useCallback(() => {
    if (typeof window === 'undefined') return;
    unlockAudio();

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;

    if (!ctxRef.current) {
      ctxRef.current = new Ctx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    stepRef.current = 0;
    nextNoteTimeRef.current = ctx.currentTime + 0.05;
    setIsPlaying(true);

    if (timerIdRef.current !== null) {
      window.clearInterval(timerIdRef.current);
    }

    timerIdRef.current = window.setInterval(() => {
      const audioCtx = ctxRef.current;
      if (!audioCtx) return;
      const lookaheadSec = 0.12;
      while (nextNoteTimeRef.current < audioCtx.currentTime + lookaheadSec) {
        const currentStep = stepRef.current;
        const isLeft = currentStep % 2 === 0;
        scheduleClick(nextNoteTimeRef.current, isLeft);
        setBeatStep(currentStep % 2);

        const secondsPerBeat = 60 / Math.max(120, Math.min(220, bpmRef.current));
        nextNoteTimeRef.current += secondsPerBeat;
        stepRef.current += 1;
      }
    }, 25);
  }, [scheduleClick]);

  const toggle = useCallback(() => {
    if (isPlaying) {
      stop();
    } else {
      start();
    }
  }, [isPlaying, start, stop]);

  useEffect(() => {
    return () => {
      if (timerIdRef.current !== null) {
        window.clearInterval(timerIdRef.current);
      }
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return {
    isPlaying,
    beatStep,
    start,
    stop,
    toggle,
  };
}
