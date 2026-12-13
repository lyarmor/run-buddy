import { describe, expect, it } from 'vitest';
import {
  ImportError,
  convertSpeedSeriesToPace,
  decodeBase64Url,
  detectSpeedUnit,
  encodeBase64Url,
  generateRunFingerprint,
  normalizeRunPayload,
  parseNumericField,
  parseRawImportInput,
  parseSequence,
} from '../index';

describe('parseSequence & parseNumericField', () => {
  it('支持数字数组、换行文本、逗号混排与单位清洗，并过滤 0 和非法值', () => {
    expect(parseSequence([128, 0, 145, -10, null, '152', 'abc'])).toEqual([128, 145, 152]);
    expect(parseSequence('130\n142\r\n0\n155')).toEqual([130, 142, 155]);
    expect(parseSequence('2.75, 2.82，0；2.90 3.01m/s')).toEqual([2.75, 2.82, 2.9, 3.01]);
    expect(parseSequence('[164, 168, 0, 172]')).toEqual([164, 168, 172]);
    expect(parseSequence('5\'30" 5:45 170步/分')).toEqual([330, 345, 170]);
  });

  it('支持 mm:ss 与 hh:mm:ss 时长和带单位数字解析', () => {
    expect(parseNumericField('32:15')).toBe(1935);
    expect(parseNumericField('1:05:10')).toBe(3910);
    expect(parseNumericField('5.12 km')).toBe(5.12);
    expect(parseNumericField('')).toBeUndefined();
  });
});

describe('convertSpeedSeriesToPace', () => {
  it('自动识别 m/s 并换算为 sec/km', () => {
    const { paces, unit } = convertSpeedSeriesToPace([2.78, 2.8, 2.75, 2.77], 360);
    expect(unit).toBe('m/s');
    expect(paces[0]).toBeCloseTo(359.7, 0);
  });

  it('自动识别 km/h 并换算为 sec/km', () => {
    const { paces, unit } = convertSpeedSeriesToPace([10.0, 10.2, 9.8, 10.1], 360);
    expect(unit).toBe('km/h');
    expect(paces[0]).toBe(360);
  });

  it('依据平均配速或 pace 语义提示区分 min/km 与 speed', () => {
    const { paces, unit } = convertSpeedSeriesToPace([6.0, 6.1, 5.9, 6.0], 360);
    expect(unit).toBe('min/km');
    expect(paces[0]).toBe(360);

    expect(detectSpeedUnit([5.5, 5.6, 5.4], undefined, 'pace')).toBe('min/km');
    expect(detectSpeedUnit([2.8, 2.9, 2.7], undefined, 'speed')).toBe('m/s');
  });

  it('自动剔除明显传感毛刺且不产生 NaN', () => {
    const { paces } = convertSpeedSeriesToPace([2.8, 2.85, 0.05, 2.82, 2.79, 15.0, 2.81], 357);
    expect(paces.length).toBe(5);
    expect(paces.every((p) => Number.isFinite(p) && p >= 120 && p <= 1200)).toBe(true);
  });
});

describe('Base64URL 编解码容错', () => {
  it('支持 UTF-8 中文 JSON 往返编解码', () => {
    const obj = { v: 1, start: '2026-11-25T19:30:00+08:00', durationSec: 1800, distanceKm: 5.0, note: '夜跑复盘' };
    const token = encodeBase64Url(obj);
    expect(token).not.toMatch(/[+/=]/);
    const decoded = JSON.parse(decodeBase64Url(token));
    expect(decoded.note).toBe('夜跑复盘');
  });

  it('兼容带换行符的标准 Base64（模拟 iOS 快捷指令默认输出）', () => {
    const json = JSON.stringify({ v: 1, start: '2026-11-25T19:30:00+08:00', durationSec: 1800, distanceKm: 5 });
    const stdB64 = Buffer.from(json, 'utf-8').toString('base64');
    const wrapped = `${stdB64.slice(0, 24)}\r\n${stdB64.slice(24, 48)}\n${stdB64.slice(48)}`;
    expect(JSON.parse(decodeBase64Url(wrapped)).distanceKm).toBe(5);
  });

  it('遇到损坏或截断 token 抛出带码的 ImportError', () => {
    expect(() => decodeBase64Url('abcde')).toThrowError(ImportError);
    expect(() => decodeBase64Url('!!!not-base64!!!')).toThrowError(ImportError);
  });
});

describe('指纹幂等去重与完整归一化', () => {
  it('同一跑步的不同时区 ISO 写法与浮点尾零生成相同指纹 ID', () => {
    const id1 = generateRunFingerprint('2026-11-25T19:30:00+08:00', 5.1, 1935);
    const id2 = generateRunFingerprint('2026-11-25T11:30:00.000Z', 5.100, 1935.2);
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^run_[0-9a-f]{16}$/);
  });

  it('自动归一化厘米步幅、秒级触地时间与米级垂直振幅，并识别截断 JSON', () => {
    const normalized = normalizeRunPayload(
      {
        v: 1,
        start: '2026-11-25T19:30:00+08:00',
        durationSec: 1800,
        distanceKm: 5.0,
        hr: '138\n145\n0\n152',
        speed: [2.75, 2.78, 2.8, 2.77],
        cadence: [172, 174, 173],
        stride: [102, 104, 100], // cm -> m
        gct: [0.255, 0.260], // s -> ms
        vo: [0.088, 0.091], // m -> cm
      },
      'bark'
    );

    expect(normalized.series.strideM).toEqual([1.02, 1.04, 1]);
    expect(normalized.series.gctMs).toEqual([255, 260]);
    expect(normalized.series.voCm).toEqual([8.8, 9.1]);
    expect(normalized.summary.avgHr).toBe(145);

    expect(() => normalizeRunPayload('{"v":1,"start":"2026-11-25"', 'clipboard')).toThrowError(
      ImportError
    );
  });

  it('parseRawImportInput 兼容 JSON、完整 Bark URL 与裸 Base64URL', () => {
    const payload = { v: 1, start: '2026-11-25T19:30:00+08:00', durationSec: 1800, distanceKm: 5.0 };
    const jsonStr = JSON.stringify(payload);
    const token = encodeBase64Url(jsonStr);
    const fullUrl = `https://runbuddy.example.com/#/import?d=${token}`;

    expect(parseRawImportInput(jsonStr)).toBe(jsonStr);
    expect(parseRawImportInput(token)).toBe(jsonStr);
    expect(parseRawImportInput(fullUrl)).toBe(jsonStr);
  });
});
