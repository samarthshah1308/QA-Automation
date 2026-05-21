'use strict';

/* global CSS, Node, document, window */

/**
 * Self-healing locator utilities for the Playwright page-object framework.
 *
 * Main entry points:
 * - healLocator(page, locator, options): wraps a Playwright Locator and retries a
 *   failed action/assertion read with the best matching element found in the DOM.
 * - findUniqueElement(page, strategies, options): explicit fallback strategy
 *   resolver kept backward compatible with existing tests.
 *
 * To enable automatic healing for every page object, wire BasePage._findElement()
 * to return healLocator(this.page, locator). This file is intentionally framework
 * local and has no network/AI dependency, so it can run in CI deterministically.
 */

const DEFAULT_TIMEOUT = Number(process.env.SELF_HEAL_TIMEOUT_MS || 2500);
const DEFAULT_SCORE_THRESHOLD = Number(process.env.SELF_HEAL_MIN_SCORE || 58);
const DEFAULT_LOGGING = process.env.SELF_HEAL_LOG !== 'false';

const LOCATOR_METHODS_RETURNING_LOCATORS = new Set([
  'and',
  'filter',
  'first',
  'frameLocator',
  'getByAltText',
  'getByLabel',
  'getByPlaceholder',
  'getByRole',
  'getByTestId',
  'getByText',
  'last',
  'locator',
  'nth',
  'or',
]);

const ACTION_OR_READ_METHODS = new Set([
  'blur',
  'check',
  'clear',
  'click',
  'dblclick',
  'dispatchEvent',
  'dragTo',
  'fill',
  'focus',
  'hover',
  'innerHTML',
  'innerText',
  'inputValue',
  'isChecked',
  'isDisabled',
  'isEditable',
  'isEnabled',
  'isHidden',
  'isVisible',
  'press',
  'screenshot',
  'scrollIntoViewIfNeeded',
  'selectOption',
  'setChecked',
  'tap',
  'textContent',
  'uncheck',
  'waitFor',
]);

const NON_HEALING_METHODS = new Set([
  'all',
  'allInnerTexts',
  'allTextContents',
  'boundingBox',
  'count',
  'elementHandle',
  'elementHandles',
  'evaluate',
  'evaluateAll',
]);

const healedLocatorCache = new WeakMap();

/**
 * Wraps a Playwright locator with a Proxy that retries failed element operations
 * using DOM similarity matching.
 *
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} locator
 * @param {object} [options]
 * @returns {import('@playwright/test').Locator}
 */
function healLocator(page, locator, options = {}) {
  if (!page || !locator || typeof locator !== 'object') return locator;
  if (locator.__selfHealingLocatorProxy) return locator;

  let pageCache = healedLocatorCache.get(page);
  if (!pageCache) {
    pageCache = new WeakMap();
    healedLocatorCache.set(page, pageCache);
  }

  if (pageCache.has(locator)) return pageCache.get(locator);

  const context = {
    page,
    locator,
    options: normalizeOptions(options),
    repairedLocator: null,
    repairedSelector: null,
  };

  const proxy = new Proxy(locator, {
    get(target, prop, receiver) {
      if (prop === '__selfHealingLocatorProxy') return true;
      if (prop === '__rawLocator') return target;

      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;

      return (...args) => {
        const result = value.apply(target, args);

        if (LOCATOR_METHODS_RETURNING_LOCATORS.has(prop)) {
          return healLocator(page, result, {
            ...context.options,
            parentDescription: describeLocator(target),
          });
        }

        if (!isPromiseLike(result)) return result;
        if (NON_HEALING_METHODS.has(prop)) return result;

        return result.catch(async (originalError) => {
          if (!shouldAttemptHealing(originalError, prop)) throw originalError;

          console.log(`[locatorHelper] healLocator INVOKED — ${prop}() failed on "${describeLocator(context.locator)}", attempting DOM healing`);
          const healed = await resolveHealedLocator(context, prop, originalError);
          if (!healed) {
            console.warn(`[locatorHelper] healLocator — DOM healing failed, no suitable element found`);
            throw originalError;
          }

          console.log(`[locatorHelper] healLocator — healing succeeded, retrying ${prop}()`);
          return healed[prop](...args);
        });
      };
    },
  });

  pageCache.set(locator, proxy);
  return proxy;
}

