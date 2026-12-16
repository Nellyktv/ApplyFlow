import { useMemo } from "react";
import { reviewLetter } from "../evidence";
import type { Job } from "../model";
import { ChevronDown } from "lucide-react";

export function Evidence({ facts, job }: { facts: string; job: Job }) {
  const { quotes, extraNumbers, extraSkills } = useMemo(
    () => reviewLetter(facts, job),
    [facts, job],
  );
  const flags = [...extraSkills, ...extraNumbers];
  return (
    <details className="evidence">
      <summary>
        Сверить письмо с резюме {flags.length > 0 && <em>{flags.length}</em>}
        <ChevronDown />
      </summary>
      {flags.length > 0 ? (
        <p className="warning">
          В письме есть детали, которых нет в резюме. Проверьте вручную —{" "}
          {flags.join(", ")}.
        </p>
      ) : (
        <p>
          {job.letter.trim()
            ? "Новых чисел и навыков из вакансии не найдено. Проверьте смысл и контекст примеров."
            : "Создайте черновик или вставьте письмо. Здесь появятся числа и навыки вакансии, которых нет в резюме."}
        </p>
      )}
      {quotes.map(({ text, skills }) => (
        <blockquote key={skills.join("|")}>
          <b>{skills.join(" · ")}</b>
          {text}
        </blockquote>
      ))}
      <small>
        Локальная сверка ищет упоминания навыков и чисел. Она не устанавливает
        достоверность опыта и не распознаёт отрицания.
      </small>
    </details>
  );
}
