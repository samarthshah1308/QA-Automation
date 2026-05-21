'use strict';

/**
 * Post-test hook:
 *  1. Reads the current run ID from reports/.state.json.
 *  2. Extracts test stats from the embedded ZIP and updates state.json.
 *  3. Injects an Allure-style dashboard into the report HTML.
 *
 * Idempotent — safe to run multiple times on the same file.
 */

const fs   = require('fs');
const path = require('path');
const zlib = require('zlib');

const REPORTS_DIR = path.join(__dirname, '..', 'reports');
const STATE_FILE  = path.join(REPORTS_DIR, '.state.json');

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (_) { return null; }
}

const state = loadState();
if (!state || !state.currentRunId) {
  console.log('[enhance-report] No .state.json found — skipping.');
  process.exit(0);
}

const REPORT_FILE = path.join(REPORTS_DIR, state.currentRunId, 'index.html');
if (!fs.existsSync(REPORT_FILE)) {
  console.log('[enhance-report] Report file not found:', REPORT_FILE, '— skipping.');
  process.exit(0);
}

let html = fs.readFileSync(REPORT_FILE, 'utf8');
if (html.includes('id="pw-dashboard"')) {
  console.log('[enhance-report] Already enhanced — skipping.');
  process.exit(0);
}

// ── ZIP / stats extraction ────────────────────────────────────────────────────
function extractFileFromZip(buf, targetName) {
  let offset = 0;
  while (offset < buf.length - 4) {
    if (buf[offset]!==0x50||buf[offset+1]!==0x4B||buf[offset+2]!==0x03||buf[offset+3]!==0x04) { offset++; continue; }
    const compression = buf.readUInt16LE(offset + 8);
    const compSize    = buf.readUInt32LE(offset + 18);
    const fnLen       = buf.readUInt16LE(offset + 26);
    const extraLen    = buf.readUInt16LE(offset + 28);
    const fileName    = buf.slice(offset + 30, offset + 30 + fnLen).toString('utf8');
    const dataStart   = offset + 30 + fnLen + extraLen;
    const compData    = buf.slice(dataStart, dataStart + compSize);
    if (fileName === targetName) {
      if (compression === 0) return compData.toString('utf8');
      if (compression === 8) return zlib.inflateRawSync(compData).toString('utf8');
      return null;
    }
    offset = dataStart + compSize;
  }
  return null;
}

function extractStats(htmlContent) {
  try {
    const marker = 'data:application/zip;base64,';
    const si = htmlContent.indexOf(marker);
    if (si < 0) return null;
    const ei = htmlContent.indexOf('</template>', si);
    if (ei < 0) return null;
    const b64 = htmlContent.slice(si + marker.length, ei).trim();
    const buf = Buffer.from(b64, 'base64');
    const reportJson = extractFileFromZip(buf, 'report.json');
    if (!reportJson) return null;
    const report = JSON.parse(reportJson);
    const s = report.stats || {};
    return {
      total:     s.total      || 0,
      passed:    s.expected   || 0,
      failed:    s.unexpected || 0,
      skipped:   s.skipped    || 0,
      flaky:     s.flaky      || 0,
      duration:  report.duration    || 0,
      browsers:  report.projectNames || [],
      startTime: report.startTime   || Date.now(),
    };
  } catch (_) { return null; }
}

function fmtDurNode(ms) {
  if (!ms) return '—';
  return ms < 1000 ? ms + 'ms' : (ms / 1000).toFixed(2) + 's';
}

// ── Update current run stats before baking ────────────────────────────────────
const runId       = state.currentRunId;
const freshStats  = extractStats(html);
const runEntry    = state.runs.find(r => r.id === runId);
if (runEntry && freshStats) runEntry.stats = freshStats;

const bakedStateJson = JSON.stringify(state);

