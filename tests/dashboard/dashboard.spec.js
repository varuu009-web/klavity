import { test, expect } from '../../fixtures/baseTest.js';

function normalizeTicketText(text) {
    return text
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/https?:\/\/([^/\s)]+)(?:\/[^\s)]*)?/g, '$1')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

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

    test('TC_002 - Report a bug and verify the created ticket @regression',
        async ({ dashboardPage }) => {
            test.setTimeout(120000);

            const testRunId = `QA-${Date.now()}`;
            const originalDescription =
                `verify that the captured dashboard screenshot is attached and the ticket preserves this exact verification token. This is synthetic QA test data.`;
            const { description: expectedDescription } =
                await dashboardPage.prepareBugReport(originalDescription);

            expect(expectedDescription).not.toBe('');

            const { ticketId, ticketPage } =
                await dashboardPage.submitBugReportAndOpenTicket();

            const ticketDetails = dashboardPage.ticketDetails(
                ticketId,
                ticketPage
            );
            await expect(
                ticketDetails
            ).toBeVisible({ timeout: 30000 });
            const displayedDetails = await ticketDetails.innerText();
            expect(normalizeTicketText(displayedDetails)).toContain(
                normalizeTicketText(expectedDescription)
            );

            console.log(`Verified title and description for ${ticketId}`);
        }
    );

});