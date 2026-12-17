import { test } from '../../fixtures/baseTest.js';

test('Valid user can log in with OTP @smoke @regression',
    async ({ authenticate }) => {
        test.setTimeout(60000);
        await authenticate();
    }
);
