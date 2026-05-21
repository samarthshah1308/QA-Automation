'use strict';

const BasePage = require('./BasePage');

class InventoryPage extends BasePage {
  constructor(page) {
    super(page);
  }

  get inventoryContainer() { return this.page.getByTestId('inventory-container'); }
  get productTitle() { return this.page.getByText('Products', { exact: true }); }
  get inventoryItems() { return this.page.getByTestId('inventory-item'); }
  get productNames() { return this.page.getByTestId('inventory-item-name'); }
  get productPrices() { return this.page.getByTestId('inventory-item-price'); }
  get productImages() { return this.page.locator('.inventory_item_img img'); }
  get sortDropdown() { return this.page.getByTestId('product-sort-container'); }
  get cartBadge() { return this.page.getByTestId('shopping-cart-badge'); }

  static get FALLBACKS() {
    return {
      inventoryContainer: [
        ['testId', 'inventory-container'],
        ['css', '#inventory_container'],
        ['css', '.inventory_list'],
      ],
      sortDropdown: [
        ['testId', 'product-sort-container'],
        ['css', '.product_sort_container'],
        ['css', 'select[data-test="product-sort-container"]'],
      ],
    };
  }

  async isPageLoaded() {
    const el = await this._getElement(
      this.inventoryContainer,
      InventoryPage.FALLBACKS.inventoryContainer,
      'inventory container'
    );
    await this.waitForElementVisible(el);
    return true;
  }

  async getProductCount() {
    return this.inventoryItems.count();
  }

  async getProductNames() {
    return this.productNames.allTextContents();
  }

  async getProductPrices() {
    const prices = await this.productPrices.allTextContents();
    return prices.map((price) => Number(price.replace('$', '')));
  }

  async getProductImageCount() {
    return this.productImages.count();
  }

  addButtonByProductName(productName) {
    return this.inventoryItems
      .filter({ has: this.page.getByText(productName, { exact: true }) })
      .getByRole('button', { name: 'Add to cart' });
  }

  removeButtonByProductName(productName) {
    return this.inventoryItems
      .filter({ has: this.page.getByText(productName, { exact: true }) })
      .getByRole('button', { name: 'Remove' });
  }

  productLinkByName(productName) {
    return this.page.getByTestId('inventory-item-name').filter({ hasText: productName });
  }

  async addProductToCart(productName) {
    this.logAction('click', `Add to cart button for ${productName}`);
    await this.addButtonByProductName(productName).click();
  }

  async removeProductFromCart(productName) {
    this.logAction('click', `Remove button for ${productName}`);
    await this.removeButtonByProductName(productName).click();
  }

  async getCartBadgeText() {
    await this.waitForElementVisible(this.cartBadge);
    return (await this.cartBadge.textContent()).trim();
  }

  async sortProducts(sortValue) {
    const el = await this._getElement(this.sortDropdown, InventoryPage.FALLBACKS.sortDropdown, 'product sort dropdown');
    this.logAction('select', `product sort option ${sortValue}`);
    await el.selectOption(sortValue);
  }

  async openProductDetails(productName) {
    this.logAction('click', `product link ${productName}`);
    await this.productLinkByName(productName).click();
  }
}

module.exports = InventoryPage;
