import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://127.0.0.1:5173/";
const sizes = [
  320, 360, 375, 390, 412, 430, 568, 667, 680, 681, 768, 820, 900, 901, 960,
  1024, 1100, 1101, 1280, 1440, 1920,
];
for (const [name, engine] of Object.entries({ chromium, webkit, firefox })) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 720 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(7500);
    const errors: string[] = [],
      issues = new Map<string, number[]>();
    page.on("pageerror", (err) => errors.push(err.message));
    const snap = async (label: string) => {
      if (name === "chromium")
        await page.screenshot({ path: "work/" + label + ".png" });
    };
    let count = 0;
    async function check(label: string) {
      for (const width of sizes) {
        await page.setViewportSize({
          width,
          height:
            width === 568 || width === 667 ? 320 : width < 680 ? 680 : 900,
        });
        const results = await page.evaluate(async () => {
          await document.fonts.ready;
          const out = [];
          const modal = document.querySelector(".modal");
          const parent = modal || document;
          for (const el of parent.querySelectorAll(
            "h1,h2,h3,h4,button,label,a,p,section,summary,header,.board,.stat,.panel,.modal,.card,.line,.tags,.space,.screenhead,.filters,.previewrow>div",
          )) {
            const r = el.getBoundingClientRect();
            if (!r.width || (el.closest(".desk aside") && innerWidth <= 900))
              continue;
            if (
              (el.scrollWidth > el.clientWidth + 3 && el.clientWidth > 0) ||
              r.right > innerWidth + 3 ||
              r.x < -3
            )
              out.push(
                el.tagName +
                  "." +
                  el.className +
                  " " +
                  (el.textContent ?? "").trim().slice(0, 20),
              );
          }
          if (document.documentElement.scrollWidth > innerWidth)
            out.push("document");
          if (modal && modal.scrollWidth > modal.clientWidth + 3)
            out.push("modal");
          return out;
        });
        count++;
        for (const result of new Set(results)) {
          const k = label + " " + result;
          if (!issues.has(k)) issues.set(k, []);
          issues.get(k)!.push(width);
        }
        if (
          [320, 768, 901].includes(width) &&
          ["home", "choice", "Обзор", "AI-ассистент", "job"].includes(label)
        )
          await snap(label + width);
      }
    }
    const btn = (n: string) =>
      page.getByRole("button", { name: n, exact: true }).first();
    const status = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    console.log(name, status?.status());
    await page.waitForTimeout(1200);
    await check("home");
    await btn("Попробовать демо").click();
    await page.locator(".choice").first().waitFor();
    await check("choice");
    await page.locator(".choice").first().click();
    await page.locator(".desk").waitFor();
    for (const tab of [
      "Обзор",
      "Вакансии",
      "Мои отклики",
      "Резюме",
      "AI-ассистент",
      "Аналитика",
      "Интеграции",
    ]) {
      await btn(tab).click();
      await page
        .locator(".desk .screenhead strong")
        .getByText(tab, { exact: true })
        .or(page.locator(".desk .screenhead strong").filter({ hasText: tab }))
        .first()
        .waitFor();
      await check(tab);
    }
    await btn("Вакансии").click();
    await page.locator(".card").first().click();
    await check("job");
    await btn("Изменить").click();
    await check("edit");
    console.log(name, count, "errors", errors, Array.from(issues).slice(0, 25));
    assert.equal(issues.size, 0);
    assert.equal(errors.length, 0);
  } catch (e) {
    if (!(e instanceof Error)) throw e;
    console.error(name, e.message.slice(0, 500));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
