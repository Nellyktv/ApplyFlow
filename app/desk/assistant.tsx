import { promptFor } from "../model";
import { letterTask } from "./tasks";
import { type DeskState } from "./state";
import { JobPicker, EmptyJobs } from "./parts";
import { Send, Sparkles } from "lucide-react";

export function Assistant({ desk }: { desk: DeskState }) {
  const {
    w,
    setModal,
    input,
    setInput,
    answer,
    busy,
    setPromptFromJob,
    setPrompt,
    job,
    haveAI,
    navigate,
    show,
    example,
    assistant,
  } = desk;
  if (!job) return <EmptyJobs desk={desk} />;
  return (
    <div className="panel">
      <h3>
        <Sparkles /> Карьерный ассистент
      </h3>
      <p>
        {haveAI
          ? "Вопросы отправляются вместе с резюме и вакансией выбранной модели. Поиск по подборке работает локально."
          : "Локальный режим. Поиск учитывает удалёнку, сумму «от» и точную фразу в кавычках. Сравнение без пересчёта валют."}
      </p>
      <JobPicker desk={desk} />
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
  );
}
