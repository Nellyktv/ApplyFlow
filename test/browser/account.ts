import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { sample } from "../../app/model.ts";

const origin = new URL(process.argv[2] || "http://127.0.0.1:4176/").origin;
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 360, height: 780 },
  reducedMotion: "reduce",
});
const login = "test_" + randomBytes(8).toString("hex");
const password = randomBytes(20).toString("hex");
const errors: string[] = [];
page.on("response", (r) => {
  if (r.url().includes("/api/"))
    console.log(new URL(r.url()).pathname, r.status());
});
page.on("pageerror", (err) => errors.push(err.name));
page.setDefaultTimeout(15000);
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = async () => {
  await page.locator("[name=login]").fill(login);
  await page.locator("[name=password]").fill(password);
};
const nav = async (name: string) => {
  if ((page.viewportSize()?.width ?? 0) <= 900) await click("Разделы кабинета");
  await click(name);
};
const loggedOut = async () => {
  const r = await page.request.get(origin + "/api/workspace");
  assert.equal(r.status(), 401);
};
let registered = false;
try {
  await page.goto(origin + "/?account=1", { timeout: 90000 });
  await click("Забыли пароль?");
  const status = await page.request.get(origin + "/api/recovery");
  assert.ok(status.ok());
  const { recoveryAvailable } = await status.json();
  if (recoveryAvailable)
    await page.locator("form.account [name=email]").waitFor();
  else {
    await page
      .getByText("Восстановление по почте временно недоступно.")
      .waitFor();
    assert.equal(await page.locator("form.account [name=email]").count(), 0);
  }
  await click("Вернуться ко входу");
  await click("Зарегистрироваться");
  await fill();
  await page.locator("[name=confirm]").fill(password);
  for (const width of [320, 375, 768, 1440, 360]) {
    await page.setViewportSize({ width, height: 720 });
    assert.ok(
      await page
        .locator("form.account")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  const [created] = await Promise.all([
    page.waitForResponse((r) => r.url() === origin + "/api/register"),
    click("Создать аккаунт"),
  ]);
  registered = created.ok();
  assert.ok(registered, "registration failed");
  await page.getByPlaceholder("Например, инженер-технолог").fill("Тест");
  await page
    .getByPlaceholder(/Что вы делали/)
    .fill("Проверяю сохранение профиля.");
  await click("Создать профиль");
  await page
    .locator(".screenhead")
    .getByText("Сохранено", { exact: true })
    .waitFor();
  await nav("Интеграции");
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator('input[type="file"]').setInputFiles({
    name: "applyflow.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sample(3))),
  });
  await page.getByPlaceholder("Например, инженер-технолог").waitFor();
  assert.equal(
    await page.getByPlaceholder("Например, инженер-технолог").inputValue(),
    "Разработчик",
  );
  await click("Сохранить");
  await page
    .locator(".screenhead")
    .getByText("Сохранено", { exact: true })
    .waitFor();
  await click("Выйти из аккаунта");
  await page.locator(".signin").waitFor();
  await loggedOut();
  await page.setViewportSize({ width: 1280, height: 840 });
  await click("Войти");
  await fill();
  await click("Войти в кабинет");
  await page
    .locator(".context")
    .getByText("Разработчик", { exact: false })
    .or(page.locator(".context").filter({ hasText: "Разработчик" }))
    .first()
    .waitFor();
  await nav("Интеграции");
  await click("Удалить аккаунт");
  await page.locator("form.account input[name=password]").fill(password);
  await click("Удалить навсегда");
  await page.locator(".signin").waitFor();
  await loggedOut();
  registered = false;
  assert.deepEqual(errors, []);
  console.log(
    "Account UI passed: register, save, restore, logout, login, delete",
  );
} finally {
  if (registered) {
    const headers = { origin, "x-applyflow": "account" };
    await page.request.post(origin + "/api/login", {
      headers,
      data: { login, password },
    });
    const removed = await page.request.post(origin + "/api/delete-account", {
      headers,
      data: { password },
    });
    console.log("Test cleanup", removed.status());
  }
  await browser.close();
}
