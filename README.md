# Playwright JS Automation Framework

A production-ready test automation framework built with **Playwright** and **Node.js**, following the **Page Object Model (POM)** pattern. Currently wired to [https://www.saucedemo.com/](https://www.saucedemo.com/), but designed to be pointed at any website with minimal changes.

---

## How the Framework Works — Big Picture

Every time you run a test command, the framework follows a fixed three-stage pipeline:

```
1. report-manager.js   →   creates a fresh run folder, rotates old ones
2. Playwright test      →   runs the actual browser tests
3. enhance-html-report  →   injects the dashboard (charts, stats, history) into the HTML report
```

This pipeline runs automatically whether you use `npm test`, `npm run test:login`, or any other script. You never have to trigger the report steps manually.

After the run, you open the report with `npm run report:html` — a local server starts and the browser opens automatically.

---

## Folder Structure

```
playwright_js_framework/
├── .env                        ← All configuration (URL, browser, credentials)
├── playwright.config.js        ← Playwright settings (browser, timeouts, reporter)
├── package.json                ← npm scripts to run tests
│
├── config/
│   └── config.js               ← Reads .env and exports a Config object
│
├── utils/
│   ├── testData.js             ← All test data (credentials, product info, error messages)
│   ├── waitHelpers.js          ← Custom wait utilities used by page objects
│   ├── screenshotHook.js       ← Attaches screenshot to report when a test fails
│   └── locatorHelper.js        ← Self-healing fallback locator system
│
├── pages/
│   ├── BasePage.js             ← Parent class for all page objects
│   ├── LoginPage.js            ← Login page interactions
│   ├── InventoryPage.js        ← Product list page interactions
│   ├── ProductDetailPage.js    ← Single product page interactions
│   ├── CartPage.js             ← Shopping cart page interactions
│   ├── CheckoutInfoPage.js     ← Checkout step 1 (customer info)
│   ├── CheckoutOverviewPage.js ← Checkout step 2 (order summary)
│   └── CheckoutCompletePage.js ← Checkout step 3 (order confirmed)
│
├── tests/
│   ├── login.spec.js           ← Login tests
│   ├── inventory.spec.js       ← Product list and sorting tests
│   ├── productDetail.spec.js   ← Product detail page tests
│   ├── cart.spec.js            ← Cart tests
│   └── checkout.spec.js        ← Full checkout flow tests
│
├── scripts/
│   ├── run-tests.js            ← Orchestrates the 3-stage pipeline
│   ├── report-manager.js       ← Creates run folders, rotates old reports
│   ├── enhance-html-report.js  ← Injects dashboard into Playwright HTML report
│   ├── serve-reports.js        ← Local server to browse all saved reports
│   └── global-teardown.js      ← Runs enhance when tests are run with raw npx
│
└── reports/
    ├── .state.json             ← Tracks all saved runs (auto-generated)
    ├── 20260507-143022/        ← One folder per run (auto-generated)
    └── 20260508-101155/
```

---

## File-by-File Explanation

### `.env` — Configuration File

This is the single place where you control everything about the test run. You do not touch any other file for routine configuration.

Key settings:

| Variable | What it controls |
|---|---|
| `BASE_URL` | The website being tested |
| `BROWSER` | `chromium`, `firefox`, or `webkit` |
| `HEADLESS` | `true` = no visible browser window, `false` = watch it run |
| `TIMEOUT_MS` | How long Playwright waits before failing an action (default 30000ms) |
| `SLOW_MO` | Milliseconds added between each action — useful for debugging |
| `SCREENSHOT_ON_FAILURE` | `true` = auto-screenshot on any failing test |
| `TEST_VALID_USERNAME` | Login credentials used by tests |
| `TEST_VALID_PASSWORD` | Login credentials used by tests |

Everything else in `.env` (selectors, page titles) is legacy configuration that predates the current locator system — the page objects now use Playwright's built-in locators directly and do not rely on those values.

---

### `config/config.js` — Configuration Reader

Reads the `.env` file and exports a frozen `Config` object that all other files import. This means if you change a value in `.env`, every file that uses `Config.BROWSER` or `Config.TIMEOUT_MS` picks it up automatically — nothing else needs to change.

It also exports a `validate()` function that checks `BASE_URL` is set. In CI it throws an error; locally it prints a warning but continues.

Usage in any file:
```js
const { Config } = require('../config/config.js');
console.log(Config.BASE_URL);       // https://www.saucedemo.com/
console.log(Config.TIMEOUT_MS);     // 30000
console.log(Config.HEADLESS);       // true or false
```

---

### `utils/testData.js` — Test Data

Holds all data your tests need, sourced from `.env` with sensible hardcoded fallbacks. Nothing is hardcoded in spec files — they all import from here.

What it contains:

- **Credentials**: `VALID_USERNAME`, `VALID_PASSWORD`, `INVALID_USERNAME`, `LOCKED_USERNAME`, etc.
- **Checkout info**: `CHECKOUT_FIRST_NAME`, `CHECKOUT_LAST_NAME`, `CHECKOUT_ZIP`
- **Products**: Each product has a `name`, `dataTest` (the suffix for add/remove buttons), `id`, and `price`.
- **Sort options**: `SORT.AZ`, `SORT.ZA`, `SORT.LOHI`, `SORT.HILO`
- **Error messages**: Exact strings saucedemo shows for each validation error

Usage in a spec file:
```js
const { TestData } = require('../utils/testData.js');
await loginPage.login(TestData.VALID_USERNAME, TestData.VALID_PASSWORD);
await inventoryPage.addItemToCart(TestData.PRODUCTS.BACKPACK.dataTest);
```

---

### `utils/waitHelpers.js` — Custom Wait Utilities

Provides static wait methods that page objects use when Playwright's built-in auto-waiting is not enough. All methods log to the console when they fire, so you can see them in the test output.

| Method | When it is used |
|---|---|
| `waitForUrlContains(page, text)` | After navigation — confirms URL changed |
| `waitForElementText(locator, text)` | For elements that update asynchronously |
| `waitForNetworkIdle(page)` | After form submissions with heavy background requests |
| `waitForElementVisible(locator)` | Confirms an element is visible before interacting |
| `waitForElementHidden(locator)` | Confirms a spinner or modal has gone away |
| `logAction(actionName, description)` | Structured action log — used internally |

These are called through `BasePage`, which exposes them as instance methods. You rarely call them directly in spec files.

---

### `utils/screenshotHook.js` — Failure Screenshots

Registers an `afterEach` hook that automatically takes a full-page screenshot whenever a test fails and attaches it to the Playwright HTML report.

You activate it in a spec file with one line:
```js
const { attachScreenshotOnFailure } = require('../utils/screenshotHook.js');
attachScreenshotOnFailure(test);
```

All 5 spec files call this at the top. Screenshots are saved under `screenshots/` and also embedded in the report so you can see exactly what the browser showed when the test failed. The hook respects the `SCREENSHOT_ON_FAILURE=false` setting in `.env` if you want to disable it.

---

### `utils/locatorHelper.js` — Self-Healing Fallback Locator

This is a safety net. When a page object's primary locator fails to find an element, `locatorHelper` is called with a list of alternative strategies. It tries each one in order and returns the first that resolves to a unique, visible element. If none work, it logs a detailed message and throws.

Each page object has a static `FALLBACKS` property that lists the alternatives:
```js
static get FALLBACKS() {
  return {
    pageTitle: [['css', '.title'], ['text', 'Products']],
    sortDropdown: [['css', '.product_sort_container'], ['role', { role: 'combobox' }]],
  };
}
```

The call in `BasePage._getElement()` ties it all together: try the primary locator for 5 seconds; if it does not attach, call `findUniqueElement` with the fallbacks. Under normal conditions this file is never invoked — it only fires when a locator actually breaks. When it fires it logs clearly so you know healing happened.

---

### `pages/BasePage.js` — Parent Page Class

Every page object extends `BasePage`. It handles:

- **`navigate(urlPath)`** — navigates to `BASE_URL + urlPath` with retry on network abort
- **`loginAndNavigateToInventory(username, password)`** — logs in and waits for the inventory page; used by spec files as a setup helper
- **`_getElement(primaryLocator, fallbackStrategies, description)`** — the core locator resolver: tries primary first, calls locatorHelper only on failure
- **`takeScreenshot(name)`** — saves a full-page screenshot manually
- **`waitForUrlContains()`, `waitForElementText()`, `waitForNetworkIdle()`** — wrappers that delegate to `waitHelpers.js`
- **`_findElement(locator)`** — a pass-through hook reserved for future AI-powered self-healing; page objects call this in the locatorHelper path

---

### `playwright.config.js` — Playwright Configuration

Configures how Playwright runs tests. Key settings it reads from `Config`:

- **`testIdAttribute: 'data-test'`** — means `page.getByTestId('foo')` looks for `[data-test="foo"]` on saucedemo
- **Browser**: whichever `Config.BROWSER` is set to
- **`headless`**: from `Config.HEADLESS`
- **`globalTeardown`**: points to `scripts/global-teardown.js` so the dashboard is injected even when you run tests with raw `npx playwright test`
- **HTML reporter output folder**: determined dynamically — reads `PW_RUN_ID` env var if set (by `run-tests.js`), otherwise creates its own run folder via `report-manager.js`

---

### `scripts/run-tests.js` — Test Pipeline Orchestrator

This is what `npm test` and all `npm run test:*` commands call. It runs the three stages in sequence:

```
1. node scripts/report-manager.js        → create run folder
2. npx playwright test <any extra args>  → run tests
3. node scripts/enhance-html-report.js  → inject dashboard
```

Extra arguments you pass to the npm script are forwarded to Playwright. For example `npm run test:login` internally runs `node scripts/run-tests.js tests/login.spec.js` which forwards `tests/login.spec.js` to `npx playwright test`.

---

### `scripts/report-manager.js` — Run Folder Manager

Runs before every test. Responsibilities:

1. Generates a unique run ID based on current timestamp (`YYYYMMDD-HHmmss`)
2. Creates a new empty folder `reports/<run-id>/` for Playwright to write into
3. If 3 runs are already stored, deletes the oldest one (configurable via `MAX_RUNS`)
4. Writes `reports/.state.json` with all run metadata so other scripts and the report server know what exists

---

### `scripts/enhance-html-report.js` — Dashboard Injector

After Playwright writes its HTML report, this script opens `index.html` and injects a full analytics dashboard at the top containing:

- Summary stat cards (total, passed, failed, skipped, duration, pass rate)
- Bar chart — pass/fail breakdown
- Pie chart — pass/fail ratio
- A sidebar listing all previous runs with clickable links
- Run history timeline chart

It is **idempotent** — if the dashboard is already injected (detected by checking for `id="pw-dashboard"`), it skips. This means it is safe to call twice without creating duplicates.

---

### `scripts/serve-reports.js` — Report Server

Starts a local HTTP server on port **9323** and opens your browser automatically.

- `http://localhost:9323/` — index page showing all saved runs with pass/fail stats
- `http://localhost:9323/<run-id>/` — the full enhanced HTML report for that run

Run it with: `npm run report:html`

---

### `scripts/global-teardown.js` — Direct npx Support

When you run tests with `npx playwright test` directly (not through `run-tests.js`), Playwright calls this file after the run via the `globalTeardown` setting in `playwright.config.js`. It calls `enhance-html-report.js` so the dashboard is generated even on the direct `npx` path.

---

## Running Tests

### Prerequisites

```
npm install
npx playwright install
```

### All Test Commands

| Command | What it runs |
|---|---|
| `npm test` | All tests |
| `npm run test:login` | Login tests only |
| `npm run test:inventory` | Inventory / product list tests only |
| `npm run test:product` | Product detail page tests only |
| `npm run test:cart` | Cart page tests only |
| `npm run test:checkout` | Checkout flow tests only |
| `npm run test:smoke` | All tests tagged `@smoke` |
| `npm run test:regression` | All tests tagged `@regression` |
| `npm run test:chromium` | All tests on Chromium |
| `npm run test:firefox` | All tests on Firefox |
| `npm run test:webkit` | All tests on WebKit / Safari |
| `npm run test:headed` | All tests with visible browser window |
| `npm run test:parallel` | All tests with 4 parallel workers |
| `npm run test:debug` | Visible browser + 500ms slow-motion (good for debugging) |

### Viewing the Report

After any test run:
```
npm run report:html
```

This starts the server and opens `http://localhost:9323/` in your browser. The index page lists all saved runs. Click a run to open the enhanced report with charts and test details.

---

## Adapting This Framework to a Different Website

To point the framework at a new website, you only need to change or replace the following files. The framework infrastructure (scripts, config, utils) stays exactly the same.

### Step 1 — Update `.env`

Change `BASE_URL` to your new website and update the test credentials:

```
BASE_URL=https://your-new-website.com/
TEST_VALID_USERNAME=your_username
TEST_VALID_PASSWORD=your_password
```

Update or remove any other `.env` values that are specific to saucedemo (error messages, page titles) to match your new site.

### Step 2 — Update `config/config.js` (if needed)

If your site uses a different attribute for test IDs (not `data-test`), update `testIdAttribute` in `playwright.config.js`:

```js
testIdAttribute: 'data-testid',   // or whatever your site uses
```

### Step 3 — Replace page objects in `pages/`

Delete the saucedemo page files and create new ones for each page of your website, following the same pattern:

- Extend `BasePage`
- Use `getByTestId()`, `getByRole()`, `getByText()`, `getByLabel()` as primary locators — no `page.locator()` as primary
- Add a static `FALLBACKS` object with CSS/text alternatives for each important locator
- Use `this._getElement(primaryLocator, FALLBACKS.fieldName, 'description')` for any locator that might be fragile
- Add action methods (`clickLogin()`, `fillEmail()`, etc.) and state methods (`isPageLoaded()`, `getTitle()`)

Example skeleton for a new page:

```js
'use strict';
const BasePage = require('./BasePage');

class MyNewPage extends BasePage {
  constructor(page) { super(page); }

  get emailInput()   { return this.page.getByLabel('Email'); }
  get submitBtn()    { return this.page.getByRole('button', { name: 'Submit' }); }

  static get FALLBACKS() {
    return {
      emailInput: [['css', 'input[type="email"]'], ['placeholder', 'Email']],
    };
  }

  async fillEmail(email) {
    const el = await this._getElement(this.emailInput, MyNewPage.FALLBACKS.emailInput, 'email input');
    await el.fill(email);
  }
}

module.exports = MyNewPage;
```

### Step 4 — Update `utils/testData.js`

Replace saucedemo-specific data (product names, error strings, credentials) with your new site's data. Keep the same structure — a frozen object with named constants — so spec files stay clean.

### Step 5 — Replace spec files in `tests/`

Write new spec files for your site's pages, importing your new page objects and `TestData`. Follow the same conventions:

- One spec file per page
- `attachScreenshotOnFailure(test)` at the top of every spec
- Login / setup in `beforeEach` or as the first test step
- Logout at the end of every test that logged in
- `expect` assertions after every meaningful action

### Step 6 — Update `package.json` scripts

Change the `test:login`, `test:inventory`, etc. script names to match your new spec files:

```json
"test:home":     "node scripts/run-tests.js tests/home.spec.js",
"test:dashboard":"node scripts/run-tests.js tests/dashboard.spec.js"
```

### What you do NOT need to change

- `scripts/` — all scripts are site-agnostic
- `config/config.js` — reads `.env`, no site-specific logic
- `utils/waitHelpers.js` — generic Playwright wait utilities
- `utils/screenshotHook.js` — generic failure screenshot hook
- `utils/locatorHelper.js` — generic fallback locator engine
- `pages/BasePage.js` — generic parent class
- `playwright.config.js` — only change `testIdAttribute` if needed
- `reports/` and `.state.json` — managed automatically

---

## Test Tags

Tests are tagged for selective runs:

| Tag | Meaning |
|---|---|
| `@smoke` | Critical happy-path tests — run these first |
| `@regression` | Full regression suite |
| `@login` | Login-related tests |
| `@inventory` | Product list tests |
| `@product` | Product detail tests |
| `@cart` | Cart tests |
| `@checkout` | Checkout flow tests |

Run by tag: `npm run test:smoke` or `npm run test:regression`
