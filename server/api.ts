import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import Fastify, { type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { blank, workspaceSchema } from "../app/model.ts";
import { users, sessions } from "./schema.ts";
import type { connect } from "./database.ts";

import { digest, options, password } from "./password.ts";
import { recoveryRoutes } from "./recovery.ts";
import type { SendMail } from "./mail.ts";

const credentials = z
  .object({
    login: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_][a-z0-9_-]{2,31}$/),
    password,
  })
  .strict();
const save = z
  .object({
    version: z.number().int().min(0).max(2147483646),
    workspace: workspaceSchema,
  })
  .strict();
const ttl = 7 * 86400;

export async function makeApi(
  db: ReturnType<typeof connect>["db"],
  origin: string,
  send?: SendMail,
) {
  const secure = origin.startsWith("https://");
  const name = secure ? "__Host-applyflow" : "applyflow-local";
  const cookieOptions = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
  const app = Fastify({
    logger: false,
    bodyLimit: 950000,
    trustProxy:
      process.env.RENDER === "true"
        ? (_address: string, index: number) => index === 0
        : false,
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  const authLimit = {
    bodyLimit: 2048,
    config: { rateLimit: { max: 12, timeWindow: "1 minute" } },
  };
  const dummy = await hash(randomBytes(32), options);
  app.setErrorHandler((err, _req, reply) => {
    const status =
      err instanceof Error && "statusCode" in err
        ? Number(err.statusCode)
        : 500;
    if (status >= 500) {
      // Only a short error code is logged. SQL parameters and cookies stay private.
      const failure = err instanceof Error && err.cause ? err.cause : err;
      const code =
        failure instanceof Error && "code" in failure
          ? String(failure.code)
          : "";
      console.error(
        "API request failed",
        /^[A-Z_0-9]{2,48}$/.test(code) ? code : "UNKNOWN",
      );
    }
    return reply
      .code(status >= 400 && status < 500 ? status : 503)
      .send({ error: "request_failed" });
  });
  app.addHook("onRequest", async (req, reply) => {
    reply
      .header("X-Content-Type-Options", "nosniff")
      .header("Referrer-Policy", "same-origin")
      .header("X-Frame-Options", "DENY");
    if (!req.url.startsWith("/api/")) return;
    reply.header("Cache-Control", "private, no-store");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      (req.headers.origin !== origin ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        !req.headers["content-type"]?.startsWith("application/json") ||
        req.headers["x-applyflow"] !==
          (req.method === "PUT" ? "save" : "account"))
    ) {
      return reply.code(403).send({});
    }
  });

  async function identify(req: FastifyRequest) {
    const token = req.cookies[name];
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
    const [session] = await db
      .select({ id: sessions.userId })
      .from(sessions)
      .where(
        and(
          eq(sessions.digest, digest(token)),
          gt(sessions.expires, new Date()),
        ),
      );
    return session?.id;
  }
  recoveryRoutes(app, db, origin, identify, send);
  const recoveryAvailable = Boolean(send);
  app.get("/api/recovery", async () => ({ recoveryAvailable }));
  app.get("/healthz", async () => ({ status: "ok" }));
  app.get(
    "/api/ready",
    { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } },
    async () => {
      await db
        .select({
          version: users.version,
          email: users.email,
          expires: users.resetExpires,
        })
        .from(users)
        .limit(0);
      return { status: "ok" };
    },
  );
  for (const action of ["register", "login"] as const) {
    app.post("/api/" + action, authLimit, async (req, reply) => {
      const result = credentials.safeParse(req.body);
      if (!result.success) return reply.code(400).send({});
      const { login, password } = result.data;
      let id: string;
      let passwordHash: string;
      if (action === "register") {
        passwordHash = await hash(password, options);
        const [created] = await db
          .insert(users)
          .values({ login, passwordHash })
          .onConflictDoNothing()
          .returning({ id: users.id });
        if (!created) return reply.code(409).send({});
        id = created.id;
      } else {
        const [found] = await db
          .select({ id: users.id, passwordHash: users.passwordHash })
          .from(users)
          .where(eq(users.login, login));
        const ok = await verify(found?.passwordHash ?? dummy, password);
        if (!ok || !found) return reply.code(401).send({});
        id = found.id;
        passwordHash = found.passwordHash;
      }
      const token = randomBytes(32).toString("hex");
      await db.delete(sessions).where(lt(sessions.expires, new Date()));
      // Serialize session creation with resets, including a login that
      // started verifying the old password before the reset committed.
      const active = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.id, id), eq(users.passwordHash, passwordHash)))
          .for("update");
        if (!current) return false;
        await tx.insert(sessions).values({
          digest: digest(token),
          userId: id,
          expires: new Date(Date.now() + ttl * 1000),
        });
        return true;
      });
      if (!active) return reply.code(401).send({});
      return reply
        .setCookie(name, token, { ...cookieOptions, maxAge: ttl })
        .send({ ok: true });
    });
  }
  app.post("/api/logout", async (req, reply) => {
    const token = req.cookies[name];
    if (token)
      await db.delete(sessions).where(eq(sessions.digest, digest(token)));
    return reply.clearCookie(name, cookieOptions).send({ ok: true });
  });
  app.post("/api/delete-account", authLimit, async (req, reply) => {
    const id = await identify(req);
    const input = z.object({ password }).safeParse(req.body);
    if (!id || !input.success) return reply.code(401).send({});
    const [user] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, id));
    if (!user || !(await verify(user.passwordHash, input.data.password)))
      return reply.code(401).send({});
    await db
      .delete(users)
      .where(and(eq(users.id, id), eq(users.passwordHash, user.passwordHash)));
    return reply.clearCookie(name, cookieOptions).send({ ok: true });
  });
  app.get("/api/workspace", async (req, reply) => {
    const id = await identify(req);
    if (!id) return reply.code(401).send({ recoveryAvailable });
    const [row] = await db
      .select({
        name: users.login,
        email: users.email,
        pendingEmail: sql<
          string | null
        >`case when ${users.verifyExpires} > now() then ${users.pendingEmail} end`,
        workspace: users.workspace,
        version: users.version,
      })
      .from(users)
      .where(eq(users.id, id));
    if (!row) return reply.code(401).send({});
    return {
      ...row,
      recoveryAvailable,
      workspace: row.workspace ?? blank(),
      logout: "/api/logout",
    };
  });
  app.put("/api/workspace", async (req, reply) => {
    const id = await identify(req);
    if (!id) return reply.code(401).send({});
    const input = save.safeParse(req.body);
    if (!input.success) return reply.code(400).send({});
    const { workspace, version } = input.data;
    const [updated] = await db
      .update(users)
      .set({ workspace, version: sql`${users.version} + 1` })
      .where(and(eq(users.id, id), eq(users.version, version)))
      .returning({ version: users.version });
    if (!updated) return reply.code(409).send({});
    return updated;
  });
  return app;
}
