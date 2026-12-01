import { BasePage } from './BasePage.js';

export class LoginPage extends BasePage {
    constructor(page) {
        super(page);

        this.loginButton = page.locator('a[href="/login"]:visible');
        this.emailField = page.locator('#email');
        this.sendCodeButton = page.getByRole('button', {
            name: 'Send me a code',
            exact: true
        });
        this.dashboardHeading = page.getByRole('heading', {
            name: 'Welcome back',
            exact: true
        });
    }

    async clickLogin() {
        await this.loginButton.click();
    }

    async enterEmail(email) {
        await this.emailField.fill(email);
    }

    async sendVerificationCode() {
        await this.sendCodeButton.click();
    }

    async login(email) {
        await this.clickLogin();
        await this.enterEmail(email);
        await this.sendVerificationCode();
    }
}
