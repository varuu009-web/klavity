import { expect } from '@playwright/test';

// Compose the existing DashboardPage without triggering AI or ticket submission.
export class SnapDraft {
  constructor(dashboard) {
    this.dashboard = dashboard;
    const button = name => dashboard.page.getByRole('button', { name, exact: true });
    this.minimizeButton = button(process.env.SNAP_MINIMIZE_NAME || 'Minimize');
    // The minimized panel and the Resume button inside it are separate controls.
    this.resumePanel = button('Resume bug report');
    this.resumeButton = this.resumePanel.getByRole('button', {
      name: process.env.SNAP_REOPEN_NAME || 'Resume', exact: true
    });
    this.removeButton = button('Remove');
    this.captureButton = button('Snap capture');
  }

  async open() {
    const d = this.dashboard;
    await d.openDashboard();
    await d.openSnapReport();
    await this.expectOneImage();
    await this.expectDraft('');
  }

  async expectOneImage() {
    await expect(this.dashboard.screenshotCount).toBeVisible({ timeout: 30000 });
    await expect(this.dashboard.screenshotCount).toHaveText('1/8 images');
    await expect(this.removeButton).toBeVisible();
  }

  async writeDraft(text) {
    await this.dashboard.reportDescription.fill(text);
    await this.expectDraft(text);
  }

  async expectDraft(text) {
    const field = this.dashboard.reportDescription;
    await expect(field).toBeVisible();
    await expect(field).toBeEditable();
    if (await field.evaluate(el => el.matches('input, textarea'))) {
      await expect(field).toHaveValue(text);
    } else {
      // Preserve line breaks and whitespace in Snap's contenteditable textbox.
      await expect.poll(() => field.innerText()).toBe(text);
    }
  }

  async minimize() {
    await this.minimizeButton.click();
    await expect(this.dashboard.reportDescription).toBeHidden();
    await expect(this.resumeButton).toBeVisible();
  }

  async resume() {
    await this.resumeButton.click();
  }

  async activatePanel(key) {
    await this.resumePanel.focus();
    await expect(this.resumePanel).toBeFocused();
    await this.resumePanel.press(key);
  }

  async expectRestored(text) {
    await this.expectDraft(text);
    await expect(this.resumeButton).toBeHidden();
    await this.expectOneImage();
  }

  async removeImage() {
    await this.removeButton.click();
    await expect(this.removeButton).toBeHidden();
    await expect(this.dashboard.screenshotCount).toBeHidden();
  }

  async captureImage() {
    await this.captureButton.click();
    await this.expectOneImage();
  }

  async scrollToDraftEnd() {
    const field = this.dashboard.reportDescription;
    await field.press('Control+Home');
    await field.press('Control+End');
    // The caret can reach the end before the scrollbar reaches the bottom.
    await field.hover();
    await this.dashboard.page.mouse.wheel(0, await field.evaluate(el => el.scrollHeight));
    await expect.poll(() => field.evaluate(el =>
      el.scrollHeight - el.clientHeight - el.scrollTop
    )).toBeLessThanOrEqual(1);
  }

  async lastLineLayout() {
    const submit = await this.dashboard.submitReportButton.boundingBox();
    if (!submit) throw new Error('Submit has no visible bounds');
    return this.dashboard.reportDescription.evaluate((editor, button) => {
      // A visible contenteditable can still have individual lines covered by a button.
      const range = document.createRange();
      range.selectNodeContents(editor);
      const line = [...range.getClientRects()].filter(rect => rect.width && rect.height).at(-1);
      if (!line) throw new Error('Description has no rendered text');
      const box = editor.getBoundingClientRect();
      const top = Math.max(line.top, button.y);
      const bottom = Math.min(line.bottom, button.y + button.height);
      const intersectsX = line.left < button.x + button.width && line.right > button.x;
      return {
        scrollTop: editor.scrollTop,
        maxScrollTop: editor.scrollHeight - editor.clientHeight,
        lineTop: line.top,
        lineBottom: line.bottom,
        submitTop: button.y,
        submitBottom: button.y + button.height,
        insideEditor: line.top >= box.top && line.bottom <= box.bottom,
        overlapPx: intersectsX ? Math.max(0, bottom - top) : 0,
      };
    }, submit);
  }
}
