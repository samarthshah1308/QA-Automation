'use strict';

const { spawnSync } = require('child_process');
const path          = require('path');

module.exports = async function globalTeardown() {
  spawnSync(
    process.execPath,
    [path.join(__dirname, 'enhance-html-report.js')],
    { stdio: 'inherit', env: process.env }
  );
};
