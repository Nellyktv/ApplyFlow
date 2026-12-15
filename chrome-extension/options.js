const byId = (id) => document.getElementById(id);
const providers = globalThis.hhProviders;
const store = chrome.storage.local;
function addRole(role = {}) {
  const row = byId("role").content.firstElementChild.cloneNode(true);
  row.dataset.key = role.key || crypto.randomUUID();
  const fields = row.elements;
  for (const [key, provider] of Object.entries(providers))
    fields.provider.add(new Option(provider.name, key));
  for (const name of [
    "query",
    "keywords",
    "searchUrl",
    "facts",
    "additionalFacts",
    "instructions",
    "resumeTitle",
    "provider",
  ]) {
    if (role[name]) fields[name].value = role[name];
  }
  fields.enabled.checked = role.enabled ?? true;
  row.querySelector(".remove").onclick = () => row.remove();
  byId("roles").append(row);
}
function searchLink(role) {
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
function showSearch(roles) {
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
  const { connections = {}, roles = [] } = await store.get([
    "connections",
    "roles",
  ]);
  for (const [key, provider] of Object.entries(providers)) {
    const row = document.createElement("fieldset");
    row.id = key;
    row.innerHTML =
      '<legend></legend><label>API-ключ <input type="password" name="token" autocomplete="off"></label><label>Модель <input name="model"></label>';
    row.querySelector("legend").textContent = provider.name;
    if (!provider.endpoint) {
      const label = document.createElement("label");
      label.textContent = "Полный HTTPS-адрес для генерации письма";
      const input = document.createElement("input");
      input.type = "url";
      input.name = "endpoint";
      input.placeholder = "https://api.example.com/v1/chat/completions";
      input.value = connections[key]?.endpoint || "";
      label.append(input);
      row.querySelector("legend").after(label);
    }
    row.elements.token.value = connections[key]?.token || "";
    row.elements.model.value = connections[key]?.model || provider.model;
    byId("providers").append(row);
  }
  roles.forEach(addRole);
  showSearch(roles);
  byId("add").onclick = () => addRole();
  byId("settings").onsubmit = async (event) => {
    event.preventDefault();
    try {
      const connections = {};
      const origins = [];
      for (const [key, provider] of Object.entries(providers)) {
        const fields = byId(key).elements;
        if (!fields.token.value.trim()) continue;
        const endpoint = hhEndpoint(provider, fields.endpoint?.value.trim());
        const model = fields.model.value.trim() || provider.model;
        if (!model) throw Error("Укажите модель для своего API.");
        connections[key] = {
          token: fields.token.value.trim(),
          model,
          endpoint,
        };
        origins.push(new URL(endpoint).origin + "/*");
      }
      const roles = [...byId("roles").children].map((row) => {
        const f = row.elements;
        return {
          key: row.dataset.key,
          enabled: f.enabled.checked,
          query: f.query.value.trim(),
          keywords: f.keywords.value.trim(),
          searchUrl: f.searchUrl.value.trim(),
          instructions: f.instructions.value.trim(),
          additionalFacts: f.additionalFacts.value.trim(),
          resumeTitle: f.resumeTitle.value.trim(),
          facts: f.facts.value.trim(),
          provider: f.provider.value,
        };
      });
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
      byId("status").textContent = error.message;
    }
  };
}
init().catch((error) => {
  byId("status").textContent = error.message;
});
byId("import").onchange = async (event) => {
  try {
    const { role, facts } = JSON.parse(await event.target.files[0].text());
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
    byId("roles").lastElementChild.scrollIntoView();
  } catch {
    byId("status").textContent = "Нужен JSON профиля ApplyFlow.";
  }
};
