"use client";
import { useState } from "react";
import { X } from "lucide-react";

export const previousAccount =
  "https://applyflow-career.crispshore2050.chatgpt.site/?account=1";

type Action =
  | "login"
  | "register"
  | "logout"
  | "delete-account"
  | "email/request"
  | "email/verify"
  | "password/request"
  | "password/reset";
export type MailLink = { mode: "verify" | "reset"; token: string };

const takenLogin = "Этот логин уже занят. Выберите другой или войдите.";
const takenEmail =
  "Эта почта уже привязана к аккаунту. Войдите или восстановите пароль.";
const pendingEmailNotice =
  "Этот адрес ждёт подтверждения. Проверьте почту или повторите попытку через 15 минут.";
const invalidEmail = "Введите полный адрес почты, например name@example.com.";

class RegistrationError extends Error {
  loginIssue?: string;
  emailIssue?: string;
  recover: boolean;
  constructor(code: string, loginTaken: boolean) {
    super("Проверьте данные регистрации.");
    if (loginTaken || code === "login_taken") this.loginIssue = takenLogin;
    if (code === "email_taken") this.emailIssue = takenEmail;
    if (code === "email_pending") this.emailIssue = pendingEmailNotice;
    if (code === "invalid_email") this.emailIssue = invalidEmail;
    this.recover = code === "email_taken";
  }
}

export async function accountRequest(action: Action, body: object = {}) {
  const response = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ApplyFlow": "account" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (response.ok) {
    if (action === "register")
      return (await response.json()) as { verificationSent?: boolean };
    return;
  }
  const problem = (await response.json().catch(() => ({}))) as {
    error?: string;
    loginTaken?: boolean;
  };
  if (
    action === "register" &&
    (response.status === 409 || problem.error === "invalid_email")
  )
    throw new RegistrationError(
      problem.error ?? "login_taken",
      Boolean(problem.loginTaken),
    );
  if (problem.error === "mail_unavailable")
    throw Error(
      "Сейчас нельзя подтвердить почту. Попробуйте позже или зарегистрируйтесь без адреса.",
    );

  switch (response.status) {
    case 401:
      throw Error(
        action.startsWith("email/")
          ? "Проверьте текущий пароль от кабинета."
          : "Проверьте логин и пароль.",
      );
    case 409:
      if (problem.error === "email_pending") throw Error(pendingEmailNotice);
      if (problem.error === "email_unchanged")
        throw Error("Эта почта уже подтверждена в вашем аккаунте.");
      throw Error(
        "Этот адрес уже привязан к другому аккаунту. Укажите другую почту.",
      );
    case 429:
      throw Error("Слишком много попыток. Подождите минуту.");
    case 400:
      if (action === "email/verify" || action === "password/reset")
        throw Error(
          "Ссылка недействительна или устарела. Запросите новое письмо.",
        );
      throw Error(
        action.endsWith("/request")
          ? "Проверьте адрес почты."
          : "Проверьте длину логина и пароля.",
      );
    default:
      throw Error(
        action.endsWith("/request")
          ? "Сейчас не удалось отправить письмо. Попробуйте позже."
          : "Не удалось связаться с кабинетом. Попробуйте ещё раз.",
      );
  }
}

function failure(err: unknown) {
  return err instanceof Error && err.name === "Error"
    ? err.message
    : "Проверьте соединение и повторите попытку.";
}

function EmailField({
  optional = false,
  autoFocus = false,
  issue,
  initial = "",
}: {
  issue?: string;
  initial?: string;
  optional?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <label>
      Почта для восстановления{optional && " (необязательно)"}
      <input
        name="email"
        defaultValue={initial}
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? "email-error" : undefined}
        type="email"
        onInvalid={(e) => e.currentTarget.setCustomValidity(invalidEmail)}
        onInput={(e) => e.currentTarget.setCustomValidity("")}
        autoComplete="email"
        autoCapitalize="none"
        maxLength={254}
        required={!optional}
        autoFocus={autoFocus}
        placeholder="name@example.com"
      />
      {issue && (
        <span id="email-error" role="alert">
          {issue}
        </span>
      )}
    </label>
  );
}
function PasswordField({
  fresh,
  confirm,
  autoFocus,
  title,
}: {
  fresh?: boolean;
  confirm?: boolean;
  autoFocus?: boolean;
  title: string;
}) {
  return (
    <label>
      {title}
      <input
        name={confirm ? "confirm" : "password"}
        type="password"
        autoComplete={fresh ? "new-password" : "current-password"}
        minLength={12}
        maxLength={128}
        required
        autoFocus={autoFocus}
        placeholder="От 12 символов"
      />
    </label>
  );
}
const unavailable = "Восстановление по почте временно недоступно.";
const sent =
  "Откройте письмо и подтвердите почту в течение 15 минут. Если письма нет, проверьте папку «Спам».";

