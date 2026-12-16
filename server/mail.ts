export type SendMail = (message: {
  to: string;
  subject: string;
  text: string;
}) => Promise<void>;

function mailTransport(
  endpoint: string,
  key: string,
  request: typeof fetch,
  from?: string,
): SendMail {
  return async (message) => {
    const response = await request(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(from ? { from, ...message } : message),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Mail provider rejected the request");
  };
}

export function resend(
  key: string | undefined,
  from: string | undefined,
  request: typeof fetch = fetch,
): SendMail | undefined {
  if (!key?.trim() || !from?.trim()) return;
  return mailTransport(
    "https://api.resend.com/emails",
    key,
    request,
    from.trim(),
  );
}

export function agentMail(
  key: string | undefined,
  inbox: string | undefined,
  request: typeof fetch = fetch,
): SendMail | undefined {
  const address = inbox?.trim();
  if (!key?.trim() || !address || !/^[^@\s/]+@[^@\s/]+$/.test(address)) return;
  const endpoint =
    "https://api.agentmail.to/v0/inboxes/" +
    encodeURIComponent(address) +
    "/messages/send";
  return mailTransport(endpoint, key, request);
}

export function linkMessage(
  origin: string,
  to: string,
  action: "reset" | "verify",
  token: string,
  minutes: number,
) {
  const link = new URL("/?account=1", origin);
  link.hash = action + "=" + token;
  const reset = action === "reset";
  return {
    to,
    subject: reset
      ? "Новый пароль для ApplyFlow"
      : "Подтвердите почту для ApplyFlow",
    text: [
      reset
        ? "Чтобы задать новый пароль для ApplyFlow, откройте ссылку."
        : "Чтобы привязать эту почту к ApplyFlow, откройте ссылку и введите текущий пароль от кабинета.",
      link.href,
      "Ссылка действует " + minutes + " минут и только один раз.",
      "Если вы не запрашивали это письмо, проигнорируйте его. Никому не передавайте ссылку.",
    ].join("\n\n"),
  };
}
