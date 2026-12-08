/**
 * Attach a real image to the composer, the way the docs' own path does it: the composer's
 * attachments button, its menu item, then the file picker.
 *
 * The composer has no `input[type=file]` in the DOM until the menu item is clicked, so writing a
 * DataTransfer onto "the file input" would attach nothing. The file arrives through Playwright's
 * `filechooser` interception instead: the same event the native picker raises, so the upload path
 * is the real one.
 *
 * The fixture (assets/quarterly_revenue.png) is a legible chart, and the prompts that use it ask for
 * values only readable from the image, so a correct answer shows the file reached the model.
 */
import { join } from 'node:path';
import { type Page } from 'playwright';

import { humanClick, humanGlide, sleep } from '../core/overlays/cursor';
import { beat } from '../core/overlays/human';

export const FIXTURE_NAME = 'quarterly_revenue.png';

/** The values the chart carries, and therefore the only correct answers to the prompts about it. */
export const FIXTURE_FACTS = {
  title: 'Quarterly revenue',
  values: [120, 180, 240, 300],
} as const;

/**
 * Opens the composer's attachments menu, picks the fixture through the intercepted file chooser,
 * and rests on the queued thumbnail. Throws when nothing can be attached: a silent no-op would let
 * the agent answer about an image it never got.
 */
export async function attachImage(page: Page, rootPath: string): Promise<void> {
  const addBtn = page.locator('button[aria-label*="Add photos or files" i], .cdk-menu-trigger').first();
  const addBox = await addBtn
    .waitFor({ state: 'visible', timeout: 8000 })
    .then(() => addBtn.boundingBox())
    .catch(() => null);
  if (!addBox) throw new Error('Attachment control not found: the composer has no attachments menu.');

  console.log(`   📎 Opening the attachment menu...`);
  await humanGlide(page, addBox.x + addBox.width / 2, addBox.y + addBox.height / 2, 22);
  await sleep(350);
  await humanClick(page);
  await sleep(700);

  const chooser = page.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null);
  // The menu item carries a tooltip that sits on top of it and swallows real clicks, so this one
  // is dispatched rather than aimed.
  const menuItem = page.locator('[role="menuitem"], .cdk-menu-item').first();
  const itemBox = await menuItem.boundingBox().catch(() => null);
  if (itemBox) {
    await humanGlide(page, itemBox.x + itemBox.width / 2, itemBox.y + itemBox.height / 2, 20);
    await sleep(400);
  }
  await menuItem.click({ force: true });

  const fc = await chooser;
  if (!fc) throw new Error('No file chooser was raised: the attachment menu did not open a picker.');
  await fc.setFiles(join(rootPath, 'autorecorder', 'assets', FIXTURE_NAME));
  console.log(`   📁 ${FIXTURE_NAME} attached.`);
  await beat(1800);

  const queue = page.locator('copilot-chat-attachment-queue, [data-testid="copilot-attachment-queue"]').first();
  const queueBox = await queue.boundingBox().catch(() => null);
  if (queueBox) {
    await humanGlide(page, queueBox.x + queueBox.width / 2, queueBox.y + queueBox.height / 2, 22);
    await beat(1400);
  } else {
    console.warn(`   ⚠️ nothing rendered in the attachment queue.`);
  }
}
