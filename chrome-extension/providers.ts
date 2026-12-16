import type { ProviderKey } from "./contracts.ts";

type Provider = { name: string; endpoint?: string; model: string };
export const providers: Record<ProviderKey, Provider> = {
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

export const endpointFor = (provider: Provider, address = "") => {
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
type Evidence = { requirement: string; evidence: string };
export const pickEvidence = (raw: string, facts: string): Evidence[] => {
  const squash = (s: string) =>
    String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/(\d),(?=\d)/g, "$1.")
      .replace(/[^\p{L}\p{N}+#.%]+/gu, " ")
      .replace(/\.(?= |$)/g, " ")
      .replace(/ +/g, " ")
      .trim();
  let pairs: unknown;
  try {
    pairs = JSON.parse(
      raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1),
    ).pairs;
  } catch {
    return [];
  }
  if (!Array.isArray(pairs)) return [];
  const source = squash(facts);
  const matches: Evidence[] = [];
  for (const pair of pairs) {
    if (
      typeof pair?.requirement !== "string" ||
      !pair.requirement.trim() ||
      typeof pair.evidence !== "string"
    )
      continue;
    const evidence = squash(pair.evidence);
    if (
      evidence.split(" ").length < 3 ||
      !(" " + source + " ").includes(" " + evidence + " ")
    )
      continue;
    matches.push({ requirement: pair.requirement, evidence: pair.evidence });
    if (matches.length === 3) break;
  }
  return matches;
};
