/**
 * Google News World, US National, and Science + BBC/NPR RSS + Wikipedia
 * Portal:Current_events. Same 21-day rolling archive pattern as entertainment.
 */

import { writeFile } from "node:fs/promises";
import { enrichThinSummaries } from "./summaries.mjs";
import {
  RETENTION_DAYS,
  fetchText,
  googleNewsTopic,
  isoFrom,
  stripTags,
  upsertStories,
  readArchive,
} from "./entertainment.mjs";
import { fetchWikiCurrentEvents } from "./wikipedia-trivia.mjs";

export { RETENTION_DAYS, upsertStories, readArchive };

export const GN_WORLD =
  "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en";
export const GN_NATION =
  "https://news.google.com/rss/headlines/section/topic/NATION?hl=en-US&gl=US&ceid=US:en";
export const GN_SCIENCE =
  "https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=en-US&gl=US&ceid=US:en";

const RSS_FEEDS = [
  ["https://feeds.bbci.co.uk/news/world/rss.xml", "World"],
  ["https://feeds.npr.org/1004/rss.xml", "World"],
  ["https://feeds.npr.org/1007/rss.xml", "Science"],
];

const JUNK_RE =
  /\b(horoscope|crossword|recipe|your stars|poll:|quiz:|how to watch|where to watch|live updates?:|what to know about)\b|^\s*opinion\b|\bop-ed\b|\.\s+And,\s+|^\s*(?:Up First|Consider This|The Daily|Morning Briefing)\b/i;

export function guessWorldTag(headline, summary = "", fallback = "World") {
  const t = `${headline} ${summary}`;
  if (
    /\b(war|warfare|missile|airstrike|ceasefire|invasion|troops|battlefield|bombing|drone strike|tankers?.*explos|nuclear|hostage)\b/i.test(
      t
    )
  ) {
    return "Conflict";
  }
  if (
    /\b(earthquake|hurricane|typhoon|flood|wildfire|tsunami|volcano|famine|outbreak|mine collapse|plane crash)\b/i.test(
      t
    )
  ) {
    return "Disaster";
  }
  if (
    /\b(nasa|spacex|artemis|spacecraft|rocket|asteroid|comet|eclipse|mars|moon|telescope|fossil|new species|quantum|nobel|fda approves|vaccine|gene therapy|crispr|archaeolog)\b/i.test(
      t
    )
  ) {
    return "Science";
  }
  if (
    /\b(re-?elect|elect(?:ion|ed)|vote|referendum|parliament|prime minister|president|supreme court|coup|impeach|sanction|treaty|summit|g7|g20|pope|cardinal|convicted|resigns)\b/i.test(
      t
    )
  ) {
    return "Politics";
  }
  if (
    /\b(tariff|inflation|gdp|recession|central bank|imf|world bank|trade war|free trade|merges with|antitrust)\b/i.test(
      t
    )
  ) {
    return "Economy";
  }
  return fallback || "World";
}

function parseWorldRss(xml, windowStart, windowEnd, defaultTag = "World") {
  const items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const pick = (name) => {
      const mm = block.match(
        new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`)
      );
      return mm ? stripTags(mm[1]) : "";
    };
    const date = isoFrom(pick("pubDate"));
    const headline = pick("title");
    if (
      !date ||
      date < windowStart ||
      date > windowEnd ||
      !headline ||
      JUNK_RE.test(headline)
    ) {
      continue;
    }
    const desc = pick("description").slice(0, 420);
    items.push({
      headline,
      date,
      bucket: guessWorldTag(headline, desc, defaultTag),
      summary: desc,
      url: pick("link"),
    });
  }
  return items;
}

export async function fetchLiveWorld(windowStart, windowEnd) {
  const live = [];
  await Promise.all([
    ...RSS_FEEDS.map(async ([url, defaultTag]) => {
      try {
        live.push(
          ...parseWorldRss(await fetchText(url), windowStart, windowEnd, defaultTag)
        );
      } catch (err) {
        console.warn(`  [world] ${url}: ${err.message}`);
      }
    }),
    ...[
      [GN_WORLD, "World", 35],
      [GN_NATION, "Politics", 25],
      [GN_SCIENCE, "Science", 20],
    ].map(async ([url, defaultTag, limit]) => {
      try {
        const gn = await googleNewsTopic(url, windowStart, windowEnd, limit);
        for (const g of gn) {
          if (JUNK_RE.test(g.headline)) continue;
          live.push({
            headline: g.headline,
            date: g.date,
            bucket: guessWorldTag(g.headline, "", defaultTag),
            summary: g.source ? `Reported by ${g.source}.` : "",
            url: g.url,
            top: true,
            bestRank: g.rank + 1,
          });
        }
      } catch (err) {
        console.warn(`  [world] GN ${defaultTag}: ${err.message}`);
      }
    }),
    (async () => {
      try {
        // Human-curated Wikipedia Portal:Current_events bullets (last 14 days).
        const wikiStart = new Date(
          Math.max(
            new Date(`${windowStart}T12:00:00Z`).getTime(),
            new Date(`${windowEnd}T12:00:00Z`).getTime() - 14 * 86400000
          )
        )
          .toISOString()
          .slice(0, 10);
        const wikiItems = await fetchWikiCurrentEvents(wikiStart, windowEnd);
        for (const w of wikiItems) {
          if (w.section !== "world") continue;
          live.push({
            headline: w.headline,
            date: w.date,
            bucket: w.tag || guessWorldTag(w.headline, w.summary, "World"),
            summary: w.summary,
            url: w.url,
            top: true,
            wikiCurated: true,
            bestRank: 1,
          });
        }
      } catch (err) {
        console.warn(`  [world] wiki current events: ${err.message}`);
      }
    })(),
  ]);

  return live;
}

function toFeedItem(item) {
  const card = {
    headline: item.headline,
    date: item.date,
    tag: item.bucket || guessWorldTag(item.headline, item.summary),
    summary: (item.summary || "").trim(),
    url: item.url || "",
  };
  if (item.top || (item.bestRank ?? 99) <= 12) card.top = true;
  if (item.wikiCurated) card.wikiCurated = true;
  return card;
}

export async function publishWorldFeed({
  archiveFile,
  feedFile,
  items,
  nowIso,
  windowStart,
  windowEnd,
}) {
  const archive = {
    source: "Google News World/US/Science + Wikipedia Current Events",
    generatedAt: nowIso,
    retentionDays: RETENTION_DAYS,
    windowStart,
    windowEnd,
    snapshotIntervalHours: 3,
    count: items.length,
    items,
  };
  await writeFile(archiveFile, `${JSON.stringify(archive, null, 2)}\n`);

  const feedItems = items
    .filter((i) => !JUNK_RE.test(i.headline))
    .map(toFeedItem);
  const n = await enrichThinSummaries(feedItems, {
    minLen: 80,
    espn: false,
    page: true,
    wiki: false,
    maxFetches: 35,
  });
  const feed = {
    section: "world",
    source: "Google News World/US/Science + Wikipedia Current Events",
    generatedAt: nowIso,
    windowStart,
    windowEnd,
    items: feedItems,
  };
  await writeFile(feedFile, `${JSON.stringify(feed, null, 2)}\n`);
  return { archived: items.length, published: feedItems.length, enriched: n };
}
