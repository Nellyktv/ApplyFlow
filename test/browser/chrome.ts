import { chromium } from "playwright";
import path from "node:path";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ext = path.resolve("out/chrome-extension");
const ctx = await chromium.launchPersistentContext("", {
  headless: true,
  channel: "chromium",
  args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
});
try {
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent("serviceworker", { timeout: 10000 }));
  const base = new URL(worker.url()).host;
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("chrome-extension://" + base + "/options.html");
  await page.locator("#import").setInputFiles({
    name: "profile.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        role: "Инженер",
        facts: "Разрабатываю интерфейсы на React",
      }),
    ),
  });
  assert.equal(
    await page.locator("#roles input[name=query]").inputValue(),
    "Инженер",
  );
  // An imported profile must round-trip without requiring a paid API key.
  await page.locator("#roles input[name=enabled]").uncheck();
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await page.getByText("Сохранено.", { exact: true }).waitFor();
  await page.reload();
  await page.locator("#roles input[name=query]").waitFor();
  assert.equal(
    await page.locator("#roles input[name=query]").inputValue(),
    "Инженер",
  );
  assert.equal(
    await page.locator("#roles input[name=enabled]").isChecked(),
    false,
  );
  await worker.evaluate(async () => {
    await chrome.storage.local.set({
      roles: [
        {
          key: "test",
          query: "Инженер",
          facts: "Разрабатываю интерфейсы на React",
          resumeTitle: "Инженер",
          enabled: true,
          provider: "deepseek",
        },
      ],
      connections: { deepseek: { token: "test-key", model: "test" } },
    });
    let i = 0;
    self.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: i++ % 2 ? "Тестовое письмо" : '{"pairs":[]}',
              },
            },
          ],
        }),
        { status: 200 },
      );
  });
  await page.reload();
  await page.locator("#roles input[name=query]").waitFor();
  assert.equal(
    await page.locator("#roles input[name=enabled]").isChecked(),
    true,
  );
  assert.equal(
    await page.locator("#deepseek input[name=model]").inputValue(),
    "test",
  );
  await ctx.route("**/*", async (r) =>
    r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<main><h1 data-qa="vacancy-title">Инженер</h1><p data-qa="vacancy-description">Веб-проекты</p><div data-qa="vacancy-company-name">Пример</div><span data-qa="skills-element">React</span><form><label><input type="radio" checked>Инженер</label><textarea name="letter"></textarea></form></main>',
    }),
  );
  for (const host of ["hh.ru", "rabota.by"]) {
    await page.goto("https://" + host + "/vacancy/123456");
    const dp = page.waitForEvent("download");
    await page.getByText("Сохранить для ApplyFlow").click();
    const file = await dp;
    const job = JSON.parse(readFileSync(await file.path(), "utf8"));
    assert.equal(job.url, "https://" + host + "/vacancy/123456");
    assert.deepEqual(job.skills, ["React"]);
    assert.equal(job.company, "Пример");
    await page.getByText("Написать").click();
    await page.waitForFunction(
      () => document.querySelector("textarea")?.value === "Тестовое письмо",
    );
    console.log(host, "synthetic form passed");
  }
  assert.equal(errors.length, 0);
} finally {
  await ctx.close();
}
