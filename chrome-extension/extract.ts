// Чтение страницы hh: вакансия, поле письма, выбранное резюме. Без сети.
const text = (el: Element | null) =>
  (el instanceof HTMLElement ? el.innerText : (el?.textContent ?? ""))
    .replace(/ /g, " ")
    .trim();

export function readVacancy(root: Document) {
  return {
    title: text(root.querySelector('[data-qa="vacancy-title"]')),
    description: text(root.querySelector('[data-qa="vacancy-description"]')),
    skills: [...root.querySelectorAll('[data-qa="skills-element"]')]
      .map(text)
      .filter(Boolean),
    experience: text(root.querySelector('[data-qa="vacancy-experience"]')),
  };
}

export function findLetterField(root: Document) {
  return root.querySelector<HTMLTextAreaElement>(
    'textarea[data-qa="vacancy-response-popup-form-letter-input"], textarea[data-qa="vacancy-response-letter-input"], textarea[name="letter"]',
  );
}

// titles — названия резюме из настроек. Длинные проверяем первыми: «QA Engineer» входит в «Manual QA Engineer».
export function readSelectedResume(
  field: HTMLTextAreaElement,
  titles: string[],
) {
  const scope =
    field?.closest("form") ||
    field?.closest('[data-qa="vacancy-response-popup"]') ||
    document.querySelector("main") ||
    document;
  const sorted = [...titles].sort((a, b) => b.length - a.length);
  const match = (s: string) => sorted.find((t) => s.includes(t)) || "";
  for (const radio of scope.querySelectorAll<HTMLInputElement>(
    'input[type="radio"]:checked',
  )) {
    const label =
      radio.labels?.[0] || radio.closest("label") || radio.parentElement;
    const found = match(text(label));
    if (found) return found;
  }
  for (const el of scope.querySelectorAll('[role="button"], button')) {
    const found = match(text(el));
    if (found) return found;
  }
  return "";
}

export function vacancyIdFrom(url: string) {
  const u = new URL(url);
  return (
    u.searchParams.get("vacancyId") ||
    u.pathname.match(/^\/vacancy\/(\d+)/)?.[1] ||
    null
  );
}

// React hh не видит обычное присваивание value: нужен нативный setter и событие input.
export function setFieldValue(field: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  if (setter) setter.call(field, value);
  else field.value = value;
  field.dispatchEvent(new Event("input", { bubbles: true }));
}
