"use client";
import { useState } from "react";
import { X } from "lucide-react";

export const previousAccount =
  "https://applyflow-career.crispshore2050.chatgpt.site/?account=1";

export async function accountRequest(
  action: "login" | "register" | "logout" | "delete-account",
  body: object = {},
) {
  const response = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-ApplyFlow": "account" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "Проверьте логин и пароль."
        : response.status === 409
          ? "Этот логин уже занят. Выберите другой или войдите."
          : response.status === 429
            ? "Слишком много попыток. Подождите минуту."
            : response.status === 400
              ? "Проверьте длину логина и пароля."
              : "Не удалось связаться с кабинетом. Попробуйте ещё раз.",
    );
}

export function Account({
  close,
  ready,
}: {
  close: () => void;
  ready: () => Promise<void>;
}) {
  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="overlay">
      <form
        className="modal account"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          const fields = new FormData(e.currentTarget);
          const login = String(fields.get("login")).trim();
          const password = String(fields.get("password"));
          if (!/^[a-z0-9_][a-z0-9_-]{2,31}$/i.test(login))
            return setError(
              "Логин от 3 до 32 символов. Используйте латиницу, цифры, дефис или подчёркивание. Первый символ не может быть дефисом.",
            );
          if (signup && password !== fields.get("confirm"))
            return setError("Пароли не совпадают.");
          setPending(true);
          setError("");
          try {
            await accountRequest(signup ? "register" : "login", {
              login,
              password,
            });
            await ready();
          } catch (err) {
            setError(
              err instanceof Error && err.name === "Error"
                ? err.message
                : "Проверьте соединение и повторите попытку.",
            );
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
        <h2 id="account-title">{signup ? "Регистрация" : "Личный кабинет"}</h2>
        <p>
          {signup
            ? "Придумайте логин и сохраните пароль. Восстановление по почте пока недоступно."
            : "Войдите, чтобы продолжить работу с резюме и откликами."}
        </p>
        <label>
          Логин
          <input
            autoFocus
            autoComplete="username"
            name="login"
            autoCapitalize="none"
            required
            minLength={3}
            maxLength={32}
            placeholder="Например, design_42"
          />
        </label>
        <label>
          Пароль
          <input
            key={signup ? "new" : "current"}
            autoComplete={signup ? "new-password" : "current-password"}
            name="password"
            type="password"
            minLength={12}
            maxLength={128}
            required
            placeholder="От 12 символов"
          />
        </label>
        {signup && (
          <label>
            Повторите пароль
            <input
              name="confirm"
              type="password"
              required
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
            />
          </label>
        )}
        {error && <span role="alert">{error}</span>}
        <button className="primary" type="submit" disabled={pending}>
          {pending
            ? "Подключаемся…"
            : signup
              ? "Создать аккаунт"
              : "Войти в кабинет"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup ? "Уже есть аккаунт? Войти" : "Зарегистрироваться"}
        </button>
        <small>
          Раньше входили через ChatGPT?{" "}
          <a href={previousAccount} rel="noreferrer" target="_blank">
            Открыть прежний кабинет
          </a>
        </small>
      </form>
    </div>
  );
}
