const fs = require('fs');
const path = require('path');

class PlaywrightReportEnhancer {
  constructor() {
    this.reportPath = this.findReportPath();
  }

  findReportPath() {
    const fixedPaths = [
      path.join(__dirname, '..', 'playwright-report', 'index.html'),
      path.join(__dirname, '..', 'reports', 'html-report', 'index.html'),
      path.join(__dirname, '..', 'report', 'index.html'),
    ];

    for (const p of fixedPaths) {
      if (fs.existsSync(p)) return p;
    }

    const reportsDir = path.join(__dirname, '..', 'reports');
    if (fs.existsSync(reportsDir)) {
      const entries = fs.readdirSync(reportsDir, { withFileTypes: true })
        .filter(e => e.isDirectory())
        .map(e => ({
          name: e.name,
          path: path.join(reportsDir, e.name, 'index.html'),
          mtime: fs.statSync(path.join(reportsDir, e.name)).mtime.getTime()
        }))
        .filter(e => fs.existsSync(e.path))
        .sort((a, b) => b.mtime - a.mtime);

      if (entries.length > 0) {
        console.log('📁 Found report:', entries[0].path);
        return entries[0].path;
      }
    }

    const testResultsDir = path.join(__dirname, '..', 'test-results');
    if (fs.existsSync(testResultsDir)) {
      const entries = fs.readdirSync(testResultsDir, { withFileTypes: true })
        .filter(e => e.isDirectory())
        .map(e => ({
          name: e.name,
          path: path.join(testResultsDir, e.name, 'index.html'),
          mtime: fs.statSync(path.join(testResultsDir, e.name)).mtime.getTime()
        }))
        .filter(e => fs.existsSync(e.path))
        .sort((a, b) => b.mtime - a.mtime);

      if (entries.length > 0) {
        console.log('📁 Found report:', entries[0].path);
        return entries[0].path;
      }
    }

    return path.join(__dirname, '..', 'playwright-report', 'index.html');
  }

  enhanceReport() {
    console.log('🚀 Enhancing Playwright HTML Report with Management Features...');

    if (!fs.existsSync(this.reportPath)) {
      console.log('❌ Playwright HTML report not found. Please run tests first.');
      return;
    }

    try {
      let htmlContent = fs.readFileSync(this.reportPath, 'utf8');
      htmlContent = this.cleanupDuplicateContent(htmlContent);
      // ❌ REMOVED: htmlContent = htmlContent.replace(/<div[^>]*id=["'']root["''][^>]*>\s*<\/div>/gi, '');
      const enhancements = this.getEnhancementCode();
      htmlContent = htmlContent.replace('</head>', enhancements.css + '</head>');
      htmlContent = htmlContent.replace('</body>', enhancements.script + '</body>');
      fs.writeFileSync(this.reportPath, htmlContent);
      console.log('✅ Playwright HTML Report enhanced successfully!');
      console.log(`📊 Enhanced report available: ${this.reportPath}`);
      console.log(`🌐 Open in browser: file://${path.resolve(this.reportPath)}`);
      this.openReport();
    } catch (error) {
      console.error('❌ Error enhancing report:', error.message);
    }
  }

