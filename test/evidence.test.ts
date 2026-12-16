import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewLetter } from "../app/evidence.ts";
import { sample } from "../app/model.ts";

test("Сверка отличает новые числа, доли и отсутствующие навыки от цитат", () => {
  const profile = sample(3);
  const job = {
    ...profile.jobs[0],
    letter: "25 сценариев. Сократил расходы на 25%. Использую GraphQL.",
  };
  const result = reviewLetter(profile.facts, job);
  assert.deepEqual(result.extraNumbers, ["25%"]);
  assert.deepEqual(result.extraSkills, ["GraphQL"]);
  assert.ok(result.quotes.length > 0);
  for (const quote of result.quotes)
    assert.ok(profile.facts.includes(quote.text));
});
test("Повторы не завышают число предупреждений, дроби и пробелы нормализуются", () => {
  const job = { ...sample().jobs[0], letter: "Рост 2.5% и 17 %, 17%." };
  const result = reviewLetter("Показатель составил 2,5 %.", job);
  assert.deepEqual(result.extraNumbers, ["17%"]);
  assert.deepEqual(result.quotes, []);
});
