const AVATAR_COLORS = [
  '#1a73e8',
  '#e8710a',
  '#188038',
  '#d01884',
  '#9334e6',
  '#12b5cb',
  '#c5221f',
  '#7b5cff',
  '#00897b',
  '#5f6368',
];

/** Deterministic avatar colour for a display name. */
export function colorFromName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]![0] ?? '';
  return first.toUpperCase();
}

export function formatClock(date: Date, locale?: string): string {
  return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

export function formatDateLong(date: Date, locale?: string): string {
  return date.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function meetingUrl(code: string, origin = window.location.origin): string {
  return `${origin}/${code}`;
}

/** Pluralise a simple English noun. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
