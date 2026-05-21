'use strict';

const { test, expect } = require('@playwright/test');
const LoginPage = require('../pages/LoginPage');
const InventoryPage = require('../pages/InventoryPage');
const { TestData } = require('../utils/testData');
const { attachScreenshotOnFailure } = require('../utils/screenshotHook');

attachScreenshotOnFailure(test);

test.describe('Authentication Suite - Login Page @login', () => {
  test.beforeEach(async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('TC-AUTH-01: User logs in successfully with valid credentials @smoke @login', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const inventoryPage = new InventoryPage(page);

    // Step 1: Verify login page controls are loaded
    console.log('Step 1: Verify login page controls are loaded');
    expect(await loginPage.isLoginPageLoaded()).toBe(true);

    // Step 2: Enter valid credentials
    console.log('Step 2: Enter valid username and password');
    await loginPage.fillUsername(TestData.LOGIN.VALID_USERNAME);
    await loginPage.fillPassword(TestData.LOGIN.VALID_PASSWORD);

    // Step 3: Submit login form
    console.log('Step 3: Submit login form');
    await loginPage.clickLoginButton();

    // Step 4: Verify user is redirected to inventory page
    console.log('Step 4: Verify user is redirected to inventory page');
    await page.waitForURL('**/inventory.html');
    expect(page.url()).toContain('inventory.html');
    expect(await inventoryPage.isPageLoaded()).toBe(true);
    await expect(inventoryPage.productTitle).toBeVisible();

    // Step 5: Logout to clean up session
    console.log('Step 5: Logout to clean up session');
    await inventoryPage.logout();
    await expect(loginPage.loginButton).toBeVisible();
  });

  test('TC-AUTH-02: User sees error message for invalid credentials @regression @login', async ({ page }) => {
    const loginPage = new LoginPage(page);

    // Step 1: Verify login page controls are loaded
    console.log('Step 1: Verify login page controls are loaded');
    expect(await loginPage.isLoginPageLoaded()).toBe(true);

    // Step 2: Enter invalid credentials
    console.log('Step 2: Enter invalid username and password');
    await loginPage.fillUsername(TestData.LOGIN.INVALID_USERNAME);
    await loginPage.fillPassword(TestData.LOGIN.INVALID_PASSWORD);

    // Step 3: Submit login form
    console.log('Step 3: Submit login form');
    await loginPage.clickLoginButton();

    // Step 4: Verify invalid credentials error message
    console.log('Step 4: Verify invalid credentials error message');
    await expect(loginPage.errorContainer).toBeVisible();
    expect(await loginPage.getErrorText()).toContain(TestData.LOGIN.INVALID_ERROR_MESSAGE);
  });

  test('TC-AUTH-03: User sees error message for empty credentials @regression @login', async ({ page }) => {
    const loginPage = new LoginPage(page);

    // Step 1: Verify login page controls are loaded
    console.log('Step 1: Verify login page controls are loaded');
    expect(await loginPage.isLoginPageLoaded()).toBe(true);

    // Step 2: Submit login form without entering credentials
    console.log('Step 2: Submit login form without entering credentials');
    await loginPage.clickLoginButton();

    // Step 3: Verify required username error message
    console.log('Step 3: Verify required username error message');
    await expect(loginPage.errorContainer).toBeVisible();
    expect(await loginPage.getErrorText()).toContain(TestData.LOGIN.EMPTY_USERNAME_ERROR_MESSAGE);
  });
});
