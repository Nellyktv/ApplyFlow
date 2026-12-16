import { sources } from "../model";
import { newJob, type DeskState } from "./state";
import { FileButton, JobRow, EmptyJobs } from "./parts";
import { Plus, Search } from "lucide-react";

export function Jobs({ desk }: { desk: DeskState }) {
  const {
    demo,
    w,
    setModal,
    query,
    setQuery,
    remote,
    setRemote,
    min,
    setMin,
    setEntry,
    setSkills,
    setEditing,
    run,
    add,
    filtered,
  } = desk;
  return (
    <>
      <div className="line">
        <button className="primary" onClick={() => add()}>
          <Plus />
          Добавить
        </button>
        <FileButton
          label="Из расширения"
          accept=".json"
          onFile={(f) =>
            void run(async () => {
              if (f.size > 150000) throw Error("Слишком большой файл.");
              const imported = await f
                .text()
                .then(JSON.parse)
                .catch(() => null);
              const { title, company, text, url, skills } = imported ?? {};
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
            })
          }
        />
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
      {filtered.map((j) => (
        <JobRow key={j.id} desk={desk} job={j} />
      ))}
      {!w.jobs.length ? (
        <EmptyJobs desk={desk} />
      ) : (
        !filtered.length && (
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
        )
      )}
    </>
  );
}
