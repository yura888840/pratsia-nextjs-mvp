import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { translate as t } from "../common/i18n/index.js";

const baseURL = process.env.TEST_BASE_URL;
assert.equal(new URL(baseURL).hostname, "127.0.0.1");
assert.ok(process.env.TEST_DATA_DIR);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const auth = {
    email: "editor@example.invalid",
    password: "Article-browser-test-2026",
  };
  const post = (path, data) =>
    context.request.post(path, { headers: { origin: baseURL }, data });
  const read = (path) => context.request.get(path);
  assert.equal(
    (
      await post("/api/auth", {
        ...auth,
        action: "register",
        name: "Test Editor",
        accountType: "candidate",
      })
    ).status(),
    200,
  );
  assert.equal((await post("/api/articles", {})).status(), 403);
  execFileSync(
    process.execPath,
    [
      "scripts/moderator.mjs",
      "grant",
      auth.email,
      "--mailbox-verified-by-operator",
    ],
    { env: { ...process.env, PRATSIA_DATA_DIR: process.env.TEST_DATA_DIR } },
  );
  assert.equal(
    (await post("/api/auth", { ...auth, action: "login" })).status(),
    200,
  );
  await page.goto("/admin/articles?edit=new");
  await page.waitForLoadState("networkidle");
  await page.fill('[name="title"]', "Sample article");
  await page.fill('textarea[name="description"]', "Sample summary");
  await page.fill('[name="slug"]', "sample");
  await page.selectOption("select", "resume");
  await page.locator("[contenteditable]").focus();
  await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "text/html",
      `<h2>Heading</h2><p class="MsoNormal"><b>Bold</b> <i>Italic</i> <a href="https://example.org/">Link</a></p>
 <p class="MsoListParagraph"><span style="mso-list:Ignore">1. </span>First</p>
 <table><tr><td>Cell</td></tr></table>`,
    );
    document.activeElement.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  async function save() {
    await page.getByRole("button", { name: t("articles.save") }).click();
    await page.waitForURL(baseURL + "/admin/articles");
  }
  await save();
  const path = "/articles/resume/sample";
  assert.equal((await read(path)).status(), 404);
  assert.ok(!(await (await read("/sitemap.xml")).text()).includes(path));
  await page.getByText("Sample article").click();
  await page.check('[name="published"]');
  await save();
  assert.ok((await (await read("/sitemap.xml")).text()).includes(path));
  assert.equal((await read("/articles/career/sample")).status(), 404);
  await page.goto("/articles/resume");
  await page.getByText("Sample article").click();
  await page.waitForURL(baseURL + path);
  for (const selector of ["h2", "b,strong", "i,em", "a", "ol li", "td"]) {
    assert.ok(
      await page.locator(".story-body").locator(selector).count(),
      selector +
        " missing in " +
        (await page.locator(".story-body").innerHTML()),
    );
  }
  await page.goto("/admin/articles");
  await page.getByText("Sample article").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: t("articles.delete") }).click();
  await page.waitForURL(baseURL + "/admin/articles");
  assert.equal((await read(path)).status(), 404);
  console.log(
    "PASS: article CRUD, Word HTML paste, publication, sitemap and routing",
  );
} finally {
  await browser.close();
}
