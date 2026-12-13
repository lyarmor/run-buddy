import type { RawShortcutPayload } from '../../types/run';
import { ImportError } from './base64url';

interface ParsedPoint {
  lat?: number;
  lon?: number;
  timeMs?: number;
  hr?: number;
  cadence?: number;
  distanceMeters?: number;
  speedMs?: number;
}

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function readAttr(attrs: string, name: string): number | undefined {
  const re = new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, 'i');
  const m = attrs.match(re);
  if (!m) return undefined;
  const num = Number(m[1]);
  return Number.isFinite(num) ? num : undefined;
}

function readTagNumber(body: string, tagPattern: string): number | undefined {
  const re = new RegExp(
    `<(?:[\\w.-]+:)?(?:${tagPattern})[^>]*>\\s*([^<\\s]+)\\s*<\\/(?:[\\w.-]+:)?(?:${tagPattern})>`,
    'i'
  );
  const m = body.match(re);
  if (!m) return undefined;
  const num = Number(m[1]);
  return Number.isFinite(num) ? num : undefined;
}

function readTagString(body: string, tagPattern: string): string | undefined {
  const re = new RegExp(
    `<(?:[\\w.-]+:)?(?:${tagPattern})[^>]*>\\s*([^<]+?)\\s*<\\/(?:[\\w.-]+:)?(?:${tagPattern})>`,
    'i'
  );
  const m = body.match(re);
  return m ? m[1].trim() : undefined;
}

function downsampleRoute(
  coords: Array<[number, number]>,
  maxPoints = 160
): Array<[number, number]> | undefined {
  if (coords.length < 4) return undefined;
  if (coords.length <= maxPoints) return coords;
  const step = (coords.length - 1) / (maxPoints - 1);
  const sampled: Array<[number, number]> = [];
  for (let i = 0; i < maxPoints; i += 1) {
    sampled.push(coords[Math.round(i * step)]);
  }
  return sampled;
}

function normalizeCadenceList(raw: number[]): number[] {
  if (raw.length === 0) return [];
  const valid = raw.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return [];
  const sorted = [...valid].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  // Garmin/Apple Watch GPX extensions often store single-foot rpm (e.g., 85 instead of 170)
  const scale = med < 115 ? 2 : 1;
  return valid.map((v) => Math.round(v * scale));
}

function downsampleSeries(values: number[], maxCount = 120): number[] {
  if (values.length <= maxCount) return values;
  const step = (values.length - 1) / (maxCount - 1);
  const out: number[] = [];
  for (let i = 0; i < maxCount; i += 1) {
    out.push(values[Math.round(i * step)]);
  }
  return out;
}

export function isXmlWorkoutInput(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('<')) return false;
  return /<gpx[\s>]/i.test(trimmed) || /<TrainingCenterDatabase[\s>]/i.test(trimmed);
}

