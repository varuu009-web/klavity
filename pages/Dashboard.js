import { BasePage } from './BasePage.js';
import { expect } from '@playwright/test';

export class DashboardPage extends BasePage {
    constructor(page, baseURL) {
        super(page);

        this.dashboardOrigin = new URL(baseURL).origin;
        // Selecting a project changes the dashboard title to the greeting.
        this.dashboardHeading = page.getByRole('heading', {
            name: /^(?:Dashboard|Welcome back)$/,
            level: 1
        });
        this.dashboardSections = page.getByRole('complementary', {
            name: 'Dashboard sections',
            exact: true
        });
        this.snapWidgetHost = page.locator('#klavity-widget-host');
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
        await this.navigate('/dashboard');
        await this.expectLoaded();
        console.log('Dashboard navigation completed');
    }

    async expectLoaded() {
        const timeout = 30000;
        await Promise.all([
            // The predicate form of toHaveURL also waits for the full load event.
            // Read the current URL while the two visible dashboard landmarks render.
            expect.poll(() => {
                const url = new URL(this.page.url());
                if (url.origin !== this.dashboardOrigin || url.pathname !== '/dashboard' || url.hash) {
                    return false;
                }
                return !url.search || (url.searchParams.size === 1 && !!url.searchParams.get('project')?.trim());
            }, { timeout, message: 'Expected the configured dashboard URL with an optional project' }).toBe(true),
            expect(this.dashboardSections).toBeVisible({ timeout }),
            expect(this.dashboardHeading).toBeVisible({ timeout })
        ]);
    }

    async openSnapMenu() {
        // The dashboard can render before Klavity installs its context menu.
        await expect.poll(
            () => this.snapWidgetHost.evaluateAll(hosts => hosts.some(host => !!host.shadowRoot)),
            { timeout: 30000, message: 'Wait for the Klavity Snap widget to initialize' }
        ).toBe(true);

        await this.dashboardHeading.click({ button: 'right' });
        await expect(this.reportBugOption, 'Klavity should show Report a Bug after right-click')
            .toBeVisible({ timeout: 10000 });
    }

    async openSnapReport() {
        await this.openSnapMenu();
        await this.reportBugOption.click();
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
