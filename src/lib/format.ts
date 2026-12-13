export function safeRound(val?: number, decimals = 0): number | undefined {
  if (val === undefined || val === null || !Number.isFinite(val)) {
    return undefined;
  }
  const factor = 10 ** decimals;
  return Math.round(val * factor) / factor;
}

export function formatPace(secPerKm?: number): string {
  if (secPerKm === undefined || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return '—';
  }
  const rounded = Math.round(secPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}'${String(secs).padStart(2, '0')}"`;
}

export function formatDuration(sec?: number): string {
  if (sec === undefined || !Number.isFinite(sec) || sec <= 0) {
    return '—';
  }
  const total = Math.round(sec);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdown(sec?: number): string {
  if (sec === undefined || !Number.isFinite(sec) || sec < 0) {
    return '00:00';
  }
  const total = Math.round(sec);
  if (total === 0) {
    return '00:00';
  }
  return formatDuration(total);
}

export function formatDistance(km?: number): string {
  if (km === undefined || !Number.isFinite(km) || km <= 0) {
    return '—';
  }
  return km.toFixed(2);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso || '—';
  }
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hh}:${mm}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso || '—';
  }
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return `${month}/${day}`;
}

export function formatTimeAgo(iso: string, nowMs = Date.now()): string {
  const target = new Date(iso);
  const ts = target.getTime();
  if (Number.isNaN(ts)) return '';

  const now = new Date(nowMs);
  const targetDayStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const nowDayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  const diffDays = Math.round((nowDayStart - targetDayStart) / 86_400_000);
  if (diffDays < 0) return formatShortDate(iso);
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays}天前`;
  return formatShortDate(iso);
}