// ── CDN scripts + CSS injected before </head> ─────────────────────────────────
const HEAD_INJECT = `  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>
  <script>document.documentElement.style.display='none';setTimeout(()=>document.documentElement.style.display='block',100);</script>
  <style>
    /* Content protection */
    body { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; }
    body::before { content: ''; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: #000; z-index: 99999; display: none; }
    @media print { body::before { display: block !important; } }
    /* ═══════════════════════════════════════════════════════════════
       NEW PREMIUM UI — Linear / Vercel / Datadog inspired
       ═══════════════════════════════════════════════════════════════ */
    
    /* ── Design Tokens ─────────────────────────────────────────────── */
    :root {
      /* Background layers — deep space with subtle warmth */
      --bg-base: #030712;
      --bg-elevated: #0a0f1c;
      --bg-surface: #111827;
      --bg-surface-hover: #1a2332;
      --bg-overlay: rgba(3, 7, 18, 0.85);

      /* Borders — ultra subtle */
      --border-subtle: rgba(255, 255, 255, 0.04);
      --border-default: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.12);

      /* Text — cool white scale */
      --text-primary: #f8fafc;
      --text-secondary: #94a3b8;
      --text-tertiary: #64748b;
      --text-muted: #475569;

      /* Accents — muted neon, less saturated */
      --accent-purple: #a78bfa;
      --accent-purple-dark: #8b5cf6;
      --accent-purple-glow: rgba(139, 92, 246, 0.3);

      --accent-green: #4ade80;
      --accent-green-dark: #22c55e;
      --accent-green-glow: rgba(34, 197, 94, 0.25);

      --accent-red: #f87171;
      --accent-red-dark: #ef4444;
      --accent-red-glow: rgba(239, 68, 68, 0.25);

      --accent-yellow: #facc15;
      --accent-yellow-dark: #eab308;
      --accent-yellow-glow: rgba(234, 179, 8, 0.25);

      --accent-orange: #fb923c;
      --accent-orange-dark: #f97316;
      --accent-orange-glow: rgba(249, 115, 22, 0.25);

      --accent-cyan: #22d3ee;
      --accent-cyan-dark: #06b6d4;
      --accent-cyan-glow: rgba(6, 182, 212, 0.25);

      /* Spacing — 4px base */
      --space-1: 0.25rem; --space-2: 0.5rem; --space-3: 0.75rem;
      --space-4: 1rem;    --space-5: 1.25rem; --space-6: 1.5rem;
      --space-8: 2rem;    --space-10: 2.5rem; --space-12: 3rem;

      /* Radius — pill-like soft */
      --radius-sm: 8px;   --radius-md: 12px;
      --radius-lg: 16px;  --radius-xl: 24px;
      --radius-full: 9999px;

      /* Shadows — layered depth */
      --shadow-sm: 0 1px 2px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.02);
      --shadow-md: 0 4px 12px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03);
      --shadow-lg: 0 8px 24px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04);
      --shadow-xl: 0 16px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05);
      --shadow-glow-purple: 0 0 20px var(--accent-purple-glow);
      --shadow-glow-green: 0 0 20px var(--accent-green-glow);

      /* Typography */
      --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --font-mono: 'JetBrains Mono', 'SF Mono', Monaco, 'Cascadia Code', Consolas, monospace;

      /* Transitions — snappy */
      --transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
      --transition-base: 250ms cubic-bezier(0.4, 0, 0.2, 1);
      --transition-slow: 400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* ── Reset ─────────────────────────────────────────────────────── */
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      min-height: 100%;
      overflow-x: hidden;
      background: var(--bg-base);
      font-family: var(--font-sans);
      color: var(--text-primary);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      display: block !important;
    }

    /* ── Nuclear: every element inside #root loses max-width ────────── */
    #root, #root * {
      max-width: 100% !important;
      box-sizing: border-box !important;
    }
    #root > div, #root > div > div {
      width: 100% !important;
      max-width: 100% !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
    }
    .vbox, .hbox,
    [class*="App__"], [class*="report__"], [class*="chip__"],
    [class*="listItem"], [class*="treeItem"], [class*="toolbar"],
    [class*="filter"], [class*="suiteItem"], [class*="testItem"],
    [class*="testCase"], [class*="testFile"], [class*="searchInput"],
    [class*="stats"], [class*="header"], [class*="tab"] {
      max-width: 100% !important;
      width: 100% !important;
    }
    body > *,
    [class*="Container"], [class*="container"],
    [class*="Wrapper"], [class*="wrapper"],
    [class*="Layout"], [class*="layout"],
    [class*="Inner"], [class*="inner"] {
      max-width: 100% !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
    }

    /* ── Layout wrapper ────────────────────────────────────────────── */
    .pw-main-wrap {
      width: 100vw !important;
      max-width: 100vw !important;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      margin: 0 !important;
      padding: 0 !important;
      background:
        radial-gradient(ellipse 120% 80% at 20% 0%, rgba(139, 92, 246, 0.08), transparent 60%),
        radial-gradient(ellipse 80% 60% at 80% 100%, rgba(6, 182, 212, 0.06), transparent 50%),
        radial-gradient(ellipse 60% 40% at 50% 50%, rgba(34, 197, 94, 0.03), transparent 50%),
        linear-gradient(180deg, var(--bg-base) 0%, #050a14 50%, var(--bg-base) 100%);
    }

    #pw-dashboard {
      font-family: var(--font-sans);
      color: var(--text-primary);
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100vw !important;
      max-width: 100vw !important;
      margin: 0 !important;
      padding: 0 !important;
    }

    /* ── Header — floating glass pill ──────────────────────────────── */
    .dash-header {
      position: sticky;
      top: 16px;
      z-index: 200;
      width: calc(100vw - 48px) !important;
      max-width: calc(100vw - 48px) !important;
      height: 60px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      margin: 16px auto 0;
      background: rgba(17, 24, 39, 0.6);
      backdrop-filter: blur(20px) saturate(1.5);
      -webkit-backdrop-filter: blur(20px) saturate(1.5);
      border: 1px solid var(--border-default);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-lg);
    }
    .dash-header-left { display: flex; align-items: center; gap: 14px; }
    .dash-logo {
      width: 34px; height: 34px;
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      border-radius: var(--radius-md);
      display: flex; align-items: center; justify-content: center;
      font-size: 14px; font-weight: 800; color: #fff; flex-shrink: 0;
      box-shadow: 0 0 12px var(--accent-purple-glow);
      position: relative;
      overflow: hidden;
    }
    .dash-logo::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, transparent 40%, rgba(255,255,255,0.2) 50%, transparent 60%);
      animation: shimmer 3s infinite;
    }
    @keyframes shimmer {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(100%); }
    }
    .dash-title    { font-size: 15px; font-weight: 700; color: var(--text-primary); letter-spacing: -0.3px; }
    .dash-subtitle { font-size: 11px; color: var(--text-tertiary); margin-top: 2px; font-weight: 500; letter-spacing: 0.3px; }
    .dash-actions  { display: flex; align-items: center; gap: 12px; }

    /* ── Body ───────────────────────────────────────────────────────── */
    .dash-body {
      flex: 1;
      width: 100vw !important;
      max-width: 100vw !important;
      margin: 0 auto;
      padding: clamp(20px, 3vw, 40px) clamp(16px, 3vw, 32px);
    }

    /* ── URL badge — pill style ─────────────────────────────────────── */
    .url-status-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 5px 12px; border-radius: var(--radius-full);
      font-size: 11px; font-weight: 600; letter-spacing: 0.3px;
      transition: var(--transition-fast);
      border: 1px solid transparent;
    }
    .url-status-badge.deployed {
      background: rgba(34, 197, 94, 0.1);
      color: var(--accent-green);
      border-color: rgba(34, 197, 94, 0.2);
      box-shadow: 0 0 12px var(--accent-green-glow);
    }
    .url-status-badge.local {
      background: rgba(234, 179, 8, 0.1);
      color: var(--accent-yellow);
      border-color: rgba(234, 179, 8, 0.2);
    }
    .url-dot {
      width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0;
      animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    }
    .url-status-badge.deployed .url-dot {
      background: var(--accent-green);
      box-shadow: 0 0 8px var(--accent-green);
    }
    .url-status-badge.local .url-dot {
      background: var(--accent-yellow);
      animation: none;
    }
    @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(0.8); } }

    /* ── Share button — gradient pill ───────────────────────────────── */
    .share-btn {
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      color: #fff; border: none;
      padding: 8px 18px; border-radius: var(--radius-full);
      cursor: pointer; font-size: 13px; font-weight: 600;
      display: flex; align-items: center; gap: 8px;
      transition: all var(--transition-base);
      box-shadow: 0 2px 12px rgba(139, 92, 246, 0.4);
      position: relative; letter-spacing: 0.2px;
      overflow: hidden;
    }
    .share-btn::before {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
      transform: translateX(-100%);
      transition: transform 0.6s;
    }
    .share-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 24px rgba(139, 92, 246, 0.5);
    }
    .share-btn:hover::before { transform: translateX(100%); }
    .share-btn:active { transform: translateY(0); }
    .share-dropdown {
      position: absolute; top: calc(100% + 12px); right: 0;
      background: var(--bg-elevated);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-lg);
      padding: 8px; min-width: 220px;
      box-shadow: var(--shadow-xl);
      display: none; z-index: 2000;
      overflow: hidden;
      backdrop-filter: blur(16px);
    }
    .share-dropdown.open {
      display: block;
      animation: dropdownIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes dropdownIn {
      from { opacity:0; transform:translateY(-10px) scale(0.95); }
      to { opacity:1; transform:translateY(0) scale(1); }
    }
    .share-section-label {
      font-size: 10px; font-weight: 700; color: var(--text-muted);
      text-transform: uppercase; letter-spacing: 1.2px;
      padding: 6px 12px 4px;
    }
    .share-option {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; border-radius: var(--radius-md);
      cursor: pointer; font-size: 13px; font-weight: 500;
      color: var(--text-secondary);
      transition: all var(--transition-fast);
      text-decoration: none; white-space: nowrap;
      border: none; background: none; width: 100%; text-align: left;
    }
    .share-option:hover {
      background: rgba(255, 255, 255, 0.05);
      color: var(--text-primary);
    }
    .share-option svg { flex-shrink: 0; opacity: 0.9; }
    .share-divider { height: 1px; background: var(--border-default); margin: 6px 8px; }

    /* ── Stat cards — bento grid with glass cards ──────────────────── */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: clamp(12px, 1.5vw, 20px);
      margin-bottom: clamp(24px, 3vw, 40px);
      width: 100%;
    }
    .stat-card {
      background: rgba(17, 24, 39, 0.5);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: clamp(20px, 2vw, 28px);
      position: relative;
      overflow: hidden;
      transition: all var(--transition-base);
      display: flex;
      flex-direction: column;
      backdrop-filter: blur(8px);
    }
    .stat-card::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, var(--accent-color, #fff) 20%, var(--accent-color, #fff) 80%, transparent);
      opacity: 0.6;
    }
    .stat-card::after {
      content: '';
      position: absolute;
      top: -50%; left: -50%;
      width: 200%; height: 200%;
      background: radial-gradient(circle at center, var(--accent-glow, rgba(255,255,255,0.05)) 0%, transparent 70%);
      opacity: 0;
      transition: opacity var(--transition-base);
      pointer-events: none;
    }
    .stat-card:hover {
      transform: translateY(-4px) scale(1.02);
      border-color: var(--border-default);
      box-shadow: var(--shadow-lg), 0 0 30px var(--accent-glow, transparent);
    }
    .stat-card:hover::after { opacity: 1; }
    
    .stat-card.total    { --accent-color: var(--accent-purple); --accent-glow: var(--accent-purple-glow); }
    .stat-card.passed   { --accent-color: var(--accent-green);  --accent-glow: var(--accent-green-glow); }
    .stat-card.failed   { --accent-color: var(--accent-red);    --accent-glow: var(--accent-red-glow); }
    .stat-card.skipped  { --accent-color: var(--accent-yellow);   --accent-glow: var(--accent-yellow-glow); }
    .stat-card.flaky    { --accent-color: var(--accent-orange);   --accent-glow: var(--accent-orange-glow); }
    .stat-card.duration { --accent-color: var(--accent-cyan);    --accent-glow: var(--accent-cyan-glow); }

    .stat-label {
      font-size: 11px; font-weight: 600;
      color: var(--text-tertiary);
      text-transform: uppercase; letter-spacing: 1.2px;
      margin-bottom: 12px;
      display: flex; align-items: center; gap: 6px;
    }
    .stat-label::before {
      content: '';
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--accent-color);
      box-shadow: 0 0 6px var(--accent-color);
    }
    .stat-value {
      font-size: clamp(28px, 3vw, 36px);
      font-weight: 800; line-height: 1;
      letter-spacing: -1px;
      font-variant-numeric: tabular-nums;
      color: var(--text-primary);
    }
    .stat-card.total    .stat-value { color: var(--accent-purple); }
    .stat-card.passed   .stat-value { color: var(--accent-green); }
    .stat-card.failed   .stat-value { color: var(--accent-red); }
    .stat-card.skipped  .stat-value { color: var(--accent-yellow); }
    .stat-card.flaky    .stat-value { color: var(--accent-orange); }
    .stat-card.duration .stat-value { color: var(--accent-cyan); font-size: clamp(20px, 2.2vw, 26px); }
    .stat-meta {
      font-size: 11px; color: var(--text-tertiary);
      margin-top: 10px; font-weight: 500;
      letter-spacing: 0.2px;
    }

    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(20px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .stat-card { animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) both; }
    .stat-card:nth-child(1) { animation-delay: 0.05s; }
    .stat-card:nth-child(2) { animation-delay: 0.1s; }
    .stat-card:nth-child(3) { animation-delay: 0.15s; }
    .stat-card:nth-child(4) { animation-delay: 0.2s; }
    .stat-card:nth-child(5) { animation-delay: 0.25s; }
    .stat-card:nth-child(6) { animation-delay: 0.3s; }

    /* ── Charts row — asymmetric bento layout ───────────────────────── */
    .charts-main-row {
      display: grid;
      grid-template-columns: 380px 1fr;
      gap: clamp(16px, 2vw, 24px);
      margin-bottom: clamp(24px, 3vw, 40px);
      align-items: stretch;
      width: 100%;
    }
    .chart-card {
      background: rgba(17, 24, 39, 0.4);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: clamp(20px, 2vw, 28px);
      display: flex; flex-direction: column;
      transition: all var(--transition-base);
      backdrop-filter: blur(12px);
      position: relative;
      overflow: hidden;
    }
    .chart-card::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(139, 92, 246, 0.4), transparent);
    }
    .chart-card:hover {
      border-color: var(--border-default);
      box-shadow: var(--shadow-lg);
    }
    .chart-title {
      font-size: 12px; font-weight: 700;
      color: var(--text-secondary);
      text-transform: uppercase; letter-spacing: 1.5px;
      margin-bottom: 20px;
      display: flex; align-items: center; gap: 10px;
    }
    .chart-title::before {
      content: '';
      width: 8px; height: 8px; border-radius: 2px;
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      box-shadow: 0 0 8px var(--accent-purple-glow);
    }
    .chart-wrap {
      position: relative;
      height: 320px;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* ── Suites Table — modern data grid ────────────────────────────── */
    .suites-table-scroll {
      max-height: 360px;
      overflow-y: auto;
      border-radius: var(--radius-md);
      margin: -4px;
      padding: 4px;
    }
    .suites-table-scroll::-webkit-scrollbar { width: 4px; }
    .suites-table-scroll::-webkit-scrollbar-track { background: transparent; }
    .suites-table-scroll::-webkit-scrollbar-thumb {
      background: var(--border-strong);
      border-radius: var(--radius-full);
    }
    .suites-table-scroll::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }

    .suites-tbl {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0 4px;
      font-size: 13px;
    }
    .suites-tbl thead { position: sticky; top: 0; z-index: 10; }
    .suites-tbl th {
      text-align: left;
      padding: 12px 16px;
      font-size: 10px; font-weight: 700;
      color: var(--text-tertiary);
      text-transform: uppercase; letter-spacing: 1px;
      background: transparent;
      border-bottom: 1px solid var(--border-default);
      white-space: nowrap;
    }
    .suites-tbl th.center { text-align: center; }
    .suites-tbl tbody tr {
      background: rgba(17, 24, 39, 0.3);
      border-radius: var(--radius-md);
      transition: all var(--transition-fast);
    }
    .suites-tbl tbody tr:hover {
      background: rgba(139, 92, 246, 0.08);
      transform: translateX(4px);
    }
    .suites-tbl td {
      padding: 12px 16px;
      color: var(--text-secondary);
      vertical-align: middle;
      border-top: 1px solid transparent;
      border-bottom: 1px solid transparent;
      transition: all var(--transition-fast);
    }
    .suites-tbl tbody tr:first-child td:first-child { border-radius: var(--radius-md) 0 0 var(--radius-md); }
    .suites-tbl tbody tr:first-child td:last-child { border-radius: 0 var(--radius-md) var(--radius-md) 0; }
    .suite-name-cell {
      max-width: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 500;
      color: var(--text-primary);
      font-size: 13px;
    }
    .suite-num {
      text-align: center;
      font-family: var(--font-mono);
      font-size: 13px; font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .c-total  { color: var(--accent-purple); }
    .c-pass   { color: var(--accent-green); }
    .c-fail   { color: var(--accent-red); }
    .c-flaky  { color: var(--accent-orange); }
    .c-skip   { color: var(--accent-yellow); }

    /* ── Section separator — minimal line ─────────────────────────── */
    .pw-section-sep {
      padding: clamp(24px, 3vw, 40px) clamp(16px, 3vw, 32px) 0;
      width: 100vw !important;
      max-width: 100vw !important;
      margin: 0 auto;
    }
    .pw-section-sep-inner {
      display: flex;
      align-items: center;
      gap: 16px;
      padding-top: clamp(24px, 3vw, 32px);
      border-top: 1px solid var(--border-subtle);
    }
    .pw-section-sep-inner h2 {
      font-size: clamp(16px, 1.4vw, 20px);
      font-weight: 800;
      color: var(--text-primary);
      white-space: nowrap;
      margin: 0;
      letter-spacing: -0.3px;
    }
    .pw-section-sep-inner p {
      font-size: 13px;
      color: var(--text-tertiary);
      margin: 4px 0 0;
      font-weight: 500;
    }
    .pw-section-sep-line {
      flex: 1;
      height: 1px;
      background: linear-gradient(90deg, var(--border-default), transparent);
    }
    .pw-spacer { height: clamp(20px, 2.5vw, 32px); }

    /* ── Toast — floating pill ──────────────────────────────────────── */
    .pw-toast {
      position: fixed;
      bottom: 32px; left: 50%;
      transform: translateX(-50%) translateY(30px);
      background: var(--bg-elevated);
      color: var(--text-primary);
      padding: 14px 28px;
      border-radius: var(--radius-full);
      font-size: 13px; font-weight: 500;
      box-shadow: var(--shadow-xl);
      border: 1px solid var(--border-strong);
      opacity: 0;
      transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      z-index: 9999;
      pointer-events: none;
      white-space: nowrap;
      backdrop-filter: blur(16px);
    }
    .pw-toast.show {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }

    /* ── Modal — centered glass card ──────────────────────────────── */
    .pw-modal-overlay {
      position: fixed; inset: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 9998;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    .pw-modal-overlay.open {
      display: flex;
      animation: overlayIn 0.3s ease;
    }
    @keyframes overlayIn { from { opacity: 0; } to { opacity: 1; } }
    .pw-modal {
      background: var(--bg-elevated);
      border: 1px solid var(--border-strong);
      border-radius: var(--radius-xl);
      padding: clamp(28px, 3.5vw, 40px);
      max-width: 480px;
      width: 100%;
      box-shadow: var(--shadow-xl), 0 0 60px rgba(139, 92, 246, 0.1);
      animation: modalIn 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      position: relative;
      overflow: hidden;
    }
    .pw-modal::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, var(--accent-yellow), transparent);
    }
    @keyframes modalIn {
      from { opacity: 0; transform: scale(0.9) translateY(20px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .pw-modal-icon {
      width: 52px; height: 52px;
      background: rgba(234, 179, 8, 0.1);
      border-radius: var(--radius-lg);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 24px;
      border: 1px solid rgba(234, 179, 8, 0.25);
      box-shadow: 0 0 20px rgba(234, 179, 8, 0.15);
    }
    .pw-modal h3 {
      font-size: 18px; font-weight: 800;
      color: var(--text-primary);
      margin: 0 0 12px;
      letter-spacing: -0.3px;
    }
    .pw-modal p {
      font-size: 14px;
      color: var(--text-secondary);
      line-height: 1.7;
      margin: 0 0 28px;
    }
    .pw-modal-steps {
      background: var(--bg-base);
      border-radius: var(--radius-lg);
      padding: 20px;
      margin-bottom: 28px;
      border: 1px solid var(--border-subtle);
    }
    .pw-modal-steps p {
      color: var(--text-tertiary);
      font-size: 11px;
      margin: 0 0 16px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
    }
    .pw-modal-step {
      display: flex;
      gap: 14px;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .pw-modal-step:last-child { margin-bottom: 0; }
    .pw-step-num {
      width: 24px; height: 24px;
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px; font-weight: 700;
      color: #fff; flex-shrink: 0;
      margin-top: 1px;
      box-shadow: 0 0 10px var(--accent-purple-glow);
    }
    .pw-step-text {
      font-size: 13px;
      color: var(--text-secondary);
      line-height: 1.6;
      font-weight: 500;
    }
    .pw-step-code {
      font-family: var(--font-mono);
      background: var(--bg-surface);
      padding: 2px 8px;
      border-radius: 6px;
      color: var(--accent-purple);
      font-size: 12px;
      border: 1px solid var(--border-subtle);
    }
    .pw-modal-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .pw-btn {
      padding: 10px 20px;
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all var(--transition-base);
      letter-spacing: 0.2px;
    }
    .pw-btn-primary {
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      color: #fff;
      box-shadow: 0 2px 12px rgba(139, 92, 246, 0.4);
    }
    .pw-btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(139, 92, 246, 0.5);
    }
    .pw-btn-primary:active { transform: translateY(0); }
    .pw-btn-secondary {
      background: rgba(255, 255, 255, 0.05);
      color: var(--text-secondary);
      border: 1px solid var(--border-default);
    }
    .pw-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-primary);
      border-color: var(--border-strong);
    }

    /* ── Playwright interactive report section full width ───────────── */
    .pw-section-sep,
    .pw-spacer,
    .pw-main-wrap > #root,
    .pw-main-wrap > #root > * {
      width: 100% !important;
      max-width: 100% !important;
    }

    /* ── Responsive ─────────────────────────────────────────────────── */
    @media (max-width: 1200px) {
      .charts-main-row { grid-template-columns: 340px 1fr; }
      .dash-header { width: calc(100vw - 32px); }
    }
    @media (max-width: 1024px) {
      .stats-grid       { grid-template-columns: repeat(3, 1fr); }
      .charts-main-row  { grid-template-columns: 1fr; }
      .chart-wrap { height: 280px; }
      .dash-header { border-radius: var(--radius-lg); }
    }
    @media (max-width: 768px) {
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
      .dash-header {
        height: 54px;
        padding: 0 16px;
        top: 8px;
        margin-top: 8px;
      }
      .dash-title  { font-size: 14px; }
      .dash-subtitle { display: none; }
      .dash-logo { width: 30px; height: 30px; font-size: 12px; }
      .share-btn { padding: 7px 14px; font-size: 12px; }
      .share-btn svg { width: 12px; height: 12px; }
      .url-status-badge { display: none; }
      .chart-wrap { height: 240px; }
      .suites-table-scroll { max-height: 300px; }
      .pw-modal { padding: 24px; margin: 16px; }
      .pw-toast {
        width: calc(100% - 32px);
        text-align: center;
        white-space: normal;
        font-size: 12px;
      }
    }
    @media (max-width: 480px) {
      .stats-grid { gap: 10px; }
      .stat-card { padding: 16px; }
      .stat-value { font-size: 24px; }
      .stat-card.duration .stat-value { font-size: 20px; }
      .dash-body { padding: 12px; }
      .pw-section-sep { padding: 16px 12px 0; }
      .suite-name-cell { max-width: 140px; font-size: 12px; }
      .suites-tbl th, .suites-tbl td { padding: 10px 12px; font-size: 12px; }
    }
  </style>
</head>`;

