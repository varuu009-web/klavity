import { test as base, expect } from '@playwright/test';
import { authFixture } from '../../fixtures/authentication.js';

const test = base.extend({
    authenticate: authFixture(new URL('./localSession.js', import.meta.url))
});

for (const scenario of ['success', 'email', 'verification', 'dashboard', 'storage-email', 'storage-verification']) {
    test(`Synthetic authentication - ${scenario}`, async ({ authenticate }, info) => {
        const { screenshot, video, trace } = info.project.use;
        expect([screenshot, video, trace, info.project.retries]).toEqual(['off', 'off', 'off', 0]);
        process.env.AUTH_CHECK_SCENARIO = scenario;
        // Deliberately allow failures to reach the built-in reporters.
        await authenticate();
    });
}
