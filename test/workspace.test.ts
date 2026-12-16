import { test } from "node:test";
import assert from "node:assert/strict";
import {
  workspaceSchema,
  sample,
  matches,
  summarize,
  drafts,
  readProfile,
} from "../app/model.ts";
test("Для четырёх профессий оценки совпадают с фактами и не подменяют отсутствующие навыки", () => {
  for (let i = 0; i < 4; i++) {
    const w = sample(i);
    const j = w.jobs[0];
    workspaceSchema.parse(w);
    const fit = matches(w.facts, j);
    assert.equal(fit.score, 80);
    assert.equal(fit.missing.length, 1);
    assert.ok(!drafts(w.facts, j).letter.includes(fit.missing[0]));
    assert.equal(matches("", j).score, 0);
    assert.equal(matches(w.facts, { ...j, skills: [] }).score, null);
  }
});
test("Метрики рассчитываются по статусам, без черновиков", () => {
  assert.deepEqual(summarize(sample().jobs), {
    sent: 10,
    interviews: 4,
    offers: 1,
    conversion: 40,
  });
  assert.equal(summarize([]).conversion, 0);
});
test("Из профиля удаляются ключи, в ссылках допускается только HTTPS", () => {
  const workspace = { ...sample(), key: "unused", token: "unused" };
  const clean = workspaceSchema.parse(workspace);
  assert.ok(!("key" in clean) && !("token" in clean));
  workspace.jobs[0].url = "javascript:alert(1)";
  assert.equal(workspaceSchema.safeParse(workspace).success, false);
});
test("Распознавание явно указанной профессии не зависит от шаблонов демо", () => {
  assert.deepEqual(
    readProfile(
      "Желаемая должность и зарплата\nВетеринарный врач\nКлючевые навыки: УЗИ, хирургия",
    ),
    { title: "Ветеринарный врач", skills: "УЗИ, хирургия" },
  );
  assert.equal(readProfile("Принимаю пациентов").title, undefined);
});
test("Разделитель внутри навыка и границы слов учитываются", () => {
  const j = {
    ...sample().jobs[0],
    skills: ["A/B-тесты", "Java", "C++", "SQL"],
  };
  assert.deepEqual(matches("JavaScript, C++, A/B-тесты и MySQL.", j).found, [
    "A/B-тесты",
    "C++",
  ]);
});
test("Длинное резюме без переносов не мешает сохранить кабинет после создания письма", () => {
  const w = sample();
  w.facts = "а".repeat(32000);
  Object.assign(w.jobs[0], drafts(w.facts, w.jobs[0]));
  assert.doesNotThrow(() => workspaceSchema.parse(w));
  assert.ok(w.jobs[0].cv.includes(w.facts));
});