// ── Dashboard HTML ────────────────────────────────────────────────────────────
function buildDashboard(rid, baked) {
  const bs = baked || {};
  return `  <div class="pw-main-wrap">
    <div id="pw-dashboard">

      <div class="dash-header">
        <div class="dash-header-left">
          <div class="dash-logo">PW</div>
          <div>
            <div class="dash-title">Playwright Test Report</div>
            <div class="dash-subtitle" id="dash-run-info">Run ID: ${rid}</div>
          </div>
        </div>
        <div class="dash-actions">
          <span class="url-status-badge local" id="urlStatusBadge">
            <span class="url-dot"></span>
            <span id="urlStatusText">Local</span>
          </span>
          <div style="position:relative">
            <button class="share-btn" onclick="pwDash.toggleShare(event)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
              Share Report
            </button>
            <div class="share-dropdown" id="shareDropdown">
              <div class="share-section-label">Share via</div>
              <button class="share-option" onclick="pwDash.shareGmail();return false;">
                <svg width="16" height="16" viewBox="0 0 24 24"><path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.910 1.528-1.145C21.69 2.28 24 3.434 24 5.457z" fill="#EA4335"/></svg>
                Share via Gmail
              </button>
              <button class="share-option" onclick="pwDash.shareWhatsApp();return false;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#25d366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
                Share via WhatsApp
              </button>
              <div class="share-divider"></div>
              <button class="share-option" onclick="pwDash.copyLink();return false;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                Copy Report Link
              </button>
              <div class="share-divider"></div>
              <button class="share-option" onclick="pwDash.downloadSource();return false;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Download Source Code
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="dash-body">

        <!-- ── 6 stat cards ── -->
        <div class="stats-grid">
          <div class="stat-card total">   <div class="stat-label">Total Tests</div><div class="stat-value" id="sv-total">—</div>  <div class="stat-meta" id="sm-total">Loading…</div></div>
          <div class="stat-card passed">  <div class="stat-label">Passed</div>    <div class="stat-value" id="sv-passed">—</div> <div class="stat-meta" id="sm-passed">—</div></div>
          <div class="stat-card failed">  <div class="stat-label">Failed</div>    <div class="stat-value" id="sv-failed">—</div> <div class="stat-meta" id="sm-failed">—</div></div>
          <div class="stat-card skipped"> <div class="stat-label">Skipped</div>   <div class="stat-value" id="sv-skipped">—</div><div class="stat-meta" id="sm-skipped">—</div></div>
          <div class="stat-card flaky">   <div class="stat-label">Flaky</div>     <div class="stat-value" id="sv-flaky">—</div>  <div class="stat-meta" id="sm-flaky">—</div></div>
          <div class="stat-card duration"><div class="stat-label">Duration</div>  <div class="stat-value" id="sv-duration">—</div><div class="stat-meta" id="sm-duration">—</div></div>
        </div>

        <!-- ── Pie chart + Suites table side by side ── -->
        <div class="charts-main-row">

          <!-- Donut / Pie -->
          <div class="chart-card">
            <div class="chart-title">Result Distribution</div>
            <div class="chart-wrap"><canvas id="pwChartDonut"></canvas></div>
          </div>

          <!-- Suites table -->
          <div class="chart-card">
            <div class="chart-title">Suites</div>
            <div class="suites-table-scroll">
              <table class="suites-tbl">
                <thead>
                  <tr>
                    <th>Suite Name</th>
                    <th class="center">Total</th>
                    <th class="center">Pass</th>
                    <th class="center">Failed</th>
                    <th class="center">Flaky</th>
                    <th class="center">Skipped</th>
                  </tr>
                </thead>
                <tbody id="pwSuitesBody">
                  <tr><td colspan="6" style="text-align:center;color:var(--text-tertiary);padding:28px">Loading…</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

      <div class="pw-section-sep">
        <div class="pw-section-sep-inner">
          <div><h2>Playwright Interactive Report</h2><p>Full results, logs, traces &amp; screenshots below</p></div>
          <div class="pw-section-sep-line"></div>
        </div>
      </div>
      <div class="pw-spacer"></div>
    </div>

    <div id='root'></div>
  </div>

  <div class="pw-toast" id="pwToast"></div>

  <div class="pw-modal-overlay" id="pwLocalModal" onclick="if(event.target===this)pwDash.closeModal()">
    <div class="pw-modal">
      <div class="pw-modal-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
      </div>
      <h3>Report Not Publicly Accessible</h3>
      <p>This report is running locally and cannot be shared as a direct link. Deploy it to share a live URL.</p>
      <div class="pw-modal-steps">
        <p>Quick deploy options</p>
        <div class="pw-modal-step"><div class="pw-step-num">1</div><div class="pw-step-text">Push <span class="pw-step-code">reports/${rid}/</span> to your repo and enable GitHub Pages</div></div>
        <div class="pw-modal-step"><div class="pw-step-num">2</div><div class="pw-step-text">Or drag the folder to <span class="pw-step-code">app.netlify.com/drop</span> for instant hosting</div></div>
      </div>
      <div class="pw-modal-actions">
        <button class="pw-btn pw-btn-primary" onclick="pwDash.shareAnywayLocal()">Share Summary (No Link)</button>
        <button class="pw-btn pw-btn-secondary" onclick="pwDash.closeModal()">Close</button>
      </div>
    </div>
  </div>

  <script>
  /* global JSZip, Chart */
  (function(){
    'use strict';
    var _report=null, _publicUrl=null, _pendingShare=null;
    var _STATE=__PW_STATE__;
    var _RUN_ID='${rid}';

    // ── Baked stats from Node (always available, no async needed) ─────────────
    var _BAKED = __BAKED_STATS__;

    function el(id){return document.getElementById(id)}
    function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
    function fmtDur(ms){if(ms==null||isNaN(ms))return'\u2014';if(ms < 1000)return ms+'ms';return(ms/1000).toFixed(2)+'s'}
    function fmtDate(ts){try{return new Date(ts).toLocaleString()}catch(e){return'\u2014'}}

    // ── URL detection ─────────────────────────────────────────────────────────
    function detectUrl(){
      var loc=window.location,host=loc.hostname;
      var isLocal=(!host||loc.protocol==='file:'||host==='localhost'||host==='127.0.0.1'||host.endsWith('.local')||/^192\.168\./.test(host)||/^10\./.test(host));
      if(isLocal){_publicUrl=null;el('urlStatusBadge').className='url-status-badge local';el('urlStatusText').textContent='Local'}
      else{_publicUrl=loc.protocol+'//'+loc.host+loc.pathname;el('urlStatusBadge').className='url-status-badge deployed';el('urlStatusText').textContent='Deployed';el('urlStatusBadge').title=_publicUrl}
    }

    // ── Share helpers ─────────────────────────────────────────────────────────
    function buildMsg(withUrl){
      var lines=['Playwright Test Report','Run ID: '+_RUN_ID,''];
      var b=_BAKED;
      if(b&&b.total){lines.push('Date    : '+fmtDate(b.startTime));lines.push('Duration: '+fmtDur(b.duration));lines.push('');lines.push('Passed  : '+b.passed+' / '+b.total);lines.push('Failed  : '+b.failed);lines.push('Skipped : '+b.skipped);if(b.flaky)lines.push('Flaky   : '+b.flaky)}
      if(withUrl&&_publicUrl){lines.push('');lines.push('View full report:');lines.push(_publicUrl)}
      return lines.join('\\n');
    }
    function showToast(msg,dur){var t=el('pwToast');t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},dur||3000)}
    function showLocalModal(type){_pendingShare=type;el('pwLocalModal').classList.add('open');el('shareDropdown').classList.remove('open')}
    function doGmail(withUrl){var sub='Playwright Report \u2014 '+_RUN_ID,body=buildMsg(withUrl);window.open('https://mail.google.com/mail/?view=cm&su='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body),'_blank','noopener,noreferrer')}
    function doWhatsApp(withUrl){window.open('https://wa.me/?text='+encodeURIComponent(buildMsg(withUrl)),'_blank','noopener,noreferrer')}
    function fbCopy(text){try{var ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.focus();ta.select();document.execCommand('copy');document.body.removeChild(ta);showToast('Link copied!')}catch(e){showToast('Copy failed',5000)}}

    window.pwDash={
      toggleShare:function(e){e.stopPropagation();el('shareDropdown').classList.toggle('open')},
      closeModal:function(){el('pwLocalModal').classList.remove('open');_pendingShare=null},
      shareAnywayLocal:function(){el('pwLocalModal').classList.remove('open');var t=_pendingShare;_pendingShare=null;if(t==='gmail')doGmail(false);if(t==='whatsapp')doWhatsApp(false)},
      shareGmail:function(){el('shareDropdown').classList.remove('open');doGmail(false)},
      shareWhatsApp:function(){el('shareDropdown').classList.remove('open');doWhatsApp(false)},
      copyLink:function(){el('shareDropdown').classList.remove('open');if(!_publicUrl){showLocalModal(null);return}var u=_publicUrl;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(function(){showToast('Link copied!')}).catch(function(){fbCopy(u)})}else{fbCopy(u)}},
      downloadSource:function(){
        el('shareDropdown').classList.remove('open');
        var filename='report-source-'+_RUN_ID+'.txt';
        function go(text){
          var blob=new Blob([text],{type:'text/plain'});
          var a=document.createElement('a');
          a.href=URL.createObjectURL(blob);
          a.download=filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
          showToast('Source code downloaded!');
        }
        function fromDom(){
          try{
            var c=document.documentElement.cloneNode(true);
            var r=c.querySelector('#root');
            if(r)r.innerHTML='';
            go('<!DOCTYPE html>'+c.outerHTML);
          }catch(e){showToast('Download failed',5000);}
        }
        if(location.protocol!=='file:'){
          fetch(location.href).then(function(r){return r.text();}).then(go).catch(fromDom);
        }else{
          fromDom();
        }
      },
    };

    document.addEventListener('click',function(){var dd=el('shareDropdown');if(dd)dd.classList.remove('open')});

    // ── Nuclear full-width: every element under #root gets forced ────────────
    function nukeMaxWidth(root){
      try{
        var all=(root||document).querySelectorAll('*');
        for(var i=0;i < all.length;i++){
          var el=all[i];
          // Skip our own dashboard elements
          if(el.closest&&el.closest('#pw-dashboard'))continue;
          var cs=window.getComputedStyle(el);
          var mw=cs.maxWidth;
          var w=cs.width;
          // If element has a restricting max-width (not none/100%), blast it
          if(mw&&mw!=='none'&&mw!==''&&!mw.includes('%')){
            el.style.setProperty('max-width','100%','important');
            el.style.setProperty('width','100%','important');
            el.style.setProperty('box-sizing','border-box','important');
          }
          // Also blast any element that has inline max-width
          if(el.style&&el.style.maxWidth&&el.style.maxWidth!=='100%'){
            el.style.setProperty('max-width','100%','important');
          }
          // Kill centering margins
          var ml=cs.marginLeft, mr=cs.marginRight;
          if(ml==='auto'||mr==='auto'){
            el.style.setProperty('margin-left','0','important');
            el.style.setProperty('margin-right','0','important');
          }
        }
        // Always force #root itself
        var rootEl=document.getElementById('root');
        if(rootEl){
          rootEl.style.setProperty('max-width','100%','important');
          rootEl.style.setProperty('width','100%','important');
          rootEl.style.setProperty('margin','0','important');
          rootEl.style.setProperty('padding','0','important');
        }
        // ── Search input: force full width + stretch parents ─────────
        try{
          var inputs=document.querySelectorAll(
            '#root input[type="search"],#root input[type="text"],#root input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="hidden"])'
          );
          inputs.forEach(function(inp){
            if(inp.closest&&inp.closest('#pw-dashboard'))return;
            // Search input — 220px, order:2 to appear after buttons
            inp.style.setProperty('width','220px','important');
            inp.style.setProperty('max-width','220px','important');
            inp.style.setProperty('flex','0 0 220px','important');
            inp.style.setProperty('min-width','80px','important');
            inp.style.setProperty('font-size','13px','important');
            inp.style.setProperty('order','2','important');
            inp.style.setProperty('margin-left','auto','important');
            // Parent wrapper — auto width, same order
            var p=inp.parentElement;
            if(p&&!p.closest('#pw-dashboard')){
              p.style.setProperty('width','auto','important');
              p.style.setProperty('max-width','none','important');
              p.style.setProperty('flex','0 0 auto','important');
              p.style.setProperty('order','2','important');
              p.style.setProperty('margin-left','auto','important');
            }
            // Grandparent toolbar — full width flex, wrap so nothing cuts off
            var gp=p&&p.parentElement;
            if(gp&&!gp.closest('#pw-dashboard')){
              gp.style.setProperty('display','flex','important');
              gp.style.setProperty('flex-direction','row','important');
              gp.style.setProperty('align-items','center','important');
              gp.style.setProperty('width','100%','important');
              gp.style.setProperty('flex-wrap','wrap','important');
              gp.style.setProperty('gap','4px','important');
            }
            // All sibling buttons — order:1 so they always appear before search
            var siblings=gp?gp.querySelectorAll('button'):[];
            for(var si=0;si<siblings.length;si++){
              siblings[si].style.setProperty('order','1','important');
              siblings[si].style.setProperty('flex','0 0 auto','important');
              siblings[si].style.setProperty('width','auto','important');
            }
          });
        }catch(e2){}
      }catch(e){}
    }

    // Inject a permanent <style> for Playwright known class patterns + search bar fix
    function injectNukeStyle(){
      if(document.getElementById('pw-nuke-style'))return;
      var s=document.createElement('style');
      s.id='pw-nuke-style';
      s.textContent=
        '#root,#root *:not(#pw-dashboard):not(#pw-dashboard *){max-width:100%!important;box-sizing:border-box!important;}' +
        '.vbox,.hbox,.tabbed-pane,.list-view,.split-view,.toolbar,.header,.context-menu,[class*="App__"],[class*="chip"]{max-width:100%!important;width:100%!important;}' +
        'body>#root>div{width:100%!important;max-width:100%!important;margin:0!important;}' +

        /* ── Toolbar row — full width flex, wrap allowed ── */
        '#root .vbox > div:first-child,' +
        '#root [class*="toolbar"],[class*="Toolbar"],[class*="filterBar"],[class*="tabBar"],[class*="actionBar"]{' +
          'display:flex!important;flex-direction:row!important;align-items:center!important;' +
          'flex-wrap:wrap!important;gap:4px 8px!important;width:100%!important;max-width:100%!important;' +
        '}' +

        /* Filter/tab buttons — compact, auto width, natural order */
        '#root button,[class*="chip"],[class*="tab"]{' +
          'flex:0 0 auto!important;width:auto!important;max-width:none!important;' +
          'order:1!important;' +
        '}' +

        /* ── Search input — fixed 220px, placed AFTER buttons via order ── */
        '#root input[type="search"],#root input[type="text"],' +
        '#root input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="hidden"]){' +
          'width:220px!important;max-width:220px!important;flex:0 0 220px!important;' +
          'min-width:80px!important;font-size:13px!important;' +
          'order:2!important;margin-left:auto!important;' +
        '}' +

        /* Search wrapper — same order as input */
        '[class*="searchInput"],[class*="inputWrapper"]{' +
          'flex:0 0 auto!important;width:auto!important;max-width:none!important;' +
          'order:2!important;margin-left:auto!important;' +
        '}';
      document.head.appendChild(s);
    }

    injectNukeStyle();
    nukeMaxWidth();
    document.addEventListener('DOMContentLoaded',function(){injectNukeStyle();nukeMaxWidth();});
    setTimeout(function(){nukeMaxWidth();},300);
    setTimeout(function(){nukeMaxWidth();},800);
    setTimeout(function(){nukeMaxWidth();},2000);
    setTimeout(function(){nukeMaxWidth();},4000);

    // Watch React DOM mutations and re-apply on every change
    var _fwObs=new MutationObserver(function(mutations){
      var shouldRun=false;
      for(var i=0;i < mutations.length;i++){
        if(mutations[i].addedNodes.length>0){shouldRun=true;break;}
      }
      if(shouldRun)nukeMaxWidth();
    });
    _fwObs.observe(document.documentElement,{childList:true,subtree:true});
    setTimeout(function(){_fwObs.disconnect();},12000);

    // ── Render stat cards immediately from baked data ─────────────────────────
    function renderStatsBaked(){
      var b=_BAKED;
      if(!b||!b.total){
        ['total','passed','failed','skipped','flaky','duration'].forEach(function(k){
          var v=el('sv-'+k); if(v)v.textContent='0';
          var m=el('sm-'+k); if(m)m.textContent='No data';
        });
        return;
      }
      var pct=b.total>0?Math.round(b.passed/b.total*100):0;
      el('sv-total').textContent=b.total;        el('sm-total').textContent=(b.browsers||[]).length+' browser(s)';
      el('sv-passed').textContent=b.passed;      el('sm-passed').textContent=pct+'% pass rate';
      el('sv-failed').textContent=b.failed;      el('sm-failed').textContent=b.failed>0?'Needs attention':'All good';
      el('sv-skipped').textContent=b.skipped;    el('sm-skipped').textContent='Skipped tests';
      el('sv-flaky').textContent=b.flaky||0;     el('sm-flaky').textContent='Intermittent';
      el('sv-duration').textContent=fmtDur(b.duration); el('sm-duration').textContent='Total run time';
      el('dash-run-info').textContent='Run ID: '+_RUN_ID+'\u2002\u2022\u2002'+fmtDate(b.startTime)+'\u2002\u2022\u2002'+b.total+' tests';
    }

    // ── Render donut from baked data ──────────────────────────────────────────
    function renderDonutBaked(){
      var b=_BAKED;
      if(!b)return;
      new Chart(el('pwChartDonut'),{
        type:'doughnut',
        data:{
          labels:['Passed','Failed','Skipped','Flaky'],
          datasets:[{
            data:[b.passed,b.failed,b.skipped,b.flaky||0],
            backgroundColor:['#10b981','#ef4444','#f59e0b','#f97316'],
            borderWidth:3,borderColor:'#1e293b',hoverOffset:6
          }]
        },
        options:{
          responsive:true,maintainAspectRatio:false,cutout:'68%',
          plugins:{
            legend:{position:'bottom',labels:{color:'#94a3b8',font:{size:11},padding:10,boxWidth:10}},
            tooltip:{callbacks:{label:function(c){return c.label+': '+c.raw+' ('+Math.round(c.raw/((b.total)||1)*100)+'%)'}}}
          }
        }
      });
    }

    // ── Wait for JSZip ────────────────────────────────────────────────────────
    function waitForJSZip(cb, tries){
      tries=tries||0;
      if(typeof JSZip!=='undefined'){cb();return;}
      if(tries>50){console.warn('[pw-dashboard] JSZip not loaded after wait');return;}
      setTimeout(function(){waitForJSZip(cb,tries+1);},100);
    }

    // ── Wait for Playwright template ──────────────────────────────────────────
    function waitForTemplate(cb, tries){
      tries=tries||0;
      var tmpl=el('playwrightReportBase64');
      if(tmpl&&tmpl.innerHTML.trim().length>100){cb(tmpl);return;}
      if(tries>100){console.warn('[pw-dashboard] playwrightReportBase64 not populated');return;}
      setTimeout(function(){waitForTemplate(cb,tries+1);},150);
    }

    // ── Load full report from ZIP for suites table ────────────────────────────
    async function loadAndRenderSuites(){
      waitForJSZip(function(){
        waitForTemplate(async function(tmpl){
          try{
            var raw=tmpl.innerHTML.trim();
            var b64=raw.startsWith('data:')?raw.split(',')[1]:raw;
            if(!b64)return;
            var bin=atob(b64),bytes=new Uint8Array(bin.length);
            for(var i=0;i < bin.length;i++)bytes[i]=bin.charCodeAt(i);
            var zip=await JSZip.loadAsync(bytes);
            var r=JSON.parse(await zip.file('report.json').async('string'));
            _report=r;
            renderSuites(r);
          }catch(err){
            console.error('[pw-dashboard] ZIP parse error:',err);
            var tbody=el('pwSuitesBody');
            if(tbody)tbody.innerHTML='<tr><td colspan="6" style="text-align:center;color:#f87171;padding:20px">Failed to load suite data</td></tr>';
          }
        });
      });
    }

    // ── Render suites table ───────────────────────────────────────────────────
    function renderSuites(r){
      var map={};
      (r.files||[]).forEach(function(f){
        var key=f.fileName||f.fileId||'Unknown Suite';
        if(!map[key])map[key]={total:0,pass:0,fail:0,flaky:0,skip:0};
        (f.tests||[]).forEach(function(t){
          map[key].total++;
          if(t.outcome==='expected')    map[key].pass++;
          else if(t.outcome==='unexpected') map[key].fail++;
          else if(t.outcome==='flaky')   map[key].flaky++;
          else if(t.outcome==='skipped') map[key].skip++;
        });
      });
      var names=Object.keys(map);
      var tbody=el('pwSuitesBody');
      tbody.innerHTML='';
      if(names.length===0){
        tbody.innerHTML='<tr><td colspan="6" style="text-align:center;color:var(--text-tertiary);padding:28px">No suite data found</td></tr>';
        return;
      }
      names.forEach(function(name){
        var s=map[name];
        var parts=name.replace(/\\\\/g,'/').split('/');
        var display=parts[parts.length-1]||name;
        if(display.length>45)display=display.slice(0,43)+'\u2026';
        var tr=document.createElement('tr');
        tr.innerHTML=
          '<td class="suite-name-cell" title="'+esc(name)+'">'+esc(display)+'</td>'+
          '<td class="suite-num c-total">'+s.total+'</td>'+
          '<td class="suite-num c-pass">'+s.pass+'</td>'+
          '<td class="suite-num c-fail">'+s.fail+'</td>'+
          '<td class="suite-num c-flaky">'+s.flaky+'</td>'+
          '<td class="suite-num c-skip">'+s.skip+'</td>';
        tbody.appendChild(tr);
      });
    }

    // ── Init ──────────────────────────────────────────────────────────────────
    function init(){
      detectUrl();
      renderStatsBaked();
      (function waitChart(t){
        if(typeof Chart!=='undefined'){renderDonutBaked();return;}
        if(t>50)return;
        setTimeout(function(){waitChart(t+1);},100);
      })(0);
      loadAndRenderSuites();
    }

    if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init)}else{init()}
  })();
  </script>`;
}

