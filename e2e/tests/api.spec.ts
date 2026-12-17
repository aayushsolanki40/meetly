import { expect, test } from '@playwright/test';

test.describe('REST API', () => {
  test('health endpoint reports ok', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.ok()).toBeTruthy();
    expect(await res.json()).toMatchObject({ status: 'ok' });
  });

  test('client config exposes ICE servers and limits', async ({ request }) => {
    const body = await (await request.get('/api/config')).json();
    expect(Array.isArray(body.iceServers)).toBe(true);
    expect(body.maxParticipants).toBeGreaterThanOrEqual(2);
  });

  test('creates and looks up meetings', async ({ request }) => {
    const created = await (await request.post('/api/meetings')).json();
    expect(created.code).toMatch(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
    const fetched = await request.get(`/api/meetings/${created.code}`);
    expect(fetched.ok()).toBeTruthy();
    expect(await fetched.json()).toMatchObject({ code: created.code, participantCount: 0 });
  });

  test('returns 404 for unknown meetings', async ({ request }) => {
    expect((await request.get('/api/meetings/zzz-zzzz-zzz')).status()).toBe(404);
  });
});
