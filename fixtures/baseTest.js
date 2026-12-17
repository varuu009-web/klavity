import { test as base, expect } from '@playwright/test';
import { authFixture } from './authentication.js';
import { DashboardPage } from '../pages/Dashboard.js';
import { safeError } from '../reporters/protectEvidence.js';

export const test = base.extend({

    authenticate: authFixture(),

    // On failure, remove the page (including any popups) before Playwright
    // builds its automatic context. Keep each failure, never its raw DOM text.
    context: async ({ context }, use, testInfo) => {
        await use(context);
        if (!testInfo.errors.length) return;
        const errors = testInfo.errors;
        errors.splice(0, errors.length, ...errors.map(safeError));
        await Promise.all(context.pages().map(page => page.close()));
    },

    dashboardPage: async ({ page, baseURL }, use) => {
        await use(new DashboardPage(page, baseURL));
    }

});

export { expect };
