import { describe, expect, it } from 'vitest';
import { formatCountdown, formatTimeAgo } from '../format';
import { parseHashRoute } from '../router';
import { parseBackupJson } from '../storage';

describe('parseHashRoute', () => {
  it('解析 /run、/run?mode=cooldown、/settings 与 /import', () => {
    expect(parseHashRoute('#/run')).toMatchObject({ tab: 'run', warmupMode: 'warmup' });
    expect(parseHashRoute('#/run?mode=cooldown')).toMatchObject({
      tab: 'run',
      warmupMode: 'cooldown',
    });
    expect(parseHashRoute('#/settings')).toMatchObject({ tab: 'settings' });
    const imp = parseHashRoute('#/import?d=abc123');
    expect(imp.tab).toBe('import');
    expect(imp.queryParams.get('d')).toBe('abc123');
  });

  it('解析 /review/<id> 并对畸形百分比编码安全降级', () => {
    expect(parseHashRoute('#/review')).toMatchObject({
      tab: 'review',
      selectedRunId: undefined,
    });
    expect(parseHashRoute('#/review/run_123%20abc')).toMatchObject({
      tab: 'review',
      selectedRunId: 'run_123 abc',
    });
    expect(() => parseHashRoute('#/review/%E0%A4%A')).not.toThrow();
    expect(parseHashRoute('#/review/%E0%A4%A').selectedRunId).toBe('%E0%A4%A');
  });
});

describe('formatTimeAgo & formatCountdown', () => {
  it('按本地自然日历日计算今天/昨天/N天前与未来日期', () => {
    const now = new Date(2026, 10, 26, 7, 30, 0).getTime(); // 2026-11-26 07:30
    const sameDay = new Date(2026, 10, 26, 5, 0, 0).toISOString();
    const lastNight = new Date(2026, 10, 25, 23, 30, 0).toISOString(); // 仅隔 8 小时但已是昨天
    const threeDaysAgo = new Date(2026, 10, 23, 18, 0, 0).toISOString();
    const future = new Date(2026, 10, 27, 9, 0, 0).toISOString();

    expect(formatTimeAgo(sameDay, now)).toBe('今天');
    expect(formatTimeAgo(lastNight, now)).toBe('昨天');
    expect(formatTimeAgo(threeDaysAgo, now)).toBe('3天前');
    expect(formatTimeAgo(future, now)).toBe('11/27');
  });

  it('formatCountdown 在 0 秒时显示 00:00 而非横杠', () => {
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(65)).toBe('01:05');
  });
});

describe('parseBackupJson 防御性规范化', () => {
  it('补齐缺失的 series 字段并过滤非法记录与非正数序列点', () => {
    const raw = JSON.stringify({
      app: 'run-buddy',
      backupVersion: 1,
      runs: [
        {
          id: 'run_ok',
          start: '2026-11-25T19:00:00+08:00',
          durationSec: 1800,
          distanceKm: 5,
          source: 'unknown-source',
          series: { hr: [140, 0, -5, 150] },
        },
        {
          id: 'run_bad_zero_dist',
          start: '2026-11-25T19:00:00+08:00',
          durationSec: 1800,
          distanceKm: 0,
        },
      ],
    });

    const parsed = parseBackupJson(raw);
    expect(parsed.runs).toHaveLength(1);
    expect(parsed.runs[0].source).toBe('manual');
    expect(parsed.runs[0].avgPaceSecPerKm).toBe(360);
    expect(parsed.runs[0].series.hr).toEqual([140, 150]);
    expect(parsed.runs[0].series.paceSecPerKm).toEqual([]);
    expect(parsed.runs[0].series.cadence).toEqual([]);
    expect(parsed.runs[0].summary).toEqual({});
  });
});
