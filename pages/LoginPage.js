import { BasePage } from './BasePage.js';
import { validateApprovedOrigin } from '../config/env.js';
import { observeVerification } from '../utils/verification.js';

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
            if (field === 'verification') {
                // Measure the input at the event, before the app can clear it.
                this.probe = await locator.evaluateHandle((el, length) => {
                    const data = {
                        field: el.maxLength >= 0 && length > el.maxLength ? 'long'
                            : length < el.minLength || (el.maxLength > 0 && length < el.maxLength)
                                ? 'short' : el.maxLength > 0 ? 'match' : 'unknown',
                        input: 'missing', form: false
                    };
                    el.addEventListener('input', () => {
                        data.input = el.value.length === length ? 'complete' : 'partial';
                    }, { capture: true, once: true });
                    el.form?.addEventListener('submit', () => { data.form = true; }, { capture: true, once: true });
                    return data;
                }, value.length).catch(() => undefined);
                this.finishVerification = observeVerification(this.page);
            }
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

    async verificationOutcome(ready) {
        if (!this.finishVerification) return;
        const { kind, status, result } = await this.finishVerification(ready);
        const data = await this.probe?.jsonValue().catch(() => undefined);
        const submit = !data ? 'unknown' : data.form ? 'form' : kind === 'none' ? 'none' : 'automatic';
        return 'verification field=' + (data?.field ?? 'unknown') + ' input=' + (data?.input ?? 'unknown')
            + ' submit=' + submit + ' request=' + kind + ' status=' + status + ' result=' + result;
    }

    async login(email, code) {
        await this.clickLogin();
        await this.enterEmail(email);
        await this.sendVerificationCode();
        await this.enterVerificationCode(code);
    }
}
