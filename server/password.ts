import { createHash } from "node:crypto";
import { z } from "zod";

export const password = z.string().min(12).max(128);
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const options = { memoryCost: 19456, timeCost: 2, parallelism: 1 };
