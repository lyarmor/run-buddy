const UNIT_SUFFIX_RE = /(?:bpm|spm|kcal|km\/h|m\/s|min\/km|ms|cm|km|m|w|s|公里|米|步\/分|次\/分|千卡|秒)$/i;
const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const PACE_TOKEN_RE = /^(\d{1,2})['′:](\d{2})(?:["″])?$/;

function extractNumberToken(token: string): number | undefined {
  const trimmed = token.trim();
  if (!trimmed) return undefined;

  const paceMatch = trimmed.match(PACE_TOKEN_RE);
  if (paceMatch) {
    const mins = Number(paceMatch[1]);
    const secs = Number(paceMatch[2]);
    if (mins >= 2 && mins <= 25 && secs >= 0 && secs <= 59) {
      return mins * 60 + secs;
    }
  }

  const cleaned = trimmed.replace(UNIT_SUFFIX_RE, '').trim();
  if (!cleaned || !STRICT_NUMBER_RE.test(cleaned)) {
    return undefined;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

export function parseSequence(raw: unknown): number[] {
  if (raw === null || raw === undefined) {
    return [];
  }

  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? [raw] : [];
  }

  if (Array.isArray(raw)) {
    const result: number[] = [];
    for (const item of raw) {
      if (typeof item === 'number') {
        if (Number.isFinite(item) && item > 0) {
          result.push(item);
        }
      } else if (typeof item === 'string') {
        const nested = parseSequence(item);
        result.push(...nested);
      }
    }
    return result;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parseSequence(parsed);
        }
      } catch {
        // Fall back to delimiter splitting
      }
    }

    const parts = trimmed.split(/[\r\n,;，；\s]+/);
    const result: number[] = [];
    for (const part of parts) {
      const num = extractNumberToken(part);
      if (num !== undefined && num > 0) {
        result.push(num);
      }
    }
    return result;
  }

  return [];
}

export function parseNumericField(raw: unknown): number | undefined {
  if (raw === null || raw === undefined) {
    return undefined;
  }

  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;

    const hmsMatch = trimmed.match(/^(\d{1,2}):([0-5]?\d):([0-5]?\d)$/);
    if (hmsMatch) {
      const h = Number(hmsMatch[1]);
      const m = Number(hmsMatch[2]);
      const s = Number(hmsMatch[3]);
      return h * 3600 + m * 60 + s;
    }

    const msMatch = trimmed.match(/^(\d{1,3}):([0-5]?\d)$/);
    if (msMatch) {
      const m = Number(msMatch[1]);
      const s = Number(msMatch[2]);
      return m * 60 + s;
    }

    const numMatch = trimmed.match(/^([+-]?(?:\d+\.?\d*|\.\d+))/);
    if (numMatch) {
      const num = Number(numMatch[1]);
      return Number.isFinite(num) ? num : undefined;
    }
  }

  return undefined;
}
