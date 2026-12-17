import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import base from '../../playwright.config.js';

const directory = process.env.AUTH_CHECK_DIR;
if (!directory) throw new Error('Use node validation/auth-security/run.js to run this isolated check.');

// Exercise the same reporting policy as the main runner. No business spec or
// dependency can be discovered here. The real storage-state path is never used.
export default defineConfig({
    ...base,
    testDir: import.meta.dirname,
    outputDir: join(directory, 'results'),
    reporter: base.reporter.map(entry => entry[0] === 'html'
        ? ['html', { ...entry[1], outputFolder: join(directory, 'html') }]
        : entry),
    workers: 1,
    // Verify each authentication project overrides the normal CI retry policy.
    retries: 1,
    timeout: 45000,
    projects: base.projects.filter(p => ['setup', 'login'].includes(p.name)).map(project => ({
        name: project.name,
        testMatch: 'security.spec.js',
        grepInvert: project.name === 'login' ? /storage-/ : undefined,
        retries: project.retries,
        use: { ...base.use, ...project.use, headless: true }
    }))
});