export function RecoverySettings({
  available,
  email,
  pendingEmail,
}: {
  available?: boolean;
  email?: string | null;
  pendingEmail?: string | null;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="panel recovery"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending) return;
        const form = e.currentTarget;
        const fields = new FormData(form);
        setPending(true);
        setMessage("");
        setError("");
        try {
          await accountRequest("email/request", {
            email: fields.get("email"),
            password: fields.get("password"),
          });
          form.reset();
          setMessage(sent);
        } catch (err) {
          setError(failure(err));
        } finally {
          setPending(false);
        }
      }}
    >
      <h3>Восстановление пароля</h3>
      {email && (
        <p>
          Подтверждённая почта · <strong>{email}</strong>
        </p>
      )}
      {!available ? (
        <p>{unavailable}</p>
      ) : (
        <>
          {!message && pendingEmail && (
            <p>
              Ждёт подтверждения · {pendingEmail}. После подтверждения обновите
              страницу.
            </p>
          )}
          <p>
            {email
              ? "До подтверждения нового адреса мы будем отправлять ссылки на прежнюю почту."
              : "Подтвердите адрес, пока у вас есть доступ к аккаунту. Без него восстановить пароль не получится."}
          </p>
          <EmailField />
          <PasswordField title="Текущий пароль" />
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <button className="secondary" disabled={pending}>
            {pending ? "Отправляем…" : "Отправить подтверждение"}
          </button>
        </>
      )}
    </form>
  );
}

const titles = {
  login: "Личный кабинет",
  register: "Регистрация",
  forgot: "Восстановление пароля",
  verify: "Подтверждение почты",
  reset: "Новый пароль",
  registered: "Аккаунт создан",
  verified: "Почта подтверждена",
};
const actions = {
  login: "Войти в кабинет",
  register: "Создать аккаунт",
  forgot: "Получить ссылку",
  verify: "Подтвердить почту",
  reset: "Сохранить пароль",
  registered: "Продолжить",
  verified: "Открыть кабинет",
};
type Mode = keyof typeof titles;

