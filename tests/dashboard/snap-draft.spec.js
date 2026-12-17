import { test, expect } from '../../fixtures/baseTest.js';
import { SnapDraft } from '../../pages/SnapDraft.js';
import { uniqueName } from '../../utils/testData.js';

// Even a cropped control can contain authenticated content. Keep only geometry.
async function attachBounds(testInfo, name, locator) {
  const box = await locator.boundingBox();
  if (box) await testInfo.attach(name, {
    contentType: 'application/json',
    body: JSON.stringify(box),
  });
}

async function startDraft(dashboardPage, text) {
  const snap = new SnapDraft(dashboardPage);
  await test.step('Open a blank draft with one automatic capture', () => snap.open());
  await test.step('Enter and verify the synthetic description', () => snap.writeDraft(text));
  return snap;
}

test.describe('Snap drafts @snap-draft', () => {
  test.describe.configure({ timeout: 120000 });

  test('Resume preserves the latest text and image count across two cycles', async ({ dashboardPage }, testInfo) => {
    const original = uniqueName('QA draft');
    const snap = await startDraft(dashboardPage, original);

    await test.step('Minimize hides Description and Resume restores the original text', async () => {
      await snap.minimize();
      await attachBounds(testInfo, 'minimized-resume', snap.resumeButton);
      await snap.resume();
      await snap.expectRestored(original);
    });

    await test.step('Replace the draft with two lines and repeat the cycle', async () => {
      const edited = `${uniqueName('Edited draft')}\nSecond line + punctuation & \u03A9!`;
      await snap.writeDraft(edited);
      await attachBounds(testInfo, 'before-minimize', dashboardPage.reportDescription);
      await snap.minimize();
      await snap.resume();
      await snap.expectRestored(edited);
      await attachBounds(testInfo, 'after-resume', dashboardPage.reportDescription);
      await attachBounds(testInfo, 'restored-count', dashboardPage.screenshotCount);
    });
  });

  test('Removing and recapturing an image preserves the draft', async ({ dashboardPage }, testInfo) => {
    const text = uniqueName('Capture draft');
    const snap = await startDraft(dashboardPage, text);
    await test.step('Remove the only image and verify the editor stays usable', async () => {
      await snap.removeImage();
      await snap.expectDraft(text);
      await attachBounds(testInfo, 'after-removal', dashboardPage.reportDescription);
    });
    await test.step('Capture one replacement and verify the same description', async () => {
      await snap.captureImage();
      await snap.expectDraft(text);
      await attachBounds(testInfo, 'after-recapture', dashboardPage.reportDescription);
      await attachBounds(testInfo, 'recaptured-count', dashboardPage.screenshotCount);
    });
  });

  for (const key of ['Enter', 'Space']) {
    test(`Resume bug report panel restores the draft with ${key}`, async ({ dashboardPage }, testInfo) => {
      const text = uniqueName('Keyboard draft');
      const snap = await startDraft(dashboardPage, text);
      await snap.minimize();
      await attachBounds(testInfo, 'resume-available', snap.resumeButton);
      try {
        await test.step(`Focus the outer button and press ${key}`, () => snap.activatePanel(key));
        await snap.expectRestored(text);
        await attachBounds(testInfo, 'keyboard-restored', dashboardPage.reportDescription);
      } finally {
        await testInfo.attach('keyboard-outcome', {
          contentType: 'application/json',
          body: JSON.stringify({
            key,
            descriptionVisible: await dashboardPage.reportDescription.isVisible(),
            resumeVisible: await snap.resumeButton.isVisible(),
            panelFocused: await snap.resumePanel.evaluateAll(nodes => nodes.some(el => el.matches(':focus'))),
          }),
        });
      }
    });
  }

  test('The last line of a long description stays clear of Submit', async ({ dashboardPage }, testInfo) => {
    const text = [
      uniqueName('QA long'),
      ...Array.from({ length: 11 }, (_, index) => `Synthetic line ${index + 2}`),
      'End of synthetic draft',
    ].join('\n');
    const snap = await startDraft(dashboardPage, text);
    await test.step('Scroll to the bottom and verify the entire draft is still present', async () => {
      await snap.scrollToDraftEnd();
      await snap.expectDraft(text);
      await expect(dashboardPage.submitReportButton).toBeVisible();
    });
    await test.step('Check the final rendered line against the Submit button', async () => {
      await attachBounds(testInfo, 'editor-at-bottom', dashboardPage.reportDescription);
      await testInfo.attach('last-line-layout', {
        contentType: 'application/json',
        body: JSON.stringify(await snap.lastLineLayout()),
      });
      await expect.poll(() => snap.lastLineLayout(), {
        message: 'The last line must be fully visible above Submit at maximum scroll',
      }).toMatchObject({ insideEditor: true, overlapPx: 0 });
    });
  });
});
