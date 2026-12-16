import { DatabaseSync } from "node:sqlite";

/**
 * Минимальная версия журнала из закрытого бота.
 * Отправка письма и запись в базу не могут быть одной транзакцией, поэтому
 * компания резервируется до отправки, а незавершённая попытка сверяется
 * с площадкой после перезапуска.
 */
export function openJournal(file: string) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS employer_applied (
    employer_id TEXT PRIMARY KEY,
    vacancy_id TEXT NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('sending', 'applied'))
  )`);
  return {
    /** false — в эту компанию уже откликались или попытка не завершена. */
    reserve(employerId: string, vacancyId: string) {
      return (
        db
          .prepare(
            "INSERT OR IGNORE INTO employer_applied VALUES (?, ?, 'sending')",
          )
          .run(employerId, vacancyId).changes === 1
      );
    },
    confirm(employerId: string) {
      db.prepare(
        "UPDATE employer_applied SET state = 'applied' WHERE employer_id = ?",
      ).run(employerId);
    },
    /** Снимает только незавершённую попытку. Подтверждённый отклик остаётся. */
    release(employerId: string) {
      db.prepare(
        "DELETE FROM employer_applied WHERE employer_id = ? AND state = 'sending'",
      ).run(employerId);
    },
    state(employerId: string) {
      return db
        .prepare("SELECT state FROM employer_applied WHERE employer_id = ?")
        .get(employerId)?.state as "sending" | "applied" | undefined;
    },
    pending() {
      return db
        .prepare(
          "SELECT employer_id AS employerId, vacancy_id AS vacancyId FROM employer_applied WHERE state = 'sending'",
        )
        .all() as { employerId: string; vacancyId: string }[];
    },
    close() {
      db.close();
    },
  };
}

export type Journal = ReturnType<typeof openJournal>;

export type Site = {
  send(vacancyId: string): Promise<void>;
  /** Показывает ли площадка отклик на эту вакансию. */
  hasApplied(vacancyId: string): Promise<boolean>;
};

export async function apply(
  journal: Journal,
  site: Site,
  employerId: string,
  vacancyId: string,
) {
  if (!journal.reserve(employerId, vacancyId)) return "skipped";
  await site.send(vacancyId);
  journal.confirm(employerId);
  return "applied";
}

/** Запускается до новых откликов. Если площадка недоступна, резерв остаётся. */
export async function reconcile(journal: Journal, site: Site) {
  for (const { employerId, vacancyId } of journal.pending()) {
    let sent: boolean;
    try {
      sent = await site.hasApplied(vacancyId);
    } catch {
      continue;
    }
    if (sent) journal.confirm(employerId);
    else journal.release(employerId);
  }
}
