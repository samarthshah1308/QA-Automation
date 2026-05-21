'use strict';
'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });




/**
 * Pre-test hook:
 *  1. Generates a unique run ID (YYYYMMDD-HHmmss).
 *  2. Removes the oldest run folder when 3 are already stored.
 *  3. Creates the new empty run folder so Playwright writes into it.
 *  4. Writes reports/.state.json so playwright.config.js & enhance-html-report.js
 *     know which folder belongs to the current run.
 *
 * Max runs stored: 3  (configurable via MAX_RUNS below)
 */

const fs   = require('fs');


const MAX_RUNS = Number(process.env.MAX_RUNS) || 3;
const REPORTS_DIR = path.join(__dirname, '..', 'reports');
const STATE_FILE  = path.join(REPORTS_DIR, '.state.json');

// ── Helpers ──────────────────────────────────────────────────────────────────
function pad(n) { return String(n).padStart(2, '0'); }

function generateRunId() {
  const d = new Date();
  return (
    d.getFullYear() + '' +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    '-' +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds())
  );
}

function formatLabel(id) {
  // "20240507-143022" → "07 May 2024, 14:30:22"
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const [datePart, timePart] = id.split('-');
  const yr  = datePart.slice(0, 4);
  const mo  = parseInt(datePart.slice(4, 6), 10);
  const dy  = datePart.slice(6, 8);
  const hh  = timePart.slice(0, 2);
  const mm  = timePart.slice(2, 4);
  const ss  = timePart.slice(4, 6);
  return `${dy} ${months[mo - 1]} ${yr}, ${hh}:${mm}:${ss}`;
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (error) {
    console.warn(`[report-manager] Could not read state file: ${error.message}`);
  }
  return { runs: [] };
}

function removeOldRunFolder(id) {
  const dir = path.join(REPORTS_DIR, id);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`[report-manager] Removed oldest run: ${id}`);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const state = loadState();

// Rotate: drop oldest when already at MAX_RUNS
while (state.runs.length >= MAX_RUNS) {
  const oldest = state.runs.shift();
  removeOldRunFolder(oldest.id);
}

// Generate a new unique run ID (retry if collision, extremely unlikely)
let runId = generateRunId();
while (fs.existsSync(path.join(REPORTS_DIR, runId))) {
  // Wait 1 second and try again (same-second collision guard)
  const start = Date.now();
  while (Date.now() - start < 1000) { /* spin */ }
  runId = generateRunId();
}

// Create the empty folder — Playwright HTML reporter will write into it
fs.mkdirSync(path.join(REPORTS_DIR, runId), { recursive: true });

// Append new run entry
state.currentRunId = runId;
state.runs.push({
  id:        runId,
  label:     formatLabel(runId),
  timestamp: Date.now(),
  stats:     null,   // populated by enhance-html-report.js after the run
});

fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');

console.log(
  `[report-manager] Run ${runId} started` +
  ` (${state.runs.length}/${MAX_RUNS} slots used)`
);
