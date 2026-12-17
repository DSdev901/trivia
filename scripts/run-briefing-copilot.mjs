#!/usr/bin/env node
/**
 * Curate the top 25–30 Tuesday pub-trivia stories + generate 12–15 weekly
 * multiple-choice quiz questions using Copilot CLI (with automatic model fallback).
 *
 * Feeds Copilot a balanced ~100-item candidate shortlist across World/US/Science,
 * Notable Deaths, Sports, and Entertainment so the LLM actually SELECTS what a
 * pub-trivia host would ask, rather than merely copy-editing a noisy heuristic top 40.
 * If Copilot fails, restores the upgraded balanced heuristic fallback.
 */

import { spawnSync } from "node:child_process";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildCandidatePool, extractHooks } from "../briefing.js";
import { runCopilotWithFallback } from "./lib/copilot-cli.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "data", "current-events", "briefing.json");
const CURATE_PROMPT = path.join(ROOT, "scripts", "briefing-curate-prompt.md");
const APPLY_CURATE = path.join(ROOT, "scripts", "apply-briefing-curate.mjs");
const VALIDATE = path.join(ROOT, "scripts", "validate-briefing.mjs");
const FALLBACK = process.env.BRIEFING_FALLBACK || "/tmp/briefing.fallback.json";
const INPUT = process.env.BRIEFING_INPUT || "/tmp/briefing.input.json";
const MODEL = process.env.COPILOT_MODEL || "gpt-5-mini";

function runNode(script, args, extraEnv, stdio) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: stdio || "pipe",
  });
}

function clip(s, n = 260) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
}

const original = JSON.parse(await readFile(INPUT, "utf8"));
const total = Array.isArray(original.items) ? original.items.length : 0;
if (total < 10) {
  throw new Error(`briefing input had too few items (${total})`);
}

await copyFile(FALLBACK, FILE);

const pool = buildCandidatePool(original.items);
const candidates = pool.map((item, id) => {
  const hooks =
    item.hooks && Object.keys(item.hooks).length
      ? item.hooks
      : extractHooks(item);
  const row = {
    id,
    section: item.section,
    tag: item.tag,
    date: item.date,
    headline: item.headline,
    people: item.people || [],
    summary: clip(item.summary, 280),
    coverage: item.coverage || 1,
    url: item.url || "",
  };
  if (item.pageviews) row.pageviews = item.pageviews;
  if (item.wikiCurated) row.wikiCurated = true;
  if (hooks.who?.length || hooks.what?.length || hooks.number?.length || hooks.where?.length) {
    row.hooks = hooks;
  }
  if (Array.isArray(item.angles) && item.angles.length) {
    row.angles = item.angles.slice(0, 4).map((a) => clip(a, 140));
  }
  return row;
});

const candidatesFile = "/tmp/briefing.candidates.json";
await writeFile(
  candidatesFile,
  JSON.stringify(
    {
      windowStart: original.windowStart || "",
      windowEnd: original.windowEnd || "",
      candidates,
    },
    null,
    2
  )
);

const instructions = (await readFile(CURATE_PROMPT, "utf8")).trim();
const promptCandidates = candidates.map(({ url, ...rest }) => rest);
const promptInput = {
  windowStart: original.windowStart || "",
  windowEnd: original.windowEnd || "",
  candidates: promptCandidates,
};
const promptText = `${instructions}\n\nINPUT:\n${JSON.stringify(promptInput, null, 2)}\n`;

console.log(
  `  [briefing] Copilot curating top 25–30 + weekly quiz from ${candidates.length} balanced candidates (preferred: ${MODEL})`
);
const copilot = await runCopilotWithFallback(promptText, {
  cwd: ROOT,
  preferredModel: MODEL,
});
const outPath = "/tmp/briefing.copilot.curate.txt";
await writeFile(outPath, copilot.stdout || "");

if (!copilot.stdout || !copilot.stdout.trim()) {
  await copyFile(FALLBACK, FILE);
  console.log(
    "  [briefing] Copilot curate returned empty output — keeping balanced heuristic ranking"
  );
  process.exit(1);
}

const usedModel = copilot.model || MODEL;
const applied = runNode(
  APPLY_CURATE,
  [outPath, candidatesFile, INPUT],
  { COPILOT_MODEL: usedModel },
  "inherit"
);
if (applied.status !== 0) {
  await copyFile(FALLBACK, FILE);
  console.log(
    "  [briefing] Copilot curate output was unusable — keeping balanced heuristic ranking"
  );
  process.exit(1);
}

const validate = runNode(VALIDATE, [], { COPILOT_MODEL: usedModel }, "inherit");
if (validate.status !== 0) {
  await copyFile(FALLBACK, FILE);
  console.log(
    "  [briefing] Copilot briefing failed validation — keeping balanced heuristic ranking"
  );
  process.exit(1);
}

console.log(`  [briefing] Copilot curation succeeded with model ${usedModel}`);
