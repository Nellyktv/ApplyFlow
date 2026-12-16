import { matches, type Job } from "./model.ts";

function numbers(text: string) {
  return new Set(
    (
      text.match(/(?<![\p{L}\d])\d+(?:[.,]\d+)?(?:\s*%)?(?![\p{L}\d])/gu) ?? []
    ).map((value) => value.replace(/\s/g, "").replace(",", ".")),
  );
}

/** Lexical checks only. An occurrence cannot prove experience or causation. */
export function reviewLetter(facts: string, job: Job) {
  const { found, missing } = matches(facts, job);
  const known = numbers(facts);
  const extraNumbers = [...numbers(job.letter)].filter(
    (value) => !known.has(value),
  );
  const extraSkills = matches(job.letter, { ...job, skills: missing }).found;
  const lines = facts.split(/\n+|(?<=[.!?])\s+/).filter(Boolean);
  const quotes: { text: string; skills: string[] }[] = [];
  const remaining = new Set(found);
  for (const text of lines) {
    if (!remaining.size) break;
    const skills = matches(text, { ...job, skills: [...remaining] }).found;
    if (!skills.length) continue;
    quotes.push({ text, skills });
    for (const skill of skills) remaining.delete(skill);
  }
  return { quotes, extraNumbers, extraSkills };
}
