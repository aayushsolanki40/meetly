import { buildAppConfig } from './app-config';
import { validateEnv } from './env.validation';

describe('configuration', () => {
  it('applies defaults', () => {
    const cfg = buildAppConfig(validateEnv({}));
    expect(cfg.port).toBe(3000);
    expect(cfg.maxParticipants).toBe(8);
    expect(cfg.corsOrigins).toBe('*');
    expect(cfg.iceServers).toEqual([{ urls: ['stun:stun.l.google.com:19302'] }]);
  });

  it('parses lists and TURN credentials', () => {
    const cfg = buildAppConfig(
      validateEnv({
        CORS_ORIGINS: 'http://a.com, http://b.com',
        STUN_URLS: '',
        TURN_URLS: 'turn:t.example.com:3478',
        TURN_USERNAME: 'u',
        TURN_CREDENTIAL: 'p',
        SWAGGER_ENABLED: 'false',
      }),
    );
    expect(cfg.corsOrigins).toEqual(['http://a.com', 'http://b.com']);
    expect(cfg.iceServers).toEqual([
      { urls: ['turn:t.example.com:3478'], username: 'u', credential: 'p' },
    ]);
    expect(cfg.swaggerEnabled).toBe(false);
  });

  it('rejects invalid values', () => {
    expect(() => validateEnv({ API_PORT: 'abc' })).toThrow(/API_PORT/);
    expect(() => validateEnv({ MAX_PARTICIPANTS: '1' })).toThrow(/MAX_PARTICIPANTS/);
    expect(() => validateEnv({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
