import { beforeEach, describe, expect, it } from 'vitest';
import { loadPreferences, savePreferences } from '../preferences';

describe('preferences', () => {
  beforeEach(() => localStorage.clear());

  it('returns defaults when nothing is stored', () => {
    expect(loadPreferences()).toEqual({ displayName: '', audioEnabled: true, videoEnabled: true });
  });

  it('merges partial updates', () => {
    savePreferences({ displayName: 'Ada' });
    savePreferences({ videoEnabled: false });
    expect(loadPreferences()).toMatchObject({
      displayName: 'Ada',
      videoEnabled: false,
      audioEnabled: true,
    });
  });

  it('survives corrupted storage', () => {
    localStorage.setItem('meetly:prefs', '{nope');
    expect(loadPreferences().displayName).toBe('');
  });
});