function parseGpx(xmlText: string): RawShortcutPayload {
  const points: ParsedPoint[] = [];
  const trkptRe = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
  let match: RegExpExecArray | null;

  while ((match = trkptRe.exec(xmlText)) !== null) {
    const attrs = match[1];
    const body = match[2];
    const lat = readAttr(attrs, 'lat');
    const lon = readAttr(attrs, 'lon');
    const timeStr = readTagString(body, 'time');
    const timeMs = timeStr ? new Date(timeStr).getTime() : undefined;
    const hr = readTagNumber(body, 'hr|heartrate');
    const cadence = readTagNumber(body, 'cad|cadence|RunCadence');

    points.push({
      lat,
      lon,
      timeMs: timeMs !== undefined && !Number.isNaN(timeMs) ? timeMs : undefined,
      hr,
      cadence,
    });
  }

  if (points.length < 2) {
    throw new ImportError(
      'MISSING_REQUIRED_FIELDS',
      'GPX 文件中未找到足够的轨迹点 (<trkpt>)，请确认导出的是跑步轨迹文件。'
    );
  }

  let totalDistM = 0;
  let winDistM = 0;
  let winTimeSec = 0;
  const speedSeries: number[] = [];
  const hrSeries: number[] = [];
  const cadSeries: number[] = [];
  const coords: Array<[number, number]> = [];

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.lat !== undefined && p.lon !== undefined) {
      coords.push([Math.round(p.lat * 1e6) / 1e6, Math.round(p.lon * 1e6) / 1e6]);
    }
    if (p.hr !== undefined && p.hr >= 40 && p.hr <= 230) {
      hrSeries.push(Math.round(p.hr));
    }
    if (p.cadence !== undefined && p.cadence > 30 && p.cadence <= 240) {
      cadSeries.push(p.cadence);
    }

    if (i > 0) {
      const prev = points[i - 1];
      if (
        prev.lat !== undefined &&
        prev.lon !== undefined &&
        p.lat !== undefined &&
        p.lon !== undefined
      ) {
        const segM = haversineMeters(prev.lat, prev.lon, p.lat, p.lon);
        const dtSec =
          prev.timeMs !== undefined && p.timeMs !== undefined
            ? (p.timeMs - prev.timeMs) / 1000
            : undefined;

        // Filter out GPS teleport spikes (> 12 m/s)
        const isValidJump =
          dtSec === undefined || dtSec <= 0 ? segM < 150 : segM / dtSec <= 12;
        if (isValidJump) {
          totalDistM += segM;
          winDistM += segM;
        }
        if (dtSec !== undefined && dtSec > 0 && dtSec < 600) {
          winTimeSec += dtSec;
        }
        if (winTimeSec >= 15 && winDistM >= 20) {
          const spd = Math.round((winDistM / winTimeSec) * 100) / 100;
          if (spd >= 0.8 && spd <= 8.0) {
            speedSeries.push(spd);
          }
          winDistM = 0;
          winTimeSec = 0;
        }
      }
    }
  }

  const timedPoints = points.filter((p) => p.timeMs !== undefined);
  const startMs = timedPoints[0]?.timeMs;
  const endMs = timedPoints[timedPoints.length - 1]?.timeMs;
  const durationSec =
    startMs !== undefined && endMs !== undefined && endMs > startMs
      ? Math.round((endMs - startMs) / 1000)
      : Math.round(points.length * 2);
  const distanceKm = Math.round((totalDistM / 1000) * 100) / 100;

  if (distanceKm <= 0 || durationSec <= 0) {
    throw new ImportError(
      'INVALID_VALUES',
      'GPX 轨迹计算出的距离或时长为 0，无法生成复盘。'
    );
  }

  const startIso =
    startMs !== undefined
      ? new Date(startMs).toISOString()
      : new Date().toISOString();
  const endIso = endMs !== undefined ? new Date(endMs).toISOString() : undefined;

  return {
    v: 1,
    start: startIso,
    end: endIso,
    durationSec,
    distanceKm,
    hr: downsampleSeries(hrSeries, 120),
    speed: downsampleSeries(speedSeries, 120),
    cadence: downsampleSeries(normalizeCadenceList(cadSeries), 120),
    routePoints: downsampleRoute(coords, 160),
  };
}

