import type { WarmupDurationPreset } from '../../types/run';

export type WarmupMode = 'warmup' | 'cooldown';

export interface ExerciseItem {
  id: string;
  name: string;
  durationSec: number;
  targetTag: string;
  cues: [string, string];
  tip: string;
  switchSidesAtHalf?: boolean;
}

export const WARMUP_EXERCISES: ExerciseItem[] = [
  {
    id: 'ankle-rolls',
    name: '踝关节激活与轻垫步',
    durationSec: 40,
    targetTag: '脚踝 · 跟腱',
    cues: [
      '前脚掌轻点地面，左右脚交替做绕踝与小幅弹跳',
      '保持膝盖微屈放松，把力量集中在脚踝弹性上',
    ],
    tip: '匀速自然呼吸，20 秒后可反向绕踝',
  },
  {
    id: 'high-knees',
    name: '原地动态高抬腿',
    durationSec: 40,
    targetTag: '髋屈肌 · 核心',
    cues: [
      '交替把膝盖快速抬高至接近肚脐高度，上身保持挺直',
      '双臂配合屈肘前后摆动，前脚掌轻快落地不跺脚',
    ],
    tip: '核心微收，感受下腹部发力带起大腿',
  },
  {
    id: 'leg-swings',
    name: '扶墙前后摆腿',
    durationSec: 40,
    targetTag: '髋关节 · 腘绳肌',
    cues: [
      '单手扶墙或树干站稳，支撑腿微屈不锁死',
      '另一条腿像钟摆一样前后放松甩动，幅度循序渐进',
    ],
    tip: '到 20 秒提示音时顺势换另一条腿',
    switchSidesAtHalf: true,
  },
  {
    id: 'lunge-twist',
    name: '弓步前跨转体',
    durationSec: 40,
    targetTag: '臀肌 · 胸椎灵活性',
    cues: [
      '向前迈出一大步下蹲成弓步，后膝悬空靠近地面',
      '上身向靠前侧大腿方向轻轻扭转，打开胸腔与髋部',
    ],
    tip: '左右脚交替迈步，或到 20 秒切换主导侧',
    switchSidesAtHalf: true,
  },
  {
    id: 'butt-kicks',
    name: '原地动态踢臀跑',
    durationSec: 40,
    targetTag: '大腿前侧 · 折叠步态',
    cues: [
      '大腿尽量保持垂直地面，小腿向后快速折叠用脚跟靠近臀部',
      '手臂自然快频摆动，唤醒跑步时的后折叠收腿感觉',
    ],
    tip: '保持小步快频节奏，不要过度前倾',
  },
  {
    id: 'jumping-jacks',
    name: '开合跳激活心肺',
    durationSec: 40,
    targetTag: '全身预热 · 心肺唤醒',
    cues: [
      '双脚轻盈向两侧跳开，同时双臂从体侧举过头顶击掌',
      '落地时前脚掌先缓冲并微微屈膝，避免膝盖内扣',
    ],
    tip: '把心率轻微拉起来，身体微微出汗即可准备开跑',
  },
];

export const COOLDOWN_EXERCISES: ExerciseItem[] = [
  {
    id: 'quad-stretch',
    name: '站姿股四头肌拉伸',
    durationSec: 36,
    targetTag: '大腿前侧 · 膝周放松',
    cues: [
      '单腿站稳（可扶墙），同侧手向后抓住脚踝轻拉向臀部',
      '双膝尽量靠拢并保持骨盆中立，不要刻意塌腰顶肚子',
    ],
    tip: '18 秒提示音后换另一侧腿拉伸',
    switchSidesAtHalf: true,
  },
  {
    id: 'hamstring-stretch',
    name: '腘绳肌后侧拉伸',
    durationSec: 36,
    targetTag: '大腿后侧 · 坐骨端',
    cues: [
      '一脚向前伸直脚跟着地、脚尖勾起，支撑腿微屈',
      '保持背部平直从髋部向前折叠，感受伸直腿后侧有温和牵拉感',
    ],
    tip: '18 秒提示音后换另一侧腿',
    switchSidesAtHalf: true,
  },
  {
    id: 'calf-stretch',
    name: '弓步小腿与跟腱拉伸',
    durationSec: 36,
    targetTag: '小腿三头肌 · 跟腱',
    cues: [
      '前后脚呈弓步站立，前膝微屈，后脚脚跟稳稳踩实地面',
      '重心缓缓前移，感觉后侧小腿肚到跟腱被温柔拉长',
    ],
    tip: '18 秒提示音后前后换腿拉伸',
    switchSidesAtHalf: true,
  },
  {
    id: 'glute-stretch',
    name: '站姿 4 字臀肌拉伸',
    durationSec: 36,
    targetTag: '臀大肌 · 梨状肌',
    cues: [
      '可轻扶墙面，将右脚踝架在左膝上方呈“4”字形',
      '臀部向后缓缓坐低，感受架起侧臀部深处的舒展放松',
    ],
    tip: '18 秒提示音后换对侧腿',
    switchSidesAtHalf: true,
  },
  {
    id: 'side-core-relax',
    name: '侧屈伸展与深呼吸放松',
    durationSec: 36,
    targetTag: '腰侧 · 膈肌平复',
    cues: [
      '双脚与肩同宽站立，单臂举过头顶向对侧缓缓侧弯拉长腰线',
      '配合深长腹式呼吸：吸气 4 秒鼓腹，呼气 6 秒彻底放松肩颈',
    ],
    tip: '18 秒提示音后换另一侧伸展',
    switchSidesAtHalf: true,
  },
];

export const WARMUP_PRESET_LABELS: Record<WarmupDurationPreset, string> = {
  quick: '闪电',
  standard: '标准',
  deep: '深度',
};

const PRESET_SCALE: Record<WarmupDurationPreset, number> = {
  quick: 0.65,
  standard: 1.0,
  deep: 1.4,
};

export function getExercisesForMode(mode: WarmupMode): ExerciseItem[] {
  return mode === 'warmup' ? WARMUP_EXERCISES : COOLDOWN_EXERCISES;
}

export function getScaledExercises(
  mode: WarmupMode,
  preset: WarmupDurationPreset = 'standard'
): ExerciseItem[] {
  const base = getExercisesForMode(mode);
  const scale = PRESET_SCALE[preset] ?? 1.0;
  if (scale === 1.0) return base;
  return base.map((item) => {
    const raw = item.durationSec * scale;
    // Round to even seconds so halfway side-switching stays exact
    const evenSec = Math.max(16, Math.round(raw / 2) * 2);
    return {
      ...item,
      durationSec: evenSec,
    };
  });
}

export function getTotalDurationSec(
  mode: WarmupMode,
  preset: WarmupDurationPreset = 'standard'
): number {
  return getScaledExercises(mode, preset).reduce(
    (sum, item) => sum + item.durationSec,
    0
  );
}
