import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { connect } from "../server/database.ts";
import { makeApi } from "../server/api.ts";
import { resend } from "../server/mail.ts";
import { digest } from "../server/password.ts";
import { sample } from "../app/model.ts";

test("Без отправителя нельзя запросить письмо", async (t) => {
  assert.equal(resend("", "test@example.com"), undefined);
  assert.equal(resend("dummy", undefined), undefined);
  const { db, sql } = connect(process.env.TEST_DATABASE_URL!);
  const origin = "https://applyflow.test";
  const api = await makeApi(db, origin);
  t.after(async () => {
    await api.close();
    await sql.end();
  });
  assert.equal(
    (await api.inject("/api/workspace")).json().recoveryAvailable,
    false,
  );
  const unavailable = await api.inject({
    method: "POST",
    url: "/api/register",
    headers: { origin, "x-applyflow": "account" },
    payload: {
      login: "unavailable",
      password: randomBytes(16).toString("hex"),
      email: "qa@example.test",
    },
  });
  assert.equal(unavailable.statusCode, 503);
  assert.equal(unavailable.json().error, "mail_unavailable");
  for (const action of ["email/request", "password/request"]) {
    assert.equal(
      (
        await api.inject({
          method: "POST",
          url: "/api/" + action,
          headers: { origin, "x-applyflow": "account" },
          payload: { email: "owner@example.com" },
        })
      ).statusCode,
      503,
    );
  }
});

test("Подтверждение почты, замена адреса, одноразовый сброс и отзыв сеансов", async (t) => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url);
  const { db, sql } = connect(url);
  const origin = "https://applyflow.test";
  const inbox: { to: string; subject: string; text: string }[] = [];
  const from = "ApplyFlow <app@example.com>";
  const send = resend("test-key", from, async (url, init) => {
    assert.equal(String(url), "https://api.resend.com/emails");
    assert.equal(init?.method, "POST");
    assert.equal(
      new Headers(init?.headers).get("authorization"),
      "Bearer test-key",
    );
    const message = JSON.parse(String(init?.body));
    assert.equal(message.from, from);
    inbox.push(message);
    return Response.json({ id: "test" });
  });
  const api = await makeApi(db, origin, send);
  const login = "recovery_" + randomBytes(8).toString("hex");
  const password = randomBytes(16).toString("hex");
  const next = randomBytes(16).toString("hex");
  const email = login + "@example.com";
  const other = login + "_2";
  t.after(async () => {
    await api.close();
    try {
      await sql`delete from applyflow.users where login in (${login},${other})`;
    } finally {
      await sql.end();
    }
  });
  const post = (path: string, payload: object, cookie = "") =>
    api.inject({
      url: "/api/" + path,
      method: "POST",
      payload,
      headers: { cookie, origin, "x-applyflow": "account" },
    });
  const session = async (action: string, name: string, pw = password) => {
    const r = await post(action, { login: name, password: pw });
    assert.equal(r.statusCode, 200);
    return r.cookies[0].name + "=" + r.cookies[0].value;
  };
  const workspace = (cookie: string) =>
    api.inject({ url: "/api/workspace", headers: { cookie } });
  const read = async (index: number, action: string, recipient = email) => {
    for (let i = 0; i < 100 && !inbox[index]; i++) await wait(20);
    const mail = inbox[index];
    assert.ok(mail);
    assert.equal(mail.to, recipient);
    const link = new URL(mail.text.split("\n\n")[1]);
    assert.equal(link.origin, origin);
    assert.equal(link.search, "?account=1");
    assert.ok(!mail.text.includes(password));
    const token = new URLSearchParams(link.hash.slice(1)).get(action);
    assert.ok(token && /^[a-f0-9]{64}$/.test(token));
    return token;
  };
  const a = await session("register", login);
  const b = await session("login", login);
  const c = await session("register", other);
  const request = "password/request",
    reset = "password/reset",
    bind = "email/request",
    verify = "email/verify";
  assert.equal((await post(bind, { email, password })).statusCode, 401);
  assert.equal(
    (await post(bind, { email, password: next }, a)).statusCode,
    401,
  );
  assert.equal(
    (await post(bind, { email: email.toUpperCase(), password }, a)).statusCode,
    200,
  );
  const verification = await read(0, "verify");
  assert.equal((await workspace(a)).json().pendingEmail, email);
  assert.equal((await post(bind, { email, password }, a)).statusCode, 429);
  const unknown = await post(request, { email: other + "@example.com" });
  const pending = await post(request, { email });
  assert.equal(unknown.statusCode, 202);
  assert.equal(pending.body, unknown.body);
  assert.equal(
    (await post(verify, { token: verification, password: next })).statusCode,
    401,
  );
  assert.equal(
    (await post(verify, { token: verification, password })).statusCode,
    200,
  );
  assert.equal(
    (await post(verify, { token: verification, password })).statusCode,
    400,
  );
  assert.equal((await workspace(a)).json().email, email);
  assert.equal(inbox.length, 1);
  const duplicate = await post(bind, { email, password }, c);
  assert.equal(duplicate.statusCode, 409);
  assert.equal(duplicate.json().error, "email_taken");
  assert.equal((await workspace(c)).json().pendingEmail, null);
  assert.equal(
    (await post(bind, { email, password }, a)).json().error,
    "email_unchanged",
  );
  assert.equal(inbox.length, 1);
  const saved = sample(2);
  assert.equal(
    (
      await api.inject({
        url: "/api/workspace",
        method: "PUT",
        headers: { cookie: a, origin, "x-applyflow": "save" },
        payload: { version: 0, workspace: saved },
      })
    ).statusCode,
    200,
  );
  const valid = await post(request, { email });
  assert.equal(valid.statusCode, unknown.statusCode);
  assert.equal(valid.body, unknown.body);
  const old = await read(1, "reset");
  const [stored] =
    await sql`select reset_digest from applyflow.users where login=${login}`;
  assert.equal(stored.reset_digest, digest(old));
  const replacement = login + "+new@example.com";
  assert.equal(
    (await post(bind, { email: replacement, password }, a)).statusCode,
    200,
  );
  assert.equal((await workspace(a)).json().email, email);
  assert.equal(
    (
      await post(verify, {
        token: await read(2, "verify", replacement),
        password,
      })
    ).statusCode,
    200,
  );
  assert.equal(
    (await post(reset, { token: old, password: next })).statusCode,
    400,
  );
  await post(request, { email: replacement });
  const expired = await read(3, "reset", replacement);
  await sql`update applyflow.users set reset_expires=now()-interval '1 minute' where login=${login}`;
  assert.equal(
    (await post(reset, { token: expired, password: next })).statusCode,
    400,
  );
  await Promise.all([
    post(request, { email: replacement }),
    post(request, { email: replacement }),
  ]);
  const token = await read(4, "reset", replacement);
  assert.equal(
    (await post(reset, { token, password: "short" })).statusCode,
    400,
  );
  const results = await Promise.all([
    post(reset, { token, password: next }),
    post(reset, { token, password: next }),
  ]);
  assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 400]);
  assert.equal((await post(reset, { token, password })).statusCode, 400);
  assert.equal((await workspace(a)).statusCode, 401);
  assert.equal((await workspace(b)).statusCode, 401);
  assert.equal((await workspace(c)).statusCode, 200);
  assert.equal((await post("login", { login, password })).statusCode, 401);
  const restored = await workspace(await session("login", login, next));
  assert.deepEqual(restored.json().workspace, saved);
  assert.equal(restored.json().email, replacement);
  assert.equal(inbox.length, 5);
});
