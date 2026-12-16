// Дочерний процесс для теста сбоя. Сообщает о нужном моменте и зависает,
// после чего тест завершает его через SIGKILL.
import { apply, openJournal } from "../../prototype/apply-journal.ts";
import { fileSite } from "./file-site.ts";

const [, , database, sentFile, moment] = process.argv;
const site = fileSite(sentFile);
const hang = () =>
  new Promise<never>(() => {
    process.stdout.write("ready\n");
    setInterval(() => {}, 1000);
  });

await apply(
  openJournal(database),
  {
    ...site,
    async send(vacancyId) {
      if (moment === "before-send") await hang();
      await site.send(vacancyId);
      await hang();
    },
  },
  "company-1",
  "vacancy-1",
);
