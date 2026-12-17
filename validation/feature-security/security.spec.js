import { writeFile } from 'node:fs/promises';
import { test, expect } from '../../fixtures/baseTest.js';

const email = process.env.TEST_EMAIL;
const token = process.env.FEATURE_CHECK_TOKEN;
const code = process.env.TEST_OTP;
if (!email?.endsWith('@example.invalid') || !token || !process.env.FEATURE_CHECK_DIR) {
    throw new Error('Synthetic inputs required.');
}

test.beforeEach(async ({ page }, info) => {
    const { screenshot, video, trace, offline, storageState } = info.project.use;
    expect([screenshot, video, trace, offline]).toEqual(['off', 'off', 'off', true]);
    expect(storageState).toEqual({ cookies: [], origins: [] });
    await page.setContent('<h1>Profile</h1><input><p></p>');
    await page.locator('p').evaluate((el, text) => { el.textContent = text; }, email);
    await page.locator('input').fill(code);
    await expect(page.locator('p')).toHaveText(email);
});

test('Synthetic feature - success', async ({ page }, info) => {
    await info.attach('keyboard-outcome', {
        contentType: 'application/json',
        body: JSON.stringify({
            key: 'Enter', descriptionVisible: true, resumeVisible: false, panelFocused: false,
            unexpected: token
        })
    });
    await expect(page.getByRole('heading')).toBeVisible();
});

test('Synthetic feature - page failure', async ({ page, context }, info) => {
    const popup = await context.newPage();
    await popup.setContent('<p>' + email + '</p>');
    console.log(email);
    console.error(token);
    info.annotations.push({ type: 'note', description: code });
    const file = info.outputPath('private.txt');
    await writeFile(file, encodeURIComponent(email));
    await info.attach('private-file', { path: file, contentType: 'text/plain' });
    await info.attach('private-image', { body: await page.screenshot(), contentType: 'image/png' });
    await info.attach('keyboard-outcome', { body: token, contentType: 'application/json' });
    await test.step('Dynamic step ' + email, async () => {
        await expect(page.locator('p'), token).toHaveText('intentional mismatch', { timeout: 400 });
    });
});

test('Synthetic feature - layout failure', async ({ page }, info) => {
    await info.attach('editor-at-bottom', {
        contentType: 'application/json', body: JSON.stringify(await page.locator('p').boundingBox())
    });
    const sample = {
        scrollTop: 20, maxScrollTop: 20, lineTop: 100, lineBottom: 116,
        submitTop: 108, submitBottom: 148, insideEditor: true, overlapPx: 8
    };
    await info.attach('last-line-layout', {
        contentType: 'application/json', body: JSON.stringify({ ...sample, account: email })
    });
    await expect.poll(() => sample, {
        message: 'The last line must be fully visible above Submit at maximum scroll', timeout: 400
    }).toMatchObject({ insideEditor: true, overlapPx: 0 });
});
