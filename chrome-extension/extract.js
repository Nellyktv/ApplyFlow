// Чтение страницы hh: вакансия, поле письма, выбранное резюме. Без сети.
globalThis.hhExtract = (() => {
  const text = (el) =>
    (el ? (el.innerText ?? el.textContent ?? "") : "")
      .replace(/ /g, " ")
      .trim();

  function readVacancy(root) {
    return {
      title: text(root.querySelector('[data-qa="vacancy-title"]')),
      description: text(root.querySelector('[data-qa="vacancy-description"]')),
      skills: [...root.querySelectorAll('[data-qa="skills-element"]')]
        .map(text)
        .filter(Boolean),
      experience: text(root.querySelector('[data-qa="vacancy-experience"]')),
    };
  }

  function findLetterField(root) {
    return root.querySelector(
      'textarea[data-qa="vacancy-response-popup-form-letter-input"], textarea[data-qa="vacancy-response-letter-input"], textarea[name="letter"]',
    );
  }

  // titles — названия резюме из настроек. Длинные проверяем первыми: «QA Engineer» входит в «Manual QA Engineer».
  function readSelectedResume(field, titles) {
    const scope =
      field?.closest("form") ||
      field?.closest('[data-qa="vacancy-response-popup"]') ||
      document.querySelector("main") ||
      document;
    const sorted = [...titles].sort((a, b) => b.length - a.length);
    const match = (s) => sorted.find((t) => s.includes(t)) || "";
    for (const radio of scope.querySelectorAll('input[type="radio"]:checked')) {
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

  function vacancyIdFrom(url) {
    const u = new URL(url);
    return (
      u.searchParams.get("vacancyId") ||
      u.pathname.match(/^\/vacancy\/(\d+)/)?.[1] ||
      null
    );
  }

  // React hh не видит обычное присваивание value: нужен нативный setter и событие input.
  function setFieldValue(field, value) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    ).set;
    setter.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  return {
    readVacancy,
    findLetterField,
    readSelectedResume,
    vacancyIdFrom,
    setFieldValue,
  };
})();
