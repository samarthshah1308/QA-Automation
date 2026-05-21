'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const TestData = Object.freeze({
  BASE_URL: process.env.BASE_URL || 'https://www.saucedemo.com',

  LOGIN: {
    VALID_USERNAME: process.env.TEST_VALID_USERNAME || 'standard_user',
    VALID_PASSWORD: process.env.TEST_VALID_PASSWORD || 'secret_sauce',
    INVALID_USERNAME: process.env.TEST_INVALID_USERNAME || 'wrong_user',
    INVALID_PASSWORD: process.env.TEST_INVALID_PASSWORD || 'wrong_password',
    LOCKED_USERNAME: process.env.TEST_LOCKED_USERNAME || 'locked_out_user',
    INVALID_ERROR_MESSAGE: 'Epic sadface: Username and password do not match any user in this service',
    EMPTY_USERNAME_ERROR_MESSAGE: 'Epic sadface: Username is required',
    EMPTY_PASSWORD_ERROR_MESSAGE: 'Epic sadface: Password is required',
  },

  INVENTORY: {
    PAGE_TITLE: 'Products',
    EXPECTED_PRODUCT_COUNT: 6,
    SORT: {
      NAME_ASC: 'az',
      NAME_DESC: 'za',
      PRICE_ASC: 'lohi',
      PRICE_DESC: 'hilo',
    },
  },

  PRODUCT: {
    BACKPACK_NAME: 'Sauce Labs Backpack',
  },
});

module.exports = { TestData };
