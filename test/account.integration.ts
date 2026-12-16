import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { connect } from "../server/database.ts";
import { makeApi } from "../server/api.ts";
import { sample } from "../app/model.ts";

test("Регистрация, изоляция, параллельные вкладки, выход и удаление", async (t) => {
  const url = process.env.TEST_DATABASE_URL;
  assert.ok(
    url,
    "Use a separate test database with server/001.sql and server/002.sql applied.",
  );
  const { db, sql } = connect(url);
  const origin = "https://applyflow.test";
  const api = await makeApi(db, origin);
  const password = randomBytes(24).toString("hex");
  const a = { login: "qa_" + randomBytes(8).toString("hex"), password };
  const b = { login: "qa_" + randomBytes(8).toString("hex"), password };
  t.after(async () => {
    await api.close();
    try {
      await sql`DELETE FROM applyflow.users WHERE login IN (${a.login},${b.login})`;
    } finally {
      await sql.end();
    }
  });
  const call = (path: string, body?: object, cookie = "", from = origin) =>
    api.inject({
      method: !body ? "GET" : path === "workspace" ? "PUT" : "POST",
      url: "/api/" + path,
      headers: {
        origin: from,
        cookie,
        "x-applyflow": path === "workspace" ? "save" : "account",
      },
      payload: body,
    });
  assert.equal((await call("workspace")).statusCode, 401);
  assert.equal(
    (await call("register", a, "", "https://elsewhere.test")).statusCode,
    403,
  );
  const reg = await call("register", a);
  assert.equal(reg.statusCode, 200);
  assert.ok(reg.cookies[0].secure && reg.cookies[0].httpOnly);
  const cookies = (r: typeof reg) =>
    r.cookies[0].name + "=" + r.cookies[0].value;
  const one = cookies(reg);
  assert.equal((await call("register", a)).statusCode, 409);
  const two = cookies(await call("register", b));
  const body = { workspace: { ...sample(), key: "do-not-store" }, version: 0 };
  assert.equal(
    (await call("workspace", body, one, "https://wrong.test")).statusCode,
    403,
  );
  assert.equal(
    (await call("workspace", { version: 0, workspace: {} }, one)).statusCode,
    400,
  );
  const results = await Promise.all([
    call("workspace", body, one),
    call("workspace", body, one),
  ]);
  assert.deepEqual(results.map((x) => x.statusCode).sort(), [200, 409]);
  assert.equal(
    (await call("workspace", undefined, two)).json().workspace.facts,
    "",
  );
  assert.equal((await call("logout", {}, one)).statusCode, 200);
  assert.equal((await call("workspace", undefined, one)).statusCode, 401);
  assert.equal(
    (await call("login", { ...a, password: password + "x" })).statusCode,
    401,
  );
  const again = cookies(await call("login", a));
  const saved = (await call("workspace", undefined, again)).json();
  assert.equal(saved.version, 1);
  assert.deepEqual(saved.workspace, sample());
  assert.equal(
    (await call("delete-account", { password: password + "x" }, again))
      .statusCode,
    401,
  );
  assert.equal(
    (await call("delete-account", { password }, again)).statusCode,
    200,
  );
  assert.equal((await call("workspace", undefined, again)).statusCode, 401);
  assert.equal((await call("login", a)).statusCode, 401);
  assert.equal(
    (await call("delete-account", { password }, two)).statusCode,
    200,
  );
});