/**
 * Tries each locator strategy in order and returns the first one resolving to a
 * unique attached element. If none is unique, it falls back to the DOM healing
 * scorer using all supplied strategies as intent.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Array<[string, string|object]>} strategies
 * @param {object} [options]
 * @returns {Promise<import('@playwright/test').Locator>}
 */
async function findUniqueElement(page, strategies, options = {}) {
  const errors = [];
  const normalizedOptions = normalizeOptions(options);
  const strategyList = strategies.map(([m, v]) => `${m}:${JSON.stringify(v)}`).join(' | ');
  console.log(`[locatorHelper] findUniqueElement INVOKED — trying ${strategies.length} fallback strategies: [${strategyList}]`);

  for (const [method, value] of strategies) {
    try {
      const locator = createLocatorFromStrategy(page, method, value);
      if (!locator) {
        errors.push(`Unknown strategy: ${method}`);
        continue;
      }

      try {
        await locator.first().waitFor({
          state: 'attached',
          timeout: normalizedOptions.timeout,
        });
      } catch {
        // The strategy did not attach in time; collect count and try the next one.
      }

      const count = await locator.count();
      if (count === 1) {
        console.log(`[locatorHelper] findUniqueElement — strategy [${method}:${JSON.stringify(value)}] resolved successfully`);
        return healLocator(page, locator, options);
      }

      errors.push(
        `Strategy [${method}=${JSON.stringify(value)}] matched ${count} elements (need exactly 1)`
      );
    } catch (error) {
      errors.push(`Strategy [${method}] threw: ${error.message}`);
    }
  }

  const healed = await findBestHealedLocator(page, {
    description: strategies.map(([method, value]) => `${method}:${JSON.stringify(value)}`).join(' | '),
    strategies,
    options: normalizedOptions,
  });

  if (healed) {
    logHealing(normalizedOptions, `findUniqueElement healed using ${healed.selector} (score ${healed.score})`);
    return healLocator(page, page.locator(healed.selector), options);
  }

  throw new Error(
    `findUniqueElement: No strategy resolved to exactly 1 element.\n${errors.join('\n')}`
  );
}

function createLocatorFromStrategy(page, method, value) {
  switch (method) {
    case 'altText':
      return page.getByAltText(value);
    case 'label':
      return page.getByLabel(value);
    case 'placeholder':
      return page.getByPlaceholder(value);
    case 'role':
      return page.getByRole(value.role, compactOptions({
        name: value.name,
        exact: value.exact,
      }));
    case 'testId':
      return page.getByTestId(value);
    case 'text':
      return page.getByText(value, { exact: false });
    case 'css':
      return page.locator(value);
    case 'xpath':
      return page.locator(value.startsWith('xpath=') ? value : `xpath=${value}`);
    default:
      return null;
  }
}

async function resolveHealedLocator(context, methodName, originalError) {
  if (context.repairedLocator) return context.repairedLocator;

  const healed = await findBestHealedLocator(context.page, {
    description: describeLocator(context.locator),
    parentDescription: context.options.parentDescription,
    failedMethod: methodName,
    errorMessage: originalError.message,
    options: context.options,
  });

  if (!healed) return null;

  context.repairedSelector = healed.selector;
  context.repairedLocator = context.page.locator(healed.selector);

  logHealing(
    context.options,
    `${methodName} healed ${describeLocator(context.locator)} -> ${healed.selector} (score ${healed.score})`
  );

  return context.repairedLocator;
}

