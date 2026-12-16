import { resolve } from "node:path";
import serveStatic from "@fastify/static";
import { agentMail, resend } from "./mail.ts";
import { makeApi } from "./api.ts";
import { connect } from "./database.ts";

const port = Number(process.env.PORT ?? 4176);
const origin =
  process.env.RENDER_EXTERNAL_URL ||
  process.env.APP_ORIGIN ||
  "http://127.0.0.1:" + port;
const url = process.env.DATABASE_URL;
if (!url) throw Error("Set DATABASE_URL for the ApplyFlow server.");
if (process.env.RENDER && !origin.startsWith("https://"))
  throw Error("Set a secure APP_ORIGIN.");
const { db, sql } = connect(url);
const send =
  process.env.AGENTMAIL_API_KEY || process.env.AGENTMAIL_INBOX
    ? agentMail(process.env.AGENTMAIL_API_KEY, process.env.AGENTMAIL_INBOX)
    : resend(process.env.RESEND_API_KEY, process.env.MAIL_FROM);
const app = await makeApi(db, new URL(origin).origin, send);
await app.register(serveStatic, { root: resolve("dist/render") });
app.addHook("onClose", async () => {
  await sql.end({ timeout: 5 });
});
process.once("SIGTERM", () => void app.close());
await app.listen({ port, host: process.env.RENDER ? "0.0.0.0" : "127.0.0.1" });
