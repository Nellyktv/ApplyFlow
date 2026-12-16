import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { connect } from "../server/database.ts";
import { makeApi } from "../server/api.ts";

test("Регистрация проверяет логин и почту до создания аккаунта и отправки письма", async (t) => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(url);
  const { db, sql } = connect(url);
  const origin = "https://applyflow.test";
  const messages: string[] = [];
  const api = await makeApi(db, origin, async (message) => {
    messages.push(message.text);
  });
  const a = "qa_" + randomBytes(8).toString("hex");
  const b = a + "_b",
    c = a + "_c";
  const password = randomBytes(16).toString("hex");
  const email = a + "@example.test";
  const variant = " " + email.toUpperCase() + " ";
  const headers = { origin, "x-applyflow": "account" };
  const register = (login: string, email?: string) =>
    api.inject({
      url: "/api/register",
      method: "POST",
      headers,
      payload: { login, email, password },
    });
  const verify = (index: number) =>
    api.inject({
      url: "/api/email/verify",
      method: "POST",
      headers,
      payload: {
        password,
        token: messages[index].match(/#verify=([a-f0-9]{64})/)?.[1],
      },
    });
  const checkCounts = async (expected: number) => {
    const [row] =
      await sql`select count(distinct u.id)::int as accounts, count(s.digest)::int as sessions
      from applyflow.users u left join applyflow.sessions s on s.user_id=u.id where u.login in (${a},${b},${c})`;
    assert.equal(row.accounts, expected);
    assert.equal(row.sessions, expected);
    assert.equal(messages.length, expected);
  };
  t.after(async () => {
    await api.close();
    try {
      await sql`delete from applyflow.users where login in (${a},${b},${c})`;
    } finally {
      await sql.end();
    }
  });
  const invalid = await register(a, "bad@address");
  assert.equal(invalid.statusCode, 400);
  assert.equal(invalid.json().error, "invalid_email");
  await checkCounts(0);

  const first = await register(a, email);
  assert.equal(first.statusCode, 200);
  assert.equal(first.json().verificationSent, true);
  const pending = await register(b, variant);
  assert.equal(pending.statusCode, 409);
  assert.equal(pending.json().error, "email_pending");
  assert.equal(pending.cookies.length, 0);
  await checkCounts(1);

  await sql`update applyflow.users set verify_expires = now() - interval '1 minute' where login=${a}`;
  const simultaneous = await Promise.all([
    register(b, email),
    register(c, variant),
  ]);
  assert.deepEqual(simultaneous.map((r) => r.statusCode).sort(), [200, 409]);
  assert.equal(
    simultaneous.find((r) => r.statusCode === 409)?.json().error,
    "email_pending",
  );
  await checkCounts(2);
  assert.equal((await verify(0)).statusCode, 400);
  assert.equal((await verify(1)).statusCode, 200);
  const [winner, free] = simultaneous[0].statusCode === 200 ? [b, c] : [c, b];
  const duplicate = await register(free, variant);
  assert.equal(duplicate.statusCode, 409);
  assert.deepEqual(duplicate.json(), {
    error: "email_taken",
    loginTaken: false,
  });
  assert.equal(duplicate.cookies.length, 0);
  const both = await register(" " + winner.toUpperCase() + " ", email);
  assert.equal(both.statusCode, 409);
  assert.deepEqual(both.json(), { error: "email_taken", loginTaken: true });
  const repeat = await register(winner.toUpperCase(), a + "+new@example.test");
  assert.equal(repeat.statusCode, 409);
  assert.equal(repeat.json().error, "login_taken");
  await checkCounts(2);

  const race = await Promise.all([
    register(free),
    register(free.toUpperCase()),
  ]);
  assert.deepEqual(race.map((r) => r.statusCode).sort(), [200, 409]);
  assert.equal(messages.length, 2);
});
