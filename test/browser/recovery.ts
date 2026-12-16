import { chromium } from "playwright";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import serveStatic from "@fastify/static";
import { connect } from "../../server/database.ts";
import { makeApi } from "../../server/api.ts";
import { agentMail } from "../../server/mail.ts";

const url = process.env.TEST_DATABASE_URL;
assert.ok(url, "Set TEST_DATABASE_URL to an isolated test database.");
const origin = "http://127.0.0.1:4179";
const mailpit = "http://127.0.0.1:58427/api/v1";
const login = "browser_" + randomBytes(8).toString("hex");
const email = login + "@example.test";
const newEmail = login + "+changed@example.test";
const password = randomBytes(16).toString("hex");
const next = randomBytes(16).toString("hex");
const { db, sql } = connect(url);
// Only the test adapter talks to Mailpit. No real API key or external delivery.
const from = "app@example.test";
const send = agentMail("test-only", from, async (endpoint, init) => {
  assert.equal(
    String(endpoint),
    "https://api.agentmail.to/v0/inboxes/app%40example.test/messages/send",
  );
  const { to, subject, text } = JSON.parse(String(init?.body));
  assert.ok(to === email || to === newEmail);
  return fetch(mailpit + "/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Email: from },
      To: [{ Email: to }],
      Subject: subject,
      Text: text,
    }),
  });
});
async function readLink(recipient: string, action: "verify" | "reset") {
  for (let i = 0; i < 60; i++) {
    const box = (await (await fetch(mailpit + "/messages")).json()) as {
      messages: { ID: string; To: { Address: string }[]; Subject: string }[];
    };
    const mail = box.messages.find(
      (m) =>
        m.To[0]?.Address === recipient &&
        m.Subject.startsWith(
          action === "verify" ? "Подтвердите" : "Новый пароль",
        ),
    );
    if (mail) {
      const body = (await (
        await fetch(mailpit + "/message/" + mail.ID)
      ).json()) as { Text: string };
      const href = body.Text.split(/\s+/).find((s) =>
        s.startsWith(origin + "/?account=1#" + action + "="),
      );
      assert.ok(href, "Link missing from message");
      return href;
    }
    await wait(100);
  }
  throw Error("No matching message in Mailpit");
}
const api = await makeApi(db, origin, send);
await api.register(serveStatic, { root: resolve("dist/render") });
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 360, height: 720 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(7500);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.name));
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
const fill = (name: string, value: string) =>
  page.locator("input[name=" + name + "]").fill(value);
async function layout(selector = "form.account") {
  await page.locator(selector).waitFor();
  for (const width of [320, 375, 768, 1440, 360]) {
    await page.setViewportSize({ width, height: 680 });
    assert.ok(
      await page
        .locator(selector)
        .evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      "Overflow at " + width,
    );
  }
}
async function confirmEmail(recipient: string) {
  const href = await readLink(recipient, "verify");
  await page.goto(href);
  await page.getByText("Подтверждение почты", { exact: true }).waitFor();
  assert.ok(!page.url().includes("#"));
  await layout();
  await fill("password", password);
  await click("Подтвердить почту");
  await click("Открыть кабинет");
  await click("Разделы кабинета");
  await click("Интеграции");
  await page
    .locator(".recovery")
    .getByText(recipient, { exact: true })
    .waitFor();
}
try {
  await api.listen({ port: 4179, host: "127.0.0.1" });
  assert.ok((await fetch(mailpit + "/messages")).ok);
  await page.goto(origin + "/?account=1");
  await click("Зарегистрироваться");
  await layout();
  await fill("login", login);
  await fill("email", email);
  await fill("password", password);
  await fill("confirm", password);
  await click("Создать аккаунт");
  await page.getByText(/Откройте письмо/).waitFor();
  await confirmEmail(email);
  console.log("Signup and verification passed");
  await layout(".recovery");
  await fill("email", newEmail);
  await page.locator(".recovery [name=password]").fill(password);
  await click("Отправить подтверждение");
  await page.locator(".recovery [role=status]").waitFor();
  await confirmEmail(newEmail);
  console.log("Changing verified email passed");
  await click("Выйти из аккаунта");
  await click("Войти");
  await click("Зарегистрироваться");
  await fill("login", login.toUpperCase());
  await fill("email", newEmail.toUpperCase());
  await fill("password", next);
  await fill("confirm", next);
  await click("Создать аккаунт");
  await page.getByText(/Этот логин уже занят/).waitFor();
  await page.getByText(/Эта почта уже привязана/).waitFor();
  await layout();
  await fill("login", login + "_2");
  assert.equal(await page.locator("#login-error").count(), 0);
  await click("Создать аккаунт");
  await page
    .getByRole("button", { name: "Восстановить пароль", exact: true })
    .click();
  assert.equal(
    await page.locator("[name=email]").inputValue(),
    newEmail.toUpperCase(),
  );
  assert.equal(
    (await page.request.get(origin + "/api/workspace")).status(),
    401,
  );
  console.log(
    "Duplicate signup blocked, field errors and recovery shortcut passed",
  );
  await layout();
  await fill("email", newEmail);
  await click("Получить ссылку");
  await page.getByText(/Если адрес подтверждён/).waitFor();
  const href = await readLink(newEmail, "reset");
  await page.goto(href);
  await page.locator("[name=confirm]").waitFor();
  assert.ok(!page.url().includes("#"));
  await layout();
  await fill("password", next);
  await fill("confirm", password);
  await click("Сохранить пароль");
  await page.getByText("Пароли не совпадают.").waitFor();
  await fill("confirm", next);
  await click("Сохранить пароль");
  await page.getByText(/Пароль изменён/).waitFor();
  await page.goto(href);
  await page.locator("[name=confirm]").waitFor();
  await fill("password", next);
  await fill("confirm", next);
  await click("Сохранить пароль");
  await page.getByText(/Ссылка недействительна/).waitFor();
  await click("Вернуться ко входу");
  await fill("login", login);
  await fill("password", password);
  await click("Войти в кабинет");
  await page.getByText("Проверьте логин и пароль.").waitFor();
  await fill("password", next);
  await click("Войти в кабинет");
  await page.locator(".desk").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Mailpit reset, mismatched passwords, replay, old and new logins passed at 320–1440px",
  );
} finally {
  await browser.close();
  await api.close();
  try {
    await sql`delete from applyflow.users where login in (${login},${login + "_2"})`;
  } finally {
    await sql.end();
  }
}
