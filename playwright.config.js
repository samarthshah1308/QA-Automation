'use strict';

// npx playwright test --project=chromium        ← stable single-browser run
// npx playwright test --project=firefox
// npx playwright test --project=webkit
// npx playwright test --workers=3               ← all browsers in parallel

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const { validate } = require('./config/config');

validate();

// Codex + V: load .env before defineConfig reads process.env values.
const { defineConfig, devices } = require('@playwright/test');

// Codex + V: VIDEO_ON_FAILURE controls whether failed-test videos are retained.
const videoMode = process.env.VIDEO_ON_FAILURE === 'true' ? 'retain-on-failure' : 'off';

function isReadOnlyPlaywrightCommand() {
  return process.argv.some(arg => ['--list', '-h', '--help'].includes(arg));
}

// Use the run ID created by scripts/run-tests.js for normal framework runs.
// Direct Playwright commands write to reports/current and do not rotate history.
function resolveHtmlOutputFolder() {
  if (process.env.PW_RUN_ID) {
    return path.join(__dirname, 'reports', process.env.PW_RUN_ID);
  }

  return path.join(__dirname, 'reports', 'current');
}

function resolveReporters() {
  if (isReadOnlyPlaywrightCommand()) {
    return [['list']];
  }

  return [
    ['html', { outputFolder: resolveHtmlOutputFolder(), open: 'never' }],
    ['list'],
  ];
}

module.exports = defineConfig({
  globalTeardown: path.join(__dirname, 'scripts', 'global-teardown.js'),

  testDir: './tests',

  timeout: 90000,

  fullyParallel: false,

  // ✅ FIX: truthy check works with CI=true, CI=1, CI=yes (all common CI systems)
  forbidOnly: !!process.env.CI,

  // ✅ FIX: more retries in CI to absorb network flakiness on the shared test site
  retries: process.env.CI ? 2 : 1,

  // Pin to 1 worker always — automationexercise.com is a shared external site.
  // Multiple parallel workers cause rate-limiting, session conflicts, and 15s
  // action timeouts that make tests fail non-deterministically.
  // Use `npm run test:parallel` only for isolated local apps, not this demo site.
  workers: 1,

  reporter: resolveReporters(),

  use: {
    baseURL:           process.env.BASE_URL,
    testIdAttribute:   'data-test',

    // ✅ FIX: read HEADLESS from env so `npm run test:headed` actually works
    headless:          process.env.HEADLESS !== 'false',

    navigationTimeout: 60000,
    actionTimeout:     15000,
    trace:             'on-first-retry',

    // ✅ FIX: set to 'off' — screenshotHook.js handles screenshots with custom
    //         naming and report attachment; 'only-on-failure' here caused duplicates
    screenshot:        'off',

    video:             videoMode,
  },

  expect: {
    timeout: 15000,
  },

  projects: (() => {
    const all = [
      { name: 'chromium', use: { ...devices['Desktop Chrome']  } },
      { name: 'firefox',  use: { ...devices['Desktop Firefox'] } },
      { name: 'webkit',   use: { ...devices['Desktop Safari']  } },
    ];
    const browsers = (process.env.BROWSER || '')
      .split(',')
      .map(b => b.trim())
      .filter(Boolean);

    // Codex + V: allow BROWSER=chromium,firefox while keeping blank = all browsers.
    return browsers.length > 0 ? all.filter(p => browsers.includes(p.name)) : all;
  })(),
});
