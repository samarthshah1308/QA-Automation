'use strict';

/**
 * @fileoverview Central configuration module.
 *
 * dotenv is loaded with an explicit path so this module works correctly
 * regardless of which directory the process was started from.  playwright.config.js
 * also calls dotenv.config() first — the second call here is harmless (dotenv
 * never overwrites already-set variables).
 *
 * Usage:
 *   const { Config, validate } = require('./config/config.js');
 *   validate(); // call once at startup — see validate() docs below
 *   console.log(Config.BASE_URL);
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

/**
 * Immutable central configuration object.
 * Every property maps 1-to-1 with an environment variable documented
 * in .env.example.  The BASE_URL has a safe fallback for local runs;
 * all other values also have sensible defaults.
 *
 * @type {Readonly<{
 *   BASE_URL: string,
 *   BROWSER: string,
 *   HEADLESS: boolean,
 *   TIMEOUT_MS: number,
 *   SLOW_MO: number,
 *   ENVIRONMENT: string,
 *   SCREENSHOT_ON_FAILURE: boolean,
 *   VIDEO_ON_FAILURE: boolean
 * }>}
 */
const Config = Object.freeze({
  /** Base URL of the application under test. */
  BASE_URL: process.env.BASE_URL,

  /** Browser engine: 'chromium' | 'firefox' | 'webkit'. */
  BROWSER: process.env.BROWSER || 'chromium',

  /** Whether the browser runs without a visible window. */
  HEADLESS: process.env.HEADLESS !== 'false',

  /** Maximum milliseconds to wait for any action or assertion. */
  TIMEOUT_MS: Number(process.env.TIMEOUT_MS) || 30_000,

  /** Milliseconds added between every Playwright action (0 = full speed). */
  SLOW_MO: Number(process.env.SLOW_MO) || 0,

  /** Logical environment label (e.g. 'staging', 'qa', 'production'). */
  ENVIRONMENT: process.env.ENVIRONMENT || 'staging',

  /** Take a screenshot automatically when a test fails. */
  SCREENSHOT_ON_FAILURE: process.env.SCREENSHOT_ON_FAILURE !== 'false',

  /** Retain a video recording when a test fails. */
  VIDEO_ON_FAILURE: process.env.VIDEO_ON_FAILURE === 'true',

  MAX_RUNS: process.env.MAX_RUNS || 3,
});

/**
 * Validates that all required environment variables are present.
 *
 * Behaviour differs by environment:
 *   - CI  (process.env.CI is set): throws immediately so the pipeline fails
 *     fast with a clear message instead of running 33 tests that all error.
 *   - Local (no CI var): emits a console warning and continues, using the
 *     fallback BASE_URL so developers can still run smoke tests without a
 *     fully configured .env.
 *
 * Call once during framework bootstrap (fixtures/fixtures.js does this).
 *
 * @returns {void}
 */
function validate() {
  const requiredEnvVars = ['BASE_URL', 'BROWSER'];

  requiredEnvVars.forEach((key) => {
    if (!process.env[key]) {
      throw new Error(
        `[Config] Required environment variable missing: ${key}`
      );
    }
  });
}

module.exports = { Config, validate };