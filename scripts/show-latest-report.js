const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const stateFile = path.join(__dirname, '..', 'reports', '.state.json');

try {
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const reportPath = path.join(__dirname, '..', 'reports', state.currentRunId);
  
  console.log(`📊 Opening report: ${state.currentRunId}`);
  execSync(`playwright show-report "${reportPath}"`, { stdio: 'inherit' });
} catch (error) {
  console.error('❌ No report found. Run tests first with: npm test');
  process.exit(1);
}
