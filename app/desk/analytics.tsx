import { steps } from "../model";
import { type DeskState } from "./state";
import { Stats } from "./parts";

export function Analytics({ desk }: { desk: DeskState }) {
  const { w, stats, show } = desk;
  return (
    <>
      <Stats desk={desk} />
      <div className="panel">
        <h3>Воронка откликов</h3>
        <p>
          Доля откликов на стадиях интервью и оффера — {stats.conversion}%.
          Расчёт по текущим статусам, без истории переходов.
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
          Запишите обратную связь в карточке, чтобы увидеть повторяющиеся
          причины. Если ответа нет, причину определить нельзя.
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
                (j) => j.step === 5 && j.note.trim().toLowerCase() === n,
              ).length
            }
          </small>
        ))}
      </div>
    </>
  );
}
