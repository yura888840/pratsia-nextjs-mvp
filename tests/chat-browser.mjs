import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { translate } from "../common/i18n/index.js";

const baseURL = process.env.TEST_BASE_URL;
assert.equal(new URL(baseURL).hostname, "127.0.0.1");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(8000);
  await page.goto("/");
  const open = page.getByRole("button", { name: translate("assistant.open") });
  const dialog = page.getByRole("dialog", { name: translate("assistant.name") });
  const input = dialog.getByRole("textbox");
  const sessions = new Set();
  for (const [width, height] of [[1280, 800], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const started = page.waitForResponse("**/api/chat");
    await open.click();
    const { sessionId } = await (await started).json();
    assert.ok(sessionId && !sessions.has(sessionId));
    sessions.add(sessionId);
    await dialog.getByText(translate("assistant.hello")).waitFor();
    assert.equal(await dialog.getByText("hello").count(), 0);
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    const sent = page.waitForRequest("**/api/chat");
    await input.fill("hello");
    await input.press("Enter");
    assert.deepEqual((await sent).postDataJSON(), { action: "message", message: "hello", sessionId });
    await dialog.getByText(translate("assistant.reply")).waitFor();
    if (width === 320) await dialog.getByRole("button", { name: translate("assistant.close") }).click();
    else await input.press("Escape");
    await open.waitFor();
  }
} finally {
  await browser.close();
}
