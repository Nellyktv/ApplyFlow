import { steps } from "../model";
import { type DeskState } from "./state";
import { Plus } from "lucide-react";

export function Board({ desk }: { desk: DeskState }) {
  const { w, show, add, move, score } = desk;
  return (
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
  );
}
