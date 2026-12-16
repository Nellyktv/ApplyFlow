import { useState } from "react";
import { accountRequest, previousAccount, RecoverySettings } from "../account";
import { FileButton } from "./parts";
import { workspaceSchema, type Workspace } from "../model";
import { download, providers } from "../services";
import { type DeskState } from "./state";
import { Download } from "lucide-react";

export function Settings({ desk }: { desk: DeskState }) {
  const [deleting, setDeleting] = useState(false);
  const { demo, w, access, setAccess, patch } = desk;
  return (
    <>
      {!demo && (
        <RecoverySettings
          available={desk.recoveryAvailable}
          email={desk.email}
          pendingEmail={desk.pendingEmail}
        />
      )}
      <div className="panel">
        <h3>Подготовка откликов</h3>
        <label>
          Режим
          <select
            value={w.mode}
            onChange={(e) =>
              patch({ mode: e.target.value as Workspace["mode"] })
            }
          >
            <option value="manual">Вручную · свой AI-чат</option>
            <option value="review">По кнопке · с проверкой</option>
            <option value="auto">Автоматически · локальные черновики</option>
          </select>
        </label>
        <p>
          Авторежим готовит письмо и версию резюме при добавлении вакансии.
          Реальная отправка работодателю всегда остаётся за вами.
        </p>
      </div>
      <div className="panel">
        <h3>Chrome</h3>
        <p>
          В разделе «Резюме» скачайте профиль, импортируйте его в расширение и
          укажите свой ключ. Для переноса вакансий нажмите «Сохранить для
          ApplyFlow» на площадке и загрузите JSON в «Вакансии».
        </p>
        <a
          download="ApplyFlow-Chrome.zip"
          className="secondary"
          href="/ApplyFlow-Chrome.zip"
        >
          <Download />
          Скачать ZIP
        </a>
      </div>
      {demo ? (
        <div className="panel">
          <h3>Модели и Telegram</h3>
          <p>
            Демо не подключается к внешним сервисам. Ключи и отправка статусов
            доступны после входа в личный кабинет.
          </p>
        </div>
      ) : (
        <>
          <div className="panel">
            <h3>Свой ключ модели</h3>
            <p>
              Ключи и настройки подключений действуют до выхода из кабинета или
              перезагрузки. Генерация отправляет текст резюме и вакансии
              напрямую провайдеру и может расходовать ваш баланс.
            </p>
            <label>
              Провайдер
              <select
                value={access.provider}
                onChange={(e) => {
                  const provider = Number(e.target.value);
                  setAccess({
                    ...access,
                    provider,
                    model: providers[provider].model,
                    key: "",
                  });
                }}
              >
                {providers.map((p, i) => (
                  <option value={i} key={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Модель
              <input
                value={access.model}
                onChange={(e) =>
                  setAccess({ ...access, model: e.target.value })
                }
              />
            </label>
            <label>
              API-ключ
              <input
                type="password"
                autoComplete="off"
                value={access.key}
                onChange={(e) => setAccess({ ...access, key: e.target.value })}
              />
            </label>
            <button onClick={() => setAccess({ ...access, key: "" })}>
              Очистить ключ
            </button>
          </div>
          <div className="panel">
            <h3>Telegram</h3>
            <p>
              Создайте своего бота через @BotFather и начните с ним чат. В
              карточке вакансии можно отправить выбранный статус в указанный
              чат.
            </p>
            <label>
              Токен бота
              <input
                type="password"
                autoComplete="off"
                value={access.token}
                onChange={(e) =>
                  setAccess({ ...access, token: e.target.value })
                }
              />
            </label>
            <label>
              ID чата
              <input
                value={access.chat}
                onChange={(e) => setAccess({ ...access, chat: e.target.value })}
              />
            </label>
            <button
              onClick={() => setAccess({ ...access, token: "", chat: "" })}
            >
              Отключить Telegram
            </button>
          </div>
          <div className="panel">
            <h3>Данные кабинета</h3>
            <p>
              Для переноса из{" "}
              <a href={previousAccount} target="_blank" rel="noreferrer">
                прежнего кабинета
              </a>{" "}
              скачайте там данные в разделе «Интеграции». Загрузите файл здесь и
              проверьте его перед сохранением.
            </p>
            <div className="line">
              <button
                className="secondary"
                onClick={() => download("applyflow.json", w)}
              >
                <Download />
                Скачать данные кабинета
              </button>
              <FileButton
                label="Загрузить копию"
                accept=".json"
                onFile={(file) =>
                  void desk.run(async () => {
                    if (file.size > 3000000)
                      throw Error("Копия слишком большая.");
                    const input = workspaceSchema.safeParse(
                      await file
                        .text()
                        .then((text) => JSON.parse(text))
                        .catch(() => null),
                    );
                    if (
                      !input.success ||
                      !input.data.facts.trim() ||
                      !input.data.role.trim() ||
                      new TextEncoder().encode(JSON.stringify(input.data))
                        .length > 949900
                    )
                      throw Error(
                        "Нужна полная копия кабинета ApplyFlow с заполненным профилем.",
                      );
                    if (
                      !confirm(
                        "Заменить текущий профиль и вакансии данными из файла? Для записи в базу потребуется нажать «Сохранить».",
                      )
                    )
                      return;
                    desk.patch(input.data);
                    desk.setId(input.data.jobs[0]?.id ?? "");
                    desk.setAnswer("");
                    desk.setAnalysis("");
                    desk.navigate(3);
                    desk.notify(
                      "Копия загружена. Проверьте данные и сохраните профиль.",
                    );
                  })
                }
              />
            </div>
          </div>
          {desk.logout === "/api/logout" && (
            <div className="panel">
              <h3>Аккаунт</h3>
              {deleting ? (
                <form
                  className="account"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const password = String(
                      new FormData(e.currentTarget).get("password"),
                    );
                    if (
                      !confirm(
                        "Навсегда удалить аккаунт, резюме, вакансии и заметки?",
                      )
                    )
                      return;
                    void desk.run(async () => {
                      await accountRequest("delete-account", { password });
                      desk.exit();
                    });
                  }}
                >
                  <label>
                    Подтвердите пароль
                    <input
                      required
                      type="password"
                      autoComplete="current-password"
                      name="password"
                    />
                  </label>
                  <div className="line">
                    <button
                      className="danger"
                      disabled={desk.busy}
                      type="submit"
                    >
                      Удалить навсегда
                    </button>
                    <button type="button" onClick={() => setDeleting(false)}>
                      Отмена
                    </button>
                  </div>
                </form>
              ) : (
                <button className="danger" onClick={() => setDeleting(true)}>
                  Удалить аккаунт
                </button>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
