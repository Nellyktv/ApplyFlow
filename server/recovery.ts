import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import type { connect } from "./database.ts";
import { linkMessage, type SendMail } from "./mail.ts";
import { users, sessions } from "./schema.ts";
import { digest, options, password } from "./password.ts";

const email = z.string().trim().toLowerCase().max(254).email();
const address = z.object({ email }).strict();
const confirmation = z
  .object({ token: z.string().regex(/^[a-f0-9]{64}$/), password })
  .strict();
const clearVerify = {
  pendingEmail: null,
  verifyDigest: null,
  verifyExpires: null,
};
const clearReset = { resetDigest: null, resetExpires: null };
const minutes = 15;
const expiry = () => new Date(Date.now() + minutes * 60000);
// One issuance per account per minute, including requests from different IPs.
const cooled = (
  column: typeof users.verifyExpires | typeof users.resetExpires,
) =>
  or(isNull(column), lt(column, new Date(Date.now() + (minutes - 1) * 60000)));

export function recoveryRoutes(
  app: FastifyInstance,
  db: ReturnType<typeof connect>["db"],
  origin: string,
  identify: (req: FastifyRequest) => Promise<string | undefined>,
  send: SendMail | undefined,
) {
  const limit = {
    bodyLimit: 2048,
    config: { rateLimit: { max: 8, timeWindow: "1 minute" } },
  };
  app.post("/api/email/request", limit, async (req, reply) => {
    if (!send) return reply.code(503).send({});
    const id = await identify(req);
    if (!id) return reply.code(401).send({});
    const input = address.extend({ password }).safeParse(req.body);
    if (!input.success) return reply.code(400).send({});
    const [user] = await db
      .select({ hash: users.passwordHash })
      .from(users)
      .where(eq(users.id, id));
    if (!user || !(await verify(user.hash, input.data.password)))
      return reply.code(401).send({});
    const token = randomBytes(32).toString("hex");
    const [issued] = await db
      .update(users)
      .set({
        pendingEmail: input.data.email,
        verifyDigest: digest(token),
        verifyExpires: expiry(),
      })
      .where(
        and(
          eq(users.id, id),
          eq(users.passwordHash, user.hash),
          cooled(users.verifyExpires),
        ),
      )
      .returning({ id: users.id });
    if (!issued) return reply.code(429).send({});
    try {
      await send(
        linkMessage(origin, input.data.email, "verify", token, minutes),
      );
    } catch {
      await db
        .update(users)
        .set(clearVerify)
        .where(eq(users.verifyDigest, digest(token)));
      console.error("Verification mail delivery failed");
      return reply.code(503).send({});
    }
    return { ok: true };
  });

  app.post("/api/email/verify", limit, async (req, reply) => {
    const input = confirmation.safeParse(req.body);
    if (!input.success) return reply.code(400).send({});
    const key = digest(input.data.token);
    const [user] = await db
      .select({ hash: users.passwordHash })
      .from(users)
      .where(
        and(eq(users.verifyDigest, key), gt(users.verifyExpires, new Date())),
      );
    if (!user) return reply.code(400).send({});
    if (!(await verify(user.hash, input.data.password)))
      return reply.code(401).send({});
    try {
      const [updated] = await db
        .update(users)
        .set({
          email: sql`${users.pendingEmail}`,
          ...clearVerify,
          ...clearReset,
        })
        .where(
          and(
            eq(users.verifyDigest, key),
            gt(users.verifyExpires, new Date()),
            eq(users.passwordHash, user.hash),
          ),
        )
        .returning({ id: users.id });
      if (!updated) return reply.code(400).send({});
      return { ok: true };
    } catch (error) {
      if (
        error instanceof Error &&
        (error.cause as { code?: string })?.code === "23505"
      )
        return reply.code(409).send({});
      throw error;
    }
  });

  async function deliverReset(to: string, mail: SendMail) {
    const token = randomBytes(32).toString("hex");
    const [issued] = await db
      .update(users)
      .set({ resetDigest: digest(token), resetExpires: expiry() })
      .where(and(eq(users.email, to), cooled(users.resetExpires)))
      .returning({ id: users.id });
    if (!issued) return;
    try {
      await mail(linkMessage(origin, to, "reset", token, minutes));
    } catch {
      await db
        .update(users)
        .set(clearReset)
        .where(eq(users.resetDigest, digest(token)));
      console.error("Password reset mail delivery failed");
    }
  }
  app.post("/api/password/request", limit, async (req, reply) => {
    if (!send) return reply.code(503).send({});
    const input = address.safeParse(req.body);
    if (!input.success) return reply.code(400).send({});
    // Neither response time nor content should depend on mailbox ownership.
    void deliverReset(input.data.email, send).catch(() =>
      console.error("Reset request failed"),
    );
    return reply.code(202).send({ ok: true });
  });

  app.post("/api/password/reset", limit, async (req, reply) => {
    const input = confirmation.safeParse(req.body);
    if (!input.success) return reply.code(400).send({});
    const key = digest(input.data.token);
    const passwordHash = await hash(input.data.password, options);
    const changed = await db.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ passwordHash, ...clearVerify, ...clearReset })
        .where(
          and(eq(users.resetDigest, key), gt(users.resetExpires, new Date())),
        )
        .returning({ id: users.id });
      if (!user) return false;
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
      return true;
    });
    if (!changed) return reply.code(400).send({});
    return { ok: true };
  });
}
