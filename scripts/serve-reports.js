'use strict';

/**
 * Serves the reports/ folder as a static site on http://localhost:9323.
 *
 * URL structure:
 *   http://localhost:9323/               → index listing all saved runs
 *   http://localhost:9323/20240507-143022/  → enhanced Playwright HTML report
 *
 * Opens the latest run automatically in the default browser.
 */

const http = require('http');
const fs   = require('fs');
const path = require('path');
const os   = require('os');
const { exec } = require('child_process');

const REPORTS_DIR = path.join(__dirname, '..', 'reports');
const STATE_FILE  = path.join(REPORTS_DIR, '.state.json');
const PORT        = 9323;

// ── MIME map ──────────────────────────────────────────────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.css':  'text/css',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
};

// ── Load state ────────────────────────────────────────────────────────────────
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch (_) {
    return { runs: [] };
  }
}

// ── Dynamic index page ────────────────────────────────────────────────────────
function buildIndexPage(state) {
  const runs = [...(state.runs || [])].reverse(); // newest first

  const runCards = runs.length === 0
    ? '<p style="color:#64748b;text-align:center;padding:40px 0">No reports found. Run <code>npm test</code> first.</p>'
    : runs.map((run, i) => {
        const stats  = run.stats || {};
        const total  = stats.total    || 0;
        const passed = stats.passed   || 0;
        const failed = stats.failed   || 0;
        const skipped= stats.skipped  || 0;
        const dur    = stats.duration !== null && stats.duration !== undefined ? formatDur(stats.duration) : '—';
        const pct    = total > 0 ? Math.round(passed / total * 100) : 0;
        const badge  = failed > 0
          ? '<span class="rbadge fail">FAIL</span>'
          : '<span class="rbadge pass">PASS</span>';
        const tag    = i === 0 ? '<span class="latest-tag">Latest</span>' : '';
        const browsers = (stats.browsers || []).join(', ') || '—';

        return `
        <a class="run-card" href="/${run.id}/">
          <div class="run-card-header">
            <div class="run-id-row">
              <span class="run-id">${run.id}</span>
              ${badge}
              ${tag}
            </div>
            <span class="run-label">${run.label || run.id}</span>
          </div>
          <div class="run-stats">
            <div class="rs"><span class="rs-val pass-col">${passed}</span><span class="rs-key">Passed</span></div>
            <div class="rs"><span class="rs-val fail-col">${failed}</span><span class="rs-key">Failed</span></div>
            <div class="rs"><span class="rs-val skip-col">${skipped}</span><span class="rs-key">Skipped</span></div>
            <div class="rs"><span class="rs-val tot-col">${total}</span><span class="rs-key">Total</span></div>
            <div class="rs"><span class="rs-val dur-col">${dur}</span><span class="rs-key">Duration</span></div>
            <div class="rs"><span class="rs-val brw-col" title="${browsers}">${browsers}</span><span class="rs-key">Browsers</span></div>
          </div>
          <div class="run-pct-bar">
            <div class="run-pct-fill" style="width:${pct}%"></div>
          </div>
          <div class="run-arrow">View Full Report →</div>
        </a>`;
      }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Playwright Test Reports</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f172a;color:#f1f5f9;min-height:100vh}
  .header{background:linear-gradient(90deg,#1e293b,#0f172a);border-bottom:1px solid #334155;padding:20px 32px;display:flex;align-items:center;gap:14px;box-shadow:0 4px 20px rgba(0,0,0,.4)}
  .logo{width:40px;height:40px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#fff;flex-shrink:0}
  .header-text h1{font-size:20px;font-weight:700;color:#f1f5f9}
  .header-text p{font-size:13px;color:#94a3b8;margin-top:2px}
  .body{max-width:900px;margin:32px auto;padding:0 24px}
  .section-title{font-size:13px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.7px;margin-bottom:16px}
  .run-card{display:block;background:#1e293b;border:1px solid #334155;border-radius:14px;padding:20px 24px;margin-bottom:14px;text-decoration:none;color:inherit;transition:border-color .2s,transform .15s,box-shadow .2s;cursor:pointer}
  .run-card:hover{border-color:#6366f1;transform:translateY(-2px);box-shadow:0 8px 32px rgba(99,102,241,.15)}
  .run-card-header{margin-bottom:14px}
  .run-id-row{display:flex;align-items:center;gap:8px;margin-bottom:4px}
  .run-id{font-size:15px;font-weight:700;color:#f1f5f9;font-family:monospace;letter-spacing:.3px}
  .run-label{font-size:12px;color:#64748b}
  .rbadge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700;letter-spacing:.5px}
  .rbadge.pass{background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(52,211,153,.25)}
  .rbadge.fail{background:rgba(239,68,68,.15);color:#f87171;border:1px solid rgba(248,113,113,.25)}
  .latest-tag{background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:700;letter-spacing:.5px}
  .run-stats{display:flex;gap:24px;flex-wrap:wrap;margin-bottom:14px}
  .rs{display:flex;flex-direction:column;align-items:center;gap:2px}
  .rs-val{font-size:20px;font-weight:800;line-height:1}
  .rs-key{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.6px}
  .pass-col{color:#34d399}.fail-col{color:#f87171}.skip-col{color:#fbbf24}
  .tot-col{color:#818cf8}.dur-col{color:#22d3ee}.brw-col{color:#94a3b8;font-size:14px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .run-pct-bar{height:4px;background:#0f172a;border-radius:2px;overflow:hidden;margin-bottom:12px}
  .run-pct-fill{height:100%;background:linear-gradient(90deg,#10b981,#34d399);border-radius:2px;transition:width .5s}
  .run-arrow{font-size:12px;color:#6366f1;font-weight:600;text-align:right}
  .empty{color:#64748b;text-align:center;padding:48px 0;font-size:14px}
  code{background:#334155;padding:2px 6px;border-radius:4px;font-size:13px;color:#818cf8}
  @media(max-width:600px){.run-stats{gap:14px}.rs-val{font-size:16px}}
</style>
</head>
<body>
<div class="header">
  <div class="logo">PW</div>
  <div class="header-text">
    <h1>Playwright Test Reports</h1>
    <p>${runs.length} of ${state.runs ? state.runs.length : 0} stored run(s) — max 3 kept</p>
  </div>
</div>
<div class="body">
  <div class="section-title">Saved Runs (newest first)</div>
  ${runCards}
</div>
</body>
</html>`;
}

function formatDur(ms) {
  if (!ms) return '—';
  if (ms < 1000) return ms + 'ms';
  return (ms / 1000).toFixed(1) + 's';
}

// ── HTTP server ───────────────────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];

  // Redirect / → index (served dynamically)
  if (urlPath === '/') {
    const state = loadState();
    const html  = buildIndexPage(state);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  // Serve file from reports/
  // Security: resolve and ensure it's inside REPORTS_DIR
  const filePath = path.resolve(REPORTS_DIR, '.' + urlPath);
  if (!filePath.startsWith(REPORTS_DIR + path.sep) && filePath !== REPORTS_DIR) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  // If directory requested, serve its index.html
  let target = filePath;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  }

  fs.readFile(target, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h2 style="font-family:sans-serif;padding:32px">404 — Report not found</h2>');
      return;
    }
    const ext  = path.extname(target).toLowerCase();
    const mime = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': mime });
    res.end(data);
  });
});

server.listen(PORT, () => {
  const state  = loadState();
  const latest = state.runs && state.runs.length > 0
    ? state.runs[state.runs.length - 1]
    : null;

  const indexUrl  = `http://localhost:${PORT}/`;
  const reportUrl = latest ? `http://localhost:${PORT}/${latest.id}/` : indexUrl;

  console.log('\n────────────────────────────────────────────');
  console.log(`  Report server   : ${indexUrl}`);
  if (latest) {
    console.log(`  Latest run      : ${reportUrl}`);
    console.log(`  Run ID          : ${latest.id}`);
  }
  console.log('  Press Ctrl+C to stop');
  console.log('────────────────────────────────────────────\n');

  openBrowser(reportUrl);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[serve-reports] Port ${PORT} is already in use. Stop the existing server and retry.`);
  } else {
    console.error('[serve-reports]', err.message);
  }
  process.exit(1);
});

// ── Cross-platform browser open ───────────────────────────────────────────────
function openBrowser(url) {
  const platform = os.platform();
  let cmd;
  if (platform === 'win32')  cmd = `start "" "${url}"`;
  else if (platform === 'darwin') cmd = `open "${url}"`;
  else cmd = `xdg-open "${url}"`;
  exec(cmd, (err) => {
    if (err) console.log(`[serve-reports] Open your browser at: ${url}`);
  });
}
