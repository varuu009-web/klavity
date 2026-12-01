import { BasePage } from './BasePage.js';
import { expect } from '@playwright/test';

export class DashboardPage extends BasePage {
    constructor(page) {
        super(page);

        this.dashboardHeading = page.getByRole('heading', {
            name: 'Welcome back',
            exact: true
        });
        this.reportBugOption = page.getByRole('button', {
            name: 'Report a Bug Snap the page and tell us what broke.',
            exact: true
        });
        this.screenshotCount = page.getByText(/\d+\/8 images/);
        this.reportDescription = page.getByRole('textbox', {
            name: 'Description',
            exact: true
        });
        this.enhanceWithAiButton = page.getByRole('button', {
            name: 'Enhance with AI',
            exact: true
        });
        this.submitReportButton = page.getByRole('button', {
            name: 'Submit',
            exact: true
        });
        this.reportNotification = page.getByRole('region', {
            name: /your reports/i
        });
        this.createdTicketLink = this.reportNotification.getByRole('link', {
            name: /^[A-Z][A-Z0-9]+-\d+$/
        });
    }

    async openDashboard() {
        console.log('Navigating to the dashboard');
        await this.page.goto('/dashboard');
        console.log('Dashboard navigation completed');
    }

    async prepareBugReport(description) {
        console.log('Opening the bug report menu with a right-click');
        await this.page.locator('body').click({
            button: 'right',
            position: { x: 400, y: 300 }
        });
        await this.reportBugOption.click();

        console.log('Waiting for the automatic screenshot capture');
        await this.screenshotCount.waitFor({
            state: 'visible',
            timeout: 30000
        });
        await expect(this.enhanceWithAiButton).toBeEnabled({
            timeout: 60000
        });

        await this.reportDescription.fill(description);

        console.log('Enhancing the bug report with AI');
        await this.enhanceWithAiButton.click();
        await expect(this.enhanceWithAiButton).toBeEnabled({
            timeout: 60000
        });

        const enhancedDescription =
            (await this.reportDescription.innerText()).trim();
        if (!enhancedDescription) {
            throw new Error('AI enhancement left the bug report description empty');
        }

        return { description: enhancedDescription };
    }

    async submitBugReportAndOpenTicket() {
        console.log('Submitting the enhanced bug report');
        await this.submitReportButton.click();
        await this.createdTicketLink.waitFor({
            state: 'visible',
            timeout: 60000
        });

        const ticketId = (await this.createdTicketLink.innerText()).trim();
        const target = await this.createdTicketLink.getAttribute('target');
        let ticketPage = this.page;

        console.log(`Report created as ${ticketId}; opening ticket`);
        if (target === '_blank') {
            [ticketPage] = await Promise.all([
                this.page.waitForEvent('popup'),
                this.createdTicketLink.click()
            ]);
        } else {
            await Promise.all([
                this.page.waitForURL(url => url.href.includes(ticketId)),
                this.createdTicketLink.click()
            ]);
        }

        return { ticketId, ticketPage };
    }

    ticketDetails(ticketId, page = this.page) {
        return page.getByRole('region', {
            name: new RegExp(`Ticket ${ticketId}`)
        });
    }
}
