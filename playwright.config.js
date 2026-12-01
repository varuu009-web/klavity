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
import { env } from './config/env.js';

export default defineConfig({

    testDir: './tests',

    fullyParallel: false,

    forbidOnly: !!process.env.CI,

    retries: process.env.CI ? 1 : 0,

    workers: 1,

    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],

    use: {
        baseURL: env.baseURL,
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        trace: 'retain-on-failure',
    },

    projects: [

        // Authentication setup
        {
            name: 'setup',
            testMatch: /auth\.setup\.js/,
            use: {
                ...devices['Desktop Chrome'],
                headless: false
            }
        },

        // Module test cases
        {
            name: 'chromium',
            testIgnore: '**/auth/**',

            use: {
                ...devices['Desktop Chrome'],
                storageState: 'playwright/.auth/user.json',

                // Browser configuration
                headless: false,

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
            use: {
                ...devices['Desktop Chrome'],
                headless: false
            }
        }
    ]
});