async function findBestHealedLocator(page, request) {
  const options = request.options || normalizeOptions();
  const intent = buildIntent(request);

  if (!intent.tokens.length && !intent.rawSelector && !intent.role && !intent.tagHint) {
    return null;
  }

  const candidates = await page.evaluate(() => {
    const uniqueCssPath = (element) => {
      if (element.id) return `#${CSS.escape(element.id)}`;

      const stableAttrs = [
        'data-test',
        'data-testid',
        'data-qa',
        'data-cy',
        'name',
        'placeholder',
        'aria-label',
        'alt',
        'title',
      ];

      for (const attr of stableAttrs) {
        const value = element.getAttribute(attr);
        if (value) return `${element.tagName.toLowerCase()}[${attr}="${CSS.escape(value)}"]`;
      }

      const parts = [];
      let current = element;
      while (current && current.nodeType === Node.ELEMENT_NODE && parts.length < 4) {
        let part = current.tagName.toLowerCase();
        if (current.classList.length) {
          part += `.${Array.from(current.classList).slice(0, 2).map((name) => CSS.escape(name)).join('.')}`;
        }
        const parent = current.parentElement;
        if (parent) {
          const sameTagSiblings = Array.from(parent.children)
            .filter((sibling) => sibling.tagName === current.tagName);
          if (sameTagSiblings.length > 1) part += `:nth-of-type(${sameTagSiblings.indexOf(current) + 1})`;
        }
        parts.unshift(part);
        current = parent;
      }
      return parts.join(' > ');
    };

    const isVisible = (element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style &&
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        rect.width > 0 &&
        rect.height > 0;
    };

    return Array.from(document.querySelectorAll([
      'a',
      'button',
      'input',
      'select',
      'textarea',
      '[role]',
      '[data-test]',
      '[data-testid]',
      '[data-qa]',
      '[data-cy]',
      '[aria-label]',
      '[placeholder]',
      '[name]',
      '[id]',
    ].join(','))).map((element) => ({
      selector: uniqueCssPath(element),
      tag: element.tagName.toLowerCase(),
      type: element.getAttribute('type') || '',
      role: element.getAttribute('role') || '',
      id: element.id || '',
      name: element.getAttribute('name') || '',
      dataTest: element.getAttribute('data-test') || '',
      testId: element.getAttribute('data-testid') || '',
      dataQa: element.getAttribute('data-qa') || '',
      dataCy: element.getAttribute('data-cy') || '',
      placeholder: element.getAttribute('placeholder') || '',
      ariaLabel: element.getAttribute('aria-label') || '',
      title: element.getAttribute('title') || '',
      alt: element.getAttribute('alt') || '',
      className: typeof element.className === 'string' ? element.className : '',
      text: (element.innerText || element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160),
      visible: isVisible(element),
      disabled: Boolean(element.disabled || element.getAttribute('aria-disabled') === 'true'),
    }));
  });

  const scored = candidates
    .filter((candidate) => candidate.visible)
    .map((candidate) => ({
      ...candidate,
      score: scoreCandidate(intent, candidate),
    }))
    .filter((candidate) => candidate.score >= options.scoreThreshold)
    .sort((left, right) => right.score - left.score);

  if (!scored.length) return null;

  const best = scored[0];
  const second = scored[1];
  if (second && best.score - second.score < 4) {
    logHealing(options, `ambiguous healing skipped: ${best.selector} (${best.score}) vs ${second.selector} (${second.score})`);
    return null;
  }

  return best;
}

function buildIntent(request) {
  const rawText = [
    request.description,
    request.parentDescription,
    request.errorMessage,
    ...(request.strategies || []).map(([method, value]) => `${method} ${JSON.stringify(value)}`),
  ].filter(Boolean).join(' ');

  const rawSelector = extractRawSelector(rawText);
  const values = extractQuotedValues(rawText);
  const attrValues = extractAttributeValues(rawText);
  const role = extractRole(rawText);
  const tagHint = inferTagHint(rawText);
  const tokens = tokenize([
    rawSelector,
    ...values,
    ...attrValues,
    role,
    tagHint,
  ].filter(Boolean).join(' '));

  return {
    rawSelector,
    role,
    tagHint,
    tokens,
    importantValues: unique([...values, ...attrValues].map(normalizeText).filter(Boolean)),
  };
}

function scoreCandidate(intent, candidate) {
  let score = 0;
  const haystacks = {
    stable: [
      candidate.dataTest,
      candidate.testId,
      candidate.dataQa,
      candidate.dataCy,
      candidate.id,
      candidate.name,
    ],
    accessible: [
      candidate.placeholder,
      candidate.ariaLabel,
      candidate.title,
      candidate.alt,
      candidate.text,
    ],
    structural: [
      candidate.tag,
      candidate.type,
      candidate.role,
      candidate.className,
    ],
  };

  const stableText = normalizeText(haystacks.stable.join(' '));
  const accessibleText = normalizeText(haystacks.accessible.join(' '));
  const structuralText = normalizeText(haystacks.structural.join(' '));
  const allText = normalizeText(`${stableText} ${accessibleText} ${structuralText}`);

  for (const importantValue of intent.importantValues) {
    if (stableText === importantValue) score += 42;
    else if (stableText.includes(importantValue) || importantValue.includes(stableText)) score += 28;

    if (accessibleText === importantValue) score += 34;
    else if (accessibleText.includes(importantValue) || importantValue.includes(accessibleText)) score += 20;
  }

  for (const token of intent.tokens) {
    if (stableText.split(' ').includes(token)) score += 12;
    else if (stableText.includes(token)) score += 8;

    if (accessibleText.split(' ').includes(token)) score += 8;
    else if (accessibleText.includes(token)) score += 5;

    if (structuralText.split(' ').includes(token)) score += 3;
  }

  if (intent.role && normalizeText(candidate.role) === normalizeText(intent.role)) score += 16;
  if (intent.tagHint && candidate.tag === intent.tagHint) score += 14;
  if (intent.tagHint === 'button' && candidate.tag === 'input' && /button|submit|reset/.test(candidate.type)) score += 12;
  if (candidate.disabled) score -= 15;

  score += Math.round(jaccard(intent.tokens, tokenize(allText)) * 30);
  return score;
}

