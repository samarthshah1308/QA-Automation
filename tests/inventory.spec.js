'use strict';

const { test, expect } = require('@playwright/test');
const BasePage = require('../pages/BasePage');
const LoginPage = require('../pages/LoginPage');
const InventoryPage = require('../pages/InventoryPage');
const ProductDetailPage = require('../pages/ProductDetailPage');
const { TestData } = require('../utils/testData');
const { attachScreenshotOnFailure } = require('../utils/screenshotHook');

attachScreenshotOnFailure(test);

function sortStringsAscending(values) {
  return [...values].sort((left, right) => left.localeCompare(right));
}

function sortNumbersAscending(values) {
  return [...values].sort((left, right) => left - right);
}

test.describe('Inventory / Product Listing Page @inventory', () => {
  test.beforeEach(async ({ page }) => {
    const basePage = new BasePage(page);
    await basePage.loginAndNavigateToInventory();
  });

  test.afterEach(async ({ page }) => {
    if (page.url().includes('inventory') || page.url().includes('cart') || page.url().includes('item')) {
      const inventoryPage = new InventoryPage(page);
      await inventoryPage.logout();
    }
  });

  test('TC-INV-01: User sees products with name, price, and image after login @smoke @inventory', async ({ page }) => {
    const inventoryPage = new InventoryPage(page);

    // Step 1: Verify inventory page is loaded
    console.log('Step 1: Verify inventory page is loaded');
    expect(await inventoryPage.isPageLoaded()).toBe(true);

    // Step 2: Verify expected product count is displayed
    console.log('Step 2: Verify expected product count is displayed');
    const productCount = await inventoryPage.getProductCount();
    expect(productCount).toBe(TestData.INVENTORY.EXPECTED_PRODUCT_COUNT);

    // Step 3: Verify every product has a name
    console.log('Step 3: Verify every product has a name');
    const productNames = await inventoryPage.getProductNames();
    expect(productNames).toHaveLength(TestData.INVENTORY.EXPECTED_PRODUCT_COUNT);
    expect(productNames.every((name) => name.trim().length > 0)).toBe(true);

    // Step 4: Verify every product has a price
    console.log('Step 4: Verify every product has a price');
    const productPrices = await inventoryPage.getProductPrices();
    expect(productPrices).toHaveLength(TestData.INVENTORY.EXPECTED_PRODUCT_COUNT);
    expect(productPrices.every((price) => price > 0)).toBe(true);

    // Step 5: Verify every product has an image
    console.log('Step 5: Verify every product has an image');
    expect(await inventoryPage.getProductImageCount()).toBe(TestData.INVENTORY.EXPECTED_PRODUCT_COUNT);
  });

  test('TC-INV-02: User can add and remove products from cart @regression @inventory', async ({ page }) => {
    const inventoryPage = new InventoryPage(page);
    const productName = TestData.PRODUCT.BACKPACK_NAME;

    // Step 1: Add product to cart
    console.log('Step 1: Add product to cart');
    await inventoryPage.addProductToCart(productName);

    // Step 2: Verify cart badge increments
    console.log('Step 2: Verify cart badge increments');
    expect(await inventoryPage.getCartBadgeText()).toBe('1');
    await expect(inventoryPage.removeButtonByProductName(productName)).toBeVisible();

    // Step 3: Remove product from cart
    console.log('Step 3: Remove product from cart');
    await inventoryPage.removeProductFromCart(productName);

    // Step 4: Verify cart badge is removed and Add to cart returns
    console.log('Step 4: Verify cart badge is removed and Add to cart returns');
    await expect(inventoryPage.cartBadge).toBeHidden();
    await expect(inventoryPage.addButtonByProductName(productName)).toBeVisible();
  });

  test('TC-INV-03: Product sorting works for name and price options @regression @inventory', async ({ page }) => {
    const inventoryPage = new InventoryPage(page);

    // Step 1: Sort products by name A to Z
    console.log('Step 1: Sort products by name A to Z');
    await inventoryPage.sortProducts(TestData.INVENTORY.SORT.NAME_ASC);
    const namesAsc = await inventoryPage.getProductNames();
    expect(namesAsc).toEqual(sortStringsAscending(namesAsc));

    // Step 2: Sort products by name Z to A
    console.log('Step 2: Sort products by name Z to A');
    await inventoryPage.sortProducts(TestData.INVENTORY.SORT.NAME_DESC);
    const namesDesc = await inventoryPage.getProductNames();
    expect(namesDesc).toEqual(sortStringsAscending(namesDesc).reverse());

    // Step 3: Sort products by price low to high
    console.log('Step 3: Sort products by price low to high');
    await inventoryPage.sortProducts(TestData.INVENTORY.SORT.PRICE_ASC);
    const pricesAsc = await inventoryPage.getProductPrices();
    expect(pricesAsc).toEqual(sortNumbersAscending(pricesAsc));

    // Step 4: Sort products by price high to low
    console.log('Step 4: Sort products by price high to low');
    await inventoryPage.sortProducts(TestData.INVENTORY.SORT.PRICE_DESC);
    const pricesDesc = await inventoryPage.getProductPrices();
    expect(pricesDesc).toEqual(sortNumbersAscending(pricesDesc).reverse());
  });

  test('TC-INV-04: Clicking product navigates to product details page @smoke @inventory', async ({ page }) => {
    const inventoryPage = new InventoryPage(page);
    const productDetailPage = new ProductDetailPage(page);
    const productName = TestData.PRODUCT.BACKPACK_NAME;

    // Step 1: Click product name from inventory list
    console.log('Step 1: Click product name from inventory list');
    await inventoryPage.openProductDetails(productName);

    // Step 2: Verify product details page URL
    console.log('Step 2: Verify product details page URL');
    await page.waitForURL('**/inventory-item.html?id=*');
    expect(page.url()).toContain('inventory-item.html?id=');

    // Step 3: Verify selected product details are displayed
    console.log('Step 3: Verify selected product details are displayed');
    expect(await productDetailPage.isPageLoaded()).toBe(true);
    expect(await productDetailPage.getProductName()).toBe(productName);
    await expect(productDetailPage.productPrice).toBeVisible();
    await expect(productDetailPage.productImage).toBeVisible();
  });
});