  cleanupDuplicateContent(htmlContent) {
    let cleanedContent = htmlContent;
    cleanedContent = cleanedContent.replace(/<div[^>]*class="[^"]*management-dashboard[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');
    cleanedContent = cleanedContent.replace(/<div[^>]*id="pw-dashboard"[^>]*>[\s\S]*?<\/div>/gi, '');
    cleanedContent = cleanedContent.replace(/<div[^>]*class="[^"]*pw-main-wrap[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');
    cleanedContent = cleanedContent.replace(/<div[^>]*class="[^"]*test-screenshots[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');

    const cleanups = [
      /Enhanced HTML Report/g,
      /Management Dashboard Features Added/g,
      /Professional Test Reporting/g,
      /View detailed results below/g,
      /Enhanced with Management Dashboard Features/g,
      /Professional Reporting for Stakeholders/g,
      /Real-time Test Metrics/g,
      /<div[^>]*class="[^"]*project-info[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
      /<h1[^>]*>🚀 Playwright Test Dashboard<\/h1>/gi,
      /📅 Generated:.*?(?=<\/div>)/g
    ];

    cleanups.forEach(pattern => {
      cleanedContent = cleanedContent.replace(pattern, '');
    });

    return cleanedContent;
  }

  getEnhancementCode() {
    return {
      css: `
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <style>
    :root {
      --bg-base: #030712;
      --bg-elevated: #0a0f1c;
      --bg-surface: #111827;
      --bg-surface-hover: #1a2332;
      --bg-overlay: rgba(3, 7, 18, 0.85);
      --border-subtle: rgba(255, 255, 255, 0.04);
      --border-default: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.12);
      --text-primary: #f8fafc;
      --text-secondary: #94a3b8;
      --text-tertiary: #64748b;
      --text-muted: #475569;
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
      --space-1: 0.25rem; --space-2: 0.5rem; --space-3: 0.75rem;
      --space-4: 1rem;    --space-5: 1.25rem; --space-6: 1.5rem;
      --space-8: 2rem;    --space-10: 2.5rem; --space-12: 3rem;
      --radius-sm: 8px;   --radius-md: 12px;
      --radius-lg: 16px;  --radius-xl: 24px;
      --radius-full: 9999px;
      --shadow-sm: 0 1px 2px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.02);
      --shadow-md: 0 4px 12px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03);
      --shadow-lg: 0 8px 24px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04);
      --shadow-xl: 0 16px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.05);
      --shadow-glow-purple: 0 0 20px var(--accent-purple-glow);
      --shadow-glow-green: 0 0 20px var(--accent-green-glow);
      --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --font-mono: 'JetBrains Mono', 'SF Mono', Monaco, 'Cascadia Code', Consolas, monospace;
      --transition-fast: 150ms cubic-bezier(0.4, 0, 0.2, 1);
      --transition-base: 250ms cubic-bezier(0.4, 0, 0.2, 1);
      --transition-slow: 400ms cubic-bezier(0.16, 1, 0.3, 1);
    }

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

    .pw-main-wrap {
      width: 100% !important;
      max-width: 100% !important;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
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
      width: 100% !important;
      max-width: 100% !important;
    }

    .dash-header {
      position: sticky;
      top: 16px;
      z-index: 200;
      width: calc(100% - 48px) !important;
      max-width: 1400px !important;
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

    .dash-body {
      flex: 1;
      width: 100% !important;
      max-width: 1400px !important;
      margin: 0 auto;
      padding: clamp(20px, 3vw, 40px) clamp(16px, 3vw, 32px);
    }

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

    .pw-section-sep {
      padding: clamp(24px, 3vw, 40px) clamp(16px, 3vw, 32px) 0;
      width: 100%;
      max-width: 1400px;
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

    .test-screenshots {
      background: var(--bg-surface);
      padding: 25px;
      border-radius: var(--radius-lg);
      margin: 20px auto;
      border: 1px solid var(--border-default);
      max-width: 1400px;
      color: var(--text-primary);
    }
    .test-screenshots h2 {
      font-size: clamp(16px, 1.4vw, 20px);
      font-weight: 800;
      color: var(--text-primary);
      margin-bottom: 20px;
      letter-spacing: -0.3px;
    }
    .screenshot-section {
      margin: 20px 0;
      padding: 15px;
      border-radius: var(--radius-md);
      border: 1px solid var(--border-default);
      background: var(--bg-elevated);
    }
    .screenshot-section.passed {
      background: rgba(34, 197, 94, 0.08);
      border-color: rgba(34, 197, 94, 0.2);
    }
    .screenshot-section.failed {
      background: rgba(239, 68, 68, 0.08);
      border-color: rgba(239, 68, 68, 0.2);
    }
    .screenshot-title {
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 15px;
      font-size: 1.1em;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .screenshot-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
      margin-top: 15px;
    }
    .screenshot-item {
      text-align: center;
      padding: 15px;
      border-radius: var(--radius-md);
      background: var(--bg-base);
      box-shadow: var(--shadow-sm);
      transition: transform 0.3s ease;
      border: 1px solid var(--border-subtle);
    }
    .screenshot-item:hover {
      transform: translateY(-5px);
      box-shadow: var(--shadow-md);
      border-color: var(--border-default);
    }
    .screenshot-item img {
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      border: 1px solid var(--border-default);
      margin-bottom: 10px;
    }
    .screenshot-label {
      font-size: 0.9em;
      color: var(--text-secondary);
      font-weight: 500;
      margin-bottom: 5px;
    }
    .screenshot-path {
      font-size: 0.8em;
      color: var(--text-tertiary);
      font-family: var(--font-mono);
      background: var(--bg-elevated);
      padding: 4px 8px;
      border-radius: 4px;
      word-break: break-all;
    }
    .view-screenshot-btn {
      background: linear-gradient(135deg, var(--accent-purple-dark), var(--accent-purple));
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.9em;
      margin-top: 10px;
      transition: all 0.3s ease;
      font-weight: 600;
    }
    .view-screenshot-btn:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-glow-purple);
    }

    @media (max-width: 1200px) {
      .charts-main-row { grid-template-columns: 340px 1fr; }
      .dash-header { width: calc(100% - 32px); }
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
      .chart-wrap { height: 240px; }
      .suites-table-scroll { max-height: 300px; }
      .screenshot-grid { grid-template-columns: 1fr; }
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
  </style>`,
      script: `
        <script>
        document.addEventListener('DOMContentLoaded', function() {
          console.log('🚀 Initializing Playwright Dashboard...');
          createManagementDashboard();
        });

        function createManagementDashboard() {
          const existingDashboard = document.querySelector('#pw-dashboard');
          if (existingDashboard) {
            console.log('ℹ️ Dashboard already exists, skipping creation');
            return;
          }

          const testData = extractTestData();
          if (!testData) {
            console.log('⚠️ Could not extract test data, using fallback');
            createFallbackDashboard();
            return;
          }

          const container = document.querySelector('.html-report-container') || document.body;
          const firstChild = container.firstChild;

          const dashboardHTML = generateDashboardHTML(testData);
          const dashboardDiv = document.createElement('div');
          dashboardDiv.innerHTML = dashboardHTML;
          container.insertBefore(dashboardDiv, firstChild);

          createScreenshotsSection();

          setTimeout(function() {
            renderDonut(testData);
          }, 100);
        }

        function extractTestData() {
          // Try multiple Playwright report structures
          const summary = {
            total: 0,
            passed: 0,
            failed: 0,
            skipped: 0,
            flaky: 0,
            duration: 0,
            files: {}
          };

          // Pattern 1: Playwright v1.40+ chip/status based
          const statusChips = document.querySelectorAll('.chip, [class*="chip"], .status-icon, [class*="status"]');
          if (statusChips.length > 0) {
            statusChips.forEach(chip => {
              const text = chip.textContent.toLowerCase();
              const cls = chip.className.toLowerCase();

              if (text.includes('passed') || cls.includes('passed') || cls.includes('expected')) {
                summary.passed++;
                summary.total++;
              } else if (text.includes('failed') || cls.includes('failed') || cls.includes('unexpected')) {
                summary.failed++;
                summary.total++;
              } else if (text.includes('skipped') || cls.includes('skipped')) {
                summary.skipped++;
                summary.total++;
              } else if (text.includes('flaky') || cls.includes('flaky')) {
                summary.flaky++;
                summary.total++;
              }
            });
          }

          // Pattern 2: Old Playwright - list items with test classes
          if (summary.total === 0) {
            const testItems = document.querySelectorAll('.list-item, [class*="listItem"], .test-item, [class*="testItem"], [class*="testCase"]');
            testItems.forEach(item => {
              const cls = item.className.toLowerCase();
              if (cls.includes('pass') || cls.includes('expected')) {
                summary.passed++;
                summary.total++;
              } else if (cls.includes('fail') || cls.includes('unexpected')) {
                summary.failed++;
                summary.total++;
              } else if (cls.includes('skip')) {
                summary.skipped++;
                summary.total++;
              } else if (cls.includes('flaky')) {
                summary.flaky++;
                summary.total++;
              } else {
                summary.total++;
              }
            });
          }

          // Pattern 3: Header/stats section
          if (summary.total === 0) {
            const headerStats = document.querySelector('.header-stats, [class*="headerStats"], .stats, [class*="stats"]');
            if (headerStats) {
              const text = headerStats.textContent;
              const totalMatch = text.match(/(\d+)\s*tests?/i);
              const passMatch = text.match(/(\d+)\s*passed/i);
              const failMatch = text.match(/(\d+)\s*failed/i);
              const skipMatch = text.match(/(\d+)\s*skipped/i);

              if (totalMatch) summary.total = parseInt(totalMatch[1]);
              if (passMatch) summary.passed = parseInt(passMatch[1]);
              if (failMatch) summary.failed = parseInt(failMatch[1]);
              if (skipMatch) summary.skipped = parseInt(skipMatch[1]);
            }
          }

          // Pattern 4: File/suite structure
          if (summary.total === 0) {
            const fileElements = document.querySelectorAll('.file-name, [class*="fileName"], .suite-title, [class*="suiteTitle"], [class*="testFile"]');
            fileElements.forEach(fileEl => {
              const fileName = fileEl.textContent || 'Unknown';
              if (!summary.files[fileName]) {
                summary.files[fileName] = { total: 0, passed: 0, failed: 0, skipped: 0, flaky: 0 };
              }
              summary.files[fileName].total++;
              summary.total++;
            });
          }

          // Pattern 5: Count test titles/names as last resort
          if (summary.total === 0) {
            const possibleTests = document.querySelectorAll('.test-title, [class*="testTitle"], .test-name, [class*="testName"]');
            summary.total = possibleTests.length;
          }

          return summary.total > 0 ? summary : null;
        }

        function fmtDur(ms) {
          if (!ms) return '—';
          return ms < 1000 ? ms + 'ms' : (ms / 1000).toFixed(2) + 's';
        }

        function esc(s) {
          return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function generateDashboardHTML(testData) {
          const passRate = testData.total > 0 ? Math.round((testData.passed / testData.total) * 100) : 0;
          const fileCount = Object.keys(testData.files || {}).length;
          const runDate = new Date().toLocaleString();

          let suitesRows = '';
          const files = testData.files || {};
          const fileNames = Object.keys(files);

          if (fileNames.length === 0) {
            suitesRows = '<tr><td colspan="6" style="text-align:center;color:var(--text-tertiary);padding:28px">No suite data found</td></tr>';
          } else {
            fileNames.forEach(name => {
              const stats = files[name];
              const parts = name.replace(/\\\\/g, '/').split('/');
              let display = parts[parts.length - 1] || name;
              if (display.length > 45) display = display.slice(0, 43) + '…';
              suitesRows += '<tr>' +
                '<td class="suite-name-cell" title="' + esc(name) + '">' + esc(display) + '</td>' +
                '<td class="suite-num c-total">' + stats.total + '</td>' +
                '<td class="suite-num c-pass">' + stats.passed + '</td>' +
                '<td class="suite-num c-fail">' + stats.failed + '</td>' +
                '<td class="suite-num c-flaky">' + stats.flaky + '</td>' +
                '<td class="suite-num c-skip">' + stats.skipped + '</td>' +
              '</tr>';
            });
          }

          return '<div class="pw-main-wrap">' +
            '<div id="pw-dashboard">' +
              '<div class="dash-header">' +
                '<div class="dash-header-left">' +
                  '<div class="dash-logo">PW</div>' +
                  '<div>' +
                    '<div class="dash-title">Playwright Test Report</div>' +
                    '<div class="dash-subtitle" id="dash-run-info">Run ID: ' + runDate + '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="dash-body">' +
                '<div class="stats-grid">' +
                  '<div class="stat-card total">' +
                    '<div class="stat-label">Total Tests</div>' +
                    '<div class="stat-value">' + testData.total + '</div>' +
                    '<div class="stat-meta">' + fileCount + ' file(s)</div>' +
                  '</div>' +
                  '<div class="stat-card passed">' +
                    '<div class="stat-label">Passed</div>' +
                    '<div class="stat-value">' + testData.passed + '</div>' +
                    '<div class="stat-meta">' + passRate + '% pass rate</div>' +
                  '</div>' +
                  '<div class="stat-card failed">' +
                    '<div class="stat-label">Failed</div>' +
                    '<div class="stat-value">' + testData.failed + '</div>' +
                    '<div class="stat-meta">' + (testData.failed > 0 ? 'Needs attention' : 'All good') + '</div>' +
                  '</div>' +
                  '<div class="stat-card skipped">' +
                    '<div class="stat-label">Skipped</div>' +
                    '<div class="stat-value">' + testData.skipped + '</div>' +
                    '<div class="stat-meta">Skipped tests</div>' +
                  '</div>' +
                  '<div class="stat-card flaky">' +
                    '<div class="stat-label">Flaky</div>' +
                    '<div class="stat-value">' + testData.flaky + '</div>' +
                    '<div class="stat-meta">Intermittent</div>' +
                  '</div>' +
                  '<div class="stat-card duration">' +
                    '<div class="stat-label">Duration</div>' +
                    '<div class="stat-value">' + fmtDur(testData.duration) + '</div>' +
                    '<div class="stat-meta">Total run time</div>' +
                  '</div>' +
                '</div>' +
                '<div class="charts-main-row">' +
                  '<div class="chart-card">' +
                    '<div class="chart-title">Result Distribution</div>' +
                    '<div class="chart-wrap"><canvas id="pwChartDonut"></canvas></div>' +
                  '</div>' +
                  '<div class="chart-card">' +
                    '<div class="chart-title">Suites</div>' +
                    '<div class="suites-table-scroll">' +
                      '<table class="suites-tbl">' +
                        '<thead>' +
                          '<tr>' +
                            '<th>Suite Name</th>' +
                            '<th class="center">Total</th>' +
                            '<th class="center">Pass</th>' +
                            '<th class="center">Failed</th>' +
                            '<th class="center">Flaky</th>' +
                            '<th class="center">Skipped</th>' +
                          '</tr>' +
                        '</thead>' +
                        '<tbody id="pwSuitesBody">' + suitesRows + '</tbody>' +
                      '</table>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="pw-section-sep">' +
                '<div class="pw-section-sep-inner">' +
                  '<div><h2>Playwright Interactive Report</h2><p>Full results, logs, traces &amp; screenshots below</p></div>' +
                  '<div class="pw-section-sep-line"></div>' +
                '</div>' +
              '</div>' +
              '<div class="pw-spacer"></div>' +
            '</div>' +
          '</div>';
        }

        function renderDonut(testData) {
          if (typeof Chart === 'undefined') {
            setTimeout(function() { renderDonut(testData); }, 100);
            return;
          }
          const ctx = document.getElementById('pwChartDonut');
          if (!ctx) return;

          new Chart(ctx, {
            type: 'doughnut',
            data: {
              labels: ['Passed', 'Failed', 'Skipped', 'Flaky'],
              datasets: [{
                data: [testData.passed, testData.failed, testData.skipped, testData.flaky],
                backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#f97316'],
                borderWidth: 3,
                borderColor: '#1e293b',
                hoverOffset: 6
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '68%',
              plugins: {
                legend: {
                  position: 'bottom',
                  labels: { color: '#94a3b8', font: { size: 11 }, padding: 10, boxWidth: 10 }
                },
                tooltip: {
                  callbacks: {
                    label: function(c) {
                      const total = testData.total || 1;
                      return c.label + ': ' + c.raw + ' (' + Math.round(c.raw / total * 100) + '%)';
                    }
                  }
                }
              }
            }
          });
        }

        function createScreenshotsSection() {
          console.log('📸 Creating Screenshots Section...');

          const testResults = document.querySelectorAll('.test-item, [class*="testItem"], .list-item, [class*="listItem"], [data-test-id]');
          const screenshots = { passed: [], failed: [] };

          testResults.forEach(function(testResult, index) {
            const testNameEl = testResult.querySelector('.test-name, [class*="testName"], .test-title, [class*="testTitle"]');
            const testName = testNameEl ? testNameEl.textContent : 'Test ' + (index + 1);
            const statusEl = testResult.querySelector('.status, [class*="status"], .chip, [class*="chip"]');
            const status = statusEl ? statusEl.textContent.toLowerCase() : 'unknown';
            const testFile = testResult.getAttribute('data-file') || 'unknown';

            const screenshotLinks = testResult.querySelectorAll('a[href$=".png"]');

            screenshotLinks.forEach(function(link) {
              const screenshotPath = link.getAttribute('href');
              const screenshotName = link.textContent || screenshotPath.split('/').pop();

              const screenshotInfo = {
                testName: testName,
                testFile: testFile,
                path: screenshotPath,
                name: screenshotName,
                status: status
              };

              if (status.includes('pass') || status.includes('expected')) {
                screenshots.passed.push(screenshotInfo);
              } else if (status.includes('fail') || status.includes('unexpected')) {
                screenshots.failed.push(screenshotInfo);
              }
            });
          });

          const screenshotsHTML = generateScreenshotsHTML(screenshots);

          const container = document.querySelector('.html-report-container') || document.body;
          const managementDashboard = document.querySelector('#pw-dashboard');
          const screenshotsDiv = document.createElement('div');
          screenshotsDiv.innerHTML = screenshotsHTML;

          if (managementDashboard && managementDashboard.closest('.pw-main-wrap')) {
            const wrap = managementDashboard.closest('.pw-main-wrap');
            if (wrap.nextSibling) {
              container.insertBefore(screenshotsDiv, wrap.nextSibling);
            } else {
              container.appendChild(screenshotsDiv);
            }
          } else if (managementDashboard && managementDashboard.nextSibling) {
            container.insertBefore(screenshotsDiv, managementDashboard.nextSibling);
          } else {
            container.appendChild(screenshotsDiv);
          }

          console.log('✅ Screenshots Section created: ' + screenshots.passed.length + ' passed, ' + screenshots.failed.length + ' failed');
        }

        function generateScreenshotsHTML(screenshots) {
          var html = '<div class="test-screenshots">' +
            '<h2>📸 Test Screenshots</h2>';

          if (screenshots.passed.length > 0) {
            html += '<div class="screenshot-section passed">' +
              '<div class="screenshot-title">' +
              '✅ Passed Tests - Expected Results ' +
              '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:9999px;font-size:11px;font-weight:600;background:rgba(34,197,94,0.15);color:var(--accent-green);">' + screenshots.passed.length + ' Screenshots</span>' +
              '</div>' +
              '<div class="screenshot-grid">';

            screenshots.passed.forEach(function(screenshot) {
              html += '<div class="screenshot-item">' +
                '<div class="screenshot-label">' + esc(screenshot.testName) + '</div>' +
                '<img src="' + esc(screenshot.path) + '" alt="Screenshot of ' + esc(screenshot.testName) + '" ' +
                  'onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDMwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMxMTE4MjciLz48dGV4dCB4PSIxNTAiIHk9IjEwMCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTRhM2I4IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5TY3JlZW5zaG90IE5vdCBGb3VuZDwvdGV4dD48L3N2Zz4='" />' +
                '<div class="screenshot-path">' + esc(screenshot.name) + '</div>' +
                '<button class="view-screenshot-btn" onclick="window.open('' + esc(screenshot.path) + '', '_blank')">' +
                  '🔍 View Full Screenshot' +
                '</button>' +
                '</div>';
            });

            html += '</div></div>';
          }

          if (screenshots.failed.length > 0) {
            html += '<div class="screenshot-section failed">' +
              '<div class="screenshot-title">' +
              '❌ Failed Tests - Error Screenshots ' +
              '<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:9999px;font-size:11px;font-weight:600;background:rgba(239,68,68,0.15);color:var(--accent-red);">' + screenshots.failed.length + ' Screenshots</span>' +
              '</div>' +
              '<div class="screenshot-grid">';

            screenshots.failed.forEach(function(screenshot) {
              html += '<div class="screenshot-item">' +
                '<div class="screenshot-label">' + esc(screenshot.testName) + '</div>' +
                '<img src="' + esc(screenshot.path) + '" alt="Screenshot of ' + esc(screenshot.testName) + '" ' +
                  'onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDMwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjMwMCIgaGVpZ2h0PSIyMDAiIGZpbGw9IiMxMTE4MjciLz48dGV4dCB4PSIxNTAiIHk9IjEwMCIgZm9udC1mYW1pbHk9IkFyaWFsIiBmb250LXNpemU9IjE0IiBmaWxsPSIjOTRhM2I4IiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5TY3JlZW5zaG90IE5vdCBGb3VuZDwvdGV4dD48L3N2Zz4='" />' +
                '<div class="screenshot-path">' + esc(screenshot.name) + '</div>' +
                '<button class="view-screenshot-btn" onclick="window.open('' + esc(screenshot.path) + '', '_blank')">' +
                  '🔍 View Failure Screenshot' +
                '</button>' +
                '</div>';
            });

            html += '</div></div>';
          }

          if (screenshots.passed.length === 0 && screenshots.failed.length === 0) {
            html += '<div class="screenshot-section">' +
              '<div class="screenshot-title">📸 No Screenshots Found</div>' +
              '<p style="color:var(--text-tertiary)">No test screenshots were captured during test execution.</p>' +
            '</div>';
          }

          html += '</div>';
          return html;
        }

        function createFallbackDashboard() {
          const existingDashboard = document.querySelector('#pw-dashboard');
          if (existingDashboard) return;

          const container = document.querySelector('.html-report-container') || document.body;
          const fallbackHTML = '<div class="pw-main-wrap">' +
            '<div id="pw-dashboard">' +
              '<div class="dash-header">' +
                '<div class="dash-header-left">' +
                  '<div class="dash-logo">PW</div>' +
                  '<div>' +
                    '<div class="dash-title">Playwright Test Report</div>' +
                    '<div class="dash-subtitle">HTML Report</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div class="dash-body">' +
                '<div class="stats-grid">' +
                  '<div class="stat-card total"><div class="stat-label">Total Tests</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                  '<div class="stat-card passed"><div class="stat-label">Passed</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                  '<div class="stat-card failed"><div class="stat-label">Failed</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                  '<div class="stat-card skipped"><div class="stat-label">Skipped</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                  '<div class="stat-card flaky"><div class="stat-label">Flaky</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                  '<div class="stat-card duration"><div class="stat-label">Duration</div><div class="stat-value">—</div><div class="stat-meta">No data</div></div>' +
                '</div>' +
              '</div>' +
              '<div class="pw-section-sep">' +
                '<div class="pw-section-sep-inner">' +
                  '<div><h2>Playwright Interactive Report</h2><p>Full results, logs, traces &amp; screenshots below</p></div>' +
                  '<div class="pw-section-sep-line"></div>' +
                '</div>' +
              '</div>' +
              '<div class="pw-spacer"></div>' +
            '</div>' +
          '</div>';

          const dashboardDiv = document.createElement('div');
          dashboardDiv.innerHTML = fallbackHTML;
          container.insertBefore(dashboardDiv, container.firstChild);
        }
        </script>`
    };
  }

  openReport() {
    const absPath = path.resolve(this.reportPath);
    const fileUrl = 'file://' + absPath.replace(/\\/g,'/');

    console.log(`🌐 Opening report in browser...`);
    console.log(`   Path: ${absPath}`);

    let cmd;
    if (process.platform === 'darwin') {
      cmd = `open "${absPath}"`;
    } else if (process.platform === 'win32') {
      cmd = `start "" "${absPath}"`;
    } else {
      cmd = `xdg-open "${absPath}"`;
    }

    require('child_process').exec(cmd, (error) => {
      if (error) {
        console.log(`📁 Report available at: ${absPath}`);
        console.log(`📂 Open manually: ${fileUrl}`);
      } else {
        console.log('✅ Report opened in browser!');
      }
    });
  }
}

const enhancer = new PlaywrightReportEnhancer();
enhancer.enhanceReport();