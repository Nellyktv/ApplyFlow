"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Check,
  ChevronLeft,
  Menu,
  Copy,
  Download,
  FileText,
  Gift,
  MessagesSquare,
  BriefcaseBusiness,
  Send,
  LogOut,
  Plus,
  Sparkles,
  Upload,
  X,
  Search,
} from "lucide-react";
import { Logo, tabs } from "./nav";
import {
  steps,
  readProfile,
  jobSchema,
  Job,
  Workspace,
  matches,
  drafts,
  sources,
  summarize,
  promptFor,
} from "./model";
import { Access, ask, download, providers, telegram, readCV } from "./services";

type Initial = {
  name: string;
  logout: string;
  workspace: Workspace;
  version: number;
};
type Modal =
  "menu" | "add" | "job" | "prompt" | "delete" | "notify" | "exit" | "";
const careerTask =
  "Разбери резюме. Выдели подтверждённые компетенции и до трёх подходящих профессий. Объясни выбор, предложи поисковые запросы и конкретные улучшения резюме.";
const letterTask =
  "Подготовь короткое сопроводительное письмо на русском от первого лица с одним примером работы. Ответь на вопросы вакансии, если хватает фактов. Верни только письмо.";
const cvTask =
  "Адаптируй резюме под объявление, вынеси релевантные факты в начало. Верни только резюме.";
