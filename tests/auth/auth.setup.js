import { test } from '../../fixtures/baseTest.js';

test('Authenticate user and save browser state', async ({ authenticate }) => {
    test.setTimeout(180000);
    await authenticate();
});
