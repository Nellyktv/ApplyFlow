import { test } from "node:test";
import assert from "node:assert/strict";
import {
  settingsSchema,
  requestSchema,
} from "../chrome-extension/contracts.ts";

test("Роли старого формата загружаются с пустыми дополнительными полями", () => {
  const oldRole = {
    key: "role1",
    query: "QA",
    enabled: true,
    resumeTitle: "QA",
    provider: "openai",
    facts: "Тестирование API",
  };
  const { roles } = settingsSchema.parse({ roles: [oldRole] });
  assert.equal(roles[0].instructions, "");
  assert.equal(roles[0].additionalFacts, "");
  assert.equal(roles[0].searchUrl, "");
  assert.deepEqual(settingsSchema.parse({}), { roles: [], connections: {} });
  assert.ok(
    !settingsSchema.safeParse({ roles: [{ ...oldRole, provider: "unknown" }] })
      .success,
  );
});

test("Запрос письма принимает только данные вакансии и выбор профиля", () => {
  const vacancy = { title: "QA", description: "API", resumeTitle: "QA" };
  const request = requestSchema.parse({
    type: "letter",
    body: {
      ...vacancy,
      token: "unused",
      endpoint: "https://example.org/api",
      facts: "unused",
    },
  });
  assert.deepEqual(request, {
    type: "letter",
    body: { ...vacancy, skills: [] },
  });
  assert.ok(!requestSchema.safeParse({ type: "letter" }).success);
  assert.ok(
    !requestSchema.safeParse({
      type: "letter",
      body: { ...vacancy, skills: [10] },
    }).success,
  );
  assert.ok(!requestSchema.safeParse({ type: "unknown" }).success);
});
