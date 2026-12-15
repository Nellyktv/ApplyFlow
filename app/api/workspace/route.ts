import { eq, and } from "drizzle-orm";
import {
  getChatGPTUser,
  chatGPTSignInPath,
  chatGPTSignOutPath,
} from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { accounts } from "../../../db/schema";
import { blank, workspaceSchema } from "../../model";
import { z } from "zod";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return json({ login: chatGPTSignInPath("/?account=1") }, 401);
  const [row] = await getDb()
    .select()
    .from(accounts)
    .where(eq(accounts.owner, user.userId));
  return json({
    name: user.displayName,
    logout: chatGPTSignOutPath(),
    version: row?.version ?? 0,
    workspace: row ? JSON.parse(row.workspace) : blank(),
  });
}
export async function PUT(req: Request) {
  const user = await getChatGPTUser();
  if (!user) return json({}, 401);
  if (
    req.headers.get("x-applyflow") !== "save" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({}, 403);
  const text = await req.text();
  if (new TextEncoder().encode(text).length > 950000) return json({}, 413);
  const input = z
    .object({
      version: z.number().int().nonnegative(),
      workspace: workspaceSchema,
    })
    .safeParse(
      await Promise.resolve()
        .then(() => JSON.parse(text))
        .catch(() => null),
    );
  if (!input.success) return json({}, 400);
  const { version, workspace } = input.data;
  const db = getDb(),
    owner = user.userId;
  const data = { workspace: JSON.stringify(workspace), version: version + 1 };
  const rows =
    version === 0
      ? await db
          .insert(accounts)
          .values({ owner, ...data })
          .onConflictDoNothing()
          .returning({ version: accounts.version })
      : await db
          .update(accounts)
          .set(data)
          .where(and(eq(accounts.owner, owner), eq(accounts.version, version)))
          .returning({ version: accounts.version });
  return rows.length ? json(rows[0]) : json({}, 409);
}
