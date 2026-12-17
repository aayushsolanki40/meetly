/** Meeting codes look like `abc-defg-hij` (3-4-3 lowercase letters). */
export const MEETING_CODE_PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

export function isValidMeetingCode(code: unknown): code is string {
  return typeof code === 'string' && MEETING_CODE_PATTERN.test(code);
}

/**
 * Generates a random meeting code. Accepts an injectable random source so it
 * can use `crypto.getRandomValues` in both Node and the browser.
 */
export function generateMeetingCode(
  randomInts: (count: number) => ArrayLike<number> = defaultRandomInts,
): string {
  const bytes = randomInts(10);
  const letters = Array.from({ length: 10 }, (_, i) => ALPHABET[(bytes[i] ?? 0) % ALPHABET.length]);
  return `${letters.slice(0, 3).join('')}-${letters.slice(3, 7).join('')}-${letters.slice(7).join('')}`;
}

function defaultRandomInts(count: number): Uint8Array {
  const out = new Uint8Array(count);
  globalThis.crypto.getRandomValues(out);
  return out;
}

/**
 * Normalises free-form user input — a bare code, a code without dashes, or a
 * full meeting link — into a canonical meeting code. Returns `null` when the
 * input cannot be interpreted as a meeting code.
 */
export function normalizeMeetingCode(input: string): string | null {
  if (!input) return null;
  let value = input.trim().toLowerCase();

  // Full link → take the last path segment.
  if (/^https?:\/\//.test(value) || value.includes('/')) {
    try {
      const url = new URL(value.startsWith('http') ? value : `https://${value}`);
      value = url.pathname.split('/').filter(Boolean).pop() ?? '';
    } catch {
      return null;
    }
  }

  const letters = value.replace(/[^a-z]/g, '');
  if (letters.length !== 10 || /[^a-z-\s]/.test(value)) return null;

  const code = `${letters.slice(0, 3)}-${letters.slice(3, 7)}-${letters.slice(7)}`;
  return isValidMeetingCode(code) ? code : null;
}
