import { readProfile, promptFor } from "../model";
import { ask, download, readCV } from "../services";
import { careerTask } from "./tasks";
import { newJob, type DeskState } from "./state";
import { FileButton, JobPicker, SkillTags } from "./parts";
import { Download, Sparkles } from "lucide-react";

export function Profile({ desk }: { desk: DeskState }) {
  const {
    demo,
    w,
    version,
    changed,
    setModal,
    busy,
    access,
    analysis,
    setAnalysis,
    setPromptFromJob,
    setPrompt,
    job,
    fit,
    haveAI,
    detected,
    canWrite,
    canSave,
    patch,
    show,
    notify,
    run,
    save,
  } = desk;
  return (
    <>
      <div className="panel">
        <h3>
          {!demo && !version ? "Регистрация профиля" : "Профиль кандидата"}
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
          <FileButton
            label="PDF, TXT или MD"
            accept=".pdf,.txt,.md"
            onFile={(f) =>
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
              })
            }
          />
          {!demo && (
            <button
              className="primary"
              disabled={busy || (!!version && !changed)}
              onClick={save}
            >
              {version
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
          {detected.skills && <p>Навыки из резюме · {detected.skills}</p>}
          {detected.title && detected.title !== w.role && (
            <button
              className="ai"
              onClick={() => patch({ role: detected.title })}
            >
              Выбрать «{detected.title}»
            </button>
          )}
          <p>
            Для подбора профессий по опыту скопируйте запрос в свой чат или
            используйте собственную модель. Удалите контакты из текста перед
            передачей.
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
                    setAnalysis(await ask(w, newJob(), careerTask, access)),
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
          <JobPicker desk={desk} />
          <SkillTags desk={desk} />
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
  );
}
