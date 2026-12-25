import { defineConfig } from '@playwright/test';

// End to end at 375 and 1440 against the built standalone server, a fresh database and the kit's fake hub
// (tests/e2e/stack.ts). One worker: the specs of a width share one database. Flaky is failure: no retries.
// npm run e2e runs the two widths side by side, each on its own stack (scripts/e2e.sh). One run by hand:
//   DATABASE_URL=postgres://... [WEB_PORT=3105] npx playwright test --project phone-375
const PORT = process.env.WEB_PORT ?? '3105';
export default defineConfig({
  testDir: 'tests/e2e', testMatch: '*.spec.ts', workers: 1, retries: 0, forbidOnly: true, timeout: 45_000, reporter: [['list']],
  globalSetup: './tests/e2e/stack.ts',
  // CI keeps no trace files, so it does not spend time recording them
  use: { baseURL: `http://localhost:${PORT}`, trace: process.env.CI ? 'off' : 'retain-on-failure', ignoreHTTPSErrors: true },
  projects: [
    { name: 'phone-375', use: { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true } },
    { name: 'desktop-1440', use: { viewport: { width: 1440, height: 900 } } }
  ]
});
