import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../lib/storage';
import { normalizeRunPayload } from '../../importer';
import { analyzeRun, buildCoachPrompt } from '../index';

describe('buildCoachPrompt', () => {
  it('包含个人基准、完整跑姿指标、本地初诊与最近 3 次历史对比（并排除本次自身）', () => {
    const settings = { ...DEFAULT_SETTINGS, age: 29, restingHr: 56 };
    const current = normalizeRunPayload(
      {
        start: '2026-11-25T19:30:00+08:00',
        durationSec: 1935,
        distanceKm: 5.12,
        kcal: 348,
        hr: [132, 144, 152, 158, 162, 165],
        speed: [2.75, 2.8, 2.72, 2.65, 2.6, 2.58],
        cadence: [164, 165, 166],
        gct: [265, 268],
        vo: [8.8, 9.0],
        power: [235, 238],
      },
      'bark'
    );

    const h1 = normalizeRunPayload(
      { start: '2026-11-24T19:00:00+08:00', durationSec: 1800, distanceKm: 5.0 },
      'sample'
    );
    const h2 = normalizeRunPayload(
      { start: '2026-11-22T19:00:00+08:00', durationSec: 2100, distanceKm: 6.0 },
      'sample'
    );
    const h3 = normalizeRunPayload(
      { start: '2026-11-20T19:00:00+08:00', durationSec: 2500, distanceKm: 7.0 },
      'sample'
    );
    const h4 = normalizeRunPayload(
      { start: '2026-11-18T19:00:00+08:00', durationSec: 1500, distanceKm: 4.0 },
      'sample'
    );

    const analysis = analyzeRun(current, settings);
    const prompt = buildCoachPrompt(current, analysis, settings, [
      current,
      h1,
      h2,
      h3,
      h4,
    ]);

    expect(prompt).toContain('29 岁');
    expect(prompt).toContain('Karvonen');
    expect(prompt).toContain('5.12 km');
    expect(prompt).toContain('跑步功率 237 W');
    expect(prompt).toContain('本地引擎初诊摘要');
    expect(prompt).toContain('近期历史跑步参考');
    // 最多 3 条历史且排除了 current 自身 (5.12 km 不应出现在历史列表里)
    expect(prompt).toContain('1.');
    expect(prompt).toContain('3.');
    expect(prompt).not.toContain('4.');
    expect(prompt).not.toContain('4.00 km');
    expect(prompt).not.toContain('undefined');
    expect(prompt).not.toContain('NaN');
  });

  it('在缺少进阶字段与历史记录时省略缺失项且不输出 undefined / NaN', () => {
    const settings = { ...DEFAULT_SETTINGS };
    const minimal = normalizeRunPayload(
      {
        start: '2026-11-25T07:00:00+08:00',
        durationSec: 1200,
        distanceKm: 3.0,
      },
      'manual'
    );
    const analysis = analyzeRun(minimal, settings);
    const prompt = buildCoachPrompt(minimal, analysis, settings, []);

    expect(prompt).toContain('3.00 km');
    expect(prompt).not.toContain('平均心率');
    expect(prompt).not.toContain('跑姿与动力学指标');
    expect(prompt).not.toContain('近期历史跑步参考');
    expect(prompt).not.toContain('undefined');
    expect(prompt).not.toContain('NaN');
  });
});
