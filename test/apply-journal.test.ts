import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apply, openJournal, reconcile } from "../prototype/apply-journal.ts";
import { fileSite } from "./fixtures/file-site.ts";

const child = fileURLToPath(
  new URL("./fixtures/crash-apply.ts", import.meta.url),
);

/** Запускает отклик в отдельном процессе и убивает его в указанный момент. */
async function crash(t: TestContext, moment: "before-send" | "after-send") {
  const dir = mkdtempSync(path.join(tmpdir(), "applyflow-"));
  const database = path.join(dir, "journal.db");
  const sentFile = path.join(dir, "sent.txt");
  const running = spawn(
    process.execPath,
    ["--experimental-strip-types", child, database, sentFile, moment],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const exited = once(running, "exit");
  const first = await Promise.race([once(running.stdout, "data"), exited]);
  assert.equal(String(first[0]).trim(), "ready");
  running.kill("SIGKILL");
  await exited;
  assert.equal(running.signalCode, "SIGKILL");

  const journal = openJournal(database);
  t.after(() => {
    journal.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return { journal, site: fileSite(sentFile) };
}

test("Сбой сразу после отправки не приводит ко второму письму в ту же компанию", async (t) => {
  const { journal, site } = await crash(t, "after-send");
  assert.equal(journal.state("company-1"), "sending");

  // Другая вакансия той же компании до сверки тоже не проходит.
  assert.equal(await apply(journal, site, "company-1", "vacancy-2"), "skipped");

  await reconcile(journal, site);
  assert.equal(journal.state("company-1"), "applied");
  assert.equal(await apply(journal, site, "company-1", "vacancy-2"), "skipped");
  assert.deepEqual(site.sent(), ["vacancy-1"]);
});

test("Сбой до отправки не теряет компанию, после сверки отклик уходит один раз", async (t) => {
  const { journal, site } = await crash(t, "before-send");
  assert.equal(journal.state("company-1"), "sending");
  assert.deepEqual(site.sent(), []);

  await reconcile(journal, site);
  assert.equal(journal.state("company-1"), undefined);
  assert.equal(await apply(journal, site, "company-1", "vacancy-1"), "applied");
  assert.equal(await apply(journal, site, "company-1", "vacancy-1"), "skipped");
  assert.deepEqual(site.sent(), ["vacancy-1"]);
});

test("Пока площадка недоступна, попытка остаётся незавершённой и повтор закрыт", async (t) => {
  const { journal, site } = await crash(t, "after-send");
  const offline = {
    ...site,
    hasApplied: async () => {
      throw new Error("нет сети");
    },
  };

  await reconcile(journal, offline);
  assert.equal(journal.state("company-1"), "sending");
  assert.equal(await apply(journal, site, "company-1", "vacancy-2"), "skipped");
  assert.deepEqual(site.sent(), ["vacancy-1"]);
});
