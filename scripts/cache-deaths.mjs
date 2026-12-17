#!/usr/bin/env node
/**
 * Snapshot Wikipedia's notable deaths for the last 21 days, ranked by
 * Wikimedia Pageviews API spikes. Publishes data/current-events/deaths.json.
 *
 *   node scripts/cache-deaths.mjs
 */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { fetchNotableDeaths } from "./lib/wikipedia-trivia.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "data", "current-events");
const OUT_FILE = path.join(OUT_DIR, "deaths.json");
const RETENTION_DAYS = 21;

export async function refreshDeathsFeed({
  windowDays = RETENTION_DAYS,
  now = new Date(),
} = {}) {
  const nowIso = now.toISOString();
  const windowEnd = nowIso.slice(0, 10);
  const windowStart = new Date(now.getTime() - windowDays * 86400000)
    .toISOString()
    .slice(0, 10);

  const res = await fetchNotableDeaths(windowStart, windowEnd, {
    minPageviews: 25000,
    maxItems: 45,
  });

  const payload = {
    section: "deaths",
    source: "Wikipedia Deaths + Pageviews",
    generatedAt: nowIso,
    windowStart,
    windowEnd,
    observed: res.observed,
    items: res.items,
  };
  await writeFile(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(
    `Deaths cache: ${res.observed} observed; published ${res.items.length} notable deaths.`
  );
  return payload;
}

const isMain =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isMain) {
  refreshDeathsFeed().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
