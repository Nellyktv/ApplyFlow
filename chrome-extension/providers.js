globalThis.hhProviders = {
  deepseek: {
    name: "DeepSeek",
    endpoint: "https://api.deepseek.com/chat/completions",
    model: "deepseek-chat",
  },
  openai: {
    name: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini",
  },
  openrouter: {
    name: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "openai/gpt-4o-mini",
  },
  custom: { name: "Свой API (OpenAI-совместимый)", model: "" },
};

globalThis.hhEndpoint = (provider, address) => {
  if (provider.endpoint) return provider.endpoint;
  let url;
  try {
    url = new URL(address);
  } catch {}
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    url.pathname === "/"
  ) {
    throw Error(
      "Введите полный HTTPS-адрес метода chat/completions своего API без ключа в ссылке.",
    );
  }
  return url.href;
};

// Сверка требований вакансии с опытом: подтверждение засчитывается, только если оно дословно есть в опыте.
globalThis.hhPickEvidence = (raw, facts) => {
  const squash = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  let pairs;
  try {
    pairs = JSON.parse(
      raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1),
    ).pairs;
  } catch {
    return [];
  }
  if (!Array.isArray(pairs)) return [];
  const source = squash(facts);
  return pairs
    .filter(
      (p) =>
        p &&
        p.requirement &&
        p.evidence &&
        squash(p.evidence).split(" ").length >= 3 &&
        source.includes(squash(p.evidence)),
    )
    .slice(0, 3);
};
