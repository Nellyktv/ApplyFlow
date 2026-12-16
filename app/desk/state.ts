import { useState, useEffect, useMemo } from "react";
import {
  steps,
  readProfile,
  jobSchema,
  type Job,
  type Workspace,
  matches,
  drafts,
  summarize,
} from "../model";
import { type Access, ask, providers } from "../services";
import { letterTask, cvTask } from "./tasks";

export type Initial = {
  recoveryAvailable?: boolean;
  email?: string | null;
  pendingEmail?: string | null;
  name: string;
  logout: string;
  workspace: Workspace;
  version: number;
};
type Modal =
  "menu" | "add" | "job" | "prompt" | "delete" | "notify" | "exit" | "";
export function newJob(): Job {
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

/** Всё состояние кабинета и действия над ним. Вкладки только показывают данные. */
export function useDesk(initial: Initial, first: number, exit: () => void) {
  const demo = !initial.logout;
  const [w, setW] = useState(initial.workspace),
    [saved, setSaved] = useState(initial.workspace),
    [version, setVersion] = useState(initial.version);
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
    if (demo || (version && !changed)) return;
    if (!canSave) {
      navigate(3);
      return notify("Укажите профессию и опыт для регистрации профиля.");
    }
    void run(async () => {
      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-ApplyFlow": "save" },
        body: JSON.stringify({ version, workspace: w }),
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
      setVersion(((await res.json()) as { version: number }).version);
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
  return {
    recoveryAvailable: initial.recoveryAvailable,
    email: initial.email,
    pendingEmail: initial.pendingEmail,
    name: initial.name,
    logout: initial.logout,
    exit,
    demo,
    w,
    version,
    changed,
    tab,
    modal,
    setModal,
    setId,
    query,
    setQuery,
    remote,
    setRemote,
    min,
    setMin,
    input,
    setInput,
    answer,
    setAnswer,
    busy,
    toast,
    entry,
    setEntry,
    skillText,
    setSkills,
    access,
    setAccess,
    analysis,
    setAnalysis,
    promptFromJob,
    setPromptFromJob,
    prompt,
    setPrompt,
    editing,
    setEditing,
    job,
    fit,
    stats,
    haveAI,
    detected,
    canWrite,
    canSave,
    patch,
    update,
    navigate,
    show,
    notify,
    leave,
    run,
    save,
    add,
    commit,
    copy,
    move,
    generate,
    score,
    sorted,
    filtered,
    example,
    assistant,
  };
}

export type DeskState = ReturnType<typeof useDesk>;
