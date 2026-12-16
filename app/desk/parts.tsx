import { steps, type Job } from "../model";
import { type DeskState } from "./state";
import {
  Check,
  Gift,
  MessagesSquare,
  BriefcaseBusiness,
  Send,
  Plus,
  Upload,
} from "lucide-react";

export function FileButton({
  label,
  accept,
  onFile,
}: {
  label: string;
  accept: string;
  onFile: (f: File) => void;
}) {
  return (
    <label className="secondary file">
      <Upload />
      {label}
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function JobPicker({ desk }: { desk: DeskState }) {
  const { w, setId, setAnswer, job } = desk;
  return (
    <label>
      Вакансия
      <select
        value={job?.id || ""}
        onChange={(e) => {
          setId(e.target.value);
          setAnswer("");
        }}
      >
        {w.jobs.map((j) => (
          <option key={j.id} value={j.id}>
            {j.title} · {j.company}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SkillTags({ desk }: { desk: DeskState }) {
  const { fit } = desk;
  return (
    <div className="tags">
      {fit.found.map((s) => (
        <span key={s}>
          <Check size={14} />
          {s}
        </span>
      ))}
      {fit.missing.map((s) => (
        <span key={s} className="missing">
          {s}
        </span>
      ))}
    </div>
  );
}

export function JobRow({ desk, job: j }: { desk: DeskState; job: Job }) {
  const { show, score } = desk;
  return (
    <button className="card" onClick={() => show(j)}>
      <i className={"company tone" + (j.company.length % 4)}>{j.company[0]}</i>
      <span>
        <b>{j.title}</b>
        <small>
          {[j.company, j.format, j.pay].filter(Boolean).join(" · ")}
        </small>
      </span>
      <small className="status">{steps[j.step]}</small>
      {score(j) !== null && <em>{score(j)}%</em>}
    </button>
  );
}

export function Stats({ desk }: { desk: DeskState }) {
  const { w, stats, navigate } = desk;
  return (
    <div className="stats">
      {(
        [
          ["Вакансии", w.jobs.length, BriefcaseBusiness],
          ["Отклики", stats.sent, Send],
          ["Интервью", stats.interviews, MessagesSquare],
          ["Офферы", stats.offers, Gift],
        ] as const
      ).map(([name, value, Icon], i) => (
        <button
          className={"stat tone" + i}
          key={name}
          onClick={() => navigate(i ? 2 : 1)}
        >
          <span>
            <i>
              <Icon />
            </i>
            {name}
          </span>
          <b>{value}</b>
        </button>
      ))}
    </div>
  );
}

export function EmptyJobs({ desk }: { desk: DeskState }) {
  const { add } = desk;
  return (
    <div className="panel">
      <h3>Начните с вакансии</h3>
      <p>Добавьте описание вручную или импортируйте JSON из расширения.</p>
      <button className="primary" onClick={() => add()}>
        <Plus />
        Добавить вакансию
      </button>
    </div>
  );
}
