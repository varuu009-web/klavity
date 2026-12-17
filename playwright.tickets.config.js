import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// Reuse the protected reporters and Chromium session. This configuration has
// no authentication projects and can discover only ticket-creation specs.
const chromium = base.projects.find(project => project.name === 'chromium');

export default defineConfig({
    ...base,
    testDir: './tests/tickets',
    retries: 0,
    projects: [{
        name: 'chromium',
        testMatch: '**/*.creates-ticket.spec.js',
        grep: /@creates-ticket\b/,
        retries: 0,
        use: chromium.use
    }]
});
