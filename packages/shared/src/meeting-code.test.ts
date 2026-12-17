import { describe, expect, it } from 'vitest';
import { generateMeetingCode, isValidMeetingCode, normalizeMeetingCode } from './meeting-code';

describe('meeting codes', () => {
  it('generates valid codes', () => {
    for (let i = 0; i < 200; i++) {
      expect(isValidMeetingCode(generateMeetingCode())).toBe(true);
    }
  });

  it('uses the injected random source deterministically', () => {
    const code = generateMeetingCode((n) => new Uint8Array(n).fill(0));
    expect(code).toBe('aaa-aaaa-aaa');
  });

  it.each([
    ['abc-defg-hij', 'abc-defg-hij'],
    ['  ABC-DEFG-HIJ ', 'abc-defg-hij'],
    ['abcdefghij', 'abc-defg-hij'],
    ['https://meetly.app/abc-defg-hij', 'abc-defg-hij'],
    ['http://localhost:8080/abc-defg-hij?x=1', 'abc-defg-hij'],
    ['localhost:8080/abc-defg-hij', 'abc-defg-hij'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeMeetingCode(input)).toBe(expected);
  });

  it.each(['', 'abc', 'abc-defg-hi1', 'abcdefghijk', '123-4567-890', 'https://x.com/'])(
    'rejects %s',
    (input) => {
      expect(normalizeMeetingCode(input)).toBeNull();
    },
  );
});
