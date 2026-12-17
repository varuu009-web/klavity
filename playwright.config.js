// import { defineConfig, devices } from '@playwright/test';
// import { env } from './config/env.js';
// export default defineConfig({
//   testDir: './tests',
//   fullyParallel: false,
//   forbidOnly: !!process.env.CI,
//   retries: process.env.CI ? 1 : 0,
//   workers: 1,
//   reporter: [['list'], ['html', { open: 'never' }]],
//   use: {
//     baseURL: env.baseURL,
//     screenshot: 'only-on-failure',
//     video: 'retain-on-failure',
//     trace: 'retain-on-failure',
//   },
//   projects: [
//     { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
//     { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
//     { name: 'webkit', use: { ...devices['Desktop Safari'] } },
//   ].filter(project => process.env.CROSS_BROWSER === '1' || project.name === 'chromium'),
// });



import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { AUTH_STATE_PATH, env } from './config/env.js';

const recordingsOff = { screenshot: 'off', video: 'off', trace: 'off' };

const authUse = {
    ...devices['Desktop Chrome'],
    headless: !!process.env.CI,
    ...recordingsOff
};

export default defineConfig({

    testDir: './tests',

    captureGitInfo: { commit: false, diff: false },
    fullyParallel: false,

    forbidOnly: !!process.env.CI,

    retries: process.env.CI ? 1 : 0,

    workers: 1,

    // Discard per-test files, including automatic error-context.md. The
    // separate authentication state is outside Playwright's output directory.
    preserveOutput: 'never',
    quiet: true,
    reporter: [
        // Must run before the built-in reporters serialize failure details.
        [fileURLToPath(new URL('./reporters/protectEvidence.js', import.meta.url))],
        ['list'],
        ['html', { open: 'never', noSnippets: true, noCopyPrompt: true }]
    ],

    use: {
        baseURL: env.baseURL,
        ...recordingsOff,
    },

    projects: [

        // Authentication setup
        {
            name: 'setup',
            testMatch: /auth\.setup\.js/,
            retries: 0,
            use: authUse
        },

        // Module test cases
        {
            name: 'chromium',
            // File exclusion still applies when CLI grep filters are replaced.
            testIgnore: ['**/auth/**', '**/*.creates-ticket.spec.js'],
            grepInvert: /@creates-ticket\b/,

            use: {
                ...devices['Desktop Chrome'],
                storageState: AUTH_STATE_PATH,

                // Browser configuration
                headless: !!process.env.CI,

                // Automatically accept tab capture permission
                launchOptions: {
                    args: [
                        '--auto-accept-this-tab-capture'
                    ]
                }
            },

            dependencies: ['setup']
        },

        // Independent login test cases
        {
            name: 'login',
            testMatch: /login\.spec\.js/,
            retries: 0,
            use: authUse
        }
    ]
});
