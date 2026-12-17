#!/usr/bin/env node
/**
 * Apply Copilot's curated Top 25–30 selection + weekly multiple-choice quiz
 * onto the briefing candidate pool and write data/current-events/briefing.json.
 *
 * Usage:
 *   node scripts/apply-briefing-curate.mjs <copilot-output> <candidates-json> <full-briefing-json>
 */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { writeBriefingStamp } from "./lib/briefing-stamp.mjs";
import { attachHooks } from "../briefing.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "current-events", "briefing.json");
const SECTIONS = new Set(["world", "deaths", "sports", "entertainment"]);

function scanJsonValue(text, start) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") depth += 1;
    else if (c === "}" || c === "]") {
      depth -= 1;
      if (depth === 0) {
        return { value: JSON.parse(text.slice(start, i + 1)), end: i + 1 };
      }
    }
  }
  return null;
}

function parsePayload(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) throw new Error("Copilot curate output was empty");
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const text = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(text);
  } catch {
    const start = text.search(/[{\[]/);
    if (start < 0) throw new SyntaxError("No JSON value found");
    const scanned = scanJsonValue(text, start);
    if (scanned) return scanned.value;
    throw new SyntaxError("Unterminated JSON value");
  }
}

function asPeople(value, fallback) {
  if (!Array.isArray(value)) return fallback || [];
  const list = value.map((n) => String(n || "").trim()).filter(Boolean).slice(0, 3);
  return list.length ? list : fallback || [];
}

function cleanHeadline(raw, fallback) {
  const t = String(raw || "").replace(/\s+/g, " ").trim();
  if (t.length < 8) return fallback;
  if (t.length > 115) return `${t.slice(0, 112).replace(/\s+\S*$/, "")}…`;
  return t;
}

function sanitizeQuiz(rawQuiz, candidateById) {
  if (!Array.isArray(rawQuiz)) return [];
  const out = [];
  const seenQ = new Set();
  for (let i = 0; i < rawQuiz.length; i++) {
    const row = rawQuiz[i];
    if (!row || typeof row !== "object") continue;
    const question = String(row.question || "").replace(/\s+/g, " ").trim();
    const answer = String(row.answer || "").replace(/\s+/g, " ").trim();
    if (!question || !answer) continue;
    const qKey = question.toLowerCase();
    if (seenQ.has(qKey)) continue;
    const rawChoices = Array.isArray(row.choices)
      ? row.choices.map((c) => String(c || "").replace(/\s+/g, " ").trim()).filter(Boolean)
      : [];
    const unique = [];
    for (const c of rawChoices) {
      if (!unique.some((u) => u.toLowerCase() === c.toLowerCase())) unique.push(c);
    }
    if (!unique.some((u) => u.toLowerCase() === answer.toLowerCase())) {
      unique.unshift(answer);
    }
    if (unique.length < 4) continue;
    seenQ.add(qKey);
    const cand = candidateById.get(Number(row.id));
    out.push({
      id: `news-q-${String(out.length + 1).padStart(2, "0")}`,
      question,
      answer,
      choices: unique.slice(0, 4),
      note: String(row.note || "").replace(/\s+/g, " ").trim(),
      section: cand?.section || (SECTIONS.has(row.section) ? row.section : "world"),
      date: cand?.date || "",
    });
  }
  return out;
}

const copilotPath = process.argv[2];
const candidatesPath = process.argv[3];
const fullPath = process.argv[4];
if (!copilotPath || !candidatesPath || !fullPath) {
  throw new Error(
    "Usage: node scripts/apply-briefing-curate.mjs <copilot-output> <candidates-json> <full-briefing-json>"
  );
}

const parsed = parsePayload(await readFile(copilotPath, "utf8"));
const candPayload = JSON.parse(await readFile(candidatesPath, "utf8"));
const full = JSON.parse(await readFile(fullPath, "utf8"));

const candidates = candPayload.candidates || [];
const candidateById = new Map(candidates.map((c) => [Number(c.id), c]));

const rawItems = Array.isArray(parsed) ? parsed : parsed.items;
if (!Array.isArray(rawItems) || rawItems.length < 10) {
  throw new Error(`Copilot curate returned too few items (${rawItems?.length ?? 0})`);
}

const curated = [];
const usedIds = new Set();
const usedKeys = new Set();
const itemKey = (it) =>
  `${it.section || ""}|${it.date || ""}|${String(it.url || it.headline || "").toLowerCase()}`;

for (const row of rawItems) {
  const id = Number(row?.id);
  const orig = candidateById.get(id);
  if (!orig || usedIds.has(id)) continue;
  usedIds.add(id);
  usedKeys.add(itemKey(orig));
  const summary = String(row.summary || "").replace(/\s+/g, " ").trim() || orig.summary;
  const headline = cleanHeadline(row.headline, orig.headline);
  curated.push(
    attachHooks({
      headline,
      people: asPeople(row.people, orig.people),
      summary,
      section: SECTIONS.has(orig.section) ? orig.section : "world",
      tag: String(row.tag || orig.tag || orig.section).trim(),
      date: String(orig.date || "").slice(0, 10),
      url: String(orig.url || "").trim(),
      coverage: Math.max(1, Number(orig.coverage) || 1),
      ...(orig.pageviews ? { pageviews: orig.pageviews } : {}),
      ...(orig.wikiCurated ? { wikiCurated: true } : {}),
      curated: true,
    })
  );
}

if (curated.length < 10) {
  throw new Error(`Too few matched curated items (${curated.length})`);
}

// Keep remaining stories below the curated Top N for section filters / archive view.
const rest = [];
for (const item of full.items || []) {
  if (usedKeys.has(itemKey(item))) continue;
  usedKeys.add(itemKey(item));
  rest.push(item);
}

const quiz = sanitizeQuiz(parsed.quiz, candidateById);

const payload = {
  section: "briefing",
  source: "copilot-auto",
  model: process.env.COPILOT_MODEL || "default",
  curated: true,
  curatedCount: curated.length,
  generatedAt: new Date().toISOString(),
  windowStart: full.windowStart || "",
  windowEnd: full.windowEnd || "",
  items: [...curated, ...rest],
  ...(quiz.length ? { quiz } : {}),
};

await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`);
await writeBriefingStamp(payload.generatedAt);
console.log(
  `  [briefing] curated ${curated.length} top stories + ${quiz.length} weekly quiz questions (${payload.model})`
);
