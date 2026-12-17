import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { chromium, devices } from '@playwright/test';
import { AUTH_STATE_PATH, env, getAuthCredentials } from '../config/env.js';
import { LoginPage, LoginInputError } from '../pages/LoginPage.js';
import { DashboardPage } from '../pages/Dashboard.js';

async function saveState(context, path, email, otp) {
    // Session cookies are required. Refuse to persist raw login inputs, rather
    // than modifying the application's cookies or local storage.
    const state = await context.storageState();
    const code = new RegExp(`(?:^|\\D)${otp}(?:\\D|$)`);
    const addresses = [email, encodeURIComponent(email)].map(value => value.toLowerCase());
    const data = JSON.stringify(state, (_, value) => {
        if (typeof value === 'string' &&
            (code.test(value) || addresses.some(address => value.toLowerCase().includes(address)))) {
            throw new Error('Unsafe authentication state.');
        }
        return value;
    });
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(path, data, { mode: 0o600 });
}

// Only fixed stage names cross the process boundary. No test-runner page or
// trace sees the form, even when dashboard verification fails after input.
export async function authenticate({ headless, statePath, prepareContext }) {
    let browser;
    try {
        process.send('configuration');
        const { email, otp } = getAuthCredentials();

        process.send('browser');
        const browserEnv = { ...process.env };
        for (const key of Object.keys(browserEnv)) {
            if (/^TEST_(EMAIL|OTP|PASSWORD)$/i.test(key)) delete browserEnv[key];
        }
        browser = await chromium.launch({ headless, env: browserEnv });
        const context = await browser.newContext({
            ...devices['Desktop Chrome'],
            baseURL: env.baseURL
        });
        if (prepareContext) await prepareContext(context);
        const page = await context.newPage();
        const loginPage = new LoginPage(page);
        const dashboardPage = new DashboardPage(page, env.baseURL);

        process.send('login');
        await loginPage.navigate();
        await loginPage.login(email, otp);
        process.send('dashboard');
        let ready = false;
        try {
            await dashboardPage.expectLoaded();
            ready = true;
        } catch (error) {
            // Sample only the failure state. Never send URLs, text or errors over IPC.
            const url = new URL(page.url());
            let reason = 'route';
            if (url.origin === env.baseURL && url.pathname === '/login') {
                reason = 'login';
            } else if (url.origin === env.baseURL && url.pathname === '/dashboard') {
                const [sections, heading] = await Promise.all([
                    dashboardPage.dashboardSections.isVisible().catch(() => false),
                    dashboardPage.dashboardHeading.isVisible().catch(() => false)
                ]);
                if (!sections && !heading) reason = 'landmarks';
                else if (!sections) reason = 'sections';
                else if (!heading) reason = 'heading';
                else reason = 'readiness';
            }
            process.send('dashboard-' + reason);
            throw error;
        } finally {
            const summary = await loginPage.verificationOutcome(ready).catch(() => undefined);
            if (summary) process.send(summary);
        }
        if (statePath) {
            process.send('storage');
            await saveState(context, statePath, email, otp);
        }
        process.send('cleanup');
    } catch (error) {
        if (error instanceof LoginInputError) process.send(error.field);
        process.exitCode = 1;
    } finally {
        await browser?.close();
    }
    if (!process.exitCode) process.send('complete');
}

if (import.meta.filename === process.argv[1] && process.send) {
    await authenticate({
        headless: process.argv[2] === 'headless',
        statePath: process.argv[3] === 'setup' ? AUTH_STATE_PATH : undefined
    });
}
