import type {
  DiagnosisItem,
  HrDriftMetrics,
  NextRunTip,
  NormalizedRunData,
  OverallTone,
  PaceMetrics,
  RunAnalysis,
  UserSettings,
} from '../../types/run';
import { formatDistance, formatPace } from '../../lib/format';
import {
  WORKOUT_TYPE_LABELS,
  classifyWorkoutType,
  computeAerobicEf,
  computeExecutionScore,
  computeTrimpAndRecovery,
  computeVirtualSplits,
} from './advancedMetrics';
import { calculateHrProfile, computeHrZones } from './hrZones';

function mean(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function stdDev(values: number[], avg: number): number {
  const variance =
    values.reduce((acc, v) => acc + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function computePaceMetrics(
  run: NormalizedRunData,
  isTooShort: boolean
): PaceMetrics {
  const paces = run.series.paceSecPerKm;
  if (isTooShort || paces.length < 6) {
    return {
      avgPaceSecPerKm: run.avgPaceSecPerKm,
      pattern: 'insufficient',
    };
  }

  const openingCount = Math.max(1, Math.round(paces.length * 0.15));
  const mid = Math.floor(paces.length / 2);

  const opening15PaceSecPerKm = mean(paces.slice(0, openingCount));
  const firstHalfPaceSecPerKm = mean(paces.slice(0, mid));
  const secondHalfPaceSecPerKm = mean(paces.slice(mid));
  const fullAvg = mean(paces);
  const sd = stdDev(paces, fullAvg);
  const cvPercent = fullAvg > 0 ? (sd / fullAvg) * 100 : 0;
  const fadePercent =
    firstHalfPaceSecPerKm > 0
      ? ((secondHalfPaceSecPerKm - firstHalfPaceSecPerKm) / firstHalfPaceSecPerKm) * 100
      : 0;

  let pattern: PaceMetrics['pattern'] = 'steady';
  if (fadePercent > 8) {
    pattern = 'fade';
  } else if (fadePercent <= -2 && fadePercent >= -20 && cvPercent <= 12) {
    pattern = 'negative_split';
  } else if (cvPercent > 8) {
    pattern = 'erratic';
  }

  return {
    avgPaceSecPerKm: run.avgPaceSecPerKm,
    opening15PaceSecPerKm: Math.round(opening15PaceSecPerKm),
    firstHalfPaceSecPerKm: Math.round(firstHalfPaceSecPerKm),
    secondHalfPaceSecPerKm: Math.round(secondHalfPaceSecPerKm),
    fadePercent: Math.round(fadePercent * 10) / 10,
    stdDevSec: Math.round(sd * 10) / 10,
    cvPercent: Math.round(cvPercent * 10) / 10,
    pattern,
  };
}

function computeHrDrift(
  hr: number[],
  paceMetrics: PaceMetrics,
  isTooShort: boolean
): HrDriftMetrics {
  if (isTooShort || hr.length < 6) {
    return { hasCardiacDrift: false };
  }
  const mid = Math.floor(hr.length / 2);
  const firstHalfAvgHr = mean(hr.slice(0, mid));
  const secondHalfAvgHr = mean(hr.slice(mid));
  const driftPercent =
    firstHalfAvgHr > 0
      ? ((secondHalfAvgHr - firstHalfAvgHr) / firstHalfAvgHr) * 100
      : 0;

  const paceHeldOrSlowed =
    paceMetrics.fadePercent === undefined || paceMetrics.fadePercent >= -3;
  const hasCardiacDrift = driftPercent > 8 && paceHeldOrSlowed;

  return {
    firstHalfAvgHr: Math.round(firstHalfAvgHr),
    secondHalfAvgHr: Math.round(secondHalfAvgHr),
    driftPercent: Math.round(driftPercent * 10) / 10,
    hasCardiacDrift,
  };
}

export function analyzeRun(
  run: NormalizedRunData,
  settings: UserSettings
): RunAnalysis {
  const hrProfile = calculateHrProfile(settings);
  const hrZones = computeHrZones(run.series.hr, hrProfile);

  const isTooShort = run.distanceKm < 0.5 || run.durationSec < 180;
  const hasHr = run.series.hr.length > 0;
  const degradedReasons: string[] = [];

  if (isTooShort) {
    degradedReasons.push(
      '本次距离不足 0.5 km（或时长过短），跳过分段掉速与心率漂移判断，仅展示基础复盘'
    );
  }
  if (!hasHr) {
    degradedReasons.push('未采集到心率数据，已跳过心率区间与心脏漂移分析');
  }
  if (!isTooShort && run.series.paceSecPerKm.length < 6) {
    degradedReasons.push('未采集到足够的过程速度点，配速波动分析已自动降级');
  }

  const isDegraded = degradedReasons.length > 0;

  const paceMetrics = computePaceMetrics(run, isTooShort);
  const hrDrift = computeHrDrift(run.series.hr, paceMetrics, isTooShort);
  const workoutType = classifyWorkoutType(run, hrZones, paceMetrics);
  const workoutTypeLabel = WORKOUT_TYPE_LABELS[workoutType];
  const { aerobicEf, equivPace150Sec } = computeAerobicEf(run);
  const { trimp, loadLevel, recoveryHours } = computeTrimpAndRecovery(run, hrProfile);
  const splits = computeVirtualSplits(run);

  const issues: DiagnosisItem[] = [];
  const highlights: DiagnosisItem[] = [];
  const nextRunTips: NextRunTip[] = [];

  // 1. 节奏与配速控制诊断
  if (paceMetrics.pattern === 'fade' && paceMetrics.fadePercent !== undefined) {
    issues.push({
      id: 'pace-fade',
      category: 'pace',
      severity: 'high',
      title: '开头冲得偏快，后程体能掉速明显',
      detail: `前半程均速 ${formatPace(paceMetrics.firstHalfPaceSecPerKm)}，后半程掉到 ${formatPace(paceMetrics.secondHalfPaceSecPerKm)}（掉速约 ${Math.round(paceMetrics.fadePercent)}%）。起跑太猛会过早消耗糖原，让后半程跑起来特别沉。`,
    });

    const slowTarget = Math.min(1200, Math.round(run.avgPaceSecPerKm + 15));
    nextRunTips.push({
      id: 'tip-opening-pace',
      title: '压住前 1 公里起步配速',
      target: `前 1 公里把配速刻意压慢 15 秒左右（控制在 ${formatPace(slowTarget)} 附近），把体能留给后程。`,
    });
  } else if (
    paceMetrics.pattern === 'erratic' &&
    paceMetrics.cvPercent !== undefined &&
    workoutType !== 'interval'
  ) {
    issues.push({
      id: 'pace-erratic',
      category: 'pace',
      severity: 'medium',
      title: '途中节奏不够稳，配速忽快忽慢',
      detail: `全程配速波动幅度约 ${Math.round(paceMetrics.cvPercent)}%。频繁加减速会打乱呼吸节奏并加速疲劳，匀速巡航往往更省力。`,
    });
    nextRunTips.push({
      id: 'tip-steady-rhythm',
      title: '用呼吸锚定匀速巡航节奏',
      target: `前 2 公里保持三步一吸、三步一呼的匀速节奏，尽量贴近 ${formatPace(run.avgPaceSecPerKm)} 巡航。`,
    });
  } else if (paceMetrics.pattern === 'negative_split') {
    highlights.push({
      id: 'pace-negative-split',
      category: 'pace',
      severity: 'info',
      title: '漂亮的负分段配速，后程依然有余力提速',
      detail: `前半程 ${formatPace(paceMetrics.firstHalfPaceSecPerKm)} 稳稳过渡，后半程主动提到 ${formatPace(paceMetrics.secondHalfPaceSecPerKm)}，体能分配非常成熟。`,
    });
  } else if (paceMetrics.pattern === 'steady') {
    highlights.push({
      id: 'pace-steady',
      category: 'pace',
      severity: 'info',
      title: '全程配速非常稳健，有氧节奏掌控出色',
      detail: `前后半程配速几乎一致（波动仅 ${Math.round(paceMetrics.cvPercent ?? 0)}%），能量输出平稳省力。`,
    });
  }

  // 2. 心率强度与心脏漂移诊断
  if (hasHr) {
    const z2z3Pct = hrZones[1].percent + hrZones[2].percent;
    const highIntensityPct = hrZones[3].percent + hrZones[4].percent;
    const avgHr = run.summary.avgHr ?? Math.round(mean(run.series.hr));
    const isIntentionalHardWorkout =
      workoutType === 'interval' || workoutType === 'tempo';

    if (isIntentionalHardWorkout) {
      highlights.push({
        id: 'hr-hard-workout',
        category: 'hr',
        severity: 'info',
        title:
          workoutType === 'interval'
            ? '完成一次高效率变速/间歇刺激'
            : '高质量稳态节奏跑，阈值心率控制稳健',
        detail: `高强度 Z4–Z5 占比 ${highIntensityPct}%（平均心率 ${avgHr} bpm）。建议接下来 24–48 小时以轻松有氧或休息为主，让心肺超量恢复。`,
      });
      nextRunTips.push({
        id: 'tip-easy-recovery',
        title: '高强度课后安排一次轻松恢复跑',
        target: `下次跑步建议放慢配速，把心率稳在 Z2（${hrProfile.zones[1].minBpm}–${hrProfile.zones[1].maxBpm} bpm）内排酸恢复。`,
      });
    } else if (
      highIntensityPct >= 45 ||
      (highIntensityPct >= 35 && avgHr >= hrProfile.zones[3].minBpm)
    ) {
      issues.push({
        id: 'hr-too-high',
        category: 'hr',
        severity: 'high',
        title: '今天跑得偏喘，大部分时间处于高负荷区',
        detail: `Z4/Z5 高强度区间占比达到 ${highIntensityPct}%（平均心率 ${avgHr} bpm）。如果是日常有氧慢跑，长期高负荷不仅偏累，还不利于持续恢复。`,
      });

      const targetHrCeil = Math.round(
        hrProfile.zones[2].minBpm +
          (hrProfile.zones[2].maxBpm - hrProfile.zones[2].minBpm) * 0.4
      );
      nextRunTips.push({
        id: 'tip-hr-cap',
        title: '日常有氧适当放慢降心率',
        target: `下次轻松跑尽量把心率控制在 ${targetHrCeil} bpm（Z2 上沿 / Z3 下沿）以内，能边跑边顺畅说短句最好。`,
      });
    } else if (z2z3Pct >= 65 && highIntensityPct < 25) {
      highlights.push({
        id: 'hr-aerobic-sweetspot',
        category: 'hr',
        severity: 'info',
        title: '心率强度很舒服，扎实落在了黄金有氧区',
        detail: `有 ${z2z3Pct}% 的时间控制在 Z2–Z3 有氧区间（平均 ${avgHr} bpm），兼顾耐力提升与身体恢复。`,
      });
    }

    if (hrDrift.hasCardiacDrift && hrDrift.driftPercent !== undefined) {
      issues.push({
        id: 'hr-cardiac-drift',
        category: 'hr',
        severity: 'medium',
        title: '后程出现明显心脏漂移，心率越跑越高',
        detail: `在配速持平或略慢的情况下，后半程心率比前半程上飘了 ${Math.round(hrDrift.driftPercent)}%（${hrDrift.firstHalfAvgHr} → ${hrDrift.secondHalfAvgHr} bpm），多半和前期偏快、天气偏热或中途缺水有关。`,
      });
      nextRunTips.push({
        id: 'tip-hydration-drift',
        title: '跑前提前补水并稳住前程',
        target: '下次出门前先喝 150–200 ml 水，前 2 公里略慢 5–10 秒/公里，帮助后程稳住心率。',
      });
    }
  }

  // 3. 跑姿与防伤提示
  const avgCadence = run.summary.avgCadence;
  if (avgCadence !== undefined) {
    if (avgCadence < 165) {
      issues.push({
        id: 'form-low-cadence',
        category: 'form',
        severity: 'medium',
        title: '步频偏低，大步幅跨步易增加膝踝冲击',
        detail: `平均步频 ${avgCadence} spm（低于 165 步/分）。步幅过大会带来更明显的落地刹车力，膝盖和小腿前侧更容易酸痛。`,
      });
      nextRunTips.push({
        id: 'tip-cadence-up',
        title: '尝试“小步快频”跑法',
        target: `下次跑时有意识减小步幅，把步频从 ${avgCadence} spm 慢慢向 170+ spm 靠近。`,
      });
    } else if (avgCadence >= 170 && avgCadence <= 192) {
      highlights.push({
        id: 'form-good-cadence',
        category: 'form',
        severity: 'info',
        title: '步频轻快合理，落地冲击控制得好',
        detail: `平均步频维持在 ${avgCadence} spm，脚步切换利落，有助于减轻下肢关节负担。`,
      });
    }
  }

  const avgGct = run.summary.avgGctMs;
  if (avgGct !== undefined) {
    if (avgGct > 280) {
      issues.push({
        id: 'form-high-gct',
        category: 'form',
        severity: 'info',
        title: '触地时间偏长，落地略显沉重',
        detail: `平均触地时间 ${avgGct} ms（大于 280 ms），脚底在地面停留偏久。跑前建议重点做「踝关节激活」和「高抬腿」，帮脚踝找回弹性。`,
      });
    } else if (avgGct <= 250) {
      highlights.push({
        id: 'form-snappy-gct',
        category: 'form',
        severity: 'info',
        title: '触地干脆利落，步态回弹效率高',
        detail: `平均触地时间仅 ${avgGct} ms，说明蹬伸果断、能量损耗低。`,
      });
    }
  }

  const avgVo = run.summary.avgVoCm;
  if (avgVo !== undefined && avgVo > 10) {
    issues.push({
      id: 'form-high-vo',
      category: 'form',
      severity: 'info',
      title: '垂直振幅偏大，上下起伏消耗额外体力',
      detail: `平均垂直振幅 ${avgVo} cm（大于 10 cm），跑步时身体上下颠簸略大。试着微微收紧腹部核心、减少向上蹬跳，把力量用在往前推进上。`,
    });
  }

  // 克制裁剪：问题 Top 2-3，亮点 1-2，建议 1-2
  const severityWeight = { high: 3, medium: 2, info: 1 };
  const sortedIssues = [...issues]
    .sort((a, b) => severityWeight[b.severity] - severityWeight[a.severity])
    .slice(0, 3);

  const selectedHighlights = highlights.slice(0, 2);
  if (selectedHighlights.length === 0) {
    selectedHighlights.push({
      id: 'general-completed',
      category: 'general',
      severity: 'info',
      title: `顺利完成 ${formatDistance(run.distanceKm)} km 跑步打卡`,
      detail: `保持规律出门迈开脚步就是最大的胜利，跑后记得花 3 分钟拉伸放松下肢肌肉。`,
    });
  }

  const selectedTips = nextRunTips.slice(0, 2);
  if (selectedTips.length === 0) {
    selectedTips.push({
      id: 'tip-maintain',
      title: '延续今天的舒适节奏并坚持热身',
      target: `下次跑步继续以跑前 4 分钟动态热身开场，保持 ${formatPace(run.avgPaceSecPerKm)} 附近的体感舒适配速。`,
    });
  }

  // 一句话总评与整体基调
  const hasHighIssue = sortedIssues.some((i) => i.severity === 'high');
  let overallTone: OverallTone = 'great';
  if (hasHighIssue || sortedIssues.length >= 2) {
    overallTone = 'caution';
  } else if (sortedIssues.length === 1) {
    overallTone = 'good';
  }

  let headline: string;
  if (isTooShort) {
    headline = `完成一次 ${formatDistance(run.distanceKm)} km 的短程热身/测试跑，均速 ${formatPace(run.avgPaceSecPerKm)}。`;
  } else if (sortedIssues.length === 0) {
    headline = `状态在线！这次 ${formatDistance(run.distanceKm)} km 节奏与心率都掌控得很漂亮，继续保持。`;
  } else if (sortedIssues[0].id === 'pace-fade') {
    headline = `完成 ${formatDistance(run.distanceKm)} km，就是前段冲太快导致后程明显掉速，下次开头再稳一点会更轻松。`;
  } else if (sortedIssues[0].id === 'hr-too-high') {
    headline = `顺利跑完 ${formatDistance(run.distanceKm)} km，但整体心率偏高偏喘，日常有氧可以再放慢一点。`;
  } else {
    headline = `完成 ${formatDistance(run.distanceKm)} km（均速 ${formatPace(run.avgPaceSecPerKm)}），整体表现不错，注意「${sortedIssues[0].title.split('，')[0]}」。`;
  }

  const executionScore = computeExecutionScore(
    run,
    paceMetrics,
    hrZones,
    hrDrift,
    sortedIssues,
    workoutType
  );

  return {
    headline,
    overallTone,
    isDegraded,
    degradedReasons,
    hrProfile,
    hrZones,
    paceMetrics,
    hrDrift,
    issues: sortedIssues,
    highlights: selectedHighlights,
    nextRunTips: selectedTips,
    analyzedAt: new Date().toISOString(),
    workoutType,
    workoutTypeLabel,
    executionScore,
    aerobicEf,
    equivPace150Sec,
    trimp,
    loadLevel,
    recoveryHours,
    splits,
  };
}
