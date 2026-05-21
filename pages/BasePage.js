'use strict';

const path = require('path');
const { expect } = require('@playwright/test');
const { Config } = require('../config/config.js');
const { findUniqueElement, healLocator } = require('../utils/locatorHelper.js');
const { TestData } = require('../utils/testData.js');

class BasePage {
  constructor(page) {
    this.page = page;
  }

  async navigate(urlPath = '') {
    const url = `${Config.BASE_URL}${urlPath}`;
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

    try {
      await this.page.waitForLoadState('networkidle', { timeout: 10000 });
    } catch {
      // Saucedemo is ready at domcontentloaded; networkidle can be noisy in CI.
    }
  }

  async waitForPageLoad() {
    await this.page.waitForLoadState('domcontentloaded');
  }

  async waitForUrlContains(text, timeout = 15000) {
    await this.page.waitForURL(`**/*${text}*`, { timeout });
  }

  async waitForElementVisible(locator, timeout = 10000) {
    await locator.waitFor({ state: 'visible', timeout });
  }

  async waitForElementHidden(locator, timeout = 10000) {
    await locator.waitFor({ state: 'hidden', timeout });
  }

  async waitForElementText(locator, expectedText, timeout = 10000) {
    await expect(locator).toHaveText(expectedText, { timeout });
  }

  async waitForNetworkIdle(timeout = 10000) {
    await this.page.waitForLoadState('networkidle', { timeout });
  }

  async findUniqueElement(strategies) {
    return findUniqueElement(this.page, strategies);
  }

  async _getElement(primaryLocator, fallbackStrategies, description) {
    try {
      await primaryLocator.first().waitFor({ state: 'attached', timeout: 2500 });
      return healLocator(this.page, primaryLocator);
    } catch {
      console.log(`[BasePage] Primary locator failed for ${description}; using fallback strategies`);
      return this.findUniqueElement(fallbackStrategies);
    }
  }

  async getTitle() {
    return this.page.title();
  }

  getCurrentUrl() {
    return this.page.url();
  }

  async takeScreenshot(name) {
    if (!this.page || this.page.isClosed()) return null;
    const filePath = path.join(
      path.resolve(__dirname, '..', 'screenshots'),
      `${name.replace(/[^a-z0-9_-]/gi, '_')}_${Date.now()}.png`
    );
    await this.page.screenshot({ path: filePath, fullPage: true });
    return filePath;
  }

  async loginAndNavigateToInventory(username = TestData.LOGIN.VALID_USERNAME, password = TestData.LOGIN.VALID_PASSWORD) {
    const LoginPage = require('./LoginPage');
    const loginPage = new LoginPage(this.page);
    await loginPage.goto();
    await loginPage.login(username, password);
    await this.waitForUrlContains('inventory.html', 30000);
    await this.page.getByTestId('inventory-container').waitFor({ state: 'visible', timeout: 30000 });
    return this.page;
  }

  async logout() {
    await this.page.getByRole('button', { name: 'Open Menu' }).click();
    await this.page.getByTestId('logout-sidebar-link').click();
    await this.page.getByTestId('login-button').waitFor({ state: 'visible', timeout: 15000 });
  }

  logAction(actionName, locatorDescription) {
    console.log(`[ACTION] ${actionName} -> ${locatorDescription}`);
  }
}

module.exports = BasePage;
