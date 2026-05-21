'use strict';

const BasePage = require('./BasePage');

class ProductDetailPage extends BasePage {
  constructor(page) {
    super(page);
  }

  get productName() { return this.page.getByTestId('inventory-item-name'); }
  get productPrice() { return this.page.getByTestId('inventory-item-price'); }
  get productImage() { return this.page.locator('.inventory_details_img'); }
  get backToProductsButton() { return this.page.getByTestId('back-to-products'); }

  async isPageLoaded() {
    await this.waitForElementVisible(this.productName);
    await this.waitForElementVisible(this.productPrice);
    await this.waitForElementVisible(this.productImage);
    return true;
  }

  async getProductName() {
    await this.waitForElementVisible(this.productName);
    return (await this.productName.textContent()).trim();
  }
}

module.exports = ProductDetailPage;