function newJob(): Job {
  return {
    id: "",
    company: "",
    title: "",
    text: "",
    url: "",
    pay: "",
    format: "",
    step: 0,
    skills: [],
    cv: "",
    letter: "",
    note: "",
  };
}
function fileButton(label: string, accept: string, fn: (f: File) => void) {
  return (
    <label className="secondary file">
      <Upload />
      {label}
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) fn(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}
export function Desk({
  initial,
  first,
  exit,
}: {
  initial: Initial;
  first: number;
  exit: () => void;
}) {
  const demo = !initial.logout;
  const [w, setW] = useState(initial.workspace),
    [saved, setSaved] = useState(initial.workspace),
    version = useRef(initial.version);
  const [tab, setTab] = useState(first),
    [modal, setModal] = useState<Modal>(""),
    [id, setId] = useState(w.jobs[0]?.id || "");
  const [query, setQuery] = useState(""),
    [remote, setRemote] = useState(false),
    [min, setMin] = useState(0);
  const [input, setInput] = useState(""),
    [answer, setAnswer] = useState(""),
    [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(""),
    [entry, setEntry] = useState(newJob()),
    [skillText, setSkills] = useState("");
  const [access, setAccess] = useState<Access>({
    key: "",
    provider: 0,
    model: providers[0].model,
    token: "",
    chat: "",
  });
  const [analysis, setAnalysis] = useState("");
  const [promptFromJob, setPromptFromJob] = useState(false);
  const [prompt, setPrompt] = useState(""),
    [editing, setEditing] = useState(false);
  const changed = !demo && w !== saved;
  const job = w.jobs.find((j) => j.id === id) ?? w.jobs[0];
  const fit = job && matches(w.facts, job);
  const stats = summarize(w.jobs);
  const haveAI = Boolean(
    w.mode !== "manual" && !demo && access.key.trim() && access.model.trim(),
  );
  const detected = readProfile(w.facts);
  const canWrite = !!w.facts.trim();
  const canSave = w.facts.trim() && w.role.trim();
  function patch(data: Partial<Workspace>) {
    setW((prev) => ({ ...prev, ...data }));
  }
  function update(data: Partial<Job>, target = job.id) {
    setW((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === target ? { ...j, ...data } : j)),
    }));
  }
  function navigate(i: number) {
    setTab(i);
    setModal("");
    window.scrollTo(0, 0);
  }
  function show(j: Job) {
    if (j.id !== job?.id) setAnswer("");
    setId(j.id);
    setModal("job");
  }
  function notify(s: string) {
    setToast(s);
  }
  function leave() {
    if (changed) setModal("exit");
    else exit();
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModal("");
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (changed) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", warn);
    };
  }, [changed]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5500);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (modal) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [modal]);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      notify(
        e instanceof TypeError
          ? "Нет соединения с сервисом. Проверьте доступ из браузера."
          : e instanceof Error
            ? e.message
            : "Не удалось выполнить действие.",
      );
    } finally {
      setBusy(false);
    }
  }
  function save() {
    if (demo || (version.current && !changed)) return;
    if (!canSave) {
      navigate(3);
      return notify("Укажите профессию и опыт для регистрации профиля.");
    }
    void run(async () => {
      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-ApplyFlow": "save" },
        body: JSON.stringify({ version: version.current, workspace: w }),
      });
      if (!res.ok)
        throw Error(
          res.status === 409
            ? "Профиль изменён в другой вкладке. Сохраните копию и обновите страницу."
            : res.status === 413
              ? "Кабинет занимает больше 950 КБ. Удалите старые записи."
              : res.status === 401
                ? "Войдите заново."
                : "Проверьте объём полей и повторите сохранение.",
        );
      version.current = ((await res.json()) as { version: number }).version;
      setSaved(w);
      notify("Профиль сохранён");
    });
  }
  function add(j?: Job) {
    setEditing(!!j);
    setEntry(j || newJob());
    setSkills(j?.skills.join(", ") || "");
    setModal("add");
  }
  function commit() {
    const parsed = jobSchema.safeParse({
      ...entry,
      id: entry.id || crypto.randomUUID(),
      skills: [
        ...new Set(
          skillText
            .split(/[,;\n]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ],
    });
    if (!parsed.success)
      return notify(
        "Укажите название и компанию, до 25 навыков и корректную HTTPS-ссылку или оставьте ссылку пустой.",
      );
    const j = parsed.data;
    if (
      w.jobs.some(
        (x) =>
          x.id !== j.id &&
          ((j.url && x.url === j.url) ||
            (j.company.toLowerCase() === x.company.toLowerCase() &&
              j.title.toLowerCase() === x.title.toLowerCase())),
      )
    )
      return notify("Эта вакансия уже есть в кабинете.");
    if (editing) update(j, j.id);
    else {
      if (w.jobs.length >= 200) return notify("В профиле уже 200 вакансий.");
      if (w.mode === "auto" && canWrite)
        Object.assign(j, drafts(w.facts, j), { step: 1 });
      patch({ jobs: [j, ...w.jobs] });
    }
    show(j);
  }
  function copy(text: string) {
    void run(async () => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        throw Error(
          "Браузер не разрешил копирование. Выделите текст и скопируйте вручную.",
        );
      }
      notify("Скопировано");
    });
  }
  function move(j: Job, step: number) {
    update({ step }, j.id);
    notify(
      demo && step === 2
        ? "Демо · Отклик отмечен. Уведомление Telegram смоделировано."
        : "Новый статус · " + steps[step],
    );
  }
  function generate(field: "cv" | "letter", useAI = false) {
    if (!canWrite) {
      navigate(3);
      return notify("Сначала добавьте резюме.");
    }
    const j = job;
    if (busy) return;
    if (j[field] && !confirm("Заменить текущий текст новым черновиком?"))
      return;
    if (useAI && haveAI) {
      void run(async () => {
        const result = await ask(
          w,
          j,
          field === "letter" ? letterTask : cvTask,
          access,
        );
        if (result.length > (field === "cv" ? 40000 : 16000))
          throw Error("Ответ слишком длинный. Уточните запрос в ассистенте.");
        setW((prev) => ({
          ...prev,
          jobs: prev.jobs.map((current) =>
            current.id === j.id
              ? { ...current, [field]: result, step: Math.max(1, current.step) }
              : current,
          ),
        }));
        notify("Ответ модели добавлен. Проверьте факты.");
      });
    } else
      update(
        { [field]: drafts(w.facts, j)[field], step: Math.max(1, j.step) },
        j.id,
      );
  }
  const scores = useMemo(
    () => new Map(w.jobs.map((j) => [j.id, matches(w.facts, j).score])),
    [w.jobs, w.facts],
  );
  const score = (j: Job) => scores.get(j.id) ?? null;
  const sorted = [...w.jobs].sort(
    (a, b) => (score(b) ?? -1) - (score(a) ?? -1),
  );
  const filtered = sorted.filter(
    (j) =>
      [j.company, j.title, ...j.skills, j.text]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()) &&
      (!remote || /удал|remote/i.test(j.format)) &&
      (!min || Number(j.pay.replace(/\s/g, "").match(/\d+/)?.[0] || 0) >= min),
  );
  const pick = (
    <label>
      Вакансия
      <select
        value={job?.id || ""}
        onChange={(e) => {
          setId(e.target.value);
          setAnswer("");
        }}
      >
        {w.jobs.map((j) => (
          <option key={j.id} value={j.id}>
            {j.title} · {j.company}
          </option>
        ))}
      </select>
    </label>
  );
  const tags = job && (
    <div className="tags">
      {fit.found.map((s) => (
        <span key={s}>
          <Check size={14} />
          {s}
        </span>
      ))}
      {fit.missing.map((s) => (
        <span key={s} className="missing">
          {s}
        </span>
      ))}
    </div>
  );
  const row = (j: Job) => (
    <button className="card" key={j.id} onClick={() => show(j)}>
      <i className={"company tone" + (j.company.length % 4)}>{j.company[0]}</i>
      <span>
        <b>{j.title}</b>
        <small>
          {[j.company, j.format, j.pay].filter(Boolean).join(" · ")}
        </small>
      </span>
      <small className="status">{steps[j.step]}</small>
      {score(j) !== null && <em>{score(j)}%</em>}
    </button>
  );
  const metrics = (
    <div className="stats">
      {(
        [
          ["Вакансии", w.jobs.length, BriefcaseBusiness],
          ["Отклики", stats.sent, Send],
          ["Интервью", stats.interviews, MessagesSquare],
          ["Офферы", stats.offers, Gift],
        ] as const
      ).map(([name, value, Icon], i) => (
        <button
          className={"stat tone" + i}
          key={name}
          onClick={() => navigate(i ? 2 : 1)}
        >
          <span>
            <i>
              <Icon />
            </i>
            {name}
          </span>
          <b>{value}</b>
        </button>
      ))}
    </div>
  );
  const empty = (
    <div className="panel">
      <h3>Начните с вакансии</h3>
      <p>Добавьте описание вручную или импортируйте JSON из расширения.</p>
      <button className="primary" onClick={() => add()}>
        <Plus />
        Добавить вакансию
      </button>
    </div>
  );
  const example =
    w.mode === "manual"
      ? "Найди удалённые вакансии от 2000 $"
      : "Найди удалённые вакансии от 2000 $ и подготовь отклики";
  function assistant(text: string) {
    if (!text.trim()) return;
    setInput(text);
    const lower = text.toLowerCase();
    if (/найди|покажи|подбери/.test(lower)) {
      const salary = Number(
        lower
          .replace(/(\d)\s+(?=\d)/g, "$1")
          .match(/(?:от\s*[$₽]?|[$])(\d+)/)?.[1] || 0,
      );
      const isRemote = /удал|remote/.test(lower);
      const key = lower.match(/«([^»]+)»|"([^"]+)"/);
      const term = key?.[1] || key?.[2] || "";
      const list = sorted.filter(
        (j) =>
          j.step === 0 &&
          (!isRemote || /удал|remote/i.test(j.format)) &&
          (!salary ||
            Number(j.pay.replace(/\s/g, "").match(/\d+/)?.[0] || 0) >=
              salary) &&
          (!term ||
            [j.title, j.company, ...j.skills, j.text]
              .join(" ")
              .toLowerCase()
              .includes(term)),
      );
      const write =
        w.mode !== "manual" && canWrite && /подготов|напиш/.test(lower);
      if (write && list.length)
        patch({
          jobs: w.jobs.map((j) =>
            list.includes(j) && !j.letter && !j.cv
              ? { ...j, ...drafts(w.facts, j), step: 1 }
              : j,
          ),
        });
      if (list.length) setId(list[0].id);
      setAnswer(
        "Поиск в подборке · " +
          w.role +
          (term ? " · " + term : "") +
          (isRemote ? " · удалённо" : "") +
          (salary ? " · от " + salary : "") +
          "\nНайдено вакансий: " +
          list.length +
          ". " +
          (write && list.length
            ? "Новые черновики на доске. Перед отправкой проверьте каждый текст."
            : "") +
          "\n" +
          list.map((j) => j.title + " · " + j.company).join("\n"),
      );
      return;
    }
    if (!job)
      return setAnswer("Добавьте вакансию, чтобы разобрать требования.");
    if (haveAI) {
      void run(async () => {
        setAnswer(await ask(w, job, text, access));
      });
      return;
    }
    if (/интервью|собеседован/.test(lower))
      setAnswer(
        "Репетиция интервью · " +
          job.company +
          "\n\nКакой ваш проект ближе всего к задаче «" +
          (job.text || job.title).slice(0, 220) +
          "»?\n\n" +
          job.skills
            .slice(0, 3)
            .map(
              (s) =>
                "Как вы применяли навык «" +
                s +
                "»? Приведите пример и результат.",
            )
            .join("\n\n") +
          "\n\nСтруктура ответа — ситуация, ваша задача, действия и измеримый итог.",
      );
    else if (/письм|отклик/.test(lower)) {
      if (canWrite) {
        if (w.mode !== "manual") generate("letter");
        show(job);
      } else setAnswer("Сначала заполните резюме.");
    } else if (/резюме|навык|совпаден/.test(lower))
      setAnswer(
        "Совпадения · " +
          (fit.found.join(", ") || "нет") +
          "\nДобавьте примеры для навыков, которыми владеете: " +
          (fit.missing.join(", ") || "все указаны") +
          ".\n" +
          (/\d/.test(w.facts)
            ? "Уточните вашу личную роль в получении результата."
            : "Укажите масштаб проекта или измеримый результат."),
      );
    else
      setAnswer(
        "В локальном режиме я умею искать в подборке, готовить письма, сверять навыки и задавать вопросы для интервью. Для произвольного запроса используйте свой AI-чат или подключите модель в кабинете.",
      );
  }
  return (
    <div className="desk">
      <aside inert={!!modal}>
        <Logo />
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            onClick={() => navigate(i)}
            className={i === tab ? "active" : ""}
          >
            <Icon />
            {name}
          </button>
        ))}
        <button onClick={leave}>
          <ChevronLeft />
          На главную
        </button>
      </aside>
      <main inert={!!modal}>
        <div className="screenhead">
          <button
            className="deskMenu"
            aria-haspopup="dialog"
            aria-label="Разделы кабинета"
            onClick={() => setModal("menu")}
          >
            <Menu />
          </button>
          <strong>{tabs[tab][0]}</strong>
          <span />
          {demo ? (
            <button className="ai" onClick={exit}>
              Закрыть демо
            </button>
          ) : (
            <>
              <button
                className={
                  changed || !version.current ? "primary" : "secondary"
                }
                disabled={busy || (!!version.current && !changed)}
                onClick={save}
              >
                {!version.current
                  ? "Создать профиль"
                  : changed
                    ? "Сохранить"
                    : "Сохранено"}
              </button>
              <a title="Выйти из аккаунта" href={initial.logout} target="_top">
                <LogOut />
              </a>
            </>
          )}
        </div>
        <div className="space">
          <small className="context">
            {demo
              ? "Демо · Без отправки и расходов на AI"
              : initial.name +
                " · " +
                (changed ? "Изменения не сохранены" : "Личный кабинет")}
            {w.role ? " · " + w.role : ""}
          </small>
          {tab === 0 && (
            <>
              {metrics}
              <div className="highlight">
                <div>
                  <h2>{w.role || "Ваш поиск"}</h2>
                  <p>
                    {demo
                      ? "Откройте вакансию, проверьте навыки и подготовьте первое письмо."
                      : "Проверьте требования и отредактируйте письмо перед отправкой."}
                  </p>
                </div>
                <button className="primary" onClick={() => navigate(4)}>
                  <Sparkles />
                  AI-ассистент
                </button>
              </div>
              <div className="between">
                <h3>Подходящие вакансии</h3>
                <button onClick={() => navigate(1)}>Все вакансии</button>
              </div>
              {sorted
                .filter((j) => j.step === 0)
                .slice(0, 5)
                .map(row)}
              {!sorted.some((j) => !j.step) && empty}
            </>
          )}
          {tab === 1 && (
            <>
              <div className="line">
                <button className="primary" onClick={() => add()}>
                  <Plus />
                  Добавить
                </button>
                {fileButton(
                  "Из расширения",
                  ".json",
                  (f) =>
                    void run(async () => {
                      if (f.size > 150000) throw Error("Слишком большой файл.");
                      const imported = await f
                        .text()
                        .then(JSON.parse)
                        .catch(() => null);
                      const { title, company, text, url, skills } =
                        imported ?? {};
                      if (
                        ![title, company, text, url].every(
                          (v) => typeof v === "string",
                        ) ||
                        !Array.isArray(skills) ||
                        !skills.every((s: unknown) => typeof s === "string")
                      )
                        throw Error("Выберите JSON вакансии из расширения.");
                      setEditing(false);
                      setEntry({ ...newJob(), title, company, text, url });
                      setSkills(skills.join(", "));
                      setModal("add");
                    }),
                )}
                {!demo &&
                  sources.map((s) => (
                    <a
                      className="secondary"
                      key={s.name}
                      target="_blank"
                      rel="noreferrer"
                      href={s.search(query || w.role)}
                    >
                      <Search />
                      {s.name}
                    </a>
                  ))}
              </div>
              <div className="filters">
                <input
                  aria-label="Поиск по вакансиям"
                  placeholder="Должность, навык или компания"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <input
                  aria-label="Минимальная зарплата"
                  type="number"
                  min={0}
                  placeholder="Зарплата от"
                  value={min || ""}
                  onChange={(e) => setMin(Number(e.target.value))}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={remote}
                    onChange={(e) => setRemote(e.target.checked)}
                  />{" "}
                  Удалённо
                </label>
              </div>
              <small>
                Фильтр по нижней границе зарплаты без пересчёта валют. Список
                отсортирован по совпадению навыков.
              </small>
              {filtered.map(row)}
              {!w.jobs.length
                ? empty
                : !filtered.length && (
                    <button
                      className="secondary"
                      onClick={() => {
                        setRemote(false);
                        setQuery("");
                        setMin(0);
                      }}
                    >
                      Сбросить фильтры
                    </button>
                  )}
            </>
          )}
          {tab === 2 && (
            <>
              <div className="between">
                <h3>Доска откликов</h3>
                <button onClick={() => add()}>
                  <Plus />
                  Вакансия
                </button>
              </div>
              <p>Перетащите карточку или откройте её и выберите статус.</p>
              <div className="board">
                {steps.map((s, i) => (
                  <div
                    key={s}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const j = w.jobs.find(
                        (x) => x.id === e.dataTransfer.getData("text/plain"),
                      );
                      if (j) move(j, i);
                    }}
                  >
                    <h4>
                      {s} · {w.jobs.filter((j) => j.step === i).length}
                    </h4>
                    {w.jobs
                      .filter((j) => j.step === i)
                      .map((j) => (
                        <button
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", j.id)
                          }
                          className="card"
                          key={j.id}
                          onClick={() => show(j)}
                        >
                          <b>{j.title}</b>
                          <small>{j.company}</small>
                          {score(j) !== null && <em>{score(j)}%</em>}
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            </>
          )}
          {tab === 3 && (
            <>
              <div className="panel">
                <h3>
                  {!demo && !version.current
                    ? "Регистрация профиля"
                    : "Профиль кандидата"}
                </h3>
                <p>
                  {demo
                    ? "Попробуйте изменить опыт и сравните процент совпадения."
                    : "При сохранении текст резюме и вакансии связываются с вашим аккаунтом ChatGPT. Сам файл остаётся на устройстве."}
                </p>
                <label>
                  Целевая профессия
                  <input
                    placeholder="Например, инженер-технолог"
                    maxLength={160}
                    value={w.role}
                    onChange={(e) => patch({ role: e.target.value })}
                  />
                </label>
                <label>
                  Резюме и факты об опыте
                  <textarea
                    rows={8}
                    maxLength={32000}
                    value={w.facts}
                    onChange={(e) => {
                      patch({ facts: e.target.value });
                      setAnalysis("");
                    }}
                    placeholder="Что вы делали, какие инструменты использовали и чего достигли?"
                  />
                </label>
                <div className="line">
                  {fileButton(
                    "PDF, TXT или MD",
                    ".pdf,.txt,.md",
                    (f) =>
                      void run(async () => {
                        const facts = await readCV(f);
                        patch({
                          facts,
                          ...(!w.role && readProfile(facts).title
                            ? { role: readProfile(facts).title! }
                            : {}),
                        });
                        setAnalysis("");
                        notify("Проверьте распознанный текст.");
                      }),
                  )}
                  {!demo && (
                    <button
                      className="primary"
                      disabled={busy || (!!version.current && !changed)}
                      onClick={save}
                    >
                      {version.current
                        ? changed
                          ? "Сохранить"
                          : "Сохранено"
                        : "Создать профиль"}
                    </button>
                  )}
                  {canSave && (
                    <button
                      className="secondary"
                      onClick={() =>
                        download("profile.json", {
                          role: w.role,
                          facts: w.facts,
                        })
                      }
                    >
                      <Download />
                      Для Chrome
                    </button>
                  )}
                </div>
              </div>
              {canWrite && (
                <div className="panel">
                  <h3>Направления поиска</h3>
                  {detected.skills && (
                    <p>Навыки из резюме · {detected.skills}</p>
                  )}
                  {detected.title && detected.title !== w.role && (
                    <button
                      className="ai"
                      onClick={() => patch({ role: detected.title })}
                    >
                      Выбрать «{detected.title}»
                    </button>
                  )}
                  <p>
                    Для подбора профессий по опыту скопируйте запрос в свой чат
                    или используйте собственную модель. Удалите контакты из
                    текста перед передачей.
                  </p>
                  <div className="line">
                    <button
                      className="secondary"
                      onClick={() => {
                        setPromptFromJob(false);
                        setPrompt(promptFor(w, newJob(), careerTask));
                        setModal("prompt");
                      }}
                    >
                      Промпт для разбора
                    </button>
                    {haveAI && (
                      <button
                        disabled={busy}
                        className="ai"
                        onClick={() =>
                          void run(async () =>
                            setAnalysis(
                              await ask(w, newJob(), careerTask, access),
                            ),
                          )
                        }
                      >
                        <Sparkles />
                        Подобрать направления
                      </button>
                    )}
                  </div>
                  {analysis && <div className="reply">{analysis}</div>}
                </div>
              )}
              {job && (
                <div className="panel">
                  <h3>Разбор резюме</h3>
                  {pick}
                  {tags}
                  <p>
                    {fit.score === null
                      ? "Добавьте навыки в карточке вакансии."
                      : "Найдено " +
                        fit.found.length +
                        " из " +
                        job.skills.length +
                        " навыков. Серым выделены формулировки, которых нет в резюме."}{" "}
                    {/\d/.test(w.facts)
                      ? "Покажите, как ваши действия повлияли на результат."
                      : "Добавьте измеримый результат проекта."}
                  </p>
                  <button className="ai" onClick={() => show(job)}>
                    Адаптировать под вакансию
                  </button>
                </div>
              )}
            </>
          )}
          {tab === 4 &&
            (job ? (
              <div className="panel">
                <h3>
                  <Sparkles /> Карьерный ассистент
                </h3>
                <p>
                  {haveAI
                    ? "Вопросы отправляются вместе с резюме и вакансией выбранной модели. Поиск по подборке работает локально."
                    : "Локальный режим. Поиск учитывает удалёнку, сумму «от» и точную фразу в кавычках. Сравнение без пересчёта валют."}
                </p>
                {pick}
                <div className="line">
                  {[
                    example,
                    "Проверь резюме",
                    "Подготовь к интервью",
                    "Напиши письмо",
                  ].map((t) => (
                    <button
                      className="ai"
                      key={t}
                      disabled={busy}
                      onClick={() => assistant(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                {answer && <div className="reply">{answer}</div>}
                <form
                  className="line"
                  onSubmit={(e) => {
                    e.preventDefault();
                    assistant(input);
                  }}
                >
                  <input
                    placeholder="Задайте вопрос…"
                    aria-label="Ваш запрос"
                    maxLength={3000}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button className="primary" disabled={busy || !input.trim()}>
                    <Send />
                    Спросить
                  </button>
                </form>
                <div className="line">
                  <button onClick={() => show(job)}>Открыть вакансию</button>
                  <button onClick={() => navigate(2)}>К доске</button>
                  <button
                    onClick={() => {
                      setPromptFromJob(true);
                      setPrompt(promptFor(w, job, input || letterTask));
                      setModal("prompt");
                    }}
                  >
                    Для своего AI-чата
                  </button>
                </div>
              </div>
            ) : (
              empty
            ))}
          {tab === 5 && (
            <>
              {metrics}
              <div className="panel">
                <h3>Воронка откликов</h3>
                <p>
                  Доля откликов на стадиях интервью и оффера —{" "}
                  {stats.conversion}%. Расчёт по текущим статусам, без истории
                  переходов.
                </p>
                {steps.map((s, i) => {
                  const count = w.jobs.filter((j) => j.step === i).length;
                  return (
                    <div key={s} className="bar">
                      {s}
                      <progress value={count} max={w.jobs.length || 1} />
                      <b>{count}</b>
                    </div>
                  );
                })}
              </div>
              <div className="panel">
                <h3>Разбор отказов</h3>
                <p>
                  Запишите обратную связь в карточке, чтобы увидеть
                  повторяющиеся причины. Если ответа нет, причину определить
                  нельзя.
                </p>
                {w.jobs
                  .filter((j) => j.step === 5)
                  .map((j) => (
                    <button key={j.id} className="card" onClick={() => show(j)}>
                      {j.company} · {j.note || "Добавить причину"}
                    </button>
                  ))}
                {[
                  ...new Set(
                    w.jobs
                      .filter((j) => j.step === 5 && j.note.trim())
                      .map((j) => j.note.trim().toLowerCase()),
                  ),
                ].map((n) => (
                  <small key={n}>
                    {n} —{" "}
                    {
                      w.jobs.filter(
                        (j) =>
                          j.step === 5 && j.note.trim().toLowerCase() === n,
                      ).length
                    }
                  </small>
                ))}
              </div>
            </>
          )}
          {tab === 6 && (
            <>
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
                    <option value="auto">
                      Автоматически · локальные черновики
                    </option>
                  </select>
                </label>
                <p>
                  Авторежим готовит письмо и версию резюме при добавлении
                  вакансии. Реальная отправка работодателю всегда остаётся за
                  вами.
                </p>
              </div>
              <div className="panel">
                <h3>Chrome</h3>
                <p>
                  В разделе «Резюме» скачайте профиль, импортируйте его в
                  расширение и укажите свой ключ. Для переноса вакансий нажмите
                  «Сохранить для ApplyFlow» на площадке и загрузите JSON в
                  «Вакансии».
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
                    Демо не подключается к внешним сервисам. Ключи и отправка
                    статусов доступны после входа в личный кабинет.
                  </p>
                </div>
              ) : (
                <>
                  <div className="panel">
                    <h3>Свой ключ модели</h3>
                    <p>
                      Ключи и настройки подключений действуют до выхода из
                      кабинета или перезагрузки. Генерация отправляет текст
                      резюме и вакансии напрямую провайдеру и может расходовать
                      ваш баланс.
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
                        onChange={(e) =>
                          setAccess({ ...access, key: e.target.value })
                        }
                      />
                    </label>
                    <button onClick={() => setAccess({ ...access, key: "" })}>
                      Очистить ключ
                    </button>
                  </div>
                  <div className="panel">
                    <h3>Telegram</h3>
                    <p>
                      Создайте своего бота через @BotFather и начните с ним чат.
                      В карточке вакансии можно отправить выбранный статус в
                      указанный чат.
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
                        onChange={(e) =>
                          setAccess({ ...access, chat: e.target.value })
                        }
                      />
                    </label>
                    <button
                      onClick={() =>
                        setAccess({ ...access, token: "", chat: "" })
                      }
                    >
                      Отключить Telegram
                    </button>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => download("applyflow.json", w)}
                  >
                    <Download />
                    Скачать данные кабинета
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </main>
      {modal && (
        <div className="overlay" onClick={() => setModal("")}>
          <div
            className="modal panel"
            key={modal}
            role="dialog"
            aria-modal="true"
            aria-label="Действия в кабинете"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              autoFocus
              aria-label="Закрыть"
              onClick={() => setModal("")}
            >
              <X />
            </button>
            {modal === "menu" && (
              <>
                <h3>Разделы кабинета</h3>
                <nav className="deskLinks">
                  {tabs.map(([name, Icon], i) => (
                    <button
                      key={name}
                      aria-current={tab === i ? "page" : undefined}
                      onClick={() => navigate(i)}
                    >
                      <Icon />
                      {name}
                    </button>
                  ))}
                  <button onClick={leave}>
                    <ChevronLeft />
                    На главную
                  </button>
                </nav>
              </>
            )}
            {modal === "add" && (
              <>
                <h3>{editing ? "Редактировать вакансию" : "Новая вакансия"}</h3>
                {(
                  [
                    ["title", "Должность *", 160],
                    ["company", "Компания *", 140],
                    ["url", "Ссылка на вакансию (https)", 2048],
                    ["pay", "Зарплата", 80],
                    ["format", "Формат работы", 100],
                  ] as const
                ).map(([field, label, max]) => (
                  <label key={field}>
                    {label}
                    <input
                      maxLength={max}
                      value={entry[field]}
                      onChange={(e) =>
                        setEntry({ ...entry, [field]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Навыки через запятую
                  <input
                    value={skillText}
                    placeholder="Excel, SQL"
                    onChange={(e) => setSkills(e.target.value)}
                  />
                </label>
                <label>
                  Описание
                  <textarea
                    rows={4}
                    maxLength={24000}
                    value={entry.text}
                    onChange={(e) =>
                      setEntry({ ...entry, text: e.target.value })
                    }
                  />
                </label>
                <button disabled={busy} className="primary" onClick={commit}>
                  {editing ? "Применить" : "Добавить вакансию"}
                </button>
              </>
            )}
            {modal === "job" && job && (
              <>
                <div>
                  <h3>{job.title}</h3>
                  <p>
                    {[job.company, job.pay, job.format]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="line">
                  <button className="ai" onClick={() => add(job)}>
                    Изменить
                  </button>
                  {job.url && (
                    <a href={job.url} rel="noreferrer" target="_blank">
                      Перейти на площадку
                    </a>
                  )}
                </div>
                <p>{job.text}</p>
                <div>
                  <b>
                    {fit.score === null
                      ? "Навыки не указаны"
                      : fit.score +
                        "% совпадения · " +
                        fit.found.length +
                        " из " +
                        job.skills.length}
                  </b>
                  {tags}
                  <small>Зелёным отмечены точные совпадения в резюме.</small>
                </div>
                <label>
                  Текущий статус
                  <select
                    value={job.step}
                    onChange={(e) => move(job, Number(e.target.value))}
                  >
                    {steps.map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                {!canWrite && (
                  <button className="ai" onClick={() => navigate(3)}>
                    Заполнить резюме
                  </button>
                )}
                {(["letter", "cv"] as const).map((field) => (
                  <div key={field} className="editor">
                    <label>
                      {field === "letter"
                        ? "Сопроводительное письмо"
                        : "Адаптированное резюме"}
                      <textarea
                        rows={job[field] ? 7 : 2}
                        maxLength={field === "letter" ? 16000 : 40000}
                        placeholder="Вставьте ответ из AI-чата или подготовьте черновик"
                        readOnly={busy}
                        value={job[field]}
                        onChange={(e) =>
                          update({
                            [field]: e.target.value,
                            step: Math.max(job.step, 1),
                          })
                        }
                      />
                    </label>
                    <div className="line">
                      {w.mode !== "manual" && (
                        <button className="ai" onClick={() => generate(field)}>
                          <FileText />
                          Локальный черновик
                        </button>
                      )}
                      {haveAI && w.mode !== "manual" && (
                        <button
                          className="ai"
                          disabled={busy}
                          onClick={() => generate(field, true)}
                        >
                          <Sparkles />
                          {providers[access.provider].name}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setPromptFromJob(true);
                          setPrompt(
                            promptFor(
                              w,
                              job,
                              field === "letter" ? letterTask : cvTask,
                            ),
                          );
                          setModal("prompt");
                        }}
                      >
                        Промпт
                      </button>
                      {job[field] && (
                        <>
                          <button
                            aria-label={"Копировать " + field}
                            onClick={() => copy(job[field])}
                          >
                            <Copy />
                          </button>
                          <button
                            aria-label={"Скачать " + field}
                            onClick={() => download(field + ".txt", job[field])}
                          >
                            <Download />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                <label>
                  Заметки или причина отказа
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={job.note}
                    onChange={(e) => update({ note: e.target.value })}
                  />
                </label>
                <div className="line">
                  {job.step < 2 && (
                    <button
                      className="primary"
                      onClick={() => {
                        move(job, 2);
                        navigate(2);
                      }}
                    >
                      {demo ? "Откликнуться в демо" : "Отметить отправленным"}
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() => {
                      navigate(4);
                      setAnswer("");
                      if (!haveAI) assistant("Подготовь к интервью");
                      else setInput("Подготовь к интервью");
                    }}
                  >
                    Интервью
                  </button>
                  {(demo || access.token) && (
                    <button className="ai" onClick={() => setModal("notify")}>
                      <Send />
                      Telegram
                    </button>
                  )}
                  <button className="danger" onClick={() => setModal("delete")}>
                    Удалить
                  </button>
                </div>
                <small>
                  {demo
                    ? "Это демонстрация. Работодатель ничего не получит."
                    : "Отправьте отклик на площадке самостоятельно. Для сохранения изменений нажмите «Сохранить» в кабинете."}
                </small>
              </>
            )}
            {modal === "notify" && job && (
              <>
                <h3>{demo ? "Пример уведомления" : "Отправить в Telegram?"}</h3>
                <p>
                  ApplyFlow · {job.title} · {job.company} · {steps[job.step]}
                </p>
                {!demo && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await telegram(
                          access,
                          [
                            "ApplyFlow",
                            job.title,
                            job.company,
                            steps[job.step],
                          ].join(" · "),
                        );
                        setModal("job");
                        notify("Отправлено в Telegram");
                      })
                    }
                  >
                    Отправить в чат {access.chat}
                  </button>
                )}
                <button onClick={() => setModal("job")}>К вакансии</button>
              </>
            )}
            {modal === "prompt" && (
              <>
                <h3>Запрос для AI-чата</h3>
                <p>
                  Проверьте текст, уберите личные данные и скопируйте запрос в
                  свой чат.
                </p>
                <textarea
                  aria-label="Промпт"
                  rows={12}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
                <button className="primary" onClick={() => copy(prompt)}>
                  Скопировать запрос
                </button>
                <button onClick={() => setModal(promptFromJob ? "job" : "")}>
                  {promptFromJob ? "К вакансии" : "К резюме"}
                </button>
              </>
            )}
            {modal === "delete" && job && (
              <>
                <h3>Удалить вакансию?</h3>
                <p>
                  Черновики и заметки для {job.company} будут удалены вместе с
                  карточкой.
                </p>
                <button
                  className="danger"
                  onClick={() => {
                    patch({ jobs: w.jobs.filter((j) => j.id !== job.id) });
                    setModal("");
                  }}
                >
                  Удалить карточку
                </button>
                <button onClick={() => setModal("job")}>Отмена</button>
              </>
            )}
            {modal === "exit" && (
              <>
                <h3>Есть несохранённые изменения</h3>
                <button className="primary" onClick={() => setModal("")}>
                  Остаться
                </button>
                <button onClick={exit}>Выйти без сохранения</button>
              </>
            )}
          </div>
        </div>
      )}
      {(toast || busy) && (
        <div className="toast" role="status">
          {busy ? "Обработка…" : toast}
        </div>
      )}
    </div>
  );
}
