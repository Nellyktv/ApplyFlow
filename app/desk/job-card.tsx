import { steps, promptFor } from "../model";
import { download, providers } from "../services";
import { letterTask, cvTask } from "./tasks";
import { type DeskState } from "./state";
import { Evidence } from "./evidence";
import { SkillTags } from "./parts";
import { Copy, Download, FileText, Send, Sparkles } from "lucide-react";

export function JobModal({ desk }: { desk: DeskState }) {
  const {
    demo,
    w,
    setModal,
    setInput,
    setAnswer,
    busy,
    access,
    setPromptFromJob,
    setPrompt,
    job,
    fit,
    haveAI,
    canWrite,
    update,
    navigate,
    add,
    copy,
    move,
    generate,
    assistant,
  } = desk;
  return (
    <>
      <div>
        <h3>{job.title}</h3>
        <p>{[job.company, job.pay, job.format].filter(Boolean).join(" · ")}</p>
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
        <SkillTags desk={desk} />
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
                  promptFor(w, job, field === "letter" ? letterTask : cvTask),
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
      {canWrite && <Evidence facts={w.facts} job={job} />}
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
  );
}
