import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../lib/storage';
import type { StoredRunRecord, UserSettings } from '../../../types/run';
import { normalizeRunPayload } from '../../importer';
import {
  analyzeRun,
  buildCoachPrompt,
  classifyWorkoutType,
  computeAerobicEf,
  computePersonalRecords,
  computeTrendSummary,
  computeTrimpAndRecovery,
  computeVirtualSplits,
  computeHrZones,
  calculateHrProfile,
} from '../index';

const baseSettings: UserSettings = {
  ...DEFAULT_SETTINGS,
  age: 30,
  restingHr: 58,
  weeklyGoalKm: 20,
};

describe('运动科学引擎 v2：分类、有氧效率、TRIMP 与虚拟分段', () => {
  it('正确识别长距离、间歇与手动覆盖训练类型', () => {
    const profile = calculateHrProfile(baseSettings);

    const longRun = normalizeRunPayload(
      {
        start: '2026-12-01T07:00:00+08:00',
        durationSec: 4000,
        distanceKm: 11.2,
        speed: [2.8, 2.81, 2.79, 2.8, 2.81, 2.82],
        hr: [145, 148, 150, 151, 152, 153],
      },
      'file'
    );
    const longAnalysis = analyzeRun(longRun, baseSettings);
    expect(longAnalysis.workoutType).toBe('long');
    expect(longAnalysis.workoutTypeLabel).toBe('长距离耐力跑');

    const intervalRun = normalizeRunPayload(
      {
        start: '2026-12-02T19:00:00+08:00',
        durationSec: 1500,
        distanceKm: 4.5,
        speed: [2.3, 4.1, 2.2, 4.2, 2.3, 4.0],
        hr: [135, 174, 142, 178, 145, 176],
      },
      'bark'
    );
    const intervalAnalysis = analyzeRun(intervalRun, baseSettings);
    expect(intervalAnalysis.workoutType).toBe('interval');
    // 间歇课不应误判为日常有氧心率过高
    expect(intervalAnalysis.issues.some((i) => i.id === 'hr-too-high')).toBe(false);

    const overridden = { ...longRun, workoutTypeOverride: 'tempo' as const };
    const zones = computeHrZones(overridden.series.hr, profile);
    expect(
      classifyWorkoutType(overridden, zones, longAnalysis.paceMetrics)
    ).toBe('tempo');
  });

  it('计算有氧效率 EF、150bpm 等效配速、TRIMP 与恢复窗口', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-12-03T07:30:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0, // 166.7 m/min
        hr: [148, 150, 152, 150],
      },
      'clipboard'
    );
    const { aerobicEf, equivPace150Sec } = computeAerobicEf(run);
    expect(aerobicEf).toBeCloseTo(1.11, 2);
    expect(equivPace150Sec).toBe(360);

    const profile = calculateHrProfile(baseSettings);
    const load = computeTrimpAndRecovery(run, profile);
    expect(load.trimp).toBeGreaterThan(20);
    expect([12, 24, 36, 48]).toContain(load.recoveryHours);
  });

  it('computeVirtualSplits 保持总时长守恒并标注最快/最慢段', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-12-04T07:30:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
        speed: [2.6, 2.65, 2.75, 2.8, 2.95, 3.05],
        hr: [135, 140, 146, 150, 156, 162],
      },
      'bark'
    );
    const splits = computeVirtualSplits(run);
    expect(splits).toHaveLength(5);
    expect(splits.some((s) => s.isFastest)).toBe(true);
    expect(splits.some((s) => s.isSlowest)).toBe(true);
    const weightedTotal = splits.reduce(
      (acc, s) => acc + s.paceSecPerKm * s.distanceKm,
      0
    );
    expect(Math.abs(weightedTotal - run.durationSec)).toBeLessThanOrEqual(5);
  });
});

describe('个人最佳 PR 勋章与周期趋势分析', () => {
  it('识别 PR 勋章、聚合 4 周跑量并在增幅超 30% 时给出防伤提醒', () => {
    const now = new Date(2026, 11, 10, 12, 0, 0).getTime(); // 周四 2026-12-10
    // 上周 (2026-12-02) 跑 6.0 km
    const lastWeekRun = normalizeRunPayload(
      {
        start: '2026-12-02T19:00:00+08:00',
        durationSec: 2160,
        distanceKm: 6.0,
        speed: [2.75, 2.78, 2.78, 2.79, 2.77, 2.78],
        hr: [148, 150, 151, 152, 152, 153],
      },
      'sample'
    );
    // 本周 (2026-12-08) 跑 10.0 km（比上周多 67% 且超 3km）
    const thisWeekRun = normalizeRunPayload(
      {
        start: '2026-12-08T19:00:00+08:00',
        durationSec: 3300,
        distanceKm: 10.0,
        speed: [3.01, 3.02, 3.04, 3.03, 3.04, 3.05],
        hr: [144, 146, 147, 148, 149, 150],
      },
      'sample'
    );

    const records: StoredRunRecord[] = [thisWeekRun, lastWeekRun];
    const prs = computePersonalRecords(records);
    expect(prs.get(thisWeekRun.id)?.some((b) => b.id === 'longest_distance')).toBe(
      true
    );
    expect(prs.get(thisWeekRun.id)?.some((b) => b.id === 'fastest_pace')).toBe(
      true
    );
    expect(prs.get(thisWeekRun.id)?.some((b) => b.id === 'best_ef')).toBe(true);

    const trend = computeTrendSummary(records, baseSettings, now);
    expect(trend.currentWeekKm).toBe(10);
    expect(trend.previousWeekKm).toBe(6);
    expect(trend.goalProgressPct).toBe(50);
    expect(trend.weeklyLoadWarning).toContain('超过 30%');
    expect(trend.efTrend).toHaveLength(2);
  });

  it('buildCoachPrompt 支持 3 种教练场景并注入主观体感与随手记', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-12-08T19:00:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
        hr: [142, 145, 148, 150, 151, 152],
        speed: [2.75, 2.78, 2.78, 2.79, 2.78, 2.79],
        rpe: 5,
        note: '微风凉爽，穿碳板鞋试跑',
      },
      'sample'
    );
    const analysis = analyzeRun(run, baseSettings);

    const injuryPrompt = buildCoachPrompt(
      run,
      analysis,
      baseSettings,
      [],
      'injury_form'
    );
    expect(injuryPrompt).toContain('主观疲劳 RPE 5/10');
    expect(injuryPrompt).toContain('穿碳板鞋试跑');
    expect(injuryPrompt).toContain('潜在劳损风险');

    const planPrompt = buildCoachPrompt(
      run,
      analysis,
      baseSettings,
      [],
      'weekly_plan'
    );
    expect(planPrompt).toContain('每周 20 km 的目标');
    expect(planPrompt).toContain('3 次跑步训练课表');
  });
});
