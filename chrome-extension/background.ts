import { providers, endpointFor, pickEvidence } from "./providers.ts";
import { letterGuidance } from "./letter-guidance.ts";
import {
  requestSchema,
  settingsSchema,
  type ProfileReply,
  type LetterReply,
} from "./contracts.ts";
import { z } from "zod";

type ChatMessage = { role: "user" | "system"; content: string };
const completion = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })),
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

async function respond(input: unknown): Promise<ProfileReply | LetterReply> {
  const request = requestSchema.safeParse(input);
  if (!request.success) return { status: 400 };
  const msg = request.data;
  const { roles, connections } = settingsSchema.parse(
    await chrome.storage.local.get(["roles", "connections"]),
  );
  const active = roles.filter((r) => r.enabled);
  const profiles = active.map(({ key, query, resumeTitle }) => ({
    key,
    query,
    resumeTitle,
  }));
  if (!active.length)
    return {
      status: 409,
      data: { error: "Отметьте роль в настройках расширения." },
    };
  if (msg.type === "profiles") return { status: 200, data: { profiles } };
  const vacancy = msg.body;
  const candidates = active.filter(
    (r) => r.resumeTitle === vacancy.resumeTitle,
  );
  const role = vacancy.profileKey
    ? active.find((r) => r.key === vacancy.profileKey)
    : candidates.length === 1 && candidates[0];
  if (!role)
    return {
      status: 422,
      data: {
        choices: candidates.length
          ? profiles.filter((p) => p.resumeTitle === vacancy.resumeTitle)
          : profiles,
      },
    };
  if (!vacancy.title || !vacancy.description) return { status: 400 };
  const api = providers[role.provider];
  const account = connections[role.provider];
  if (!api || !account?.token)
    return {
      status: 409,
      data: { error: "Проверьте подключение API для роли." },
    };
  const ask = async (messages: ChatMessage[]) => {
    const response = await fetch(endpointFor(api, account.endpoint), {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(60000),
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + account.token,
      },
      body: JSON.stringify({ model: account.model, messages }),
    });
    if (!response.ok)
      throw Object.assign(Error("api"), { status: response.status });
    const result = completion.safeParse(await response.json());
    return result.success ? result.data.choices[0]?.message.content : undefined;
  };
  const description = vacancy.description;
  let text;
  try {
    // 1. Главные требования вакансии и подтверждение каждого цитатой из опыта.
    const raw = await ask([
      {
        role: "system",
        content:
          'Выдели из вакансии до трёх главных требований к кандидату. Для каждого найди в ОПЫТЕ подтверждение и скопируй его дословно, фрагментом от трёх слов. Нет подтверждения — evidence: null. Верни только JSON: {"pairs":[{"requirement":"...","evidence":"..."}]}',
      },
      {
        role: "user",
        content:
          "ВАКАНСИЯ: " +
          vacancy.title +
          "\n" +
          description +
          "\n\nОПЫТ:\n" +
          role.facts,
      },
    ]);
    const pairs = pickEvidence(String(raw || ""), role.facts);
    // 2. Письмо отвечает на эти требования; без подтверждений — по всему опыту, как раньше.
    text = await ask([
      {
        role: "system",
        content:
          "Напиши естественное сопроводительное письмо на русском от лица кандидата. Используй только факты кандидата из запроса. Если в вакансии есть вопросы или задание для письма, ответь на каждый по номеру, ничего не пропуская, — тогда письмо может быть длиннее; иначе пиши коротко. Верни только письмо.\n" +
          letterGuidance,
      },
      {
        role: "user",
        content: JSON.stringify({
          resumeTitle: role.resumeTitle,
          role: role.query,
          skills: vacancy.skills || [],
          writingPreferences: role.instructions || "",
          experience: role.facts,
          additionalFacts: role.additionalFacts || "",
          requirementsAndEvidence: pairs,
          title: vacancy.title,
          description,
        }),
      },
    ]);
  } catch (e) {
    if (e instanceof Error && "status" in e && typeof e.status === "number")
      return {
        status: 502,
        data: {
          error:
            api.name +
            ": ошибка API (" +
            e.status +
            "). Проверьте ключ, модель и баланс.",
        },
      };
    throw e;
  }
  if (typeof text !== "string" || !text.trim())
    return { status: 502, data: { error: "Сервис вернул пустое письмо." } };
  return { status: 200, data: { text: text.trim(), tailored: true } };
}
chrome.runtime.onMessage.addListener(
  (
    msg: unknown,
    sender,
    reply: (result: ProfileReply | LetterReply) => void,
  ) => {
    if (sender.id !== chrome.runtime.id) return;
    respond(msg)
      .then(reply)
      .catch(() => reply({ status: 0 }));
    return true;
  },
);
