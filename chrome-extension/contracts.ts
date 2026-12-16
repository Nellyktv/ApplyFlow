import { z } from "zod";

export const providerKey = z.enum([
  "deepseek",
  "openai",
  "openrouter",
  "custom",
]);
export type ProviderKey = z.infer<typeof providerKey>;
const roleSchema = z.object({
  key: z.string().min(1),
  query: z.string(),
  enabled: z.boolean(),
  resumeTitle: z.string(),
  provider: providerKey,
  facts: z.string(),
  keywords: z.string().default(""),
  searchUrl: z.string().default(""),
  instructions: z.string().default(""),
  additionalFacts: z.string().default(""),
});
export type Role = z.infer<typeof roleSchema>;
export type Profile = Pick<Role, "key" | "query" | "resumeTitle">;

const connection = z.object({
  token: z.string(),
  model: z.string(),
  endpoint: z.string().optional(),
});
export const settingsSchema = z.object({
  roles: z.array(roleSchema).default([]),
  connections: z.record(providerKey, connection).default({}),
});
export type Settings = z.infer<typeof settingsSchema>;

export const requestSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("profiles") }),
  z.object({
    type: z.literal("letter"),
    body: z.object({
      title: z.string(),
      description: z.string(),
      skills: z.array(z.string()).default([]),
      resumeTitle: z.string(),
      profileKey: z.string().optional(),
    }),
  }),
]);
export type ExtensionRequest = z.infer<typeof requestSchema>;
type Failure =
  { status: 0 | 400 } | { status: 409 | 502; data: { error: string } };
export type ProfileReply =
  Failure | { status: 200; data: { profiles: Profile[] } };
export type LetterReply =
  | Failure
  | { status: 422; data: { choices: Profile[] } }
  | { status: 200; data: { text: string; tailored: true } };
