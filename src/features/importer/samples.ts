import type { NormalizedRunData, RawShortcutPayload } from '../../types/run';
import { normalizeRunPayload } from './normalize';

function isoDaysAgo(days: number, hour: number, minute: number): string {
  const date = new Date(Date.now() - days * 86_400_000);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function generateSampleParkLoop(
  baseLat: number,
  baseLon: number,
  radiusLat: number,
  radiusLon: number,
  pointsCount = 48
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < pointsCount; i += 1) {
    const theta = (i / (pointsCount - 1)) * Math.PI * 2;
    const wobble = 1 + 0.16 * Math.sin(theta * 3) + 0.08 * Math.cos(theta * 2);
    const lat = baseLat + Math.sin(theta) * radiusLat * wobble;
    const lon = baseLon + Math.cos(theta) * radiusLon * (1 + 0.1 * Math.cos(theta * 3));
    pts.push([Math.round(lat * 1e6) / 1e6, Math.round(lon * 1e6) / 1e6]);
  }
  return pts;
}

export function buildSamplePayloads(): RawShortcutPayload[] {
  const start1 = isoDaysAgo(1, 19, 30);
  const start2 = isoDaysAgo(3, 7, 15);
  const start3 = isoDaysAgo(6, 18, 45);

  return [
    {
      v: 1,
      sampleLabel: '示例：5km 前快后慢掉速跑',
      start: start1,
      durationSec: 1860, // 31:00 -> avg 6'12"/km
      distanceKm: 5.0,
      kcal: 342,
      rpe: 7,
      note: '晚上吃完饭 1 小时出门，前两公里跟人跑太快，后面小腿有点发紧。',
      speed: [3.15, 3.12, 3.08, 3.02, 2.95, 2.82, 2.68, 2.55, 2.44, 2.38, 2.35, 2.36],
      hr: [132, 148, 160, 168, 173, 176, 178, 179, 178, 176, 175, 174],
      cadence: [164, 163, 161, 160, 158, 157, 156, 155, 156, 157],
      stride: [1.14, 1.12, 1.09, 1.04, 0.99, 0.95, 0.92, 0.91],
      gct: [262, 268, 276, 285, 292, 296, 298, 295],
      vo: [9.6, 9.8, 10.2, 10.4, 10.5, 10.3],
      power: [248, 245, 240, 232, 224, 218],
      routePoints: generateSampleParkLoop(31.2245, 121.5442, 0.0042, 0.0061, 44),
    },
    {
      v: 1,
      sampleLabel: '示例：6.2km 稳健有氧负分段',
      start: start2,
      durationSec: 2170, // 36:10 -> avg 5'50"/km
      distanceKm: 6.2,
      kcal: 418,
      rpe: 4,
      note: '清晨微凉，前 2 公里刻意压慢做足热身，后半程自然提速非常顺。',
      speed: [2.76, 2.80, 2.82, 2.84, 2.85, 2.86, 2.88, 2.90, 2.92, 2.95, 2.98, 3.01],
      hr: [128, 136, 141, 144, 145, 146, 147, 148, 149, 150, 151, 153],
      cadence: [172, 173, 174, 175, 174, 176, 175, 176, 177, 178],
      stride: [0.97, 0.98, 0.99, 1.0, 1.0, 1.01, 1.02, 1.03],
      gct: [248, 246, 245, 244, 243, 242, 241, 240],
      vo: [8.3, 8.4, 8.3, 8.2, 8.3, 8.2],
      power: [232, 235, 236, 238, 240, 244],
      routePoints: generateSampleParkLoop(31.2301, 121.5398, 0.0056, 0.0074, 52),
    },
    {
      v: 1,
      sampleLabel: '示例：8km 后程心脏漂移跑',
      start: start3,
      durationSec: 2880, // 48:00 -> avg 6'00"/km
      distanceKm: 8.0,
      kcal: 536,
      rpe: 6,
      note: '傍晚湿度大没带水，5km 后感觉心率慢慢飘上去，但配速还能稳住。',
      speed: [2.78, 2.79, 2.77, 2.78, 2.77, 2.76, 2.75, 2.74, 2.75, 2.73, 2.72, 2.72],
      hr: [134, 138, 141, 143, 145, 147, 153, 158, 162, 165, 168, 170],
      cadence: [168, 169, 169, 168, 168, 167, 167, 166, 166, 166],
      stride: [0.99, 0.99, 0.98, 0.98, 0.97, 0.97],
      gct: [258, 260, 262, 264, 266, 268],
      vo: [8.9, 9.0, 9.1, 9.1, 9.2, 9.2],
      power: [228, 229, 228, 229, 227, 228],
      routePoints: generateSampleParkLoop(31.2192, 121.5512, 0.0068, 0.0091, 60),
    },
  ];
}

export function getNormalizedSampleRuns(): NormalizedRunData[] {
  return buildSamplePayloads().map((payload) => normalizeRunPayload(payload, 'sample'));
}

export function getShortcutJsonTemplate(): string {
  return JSON.stringify(
    {
      v: 1,
      start: '2026-11-25T19:30:00+08:00',
      end: '2026-11-25T20:02:15+08:00',
      durationSec: 1935,
      distanceKm: 5.12,
      kcal: 348,
      hr: [128, 136, 145, 152, 158, 162, 165],
      speed: [2.75, 2.82, 2.78, 2.71, 2.65, 2.60],
      cadence: [162, 166, 168, 165, 164],
      stride: [1.02, 1.04, 1.01, 0.98],
      gct: [265, 268, 272],
      vo: [8.6, 8.8, 9.1],
      power: [235, 240, 232],
    },
    null,
    2
  );
}
