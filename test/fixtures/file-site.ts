import { appendFileSync, existsSync, readFileSync } from "node:fs";
import type { Site } from "../../prototype/apply-journal.ts";

/** Тестовая площадка. Каждая строка файла — письмо, дошедшее до работодателя. */
export function fileSite(file: string): Site & { sent(): string[] } {
  const sent = () =>
    existsSync(file)
      ? readFileSync(file, "utf8").split("\n").filter(Boolean)
      : [];
  return {
    sent,
    async send(vacancyId) {
      appendFileSync(file, vacancyId + "\n");
    },
    async hasApplied(vacancyId) {
      return sent().includes(vacancyId);
    },
  };
}
