"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Download,
  Play,
  Sparkles,
  Layers,
  Boxes,
  Database,
  PanelLeft,
  FileText,
  Send,
  BriefcaseBusiness,
  Bot,
  ChevronDown,
  Plus,
  Menu,
  X,
  UserRound,
  MessagesSquare,
  Gift,
  Search,
  CalendarDays,
} from "lucide-react";
import { samples, sample } from "./model";
import type { Initial as Session } from "./desk/state";
import { Account, type MailLink } from "./account";
import { Desk } from "./desk";

import { Logo, tabs } from "./nav";
const faq = [
  [
    "Можно попробовать без регистрации?",
    "Да. В демо можно выбрать профессию, изучить подборку, изменить письмо и проследить за откликом. Данные и ответы смоделированы. Демо не обращается к платным моделям и работодателям.",
  ],
  [
    "Кто оплачивает генерацию?",
    "При подключении своего ключа вы платите провайдеру по его тарифу. Без ключа доступны локальные черновики и режим копирования запроса в любой AI-чат.",
  ],
  [
    "Что означает процент совпадения?",
    "Это доля указанных навыков вакансии, которые встречаются в резюме. Формулировки и синонимы могут отличаться. Показатель помогает подготовиться, он не предсказывает решение работодателя.",
  ],
  [
    "Какие площадки поддерживаются?",
    "Расширение работает с формами hh.ru и rabota.by. Вакансии с других площадок можно добавить вручную по ссылке с описанием.",
  ],
  [
    "Что сохраняется в кабинете?",
    "Личный кабинет привязан к вашему логину ApplyFlow. Резюме, вакансии и заметки доступны при следующем входе. Ключи из кабинета хранятся в памяти открытой страницы. Расширение хранит свои настройки и ключи в профиле Chrome.",
  ],
];
const offline = false;
const routes = ["Возможности", "Результаты", "Архитектура", "FAQ"];
const anchors = ["product", "results", "architecture", "faq"];
function ChromeLogo() {
  return (
    <svg width="21" height="21" viewBox="0 0 32 32" aria-hidden="true">
      <path fill="#ea4335" d="M2.14 8A16 16 0 0 1 30 8H16a8 8 0 0 0-7 12Z" />
      <path fill="#fabc05" d="M30 8a16 16 0 0 1-14 24l7-12a8 8 0 0 0-7-12Z" />
      <path fill="#34a853" d="M16 32A16 16 0 0 1 2.14 8L9 20a8 8 0 0 0 14 0Z" />
      <circle
        cx="16"
        cy="16"
        r="7"
        stroke="white"
        strokeWidth="2"
        fill="#4285f4"
      />
    </svg>
  );
}
function Preview({ open }: { open: (i: number) => void }) {
  const curves = [
    "M1 43 Q12 38 18 30 T39 28 T60 21 T80 18 T105 4",
    "M0 42 Q15 43 23 32 T46 29 T69 19 T90 14 L105 6",
    "M0 43 Q17 45 26 35 T45 33 T65 24 T85 18 L105 5",
    "M0 43 Q20 42 29 36 T51 32 T70 27 T91 20 L105 7",
  ];
  return (
    <div className="preview" aria-label="Пример рабочего кабинета">
      <aside>
        <Logo />
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            onClick={() => open(i)}
            className={i === 0 ? "active" : ""}
          >
            <Icon />
            {name}
          </button>
        ))}
      </aside>
      <div className="screen">
        <div className="screenhead">
          <strong>Обзор</strong>
          <span />
          <button onClick={() => open(4)} className="ai">
            <Sparkles />
            AI-ассистент
          </button>
          <button className="avatar" onClick={() => open(3)}>
            АК
          </button>
        </div>
        <div className="stats">
          {(
            [
              ["Вакансии", "128", BriefcaseBusiness],
              ["Отклики", "48", Send],
              ["Интервью", "12", MessagesSquare],
              ["Офферы", "3", Gift],
            ] as const
          ).map(([name, value, Icon], i) => (
            <button
              key={name}
              className={"stat tone" + i}
              onClick={() => open(i === 0 ? 1 : 2)}
            >
              <span>
                <i>
                  <Icon />
                </i>
                {name}
              </span>
              <b>{value}</b>
              <svg viewBox="0 0 108 52" aria-hidden="true">
                <defs>
                  <linearGradient id={"wave" + i} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="currentColor" stopOpacity=".23" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={curves[i] + "V52H0Z"} fill={"url(#wave" + i + ")"} />
                <path
                  d={curves[i]}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                />
              </svg>
            </button>
          ))}
        </div>
        <div className="previewrow">
          <div>
            <strong>Динамика откликов</strong>
            <button onClick={() => open(5)}>
              <CalendarDays />
              За неделю
            </button>
            <svg viewBox="0 0 470 132" width="100%" aria-hidden="true">
              <defs>
                <linearGradient id="big" x2="0" y2="1">
                  <stop stopColor="#8861ff" stopOpacity=".32" />
                  <stop offset="1" stopColor="#8861ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[15, 50, 85, 120].map((y) => (
                <path
                  key={y}
                  d={"M0 " + y + "h470"}
                  stroke="#e6e5f2"
                  strokeDasharray="4"
                />
              ))}
              <path
                d="M0 106 C32 110 50 58 86 64 S144 105 180 72 S233 18 270 42 S327 80 372 50 S432 2 470 16V130H0"
                fill="url(#big)"
              />
              <path
                d="M0 106 C32 110 50 58 86 64 S144 105 180 72 S233 18 270 42 S327 80 372 50 S432 2 470 16"
                stroke="#7051ff"
                strokeWidth="3"
                fill="none"
              />
            </svg>
          </div>
          <div>
            <strong>Подходящие вакансии</strong>
            {["Product Designer", "UX/UI дизайнер", "Web Designer"].map(
              (name, i) => (
                <button onClick={() => open(1)} key={name}>
                  <i className={"company tone" + i}>{["F", "O", "P"][i]}</i>
                  {name}
                  <em>{[96, 92, 87][i]}%</em>
                </button>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  const [link, setLink] = useState<MailLink>();
  const [available, setAvailable] = useState(false);
  const [auth, setAuth] = useState(false);
  const [dialog, setDialog] = useState(false),
    [mobile, setMobile] = useState(false),
    [target, setTarget] = useState(0);
  const [session, setSession] = useState<Session | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const demo = useCallback((tab = 0) => {
    setTarget(tab);
    setMobile(false);
    setDialog(true);
  }, []);
  const login = useCallback(async () => {
    if (offline) {
      demo();
      return;
    }
    const account = document.querySelector<HTMLMetaElement>(
      'meta[name="applyflow-account"]',
    );
    if (account?.content && location.origin === account.dataset.landing) {
      window.location.assign(account.content);
      return;
    }
    setBusy(true);
    setError("");
    setMobile(false);
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      const data = (await response.json()) as Session & { login: string };
      setAvailable(Boolean(data.recoveryAvailable));
      setLink(undefined);
      if (response.status === 401) {
        if (data.login) window.open(data.login, "_top");
        else setAuth(true);
        return;
      }
      if (!response.ok) throw Error();
      setAuth(false);
      history.replaceState(null, "", "/?account=1");
      setTarget(data.version ? 0 : 3);
      setSession(data);
      window.scrollTo(0, 0);
    } catch {
      setAuth(false);
      setError(
        "Не удалось открыть кабинет. Проверьте соединение и повторите вход.",
      );
    } finally {
      setBusy(false);
    }
  }, [demo]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const mail = /^#(verify|reset)=(.*)$/.exec(location.hash);
      if (!offline && mail) {
        history.replaceState(null, "", "/?account=1");
        setLink({
          mode: mail[1] === "verify" ? "verify" : "reset",
          token: mail[2].slice(0, 65),
        });
        void fetch("/api/recovery", { cache: "no-store" })
          .then(
            (response) =>
              response.json() as Promise<Pick<Session, "recoveryAvailable">>,
          )
          .then((data) => setAvailable(data.recoveryAvailable === true))
          .catch(() => setAvailable(false));
        setAuth(true);
      } else if (new URLSearchParams(location.search).has("account"))
        void login();
      else if (location.hash === "#demo") demo();
    });
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDialog(false);
        setAuth(false);
        setMobile(false);
      }
    }
    // Pasting a link into an already open cabinet may only change the hash.
    function onLink() {
      if (!offline && /^#(verify|reset)=/.test(location.hash))
        location.reload();
    }
    window.addEventListener("hashchange", onLink);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onLink);
      window.removeEventListener("keydown", onKey);
    };
  }, [demo, login]);
  useEffect(() => {
    if (dialog || auth) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [dialog, auth]);
  if (session)
    return (
      <Desk
        initial={session}
        first={target}
        exit={() => {
          setSession(null);
          if (!offline) history.replaceState(null, "", "/");
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <main className="landing">
      <div inert={dialog || auth}>
        <div className="stage">
          <header>
            <Logo />
            <nav className={mobile ? "expanded" : ""}>
              {routes.map((r, i) => (
                <a
                  key={r}
                  href={"#" + anchors[i]}
                  onClick={() => setMobile(false)}
                >
                  {r}
                </a>
              ))}
            </nav>
            <button
              className="secondary signin"
              disabled={busy}
              onClick={login}
            >
              {busy ? "Входим…" : offline ? "Демо" : "Войти"}
            </button>
            <button
              aria-expanded={mobile}
              aria-label="Меню"
              className="menu"
              onClick={() => setMobile(!mobile)}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </header>
          <section className="hero">
            <div className="label">
              <Sparkles size={16} />
              Карьерный AI-ассистент
            </div>
            <h1>
              Поиск работы
              <br />
              <span>в одном кабинете</span>
            </h1>
            <p>
              Сравните вакансию со своим опытом, подготовьте письмо
              <br className="wide" /> и отправьте его сами. Статусы останутся на
              доске.
            </p>
            <div className="actions">
              <button className="primary" onClick={() => demo()}>
                <Play size={18} fill="currentColor" />
                Попробовать демо
              </button>
              <a className="secondary" href="#chrome">
                <ChromeLogo />
                Установить в Chrome
              </a>
            </div>
            {error && <p role="alert">{error}</p>}
          </section>
          <Preview open={demo} />
          <small className="caption">
            Пример кабинета с демонстрационными данными
          </small>
        </div>
        <section id="product" className="section">
          <span className="eyebrow">Возможности</span>
          <h2>От вакансии до интервью</h2>
          <div className="explore">
            {(
              [
                [
                  Search,
                  "Сверьте требования",
                  "Посмотрите, какие навыки из объявления есть в резюме и о чём стоит рассказать подробнее.",
                  1,
                ],
                [
                  FileText,
                  "Подготовьте отклик",
                  "Соберите письмо из фактов о вашем опыте. Отредактируйте его перед отправкой.",
                  3,
                ],
                [
                  PanelLeft,
                  "Ведите переговоры",
                  "Перемещайте карточки на доске и готовьтесь к собеседованию по описанию вакансии.",
                  2,
                ],
              ] as const
            ).map(([Icon, name, description, i]) => (
              <button key={name} onClick={() => demo(i)}>
                <i>
                  <Icon />
                </i>
                <strong>{name}</strong>
                <p>{description}</p>
                <b>Открыть в демо</b>
              </button>
            ))}
          </div>
        </section>
        <section className="section" id="results">
          <span className="eyebrow">С чего начался проект</span>
          <h2>Бот взял на себя рутину поиска</h2>
          <div className="numbers">
            <div>
              <b>461</b>вакансия разобрана ботом
            </div>
            <div>
              <b>135</b>автоматических откликов
            </div>
            <div>
              <b>3</b>теста на сбой отправки
            </div>
          </div>
          <p>
            Искать вакансии и писать похожие письма вручную долго, поэтому для
            своего поиска я сделала бота. Он читал вакансию, готовил письмо под
            неё и отправлял отклик, но не больше одного в каждую компанию. Перед
            отправкой бот записывал работодателя в базу, а после сбоя сверял
            незавершённые попытки с площадкой.
          </p>
          <p>
            Код бота закрыт, поэтому механизм повторён в небольшом открытом
            примере. Тест принудительно завершает процесс до и после отправки
            письма, а затем проверяет, что второе письмо не ушло.{" "}
            <a
              href="https://github.com/Nellyktv/ApplyFlow/blob/main/test/apply-journal.test.ts"
              target="_blank"
              rel="noreferrer"
            >
              Посмотреть тест
            </a>
          </p>
          <p className="muted">
            Срез базы исходного бота на 15 декабря 2026 года. В обработанные
            вакансии входят пропуски и ошибки. В 135 откликов вошли только
            подтверждённые записи автоматического режима.
          </p>
        </section>
        <section className="section split" id="architecture">
          <div>
            <span className="eyebrow">Архитектура</span>
            <h2>
              Как устроен
              <br />
              ApplyFlow
            </h2>
            <p>
              Бот работал с моим резюме и отправлял отклики сам. ApplyFlow
              подходит для любой профессии, а письмо перед отправкой проверяет
              человек.
            </p>
          </div>
          <div className="stack">
            {(
              [
                [
                  Layers,
                  "Кабинет · React и TypeScript",
                  "В браузере обрабатываются PDF, сравниваются навыки и строятся черновики. Демо работает без API.",
                ],
                [
                  Database,
                  "Кабинет · Node.js и PostgreSQL",
                  "Fastify проверяет сессию. Drizzle сохраняет профиль владельца в PostgreSQL и отклоняет изменения из устаревшей вкладки.",
                ],
                [
                  Boxes,
                  "Интеграции · Chrome и Telegram",
                  "Расширение переносит данные через JSON. Кабинет отправляет статусы через личного Telegram-бота.",
                ],
                [
                  Bot,
                  "Языковые модели",
                  "Расширение сначала ищет цитаты в резюме, затем просит модель написать письмо. В кабинете можно сверить числа и навыки из черновика с исходным текстом.",
                ],
              ] as const
            ).map(([Icon, title, text]) => (
              <details key={title}>
                <summary>
                  <Icon />
                  {title}
                  <ChevronDown />
                </summary>
                <p>{text}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="section split" id="chrome">
          <div>
            <span className="eyebrow">Расширение Chrome</span>
            <h2>
              Письма прямо
              <br />
              на hh.ru и rabota.by
            </h2>
            <a
              className="primary"
              download="ApplyFlow-Chrome.zip"
              href="/ApplyFlow-Chrome.zip"
            >
              <Download />
              Скачать расширение
            </a>
          </div>
          <ol>
            <li>
              Распакуйте ZIP и откройте <code>chrome://extensions</code>.
            </li>
            <li>
              Включите режим разработчика, нажмите «Загрузить распакованное
              расширение» и выберите папку с manifest.json.
            </li>
            <li>
              Нажмите значок ApplyFlow. Добавьте резюме и ключ своей модели. Для
              переноса вакансий ключ не нужен.
            </li>
            <li>
              В форме отклика нажмите «Написать». Проверьте письмо и отправьте
              его сами.
            </li>
          </ol>
        </section>
        <section className="section split" id="faq">
          <div>
            <span className="eyebrow">FAQ</span>
            <h2>Частые вопросы</h2>
            <button className="primary" onClick={() => demo()}>
              Попробовать демо
            </button>
          </div>
          <div>
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <footer>
          <Logo />
          <button onClick={login}>{offline ? "Демо" : "Личный кабинет"}</button>
          <a href="#architecture">Архитектура</a>
        </footer>
      </div>
      {auth && (
        <Account
          available={available}
          link={link}
          close={() => {
            setAuth(false);
            history.replaceState(null, "", "/");
          }}
          ready={login}
        />
      )}
      {dialog && (
        <div className="overlay" onClick={() => setDialog(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Выбор профессии"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className="close"
              aria-label="Закрыть"
              onClick={() => setDialog(false)}
            >
              <X />
            </button>
            <span className="eyebrow">Демо без регистрации</span>
            <h2>Выберите профиль</h2>
            <p>
              Вымышленные вакансии и локальные ответы. Отправка откликов и
              расход токенов отключены.
            </p>
            {samples.map((s, i) => (
              <button
                key={s.role}
                className="choice"
                onClick={() => {
                  setDialog(false);
                  setSession({
                    name: "Демо",
                    version: 0,
                    workspace: sample(i),
                    logout: "",
                  });
                  window.scrollTo(0, 0);
                }}
              >
                <UserRound />
                {s.role}
                <small>{s.skills[0]}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
