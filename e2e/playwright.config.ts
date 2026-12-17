import { defineConfig, devices } from '@playwright/test';

/**
 * BASE_URL set  → test an already running deployment (e.g. Docker on :8080).
 * BASE_URL unset → start the compiled API, which also serves the built web app.
 * Run `pnpm build` first.
 */
const externalBaseUrl = process.env.BASE_URL;
const WEB_PORT = 4173;
const baseURL = externalBaseUrl ?? `http://localhost:${WEB_PORT}`;

const mediaFlags = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--auto-select-desktop-capture-source=Entire screen',
  '--auto-accept-this-tab-capture',
  '--autoplay-policy=no-user-gesture-required',
  '--disable-features=WebRtcHideLocalIpsWithMdns',
];

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'],
    launchOptions: { args: mediaFlags },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testIgnore: /responsive\.spec\.ts/,
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
      testMatch: /responsive\.spec\.ts/,
    },
  ],
  // Single process: the compiled API serves the built SPA (STATIC_DIR) on one
  // origin, exactly like the nginx gateway does in Docker.
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'node ../apps/api/dist/main.js',
        url: `${baseURL}/api/health`,
        reuseExistingServer: false,
        timeout: 60_000,
        stdout: 'ignore',
        stderr: 'pipe',
        env: {
          NODE_ENV: 'test',
          API_PORT: String(WEB_PORT),
          STATIC_DIR: '../apps/web/dist',
          STUN_URLS: '',
          LOG_LEVEL: 'warn',
          RATE_LIMIT_PER_MINUTE: '100000',
          CORS_ORIGINS: '*',
        },
      },
});
