import {
  readVacancy,
  findLetterField,
  readSelectedResume,
  vacancyIdFrom,
  setFieldValue,
} from "./extract.ts";
import type {
  ExtensionRequest,
  ProfileReply,
  LetterReply,
  Profile,
} from "./contracts.ts";

function ask(message: { type: "profiles" }): Promise<ProfileReply>;
function ask(
  message: Extract<ExtensionRequest, { type: "letter" }>,
): Promise<LetterReply>;
function ask(message: ExtensionRequest) {
  return chrome.runtime.sendMessage<
    ExtensionRequest,
    ProfileReply | LetterReply
  >(message);
}

// Кнопка «ApplyFlow · Написать» рядом с полем письма в форме отклика hh.
(() => {
  // На странице формы отклика описания нет — берём его со страницы вакансии.
  async function vacancyData() {
    const here = readVacancy(document);
    if (here.title && here.description) return here;
    const id = vacancyIdFrom(location.href);
    if (!id) return here;
    const html = await fetch(`/vacancy/${id}`, { credentials: "include" })
      .then((r) => r.text())
      .catch(() => "");
    return readVacancy(new DOMParser().parseFromString(html, "text/html"));
  }

  function attach(field: HTMLTextAreaElement) {
    if (field.dataset.hhml) return;
    field.dataset.hhml = "1";
    const bar = document.createElement("div");
    bar.className = "hhml-bar";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hhml-btn";
    button.textContent = "✍️ Написать";
    const status = document.createElement("span");
    status.className = "hhml-status";
    bar.append(button, status);
    field.insertAdjacentElement("afterend", bar);

    let confirmReplace = false;
    const say = (text: string, kind: "" | "warn" | "err" = "") => {
      status.textContent = text;
      status.className = "hhml-status" + (kind ? " hhml-" + kind : "");
    };
    const clearChoice = () => bar.querySelector("select")?.remove();

    async function write(profileKey?: string) {
      if (field.value.trim() && !confirmReplace && !profileKey) {
        confirmReplace = true;
        say("В поле уже есть текст. Нажми ещё раз, чтобы заменить.", "warn");
        return;
      }
      confirmReplace = false;
      clearChoice();
      button.disabled = true;
      say("Пишу письмо…");
      try {
        const settings = await ask({ type: "profiles" });
        if (settings.status !== 200)
          return say(
            "data" in settings
              ? settings.data.error
              : "Настрой роли и API через значок расширения.",
            "err",
          );
        const list = settings.data.profiles;
        const vacancy = await vacancyData();
        const resumeTitle = readSelectedResume(
          field,
          list.map((p) => p.resumeTitle),
        );
        const r = await ask({
          type: "letter",
          body: { ...vacancy, resumeTitle, profileKey },
        });
        if (r?.status === 200) {
          setFieldValue(field, r.data.text);
          return say("Готово. Проверьте текст перед отправкой.");
        }
        if (r?.status === 422) return chooseProfile(r.data.choices || list);
        if (r?.status === 400)
          return say("Не нашла описание вакансии на странице.", "err");
        if ("data" in r) return say(r.data.error, "err");
        if (!r || r.status === 0)
          return say(
            "Не удалось связаться с сервисом письма. Проверь подключение.",
            "err",
          );
        say("Письмо не получилось. Попробуй ещё раз.", "err");
      } catch {
        say("Не удалось загрузить настройки или письмо.", "err");
      } finally {
        button.disabled = false;
      }
    }

    function chooseProfile(choices: Profile[]) {
      say("Не узнала резюме. Под какое писать?", "warn");
      const select = document.createElement("select");
      select.append(
        new Option("— выбери —", ""),
        ...choices.map(
          (c) =>
            new Option(
              c.query ? c.query + " · " + c.resumeTitle : c.resumeTitle,
              c.key,
            ),
        ),
      );
      select.addEventListener(
        "change",
        (event) => event.isTrusted && select.value && write(select.value),
      );
      bar.append(select);
    }

    button.addEventListener("click", (event) => {
      if (event.isTrusted) write();
    });
  }

  const scan = () => {
    const field = findLetterField(document);
    if (field) attach(field);
  };
  new MutationObserver(scan).observe(document.body, {
    childList: true,
    subtree: true,
  });
  scan();
})();

// Download only the selected public vacancy. No cookies or account identifiers.
(() => {
  function addExport() {
    const heading = document.querySelector('[data-qa="vacancy-title"]');
    if (!heading || document.getElementById("applyflow-export")) return;
    const save = document.createElement("button");
    save.type = "button";
    save.id = "applyflow-export";
    save.className = "hhml-btn";
    save.textContent = "Сохранить для ApplyFlow";
    save.onclick = (e) => {
      if (!e.isTrusted) return;
      const { title, description, skills } = readVacancy(document);
      const company =
        document
          .querySelector('[data-qa="vacancy-company-name"]')
          ?.textContent?.trim() || "";
      const url = location.origin + location.pathname;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(
          [JSON.stringify({ title, company, text: description, skills, url })],
          { type: "application/json" },
        ),
      );
      a.download = "vacancy.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    };
    heading.insertAdjacentElement("afterend", save);
  }
  new MutationObserver(addExport).observe(document.body, {
    childList: true,
    subtree: true,
  });
  addExport();
})();
