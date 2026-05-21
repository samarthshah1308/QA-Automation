'use strict';

/**
 * Universal test runner wrapper.
 * Runs the full pipeline for EVERY test command:
 *
 *   1. report-manager.js  — rotate old runs, create new run folder
 *   2. playwright test    — run tests (env vars like BROWSER/HEADLESS pass through)
 *   3. enhance-html-report.js — inject dashboard into the fresh HTML report
 *
 * Extra CLI args are forwarded directly to playwright test:
 *   node run-tests.js --grep @smoke --workers 2
 *   node run-tests.js tests/saucedemo_login.spec.js
 */

const { spawnSync } = require('child_process');
const fs            = require('fs');
const path          = require('path');

const SCRIPTS = path.join(__dirname);
const args = process.argv.slice(2);

function isReadOnlyPlaywrightCommand(extraArgs) {
  return extraArgs.some(arg => ['--list', '-h', '--help'].includes(arg));
}

function run(script, args) {
  const result = spawnSync(
    process.execPath,              // same `node` binary
    [path.join(SCRIPTS, script), ...args],
    { stdio: 'inherit', env: process.env }
  );
  return result.status ?? 0;
}

function runPlaywright(extraArgs) {
  const result = spawnSync(
    'npx',
    ['playwright', 'test', ...extraArgs],
    { stdio: 'inherit', shell: true, env: process.env }
  );
  return result.status ?? 0;
}

// ── Pipeline ─────────────────────────────────────────────────────────────────
const readOnlyCommand = isReadOnlyPlaywrightCommand(args);

if (!readOnlyCommand) {
  run('report-manager.js', []);
}

// Pass the run ID to playwright so playwright.config.js skips inline bootstrap
if (!readOnlyCommand) {
  try {
    const state = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'reports', '.state.json'), 'utf8')
    );
    if (state.currentRunId) process.env.PW_RUN_ID = state.currentRunId;
  } catch (error) {
    console.warn(`[run-tests] Could not read report state: ${error.message}`);
  }
}

const pwExitCode = runPlaywright(args);

// Always run enhance directly here as well — globalTeardown handles the npx path,
// this handles the node scripts/run-tests.js path. enhance-html-report is idempotent.
if (!readOnlyCommand) {
  run('enhance-html-report.js', []);
}

process.exit(pwExitCode);
