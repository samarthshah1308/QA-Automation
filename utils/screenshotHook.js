'use strict';

/**
 * @fileoverview screenshotHook.js — Auto-screenshot on test failure.
 *
 * Registers an afterEach hook that captures a full-page screenshot when a
 * test fails and attaches it to the Playwright HTML report.
 *
 * Status: ACTIVE — called in every spec file via attachScreenshotOnFailure(test).
 *
 * playwright.config.js sets screenshot:'off' so this hook is the single
 * source of failure screenshots — no duplicates in the report.
 */

const fs   = require('fs');
const path = require('path');
const { Config } = require('../config/config.js');

/**
 * Registers an afterEach hook that captures a full-page screenshot when a
 * test fails and attaches it to the Playwright HTML/Allure report.
 *
 * @param {import('@playwright/test').TestType} test
 */
function attachScreenshotOnFailure(test) {
  test.afterEach(async ({ page }, testInfo) => {
    if (!Config.SCREENSHOT_ON_FAILURE) return;
    if (testInfo.status === testInfo.expectedStatus) return;
    if (!page || page.isClosed()) return;

    const screenshotsDir = path.join(process.cwd(), 'screenshots');
    fs.mkdirSync(screenshotsDir, { recursive: true });

    const safeTitle   = testInfo.title.replace(/[^a-z0-9_-]/gi, '_');
    const safeProject = testInfo.project.name.replace(/[^a-z0-9_-]/gi, '_');
    const retryLabel  = `retry-${testInfo.retry}`;

    const screenshotPath = path.join(
      screenshotsDir,
      `${safeTitle}_${safeProject}_${retryLabel}.png`
    );

    console.log(`[screenshotHook] Test FAILED — capturing screenshot: ${path.basename(screenshotPath)}`);

    try {
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await testInfo.attach('screenshot', {
        path:        screenshotPath,
        contentType: 'image/png',
      });
      console.log(`[screenshotHook] Screenshot attached to report: ${path.basename(screenshotPath)}`);
    } catch (screenshotErr) {
      console.warn(`[screenshotHook] Screenshot skipped — ${screenshotErr.message}`);
    }
  });
}

module.exports = { attachScreenshotOnFailure };