function describeLocator(locator) {
  try {
    return locator.toString();
  } catch {
    return 'unknown locator';
  }
}

function shouldAttemptHealing(error, methodName) {
  if (process.env.SELF_HEAL_ENABLED === 'false') return false;
  if (!ACTION_OR_READ_METHODS.has(methodName)) return false;

  const message = String(error && error.message ? error.message : error);
  return /Timeout|waiting for|strict mode violation|not visible|not attached|detached|Target closed|has been closed|No element|Element is not/i.test(message);
}

function normalizeOptions(options = {}) {
  return {
    timeout: Number(options.timeout || DEFAULT_TIMEOUT),
    scoreThreshold: Number(options.scoreThreshold || DEFAULT_SCORE_THRESHOLD),
    log: options.log !== undefined ? Boolean(options.log) : DEFAULT_LOGGING,
    parentDescription: options.parentDescription,
  };
}

function compactOptions(options) {
  return Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined && value !== ''));
}

function extractRawSelector(text) {
  const locatorMatch = text.match(/locator\((['"`])(.+?)\1\)/);
  if (locatorMatch) return locatorMatch[2];

  const cssStrategyMatch = text.match(/css[:=]\s*(["'])(.+?)\1/);
  if (cssStrategyMatch) return cssStrategyMatch[2];

  return '';
}

function extractQuotedValues(text) {
  const values = [];
  const regex = /(['"`])([^'"`]{2,120}?)\1/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    values.push(match[2]);
  }
  return unique(values);
}

function extractAttributeValues(text) {
  const values = [];
  const regex = /\[(data-test|data-testid|data-qa|data-cy|id|name|placeholder|aria-label|role|type)([*^$|~]?=)(['"])(.+?)\3\]/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    values.push(match[4]);
  }
  return unique(values);
}

function extractRole(text) {
  const roleMatch = text.match(/getByRole\((['"`])(.+?)\1/) || text.match(/role["']?\s*:\s*["'](.+?)["']/);
  return roleMatch ? roleMatch[2] || roleMatch[1] : '';
}

function inferTagHint(text) {
  const normalized = normalizeText(text);
  if (/\b(button|btn|submit|continue|finish|cancel|login|logout|checkout|remove)\b/.test(normalized)) return 'button';
  if (/\b(input|username|password|firstname|lastname|postal|zip|placeholder|textbox)\b/.test(normalized)) return 'input';
  if (/\b(select|dropdown|sort)\b/.test(normalized)) return 'select';
  if (/\b(link|href|cart)\b/.test(normalized)) return 'a';
  return '';
}

function tokenize(value) {
  return unique(normalizeText(value)
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token)));
}

function normalizeText(value) {
  return String(value || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_./:[\]*="'`#>+~()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function jaccard(left, right) {
  if (!left.length || !right.length) return 0;
  const rightSet = new Set(right);
  const intersection = left.filter((item) => rightSet.has(item)).length;
  const union = new Set([...left, ...right]).size;
  return intersection / union;
}

function isPromiseLike(value) {
  return value && typeof value.then === 'function' && typeof value.catch === 'function';
}

function logHealing(options, message) {
  if (options.log) console.warn(`[self-heal] ${message}`);
}

const STOP_WORDS = new Set([
  'and',
  'aria',
  'css',
  'data',
  'exact',
  'false',
  'getby',
  'has',
  'locator',
  'name',
  'role',
  'test',
  'text',
  'true',
  'with',
  'xpath',
]);

module.exports = {
  findUniqueElement,
  healLocator,
};
