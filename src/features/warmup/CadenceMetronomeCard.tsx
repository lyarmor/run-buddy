import { useState } from 'react';
import { ChevronDown, ChevronUp, Footprints, Minus, Pause, Play, Plus } from 'lucide-react';
import { METRONOME_BPM_MAX, METRONOME_BPM_MIN } from '../../lib/storage';
import { useCadenceMetronome } from './metronome';

interface CadenceMetronomeCardProps {
  bpm: number;
  soundEnabled: boolean;
  onChangeBpm: (nextBpm: number) => void;
}

const PRESET_BPMS = [168, 172, 176, 180, 185] as const;

export function CadenceMetronomeCard({
  bpm,
  soundEnabled,
  onChangeBpm,
}: CadenceMetronomeCardProps) {
  const [expanded, setExpanded] = useState(false);
  const metronome = useCadenceMetronome(bpm, soundEnabled);

  const adjustBpm = (delta: number) => {
    const next = Math.max(METRONOME_BPM_MIN, Math.min(METRONOME_BPM_MAX, bpm + delta));
    onChangeBpm(next);
  };

  return (
    <div className="mt-4 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Footprints className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                步频节拍校准器
              </span>
              {metronome.isPlaying && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  律动中 · {bpm} spm
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              出门前听 15 秒节拍，原地踏步找小步快频脚感
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-slate-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="降低步频"
                onClick={() => adjustBpm(-2)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="min-w-[84px] text-center">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {bpm}
                </span>
                <span className="ml-1 text-xs font-medium text-slate-400">SPM</span>
              </div>
              <button
                type="button"
                aria-label="提高步频"
                onClick={() => adjustBpm(2)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* 左右脚节奏指示灯 + 播放按钮 */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span
                  className={`h-3 w-3 rounded-full transition-transform duration-100 ${
                    metronome.isPlaying && metronome.beatStep === 0
                      ? 'scale-125 bg-emerald-500 shadow-sm shadow-emerald-400'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
                <span
                  className={`h-3 w-3 rounded-full transition-transform duration-100 ${
                    metronome.isPlaying && metronome.beatStep === 1
                      ? 'scale-125 bg-sky-500 shadow-sm shadow-sky-400'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={metronome.toggle}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs active:scale-95 ${
                  metronome.isPlaying ? 'bg-slate-900 dark:bg-slate-700' : 'bg-emerald-600'
                }`}
              >
                {metronome.isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>停止</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>试听节拍</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_BPMS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeBpm(preset)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                  bpm === preset
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {!soundEnabled && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              当前处于静音状态，点击右上角喇叭开启声音即可听见节拍声（视觉闪烁仍同步运行）。
            </p>
          )}
        </div>
      )}
    </div>
  );
}
