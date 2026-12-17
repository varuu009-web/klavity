import { BasePage } from './BasePage.js';
import { validateApprovedOrigin } from '../config/env.js';

export class LoginInputError extends Error {
    constructor(field) {
        super(`Unable to enter the ${field} input.`);
        this.field = field;
    }
}

export class LoginPage extends BasePage {
    constructor(page) {
        super(page);

        this.loginButton = page.locator('a[href="/login"]:visible');
        this.emailField = page.locator('#email');
        this.sendCodeButton = page.getByRole('button', {
            name: 'Send me a code',
            exact: true
        });
        this.verificationCodeField = page.locator('#code');
    }

    async clickLogin() {
        await this.loginButton.click();
    }

    async #fillPrivate(locator, value, field) {
        try {
            await locator.waitFor({ state: 'visible', timeout: 15000 });
            validateApprovedOrigin(this.page.url());
            await locator.fill(value, { timeout: 15000 });
        } catch {
            // Playwright's original call log can contain the complete input.
            throw new LoginInputError(field);
        }
    }

    async enterEmail(email) {
        await this.#fillPrivate(this.emailField, email, 'email');
    }

    async sendVerificationCode() {
        validateApprovedOrigin(this.page.url());
        await this.sendCodeButton.click();
    }

    async enterVerificationCode(code) {
        await this.#fillPrivate(this.verificationCodeField, code, 'verification');
    }

    async login(email, code) {
        await this.clickLogin();
        await this.enterEmail(email);
        await this.sendVerificationCode();
        await this.enterVerificationCode(code);
    }
}
