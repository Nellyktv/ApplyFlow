import {
  LayoutGrid,
  BriefcaseBusiness,
  Send,
  FileText,
  Sparkles,
  ChartNoAxesColumn,
  Settings2,
} from "lucide-react";
export function Logo() {
  return (
    <a className="logo" href="/" aria-label="ApplyFlow, на главную">
      <img src="/favicon.svg" alt="" width="34" height="34" />
      ApplyFlow
    </a>
  );
}
export const tabs = [
  ["Обзор", LayoutGrid],
  ["Вакансии", BriefcaseBusiness],
  ["Мои отклики", Send],
  ["Резюме", FileText],
  ["AI-ассистент", Sparkles],
  ["Аналитика", ChartNoAxesColumn],
  ["Интеграции", Settings2],
] as const;
