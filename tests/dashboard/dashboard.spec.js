import { test, expect } from '../../fixtures/baseTest.js';
test.describe('Dashboard Module', () => {

    test.beforeEach(async ({ dashboardPage }) => {

        await dashboardPage.openDashboard();

    });

    test('TC_001 - Verify dashboard is displayed @smoke',
        async ({ dashboardPage }) => {

            await expect(
                dashboardPage.dashboardHeading
            ).toBeVisible();

        }
    );
});
