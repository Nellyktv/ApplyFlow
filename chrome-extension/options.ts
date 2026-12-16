import { providers, endpointFor } from "./providers.ts";
import {
  providerKey,
  settingsSchema,
  type Settings,
  type Role,
} from "./contracts.ts";

function byId<T extends HTMLElement = HTMLElement>(id: string) {
  const el = document.getElementById(id);
  if (!el) throw Error("Нет элемента " + id);
  return el as T;
}

function control(row: HTMLFieldSetElement, name: string) {
  const field = row.elements.namedItem(name);
  if (
    field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement ||
    field instanceof HTMLSelectElement
  )
    return field;
  throw Error("Нет поля " + name);
}

const store = chrome.storage.local;
function addRole(role: Partial<Role> = {}) {
  const row =
    byId<HTMLTemplateElement>("role").content.firstElementChild?.cloneNode(
      true,
    );
  if (!(row instanceof HTMLFieldSetElement)) throw Error("Нет шаблона роли");
  row.dataset.key = role.key || crypto.randomUUID();
  const select = row.querySelector("select")!;
  for (const [key, provider] of Object.entries(providers))
    select.add(new Option(provider.name, key));
  for (const name of [
    "query",
    "keywords",
    "searchUrl",
    "facts",
    "additionalFacts",
    "instructions",
    "resumeTitle",
    "provider",
  ] as const) {
    if (role[name]) control(row, name).value = role[name];
  }
  row.querySelector<HTMLInputElement>('[name="enabled"]')!.checked =
    role.enabled ?? true;
  row.querySelector<HTMLButtonElement>(".remove")!.onclick = () => row.remove();
  byId("roles").append(row);
}
function searchLink(role: Role) {
  if (!role.searchUrl)
    return (
      "https://hh.ru/search/vacancy?" +
      new URLSearchParams({ text: role.keywords || role.query })
    );
  const url = new URL(role.searchUrl);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !/(^|\.)(hh\.ru|rabota\.by)$/.test(url.hostname) ||
    !/^\/search\/vacancy\/?$/.test(url.pathname)
  ) {
    throw Error(
      "Для роли «" +
        role.query +
        "» нужна ссылка на страницу поиска вакансий hh.ru или rabota.by.",
    );
  }
  return url.href;
}
function showSearch(roles: Role[]) {
  byId("search").replaceChildren();
  for (const role of roles.filter((r) => r.enabled)) {
    const link = document.createElement("a");
    link.textContent = "Поиск: " + role.query;
    link.href = searchLink(role);
    link.target = "_blank";
    link.rel = "noopener";
    byId("search").append(link);
  }
}
async function init() {
  await store.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const { connections, roles } = settingsSchema.parse(
    await store.get(["connections", "roles"]),
  );
  for (const key of providerKey.options) {
    const provider = providers[key];
    const row = document.createElement("fieldset");
    row.id = key;
    row.innerHTML =
      '<legend></legend><label>API-ключ <input type="password" name="token" autocomplete="off"></label><label>Модель <input name="model"></label>';
    row.querySelector("legend")!.textContent = provider.name;
    if (!provider.endpoint) {
      const label = document.createElement("label");
      label.textContent = "Полный HTTPS-адрес для генерации письма";
      const input = document.createElement("input");
      input.type = "url";
      input.name = "endpoint";
      input.placeholder = "https://api.example.com/v1/chat/completions";
      input.value = connections[key]?.endpoint || "";
      label.append(input);
      row.querySelector("legend")!.after(label);
    }
    control(row, "token").value = connections[key]?.token || "";
    control(row, "model").value = connections[key]?.model || provider.model;
    byId("providers").append(row);
  }
  roles.forEach(addRole);
  showSearch(roles);
  byId("add").onclick = () => addRole();
  byId("settings").onsubmit = async (event) => {
    event.preventDefault();
    try {
      const connections: Settings["connections"] = {};
      const origins: string[] = [];
      for (const key of providerKey.options) {
        const provider = providers[key];
        const row = byId<HTMLFieldSetElement>(key);
        const token = control(row, "token").value.trim();
        if (!token) continue;
        const endpoint = endpointFor(
          provider,
          provider.endpoint ?? control(row, "endpoint").value.trim(),
        );
        const model = control(row, "model").value.trim() || provider.model;
        if (!model) throw Error("Укажите модель для своего API.");
        connections[key] = {
          token,
          model,
          endpoint,
        };
        origins.push(new URL(endpoint).origin + "/*");
      }
      const roles = [...byId("roles").querySelectorAll("fieldset")].map(
        (row): Role => {
          const value = (name: keyof Role) => control(row, name).value.trim();
          if (!row.dataset.key) throw Error("Нет идентификатора роли.");
          return {
            key: row.dataset.key,
            enabled:
              row.querySelector<HTMLInputElement>('[name="enabled"]')!.checked,
            query: value("query"),
            keywords: value("keywords"),
            searchUrl: value("searchUrl"),
            instructions: value("instructions"),
            additionalFacts: value("additionalFacts"),
            resumeTitle: value("resumeTitle"),
            facts: value("facts"),
            provider: providerKey.parse(value("provider")),
          };
        },
      );
      roles.forEach(searchLink);
      const active = roles.filter((r) => r.enabled);
      if (roles.some((r) => !r.query || !r.resumeTitle || !r.facts))
        throw Error("Заполните запрос, название резюме и опыт.");
      if (active.some((r) => !connections[r.provider]))
        throw Error("Добавьте API-ключ для каждой выбранной роли.");
      if (origins.length && !(await chrome.permissions.request({ origins })))
        throw Error("Для подключения нужен доступ к выбранному сервису.");
      await store.set({ connections, roles });
      showSearch(roles);
      byId("status").textContent = "Сохранено.";
    } catch (error) {
      byId("status").textContent =
        error instanceof Error ? error.message : "Ошибка настроек.";
    }
  };
}
init().catch((error) => {
  byId("status").textContent =
    error instanceof Error ? error.message : "Ошибка настроек.";
});
const fileInput = byId<HTMLInputElement>("import");
fileInput.onchange = async () => {
  try {
    const file = fileInput.files?.[0];
    if (!file) return;
    const { role, facts } = JSON.parse(await file.text());
    if (
      typeof role !== "string" ||
      !role.trim() ||
      typeof facts !== "string" ||
      !facts.trim()
    )
      throw Error();
    addRole({ query: role, resumeTitle: role, facts });
    byId("status").textContent =
      "Роль добавлена. Проверьте название резюме и выберите сервис, затем сохраните.";
    byId("roles").lastElementChild?.scrollIntoView();
  } catch {
    byId("status").textContent = "Нужен JSON профиля ApplyFlow.";
  }
};
