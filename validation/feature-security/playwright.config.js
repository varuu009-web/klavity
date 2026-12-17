import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import base from '../../playwright.config.js';

const directory = process.env.FEATURE_CHECK_DIR;
if (!directory || !process.env.TEST_EMAIL?.endsWith('@example.invalid')) {
    throw new Error('Use node validation/feature-security/run.js with generated synthetic inputs.');
}
const chromium = base.projects.find(project => project.name === 'chromium');

// Inherit the real artifact policy, but never the real session, server, tests
// or setup dependency. Only in-memory documents are used.
export default defineConfig({
    ...base,
    testDir: import.meta.dirname,
    outputDir: join(directory, 'results'),
    reporter: base.reporter.map(entry => entry[0] === 'html'
        ? ['html', { ...entry[1], outputFolder: join(directory, 'html') }]
        : entry),
    retries: 0,
    projects: [{
        name: 'chromium',
        testMatch: 'security.spec.js',
        use: {
            ...chromium.use,
            baseURL: 'https://example.invalid',
            offline: true,
            serviceWorkers: 'block',
            headless: true,
            storageState: { cookies: [], origins: [] }
        }
    }]
});
