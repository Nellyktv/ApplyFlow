import test from "node:test";
import assert from "node:assert/strict";
import {
  endpointFor,
  providers,
  pickEvidence,
} from "../chrome-extension/providers.ts";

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
    JSON.stringify(pickEvidence(raw, facts).map((p) => p.requirement)),
    '["REST API"]',
  );
  assert.equal(pickEvidence("не json", facts).length, 0);
});

test("Указанный вручную адрес не подменяет адрес встроенного провайдера", () => {
  assert.equal(
    endpointFor(providers.deepseek, "https://example.org/v1"),
    providers.deepseek.endpoint,
  );
  assert.equal(
    endpointFor(providers.custom, "https://example.org/v1"),
    "https://example.org/v1",
  );
  for (const address of [
    "http://example.org/v1",
    "https://example.org/",
    "https://example.org/v1?key=test",
  ]) {
    assert.throws(() => endpointFor(providers.custom, address));
  }
});

test("Ответ модели с некорректными полями не попадает в письмо", () => {
  const cases = [
    null,
    { requirement: ["test"], evidence: "разработка на TypeScript" },
    {
      requirement: "TypeScript",
      evidence: { value: "разработка на TypeScript" },
    },
    { requirement: "  ", evidence: "разработка на TypeScript" },
  ];
  assert.deepEqual(
    pickEvidence(JSON.stringify({ pairs: cases }), "разработка на TypeScript"),
    [],
  );
});

const cases: [string, string, boolean][] = [
  ["Работаю с JavaScript", "Работаю с Java", false],
  ["Программирую на C++", "Программирую на C#", false],
  ["Программирую на C++", "Программирую на C", false],
  ["Программирую на C++.", "Программирую на C++", true],
  ["Знаю SQL и Git", "Знаю SQL и Git", true],
  ["Настроила 12 задач", "Настроила 120 задач", false],
  ["Провёл шесть интервью", "провел шесть интервью", true],
  ["Проверяю API в Postman.", "проверяю API в Postman", true],
  ["Повысил конверсию на 3,5%", "Повысил конверсию на 3.5%", true],
  ["Повысил конверсию на 3,5%", "Повысил конверсию на 3", false],
  ["Автоматизировал тесты", "Автоматизировал тесты", false],
  ["Пишу тесты на Go", "Пишу тесты на Go", true],
];
test("Размеченные примеры цитат для второго запроса модели", () => {
  for (const [facts, evidence, expected] of cases) {
    const raw = JSON.stringify({ pairs: [{ requirement: "Опыт", evidence }] });
    assert.equal(pickEvidence(raw, facts).length === 1, expected, evidence);
  }
});
