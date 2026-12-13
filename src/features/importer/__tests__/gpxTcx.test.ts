import { describe, expect, it } from 'vitest';
import {
  ImportError,
  isXmlWorkoutInput,
  normalizeRunPayload,
  parseGpxOrTcxToPayload,
  parseRawImportInput,
} from '../index';

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Apple Watch">
  <trk>
    <name>Evening Run</name>
    <trkseg>
      <trkpt lat="31.220000" lon="121.540000">
        <time>2026-12-05T19:00:00Z</time>
        <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>138</gpxtpx:hr><gpxtpx:cad>86</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
      <trkpt lat="31.221800" lon="121.540000">
        <time>2026-12-05T19:01:10Z</time>
        <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>144</gpxtpx:hr><gpxtpx:cad>87</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
      <trkpt lat="31.223600" lon="121.540000">
        <time>2026-12-05T19:02:20Z</time>
        <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>149</gpxtpx:hr><gpxtpx:cad>88</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
      <trkpt lat="31.225400" lon="121.540000">
        <time>2026-12-05T19:03:30Z</time>
        <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>152</gpxtpx:hr><gpxtpx:cad>88</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>
      </trkpt>
    </trkseg>
  </trk>
</gpx>`;

const SAMPLE_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase>
  <Activities>
    <Activity Sport="Running">
      <Lap StartTime="2026-12-06T07:00:00Z">
        <TotalTimeSeconds>1500</TotalTimeSeconds>
        <DistanceMeters>4200</DistanceMeters>
        <Calories>285</Calories>
        <Track>
          <Trackpoint>
            <Time>2026-12-06T07:00:00Z</Time>
            <Position><LatitudeDegrees>31.2200</LatitudeDegrees><LongitudeDegrees>121.5400</LongitudeDegrees></Position>
            <DistanceMeters>0</DistanceMeters>
            <HeartRateBpm><Value>136</Value></HeartRateBpm>
            <Extensions><TPX><RunCadence>170</RunCadence><Speed>2.78</Speed></TPX></Extensions>
          </Trackpoint>
          <Trackpoint>
            <Time>2026-12-06T07:05:00Z</Time>
            <Position><LatitudeDegrees>31.2260</LatitudeDegrees><LongitudeDegrees>121.5420</LongitudeDegrees></Position>
            <DistanceMeters>850</DistanceMeters>
            <HeartRateBpm><Value>146</Value></HeartRateBpm>
            <Extensions><TPX><RunCadence>174</RunCadence><Speed>2.85</Speed></TPX></Extensions>
          </Trackpoint>
          <Trackpoint>
            <Time>2026-12-06T07:10:00Z</Time>
            <Position><LatitudeDegrees>31.2320</LatitudeDegrees><LongitudeDegrees>121.5440</LongitudeDegrees></Position>
            <DistanceMeters>1700</DistanceMeters>
            <HeartRateBpm><Value>152</Value></HeartRateBpm>
            <Extensions><TPX><RunCadence>176</RunCadence><Speed>2.82</Speed></TPX></Extensions>
          </Trackpoint>
          <Trackpoint>
            <Time>2026-12-06T07:25:00Z</Time>
            <Position><LatitudeDegrees>31.2400</LatitudeDegrees><LongitudeDegrees>121.5460</LongitudeDegrees></Position>
            <DistanceMeters>4200</DistanceMeters>
            <HeartRateBpm><Value>158</Value></HeartRateBpm>
            <Extensions><TPX><RunCadence>175</RunCadence><Speed>2.80</Speed></TPX></Extensions>
          </Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

describe('GPX / TCX 原生运动文件解析', () => {
  it('解析 GPX 轨迹、距离、心率与单脚踏频自动倍增', () => {
    expect(isXmlWorkoutInput(SAMPLE_GPX)).toBe(true);
    const payload = parseGpxOrTcxToPayload(SAMPLE_GPX);
    expect(payload.durationSec).toBe(210);
    expect(Number(payload.distanceKm)).toBeGreaterThan(0.5);
    expect(payload.hr).toEqual([138, 144, 149, 152]);
    // 86..88 rpm -> 172..176 spm
    expect(payload.cadence).toEqual([172, 174, 176, 176]);
    expect(payload.routePoints).toHaveLength(4);

    const jsonStr = parseRawImportInput(SAMPLE_GPX);
    const normalized = normalizeRunPayload(jsonStr, 'file');
    expect(normalized.source).toBe('file');
    expect(normalized.routePoints).toHaveLength(4);
  });

  it('解析 TCX Lap 汇总与 Trackpoint 序列', () => {
    expect(isXmlWorkoutInput(SAMPLE_TCX)).toBe(true);
    const payload = parseGpxOrTcxToPayload(SAMPLE_TCX);
    expect(payload.durationSec).toBe(1500);
    expect(payload.distanceKm).toBe(4.2);
    expect(payload.kcal).toBe(285);
    expect(payload.hr).toEqual([136, 146, 152, 158]);
    expect(payload.cadence).toEqual([170, 174, 176, 175]);
    expect(payload.routePoints).toHaveLength(4);
  });

  it('无效或缺少轨迹点的 XML 抛出 ImportError', () => {
    expect(() =>
      parseGpxOrTcxToPayload('<gpx><trk><trkseg></trkseg></trk></gpx>')
    ).toThrowError(ImportError);
    expect(() => parseGpxOrTcxToPayload('<html />')).toThrowError(ImportError);
  });
});
