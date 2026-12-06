// A page that fails the test on any uncaught error, console error or failed request.
// The Google Font is exempt: it fails offline, which is harmless.
import { test as base, expect, type Page } from '@playwright/test';
import type { State } from '../src/core.ts';

const FONTS = /fonts\.(googleapis|gstatic)\.com/;

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('console', m => {
      if (m.type() === 'error' && !FONTS.test(m.location().url) && !FONTS.test(m.text())) errors.push(`console: ${m.text()}`);
    });
    page.on('requestfailed', r => {
      if (!FONTS.test(r.url())) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    await use(page);
    expect(errors, 'page errors').toEqual([]);
  },
});
export { expect };

/** game state and core, through the page's playtest handle */
export const state = (page: Page): Promise<State> => page.evaluate(() => JSON.parse(JSON.stringify(window.gradient.state)) as State);
export const setState = (page: Page, patch: Partial<State>) => page.evaluate(p => { Object.assign(window.gradient.state, p); }, patch);
export const jump = (page: Page, stage: string) => page.selectOption('#jump', stage);
export const SAVE_KEY = 'gradient-proto-v10';
