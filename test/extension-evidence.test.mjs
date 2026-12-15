import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = { globalThis: {} };
ctx.globalThis = ctx;
vm.runInNewContext(
  readFileSync(
    new URL("../chrome-extension/providers.js", import.meta.url),
    "utf8",
  ),
  ctx,
);

test("расширение: подтверждение засчитывается только цитатой из опыта", () => {
  const facts = "Тестирование REST API в Postman: статус-коды.";
  const raw =
    "ответ: " +
    JSON.stringify({
      pairs: [
        {
          requirement: "REST API",
          evidence: "тестирование REST API в Postman",
        },
        {
          requirement: "Playwright",
          evidence: "Писала автотесты на Playwright",
        },
      ],
    });
  assert.equal(
    JSON.stringify(ctx.hhPickEvidence(raw, facts).map((p) => p.requirement)),
    '["REST API"]',
  );
  assert.equal(ctx.hhPickEvidence("не json", facts).length, 0);
});
