import { type DeskState } from "./state";
import { JobRow, Stats, EmptyJobs } from "./parts";
import { Sparkles } from "lucide-react";

export function Overview({ desk }: { desk: DeskState }) {
  const { demo, w, navigate, sorted } = desk;
  return (
    <>
      <Stats desk={desk} />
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
        .map((j) => (
          <JobRow key={j.id} desk={desk} job={j} />
        ))}
      {!sorted.some((j) => !j.step) && <EmptyJobs desk={desk} />}
    </>
  );
}
