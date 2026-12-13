import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, exportBackupJson, parseBackupJson } from '../../../lib/storage';
import type { UserSettings } from '../../../types/run';
import { normalizeRunPayload } from '../../importer';
import {
  GeminiApiError,
  analyzeRun,
  calculateHrProfile,
  computeHrZones,
  extractGeminiText,
} from '../index';

const baseSettings: UserSettings = {
  ...DEFAULT_SETTINGS,
  age: 30,
  restingHr: 58,
};

describe('心率区间计算', () => {
  it('未填年龄时使用默认 30 岁 Tanaka；填写静息心率时自动切换 Karvonen', () => {
    const defaultProfile = calculateHrProfile({ ...DEFAULT_SETTINGS });
    expect(defaultProfile.isDefaultAge).toBe(true);
    expect(defaultProfile.method).toBe('tanaka');
    expect(defaultProfile.maxHr).toBe(187);

    const karvonenProfile = calculateHrProfile(baseSettings);
    expect(karvonenProfile.isDefaultAge).toBe(false);
    expect(karvonenProfile.method).toBe('karvonen');
    expect(karvonenProfile.restingHr).toBe(58);
  });

  it('心率区间百分比采用最大余数法且总和恒为 100%', () => {
    const profile = calculateHrProfile(baseSettings);
    const zones = computeHrZones([110, 138, 145, 152, 165, 174, 182], profile);
    const totalPct = zones.reduce((sum, z) => sum + z.percent, 0);
    expect(totalPct).toBe(100);
  });
});

describe('运动科学分析引擎 - 5 大典型场景覆盖', () => {
  it('① 稳定匀速有氧跑：识别稳健配速与黄金有氧心率', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-24T07:30:00+08:00',
        durationSec: 2100,
        distanceKm: 6.0,
        speed: [2.84, 2.85, 2.86, 2.85, 2.86, 2.87, 2.86, 2.88],
        hr: [138, 142, 144, 145, 146, 146, 147, 148],
        cadence: [173, 174, 175, 174, 175],
      },
      'sample'
    );
    const analysis = analyzeRun(run, baseSettings);
    expect(analysis.isDegraded).toBe(false);
    expect(analysis.overallTone).toBe('great');
    expect(analysis.issues).toHaveLength(0);
    expect(analysis.highlights.length).toBeGreaterThanOrEqual(1);
    expect(analysis.paceMetrics.pattern).toBe('steady');
  });

  it('② 前快后慢掉速跑：后程掉速超过 8% 时触发高优先级提醒', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-23T19:00:00+08:00',
        durationSec: 1860,
        distanceKm: 5.0,
        speed: [3.2, 3.15, 3.1, 3.05, 2.6, 2.45, 2.38, 2.35],
        hr: [140, 155, 166, 172, 175, 176, 174, 173],
        cadence: [168, 167, 166, 165],
      },
      'bark'
    );
    const analysis = analyzeRun(run, baseSettings);
    expect(analysis.paceMetrics.pattern).toBe('fade');
    expect(analysis.paceMetrics.fadePercent).toBeGreaterThan(8);
    expect(analysis.issues.some((i) => i.id === 'pace-fade')).toBe(true);
    expect(analysis.nextRunTips.length).toBeGreaterThanOrEqual(1);
  });

  it('③ 心脏漂移跑：配速持平但后程心率上飘 > 8% 时检出心脏漂移', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-22T18:00:00+08:00',
        durationSec: 2880,
        distanceKm: 8.0,
        speed: [2.78, 2.78, 2.77, 2.77, 2.76, 2.75, 2.74, 2.74],
        hr: [134, 138, 141, 143, 154, 160, 165, 169],
        cadence: [170, 171, 170, 170],
      },
      'clipboard'
    );
    const analysis = analyzeRun(run, baseSettings);
    expect(analysis.hrDrift.hasCardiacDrift).toBe(true);
    expect(analysis.hrDrift.driftPercent).toBeGreaterThan(8);
    expect(analysis.issues.some((i) => i.id === 'hr-cardiac-drift')).toBe(true);
  });

  it('④ 低步频大步幅 + 触地偏长/振幅偏大：触发跑姿与防伤提示，且问题收敛在 Top 3', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-21T20:00:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
        speed: [2.78, 2.79, 2.77, 2.78, 2.78, 2.77],
        hr: [142, 145, 146, 147, 148, 148],
        cadence: [154, 156, 155, 154],
        gct: [292, 298, 295],
        vo: [10.6, 10.9, 10.7],
      },
      'bark'
    );
    const analysis = analyzeRun(run, baseSettings);
    expect(analysis.issues.some((i) => i.id === 'form-low-cadence')).toBe(true);
    expect(analysis.issues.some((i) => i.id === 'form-high-gct')).toBe(true);
    expect(analysis.issues.some((i) => i.id === 'form-high-vo')).toBe(true);
    expect(analysis.issues.length).toBeLessThanOrEqual(3);
  });

  it('⑤ 缺失心率与不足 0.5km 极短跑：优雅降级且无 NaN / Infinity', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-20T08:00:00+08:00',
        durationSec: 120,
        distanceKm: 0.35,
      },
      'manual'
    );
    const analysis = analyzeRun(run, { ...DEFAULT_SETTINGS });
    expect(analysis.isDegraded).toBe(true);
    expect(analysis.degradedReasons.length).toBeGreaterThanOrEqual(2);
    expect(analysis.hrDrift.hasCardiacDrift).toBe(false);
    expect(analysis.paceMetrics.pattern).toBe('insufficient');

    const serialized = JSON.stringify(analysis);
    expect(serialized).not.toContain('NaN');
    expect(serialized).not.toContain('Infinity');
  });
});

describe('备份导出安全隔离', () => {
  it('导出 JSON 自动剥离 geminiApiKey 并支持正常还原', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-25T19:30:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
      },
      'manual'
    );
    const json = exportBackupJson([run], {
      ...baseSettings,
      geminiApiKey: 'AIza-secret-should-not-export',
    });
    expect(json).not.toContain('AIza-secret-should-not-export');

    const restored = parseBackupJson(json);
    expect(restored.runs).toHaveLength(1);
    expect(restored.runs[0].id).toBe(run.id);
  });
});

describe('analyzer 降级与 Gemini 响应提取', () => {
  it('仅有过程速度点不足时同样标记为 isDegraded', () => {
    const run = normalizeRunPayload(
      {
        start: '2026-11-25T19:30:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
        hr: [142, 145, 146, 147, 148, 149],
        speed: [2.78, 2.79],
      },
      'bark'
    );
    const analysis = analyzeRun(run, baseSettings);
    expect(analysis.isDegraded).toBe(true);
    expect(analysis.degradedReasons.length).toBeGreaterThanOrEqual(1);
  });

  it('extractGeminiText 过滤 thought 片段并针对拦截原因给出明确错误', () => {
    const text = extractGeminiText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: '内部思考过程' },
              { text: '连接成功' },
            ],
          },
        },
      ],
    });
    expect(text).toBe('连接成功');

    expect(() =>
      extractGeminiText({
        candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }],
      })
    ).toThrowError(GeminiApiError);

    expect(() =>
      extractGeminiText({
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: { parts: [{ thought: true, text: '思考中' }] },
          },
        ],
      })
    ).toThrowError(/最大长度限制/);
  });
});