function parseTcx(xmlText: string): RawShortcutPayload {
  const lapTimeSum = (() => {
    let total = 0;
    const re = /<TotalTimeSeconds[^>]*>\s*([^<\s]+)\s*<\/TotalTimeSeconds>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xmlText)) !== null) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) total += n;
    }
    return total;
  })();

  const lapDistSum = (() => {
    let total = 0;
    const re = /<Lap[\s\S]*?<DistanceMeters[^>]*>\s*([^<\s]+)\s*<\/DistanceMeters>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xmlText)) !== null) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) total += n;
    }
    return total;
  })();

  const lapKcalSum = (() => {
    let total = 0;
    const re = /<Calories[^>]*>\s*([^<\s]+)\s*<\/Calories>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xmlText)) !== null) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) total += n;
    }
    return total;
  })();

  const points: ParsedPoint[] = [];
  const tpRe = /<Trackpoint\b[^>]*>([\s\S]*?)<\/Trackpoint>/gi;
  let match: RegExpExecArray | null;

  while ((match = tpRe.exec(xmlText)) !== null) {
    const body = match[1];
    const timeStr = readTagString(body, 'Time');
    const timeMs = timeStr ? new Date(timeStr).getTime() : undefined;
    const lat = readTagNumber(body, 'LatitudeDegrees');
    const lon = readTagNumber(body, 'LongitudeDegrees');
    const distanceMeters = readTagNumber(body, 'DistanceMeters');
    const hrBlockMatch = body.match(/<HeartRateBpm[\s\S]*?<Value[^>]*>\s*([^<\s]+)\s*<\/Value>/i);
    const hr = hrBlockMatch ? Number(hrBlockMatch[1]) : undefined;
    const cadence = readTagNumber(body, 'RunCadence|Cadence');
    const speedMs = readTagNumber(body, 'Speed');

    points.push({
      lat,
      lon,
      timeMs: timeMs !== undefined && !Number.isNaN(timeMs) ? timeMs : undefined,
      distanceMeters,
      hr: hr !== undefined && Number.isFinite(hr) ? hr : undefined,
      cadence,
      speedMs,
    });
  }

  const coords: Array<[number, number]> = [];
  const hrSeries: number[] = [];
  const cadSeries: number[] = [];
  const speedSeries: number[] = [];

  let computedDistM = 0;
  let winDistM = 0;
  let winTimeSec = 0;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.lat !== undefined && p.lon !== undefined) {
      coords.push([Math.round(p.lat * 1e6) / 1e6, Math.round(p.lon * 1e6) / 1e6]);
    }
    if (p.hr !== undefined && p.hr >= 40 && p.hr <= 230) {
      hrSeries.push(Math.round(p.hr));
    }
    if (p.cadence !== undefined && p.cadence > 30 && p.cadence <= 240) {
      cadSeries.push(p.cadence);
    }
    if (p.speedMs !== undefined && p.speedMs >= 0.8 && p.speedMs <= 8.0) {
      speedSeries.push(Math.round(p.speedMs * 100) / 100);
    } else if (i > 0) {
      const prev = points[i - 1];
      let segM = 0;
      if (
        p.distanceMeters !== undefined &&
        prev.distanceMeters !== undefined &&
        p.distanceMeters >= prev.distanceMeters
      ) {
        segM = p.distanceMeters - prev.distanceMeters;
      } else if (
        prev.lat !== undefined &&
        prev.lon !== undefined &&
        p.lat !== undefined &&
        p.lon !== undefined
      ) {
        segM = haversineMeters(prev.lat, prev.lon, p.lat, p.lon);
      }
      const dtSec =
        prev.timeMs !== undefined && p.timeMs !== undefined
          ? (p.timeMs - prev.timeMs) / 1000
          : 0;
      if (segM > 0 && segM < 200) {
        computedDistM += segM;
        winDistM += segM;
      }
      if (dtSec > 0 && dtSec < 600) {
        winTimeSec += dtSec;
      }
      if (winTimeSec >= 15 && winDistM >= 20) {
        const spd = Math.round((winDistM / winTimeSec) * 100) / 100;
        if (spd >= 0.8 && spd <= 8.0) {
          speedSeries.push(spd);
        }
        winDistM = 0;
        winTimeSec = 0;
      }
    }
  }

  const lastTrackDist =
    [...points]
      .reverse()
      .find((p) => p.distanceMeters !== undefined)?.distanceMeters ?? 0;
  const bestDistM = Math.max(lapDistSum, lastTrackDist, computedDistM);

  const timed = points.filter((p) => p.timeMs !== undefined);
  const startMs = timed[0]?.timeMs;
  const endMs = timed[timed.length - 1]?.timeMs;
  const trackDurationSec =
    startMs !== undefined && endMs !== undefined && endMs > startMs
      ? Math.round((endMs - startMs) / 1000)
      : 0;

  const durationSec = Math.round(lapTimeSum > 0 ? lapTimeSum : trackDurationSec);
  const distanceKm = Math.round((bestDistM / 1000) * 100) / 100;

  if (distanceKm <= 0 || durationSec <= 0) {
    throw new ImportError(
      'MISSING_REQUIRED_FIELDS',
      'TCX 文件缺少有效的距离或时长数据，请检查导出内容。'
    );
  }

  return {
    v: 1,
    start:
      startMs !== undefined
        ? new Date(startMs).toISOString()
        : new Date().toISOString(),
    end: endMs !== undefined ? new Date(endMs).toISOString() : undefined,
    durationSec,
    distanceKm,
    kcal: lapKcalSum > 0 ? Math.round(lapKcalSum) : undefined,
    hr: downsampleSeries(hrSeries, 120),
    speed: downsampleSeries(speedSeries, 120),
    cadence: downsampleSeries(normalizeCadenceList(cadSeries), 120),
    routePoints: downsampleRoute(coords, 160),
  };
}

export function parseGpxOrTcxToPayload(xmlText: string): RawShortcutPayload {
  const trimmed = xmlText.trim();
  if (/<gpx[\s>]/i.test(trimmed)) {
    return parseGpx(trimmed);
  }
  if (/<TrainingCenterDatabase[\s>]/i.test(trimmed)) {
    return parseTcx(trimmed);
  }
  throw new ImportError(
    'INVALID_JSON',
    '未能识别的运动 XML 文件，请导入标准的 .gpx、.tcx 或 .json 文件。'
  );
}
