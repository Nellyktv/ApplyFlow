import { mkdirSync } from "node:fs";
mkdirSync("work", { recursive: true });
import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://127.0.0.1:5173/";
for (const [name, engine] of Object.entries({ chromium, webkit, firefox })) {
  const browser = await engine.launch();
  const page = await browser.newPage({
    viewport: { width: 320, height: 680 },
    reducedMotion: "reduce",
    ...(name !== "firefox" ? { hasTouch: true, isMobile: true } : {}),
  });
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(7500);
  const btn = (n: string) =>
    page.getByRole("button", { name: n, exact: true }).first();
  const click = async (n: string) =>
    name === "firefox" ? btn(n).click() : btn(n).tap();
  const nav = async (n: string) => {
    await click("Разделы кабинета");
    await click(n);
  };
  try {
    await page.goto(url + "#demo", { timeout: 30000 });
    await page.locator(".choice").last().click();
    await nav("Вакансии");
    await page.getByLabel("Поиск по вакансиям").fill("Orbit");
    assert.equal(await page.locator(".card").count(), 1);
    await page.getByLabel("Минимальная зарплата").fill("5000");
    await click("Сбросить фильтры");
    await page.getByLabel("Удалённо").check();
    assert.equal(await page.locator(".card").count(), 6);
    await nav("Резюме");
    await click("Адаптировать под вакансию");
    await click("Промпт");
    await click("К вакансии");
    assert.ok(await page.locator(".editor").first().isVisible());
    await page
      .locator(".editor textarea")
      .first()
      .fill("Внедрил GraphQL и сократил время на 42%.");
    await page.locator(".evidence summary").click();
    const warning = await page.locator(".evidence .warning").innerText();
    assert.ok(warning.includes("42%") && warning.includes("GraphQL"));
    assert.ok((await page.locator(".evidence blockquote").count()) > 0);
    await click("Интервью");
    await page
      .locator(".reply")
      .getByText(/Репетиция интервью/)
      .or(page.locator(".reply").filter({ hasText: "Репетиция интервью" }))
      .first()
      .waitFor();
    await nav("Интеграции");
    await page.locator(".panel select").first().selectOption("auto");
    await nav("Вакансии");
    const importData = async (data: string) =>
      page.locator("input[type=file]").setInputFiles({
        name: "vacancy.json",
        mimeType: "application/json",
        buffer: Buffer.from(data),
      });
    await importData("not valid");
    await page.getByText("Выберите JSON вакансии из расширения.").waitFor();
    const sample = JSON.stringify({
      title: "Архитектор",
      company: "Альфа",
      text: "Задачи",
      url: "https://example.org/vacancy/1",
      skills: ["React", "AutoCAD"],
    });
    await importData(sample);
    await click("Добавить вакансию");
    assert.ok(
      (await page.locator(".editor textarea").first().inputValue()).includes(
        "Альфа",
      ),
    );
    await click("Telegram");
    await page.getByText("Пример уведомления").waitFor();
    await click("К вакансии");
    await page.getByLabel("Текущий статус").selectOption("3");
    await click("Закрыть");
    await importData(sample);
    await click("Добавить вакансию");
    await page.getByText("Эта вакансия уже есть в кабинете.").waitFor();
    await click("Закрыть");
    await nav("Мои отклики");
    await page.locator(".board .card").filter({ hasText: "Альфа" }).click();
    await click("Удалить");
    await click("Удалить карточку");
    assert.equal(
      await page.locator(".board .card").filter({ hasText: "Альфа" }).count(),
      0,
    );
    await nav("Аналитика");
    assert.equal(await page.locator(".stats b").first().textContent(), "16");
    await click("Закрыть демо");
    await click("Меню");
    await page.locator('header a[href="#architecture"]').click();
    await page.locator("#architecture summary").first().click();
    assert.equal(await page.locator("#architecture details[open]").count(), 1);
    console.log(name, "demo flows OK", errors);
    assert.equal(errors.length, 0);
  } catch (e) {
    if (!(e instanceof Error)) throw e;
    console.error(name, e.message.slice(0, 600), errors);
    await page.screenshot({ path: "work/" + name + "-err.png" });
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}
