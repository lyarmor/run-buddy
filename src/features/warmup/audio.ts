export type CueSoundType = 'start' | 'tick' | 'halfway' | 'next' | 'complete';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

export function unlockAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // Ignore audio unlock errors gracefully
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain = 0.14
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playCueSound(type: CueSoundType, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    switch (type) {
      case 'tick':
        scheduleTone(ctx, 660, 0, 0.09, 0.1);
        break;
      case 'halfway':
        scheduleTone(ctx, 587.33, 0, 0.11, 0.12);
        scheduleTone(ctx, 783.99, 0.12, 0.15, 0.12);
        break;
      case 'start':
        scheduleTone(ctx, 659.25, 0, 0.11, 0.14);
        scheduleTone(ctx, 880, 0.12, 0.16, 0.14);
        break;
      case 'next':
        scheduleTone(ctx, 523.25, 0, 0.1, 0.14);
        scheduleTone(ctx, 783.99, 0.11, 0.16, 0.15);
        break;
      case 'complete':
        scheduleTone(ctx, 523.25, 0, 0.14, 0.14);
        scheduleTone(ctx, 659.25, 0.14, 0.14, 0.14);
        scheduleTone(ctx, 783.99, 0.28, 0.28, 0.16);
        break;
    }
  } catch {
    // Never crash timer on audio error
  }
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration API
  }
}