// ── Inject ────────────────────────────────────────────────────────────────────
if (!html.includes('</head>')) {
  console.error('[enhance-report] </head> not found — aborting.');
  process.exit(1);
}

let dashboard = buildDashboard(runId, freshStats);
dashboard = dashboard.replace('__PW_STATE__', bakedStateJson);
dashboard = dashboard.replace('__BAKED_STATS__', JSON.stringify(freshStats || {}));

html = html.replace('</head>', HEAD_INJECT);

// Add content protection script
const PROTECTION_SCRIPT = `
<script>
(function(){
  if(document.contentType && document.contentType.indexOf('text/plain')>-1){
    document.body.innerHTML='<div style="padding:50px;text-align:center;font-family:Arial;"><h2>Report Access Restricted</h2><p>This report must be opened in a web browser.</p></div>';
  }
  document.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('selectstart',e=>e.preventDefault());
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey&&(e.key==='u'||e.key==='U'||e.key==='s'||e.key==='S'))e.preventDefault();
  });
})();
</script>`;

html = html.replace('</body>', PROTECTION_SCRIPT + '</body>');

const BODY_SINGLE = "<body>\n    <div id='root'></div>\n  </body>";
const BODY_DOUBLE = '<body>\n    <div id="root"></div>\n  </body>';

if (html.includes(BODY_SINGLE)) {
  html = html.replace(BODY_SINGLE, '<body>\n' + dashboard + '\n  </body>');
} else if (html.includes(BODY_DOUBLE)) {
  html = html.replace(BODY_DOUBLE, '<body>\n' + dashboard + '\n  </body>');
} else {
  html = html.replace(/(<body[^>]*>)/, '$1\n' + dashboard.replace("<div id='root'></div>", '').replace('<div id="root"></div>', '') + '\n');
  console.warn('[enhance-report] Used fallback body injection — #root may be duplicated.');
}

fs.writeFileSync(REPORT_FILE, html, 'utf8');
console.log('[enhance-report] Dashboard injected →', REPORT_FILE);

if (freshStats && runEntry) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  console.log(
    '[enhance-report] Stats saved — ' + freshStats.passed + '/' + freshStats.total + ' passed' +
    ', ' + freshStats.failed + ' failed, ' + fmtDurNode(freshStats.duration)
  );
}