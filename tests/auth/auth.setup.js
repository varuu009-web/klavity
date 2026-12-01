import { test, expect } from '../../fixtures/baseTest.js';
import { env } from '../../config/env.js';
import fs from 'node:fs';

test('Authenticate user and save browser state', async ({ page, loginPage }) => {
    test.setTimeout(180000);

    if (!env.baseURL || !env.email || env.baseURL.includes('.example')) {
        throw new Error('Configure BASE_URL and TEST_EMAIL in config/qa.env');
    }

    await loginPage.navigate();
    await loginPage.login(env.email);

    console.log('Enter the OTP in the browser, then resume the Playwright test');
    await page.pause();

    await expect(loginPage.dashboardHeading).toBeVisible({ timeout: 30000 });

    fs.mkdirSync('playwright/.auth', { recursive: true });
    await page.context().storageState({
        path: 'playwright/.auth/user.json'
    });
});
