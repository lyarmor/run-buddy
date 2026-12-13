import type { HrProfile, HrZoneId, HrZoneStat, UserSettings } from '../../types/run';
import {
  AGE_MAX,
  AGE_MIN,
  RESTING_HR_MAX,
  RESTING_HR_MIN,
} from '../../lib/storage/settings';

interface ZoneMeta {
  zone: HrZoneId;
  label: string;
  description: string;
  lowPct: number;
  highPct: number;
  color: string;
}

const ZONE_DEFINITIONS: ZoneMeta[] = [
  {
    zone: 'Z1',
    label: 'Z1 恢复区',
    description: '轻松慢走与排酸恢复',
    lowPct: 0,
    highPct: 0.6,
    color: '#94A3B8',
  },
  {
    zone: 'Z2',
    label: 'Z2 有氧基础',
    description: '燃脂与心肺打底区',
    lowPct: 0.6,
    highPct: 0.7,
    color: '#38BDF8',
  },
  {
    zone: 'Z3',
    label: 'Z3 有氧进阶',
    description: '舒适流畅的巡航节奏',
    lowPct: 0.7,
    highPct: 0.8,
    color: '#22C55E',
  },
  {
    zone: 'Z4',
    label: 'Z4 乳酸阈值',
    description: '呼吸明显加快的高负荷区',
    lowPct: 0.8,
    highPct: 0.9,
    color: '#F59E0B',
  },
  {
    zone: 'Z5',
    label: 'Z5 无氧冲刺',
    description: '极限强度与冲刺区间',
    lowPct: 0.9,
    highPct: 1.0,
    color: '#EF4444',
  },
];

export function calculateHrProfile(settings: UserSettings): HrProfile {
  const isDefaultAge =
    settings.age === undefined ||
    !Number.isFinite(settings.age) ||
    settings.age < AGE_MIN ||
    settings.age > AGE_MAX;

  const ageUsed = isDefaultAge ? 30 : Math.round(settings.age!);
  const maxHr = Math.round(208 - 0.7 * ageUsed);

  const hasValidResting =
    settings.restingHr !== undefined &&
    Number.isFinite(settings.restingHr) &&
    settings.restingHr >= RESTING_HR_MIN &&
    settings.restingHr <= RESTING_HR_MAX &&
    settings.restingHr < maxHr - 30;

  const restingHr = hasValidResting ? Math.round(settings.restingHr!) : undefined;
  const method = restingHr !== undefined ? 'karvonen' : 'tanaka';

  const toBpm = (pct: number): number => {
    if (restingHr !== undefined) {
      return Math.round(restingHr + pct * (maxHr - restingHr));
    }
    return Math.round(pct * maxHr);
  };

  const b60 = toBpm(0.6);
  const b70 = toBpm(0.7);
  const b80 = toBpm(0.8);
  const b90 = toBpm(0.9);

  const ranges: Array<[number, number]> = [
    [restingHr ?? Math.max(50, Math.round(maxHr * 0.45)), b60 - 1],
    [b60, b70 - 1],
    [b70, b80 - 1],
    [b80, b90 - 1],
    [b90, maxHr],
  ];

  const zones = ZONE_DEFINITIONS.map((def, idx) => ({
    zone: def.zone,
    label: def.label,
    description: def.description,
    minBpm: ranges[idx][0],
    maxBpm: ranges[idx][1],
    color: def.color,
  }));

  return {
    ageUsed,
    isDefaultAge,
    maxHr,
    restingHr,
    method,
    zones,
  };
}

export function computeHrZones(hrSeries: number[], profile: HrProfile): HrZoneStat[] {
  const counts = [0, 0, 0, 0, 0];
  const validHr = hrSeries.filter((v) => Number.isFinite(v) && v > 0);

  for (const bpm of validHr) {
    if (bpm < profile.zones[1].minBpm) {
      counts[0] += 1;
    } else if (bpm < profile.zones[2].minBpm) {
      counts[1] += 1;
    } else if (bpm < profile.zones[3].minBpm) {
      counts[2] += 1;
    } else if (bpm < profile.zones[4].minBpm) {
      counts[3] += 1;
    } else {
      counts[4] += 1;
    }
  }

  const total = validHr.length;
  if (total === 0) {
    return profile.zones.map((z) => ({
      ...z,
      secondsOrCount: 0,
      percent: 0,
    }));
  }

  // Largest remainder method so percentages always sum strictly to 100
  const rawPercents = counts.map((c) => (c / total) * 100);
  const floors = rawPercents.map((p) => Math.floor(p));
  let remainder = 100 - floors.reduce((sum, v) => sum + v, 0);

  const order = rawPercents
    .map((p, idx) => ({ idx, frac: p - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder; i += 1) {
    floors[order[i % order.length].idx] += 1;
  }

  return profile.zones.map((z, idx) => ({
    ...z,
    secondsOrCount: counts[idx],
    percent: floors[idx],
  }));
}
