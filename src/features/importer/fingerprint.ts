export function normalizeStartKey(start: string): string {
  const trimmed = start.trim();
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return String(Math.floor(parsed.getTime() / 1000));
  }
  return trimmed;
}

export function generateRunFingerprint(
  start: string,
  distanceKm: number,
  durationSec: number
): string {
  const canonical = `${normalizeStartKey(start)}|${distanceKm.toFixed(2)}|${Math.round(durationSec)}`;

  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;

  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= BigInt(canonical.charCodeAt(i));
    hash = (hash * prime) & mask;
  }

  return `run_${hash.toString(16).padStart(16, '0')}`;
}
