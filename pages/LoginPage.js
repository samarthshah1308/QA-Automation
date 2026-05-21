'use strict';

const BasePage = require('./BasePage');

class LoginPage extends BasePage {
  constructor(page) {
    super(page);
  }

  get usernameInput() { return this.page.getByTestId('username'); }
  get passwordInput() { return this.page.getByTestId('password'); }
  get loginButton() { return this.page.getByTestId('login-button'); }
  get errorContainer() { return this.page.getByTestId('error'); }
  get errorCloseButton() { return this.page.getByRole('button', { name: 'Close' }); }

  static get FALLBACKS() {
    return {
      usernameInput: [
        ['placeholder', 'Username'],
        ['css', '#user-name'],
        ['css', 'input[name="user-name"]'],
      ],
      passwordInput: [
        ['placeholder', 'Password'],
        ['css', '#password'],
        ['css', 'input[type="password"]'],
      ],
      loginButton: [
        ['role', { role: 'button', name: 'Login' }],
        ['css', '#login-button'],
        ['css', 'input[type="submit"][value="Login"]'],
      ],
      errorContainer: [
        ['css', '[data-test="error"]'],
        ['css', '.error-message-container h3'],
        ['role', { role: 'alert' }],
      ],
    };
  }

  async goto() {
    await this.navigate('');
    await this.waitForPageLoad();
  }

  async isLoginPageLoaded() {
    await this.waitForElementVisible(this.usernameInput);
    await this.waitForElementVisible(this.passwordInput);
    await this.waitForElementVisible(this.loginButton);
    return true;
  }

  async fillUsername(username) {
    const el = await this._getElement(this.usernameInput, LoginPage.FALLBACKS.usernameInput, 'username input');
    this.logAction('fill', 'username input');
    await el.clear();
    await el.fill(username);
  }

  async fillPassword(password) {
    const el = await this._getElement(this.passwordInput, LoginPage.FALLBACKS.passwordInput, 'password input');
    this.logAction('fill', 'password input');
    await el.clear();
    await el.fill(password);
  }

  async clickLoginButton() {
    const el = await this._getElement(this.loginButton, LoginPage.FALLBACKS.loginButton, 'login button');
    this.logAction('click', 'login button');
    await el.click();
  }

  async login(username, password) {
    await this.fillUsername(username);
    await this.fillPassword(password);
    await this.clickLoginButton();
  }

  async getErrorText() {
    const el = await this._getElement(this.errorContainer, LoginPage.FALLBACKS.errorContainer, 'error message');
    await this.waitForElementVisible(el);
    return (await el.textContent()).trim();
  }
}

module.exports = LoginPage;
