import { Job, Workspace, promptFor } from "./model";
export const providers = [
  {
    name: "DeepSeek",
    model: "deepseek-chat",
    url: "https://api.deepseek.com/chat/completions",
  },
  {
    name: "OpenAI",
    model: "gpt-4o-mini",
    url: "https://api.openai.com/v1/chat/completions",
  },
  {
    name: "OpenRouter",
    model: "openai/gpt-4o-mini",
    url: "https://openrouter.ai/api/v1/chat/completions",
  },
];
export type Access = {
  provider: number;
  model: string;
  key: string;
  token: string;
  chat: string;
};
export async function ask(
  w: Workspace,
  j: Job,
  instruction: string,
  access: Access,
) {
  const res = await fetch(providers[access.provider].url, {
    method: "POST",
    credentials: "omit",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + access.key.trim(),
    },
    signal: AbortSignal.timeout(60000),
    body: JSON.stringify({
      model: access.model.trim(),
      messages: [{ role: "user", content: promptFor(w, j, instruction) }],
    }),
  });
  if (!res.ok)
    throw Error(
      "Ошибка API (" + res.status + "). Проверьте модель, ключ и баланс.",
    );
  const result = (
    (await res.json()) as { choices?: { message?: { content?: string } }[] }
  ).choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim())
    throw Error("Модель вернула пустой результат.");
  return result.trim();
}
export async function telegram(a: Access, text: string) {
  if (!/^\d+:[\w-]+$/.test(a.token.trim()) || !/^-?\d+$/.test(a.chat.trim()))
    throw Error("Проверьте токен бота и числовой ID чата.");
  const response = await fetch(
    "https://api.telegram.org/bot" + a.token.trim() + "/sendMessage",
    {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ chat_id: a.chat.trim(), text }),
    },
  );
  if (!response.ok || !((await response.json()) as { ok: boolean }).ok)
    throw Error(
      "Не удалось отправить статус. Проверьте токен и доступ к чату.",
    );
}
export async function readCV(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error("Выберите файл меньше 5 МБ.");
  let text = "";
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    try {
      if (doc.numPages > 20) throw Error("Выберите PDF до 20 страниц.");
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text +=
          content.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join("") + "\n";
      }
    } finally {
      await doc.destroy();
    }
  } else text = await file.text();
  if (!text.trim())
    throw Error("Нет текстового слоя. Вставьте текст резюме вручную.");
  if (text.length > 32000) throw Error("Сократите текст до 32 000 знаков.");
  return text.trim();
}
export function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type: typeof data === "string" ? "text/plain" : "application/json" },
    ),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
