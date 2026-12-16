import { JobModal } from "./job-card";
import { steps } from "../model";
import { telegram } from "../services";
import { type DeskState } from "./state";
import { ChevronLeft, X } from "lucide-react";
import { tabs } from "../nav";

function MenuModal({ desk }: { desk: DeskState }) {
  const { tab, navigate, leave } = desk;
  return (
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
  );
}

function EditJobModal({ desk }: { desk: DeskState }) {
  const { busy, entry, setEntry, skillText, setSkills, editing, commit } = desk;
  return (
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
            onChange={(e) => setEntry({ ...entry, [field]: e.target.value })}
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
          onChange={(e) => setEntry({ ...entry, text: e.target.value })}
        />
      </label>
      <button disabled={busy} className="primary" onClick={commit}>
        {editing ? "Применить" : "Добавить вакансию"}
      </button>
    </>
  );
}

function NotifyModal({ desk }: { desk: DeskState }) {
  const { demo, setModal, busy, access, job, notify, run } = desk;
  return (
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
                ["ApplyFlow", job.title, job.company, steps[job.step]].join(
                  " · ",
                ),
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
  );
}

function PromptModal({ desk }: { desk: DeskState }) {
  const { setModal, promptFromJob, prompt, setPrompt, copy } = desk;
  return (
    <>
      <h3>Запрос для AI-чата</h3>
      <p>
        Проверьте текст, уберите личные данные и скопируйте запрос в свой чат.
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
  );
}

function DeleteModal({ desk }: { desk: DeskState }) {
  const { w, setModal, job, patch } = desk;
  return (
    <>
      <h3>Удалить вакансию?</h3>
      <p>
        Черновики и заметки для {job.company} будут удалены вместе с карточкой.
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
  );
}

function ExitModal({ desk }: { desk: DeskState }) {
  const { setModal, exit } = desk;
  return (
    <>
      <h3>Есть несохранённые изменения</h3>
      <button className="primary" onClick={() => setModal("")}>
        Остаться
      </button>
      <button onClick={exit}>Выйти без сохранения</button>
    </>
  );
}

export function Modals({ desk }: { desk: DeskState }) {
  const { modal, setModal, job } = desk;
  if (!modal) return null;
  return (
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

        {modal === "menu" && <MenuModal desk={desk} />}
        {modal === "add" && <EditJobModal desk={desk} />}
        {modal === "job" && job && <JobModal desk={desk} />}
        {modal === "notify" && job && <NotifyModal desk={desk} />}
        {modal === "prompt" && <PromptModal desk={desk} />}
        {modal === "delete" && job && <DeleteModal desk={desk} />}
        {modal === "exit" && <ExitModal desk={desk} />}
      </div>
    </div>
  );
}
