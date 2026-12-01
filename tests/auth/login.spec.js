import { test, expect } from '../../fixtures/baseTest.js';
import { env } from '../../config/env.js';

test('Valid user can log in with OTP @smoke @regression',
    async ({ page, loginPage }) => {

        test.setTimeout(60000);

        if (!env.baseURL || !env.email ||
            env.baseURL.includes('.example')) {
            throw new Error(
                'Configure BASE_URL and TEST_EMAIL in config/qa.env'
            );
        }

        await loginPage.navigate();

        await loginPage.login(env.email);

        console.log('Please enter the OTP received in Gmail');

        await page.pause();

        await expect(
            loginPage.dashboardHeading
        ).toBeVisible({ timeout: 30000 });

        console.log('Login successful');
    }
);