export function Account({
  close,
  ready,
  available,
  link,
}: {
  close: () => void;
  ready: () => Promise<void>;
  available: boolean;
  link?: MailLink;
}) {
  const [mode, setMode] = useState<Mode>(link?.mode ?? "login");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [issues, setIssues] =
    useState<
      Pick<RegistrationError, "loginIssue" | "emailIssue" | "recover">
    >();
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const signup = mode === "register";
  const auth = signup || mode === "login";
  const fresh = signup || mode === "reset";
  const forgot = mode === "forgot";
  const done = mode === "registered" || mode === "verified";
  const hint = {
    login: "Войдите, чтобы продолжить работу с резюме и откликами.",
    register:
      "Сохраните логин и пароль." +
      (available
        ? " Для восстановления доступа подтвердите почту после регистрации."
        : " " + unavailable),
    forgot: available
      ? "Укажите адрес, который вы подтвердили в кабинете. Ссылка действует 15 минут."
      : unavailable,
    reset: "После смены пароля нужно будет войти заново на всех устройствах.",
    verify:
      "Введите текущий пароль ApplyFlow, чтобы разрешить восстановление через эту почту.",
    registered: "",
    verified: "Теперь вы сможете восстановить пароль через этот адрес.",
  };
  function change(next: Mode, notice = "") {
    setMode(next);
    setIssues(undefined);
    if (next !== "forgot") setRecoveryEmail("");
    setMessage(notice);
    setError("");
  }
  return (
    <div className="overlay">
      <form
        key={mode}
        className="modal account"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onInput={(e) => {
          if (!signup || !(e.target instanceof HTMLInputElement)) return;
          const name = e.target.name;
          if (issues && (name === "email" || name === "login")) {
            setIssues({
              ...issues,
              ...(name === "email"
                ? { emailIssue: undefined, recover: false }
                : { loginIssue: undefined }),
            });
          }
          setError("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending || (forgot && (!available || message))) return;
          const form = e.currentTarget;
          const fields = new FormData(form);
          setIssues(undefined);
          const login = String(fields.get("login") ?? "").trim();
          const password = String(fields.get("password") ?? "");
          const email = String(fields.get("email") ?? "").trim();
          if (auth && !/^[a-z0-9_][a-z0-9_-]{2,31}$/i.test(login))
            return setError(
              "Логин от 3 до 32 символов. Используйте латиницу, цифры, дефис или подчёркивание. Первый символ не может быть дефисом.",
            );
          if (fresh && password !== fields.get("confirm"))
            return setError("Пароли не совпадают.");
          setPending(true);
          setError("");
          try {
            if (forgot) {
              await accountRequest("password/request", { email });
              return setMessage(
                "Если адрес подтверждён, на него придёт письмо со ссылкой. Проверьте также папку «Спам».",
              );
            }
            if (mode === "reset" || mode === "verify") {
              await accountRequest(
                mode === "reset" ? "password/reset" : "email/verify",
                { token: link?.token, password },
              );
              return mode === "reset"
                ? change("login", "Пароль изменён. Войдите с новым паролем.")
                : change("verified");
            }
            if (mode === "login" || mode === "register") {
              const result = await accountRequest(mode, {
                login,
                password,
                ...(signup && email ? { email } : {}),
              });
              if (signup && email) {
                return change(
                  "registered",
                  result?.verificationSent
                    ? sent
                    : "Не удалось отправить письмо. Нажмите «Продолжить» и повторите отправку в разделе «Интеграции».",
                );
              }
            }
            await ready();
          } catch (err) {
            if (err instanceof RegistrationError) {
              setIssues(err);
              setRecoveryEmail(err.recover ? email : "");
              form
                .querySelector<HTMLInputElement>(
                  err.loginIssue ? '[name="login"]' : '[name="email"]',
                )
                ?.focus();
              return;
            }
            setError(failure(err));
          } finally {
            setPending(false);
          }
        }}
      >
        <button
          type="button"
          className="close"
          disabled={pending}
          aria-label="Закрыть"
          onClick={close}
        >
          <X />
        </button>
        <span className="eyebrow">ApplyFlow</span>
        <h2 id="account-title">{titles[mode]}</h2>
        {hint[mode] && !(forgot && message) && <p>{hint[mode]}</p>}
        {message && <p role="status">{message}</p>}
        {auth && (
          <label>
            Логин
            <input
              autoFocus
              autoComplete="username"
              name="login"
              aria-invalid={issues?.loginIssue ? true : undefined}
              aria-describedby={issues?.loginIssue ? "login-error" : undefined}
              autoCapitalize="none"
              required
              minLength={3}
              maxLength={32}
              placeholder="Например, design_42"
            />
            {issues?.loginIssue && (
              <span id="login-error" role="alert">
                {issues.loginIssue}
              </span>
            )}
          </label>
        )}
        {available && (signup || (forgot && !message)) && (
          <EmailField
            optional={signup}
            autoFocus={forgot}
            initial={forgot ? recoveryEmail : ""}
            issue={issues?.emailIssue}
          />
        )}
        {signup && issues?.recover && (
          <button
            className="recover-link"
            type="button"
            disabled={pending}
            onClick={() => change("forgot")}
          >
            Восстановить пароль
          </button>
        )}
        {!forgot && !done && (
          <PasswordField
            fresh={fresh}
            autoFocus={!auth}
            title={
              mode === "reset"
                ? "Новый пароль"
                : mode === "verify"
                  ? "Текущий пароль"
                  : "Пароль"
            }
          />
        )}
        {fresh && <PasswordField fresh confirm title="Повторите пароль" />}
        {error && <span role="alert">{error}</span>}
        {(!forgot || (available && !message)) && (
          <button className="primary" type="submit" disabled={pending}>
            {pending ? "Подождите…" : actions[mode]}
          </button>
        )}
        {mode === "login" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => change("forgot")}
          >
            Забыли пароль?
          </button>
        )}
        {mode === "reset" && error && (
          <button
            type="button"
            disabled={pending}
            onClick={() => change("forgot")}
          >
            Запросить новую ссылку
          </button>
        )}
        {!done && (
          <button
            type="button"
            disabled={pending}
            onClick={() => change(mode === "login" ? "register" : "login")}
          >
            {mode === "login"
              ? "Зарегистрироваться"
              : signup
                ? "Уже есть аккаунт? Войти"
                : "Вернуться ко входу"}
          </button>
        )}
        {auth && (
          <small>
            Раньше входили через ChatGPT?{" "}
            <a href={previousAccount} rel="noreferrer" target="_blank">
              Открыть прежний кабинет
            </a>
          </small>
        )}
      </form>
    </div>
  );
}
