import { describe, expect, it } from 'vitest';
import { colorFromName, initials, meetingUrl, plural } from '../format';

describe('format helpers', () => {
  it('derives initials', () => {
    expect(initials('ada lovelace')).toBe('A');
    expect(initials('  ')).toBe('?');
  });

  it('produces stable avatar colours', () => {
    expect(colorFromName('Alice')).toBe(colorFromName('Alice'));
    expect(colorFromName('Alice')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('builds meeting URLs', () => {
    expect(meetingUrl('abc-defg-hij', 'https://meetly.app')).toBe(
      'https://meetly.app/abc-defg-hij',
    );
  });

  it('pluralises', () => {
    expect(plural(1, 'person', 'people')).toBe('1 person');
    expect(plural(3, 'person', 'people')).toBe('3 people');
    expect(plural(2, 'tile')).toBe('2 tiles');
  });
});
