/**
 * Pub-trivia signal from Wikipedia:
 *  1. Notable deaths (Deaths_in_<Month>_<Year> / Deaths_in_<Year>) ranked by
 *     Wikimedia's daily Top 1,000 Pageviews API (only ~21 fast requests instead
 *     of 500 per-article requests — zero rate-limiting, objectively surfaces
 *     household names like Michael Caine and Warren Buffett).
 *  2. Portal:Current_events daily bullets — human-curated, fact-dense summaries
 *     of wars, politics, disasters, science, culture, and sports with zero clickbait.
 */

const UA = "TriviaHelper/1.0 (https://github.com/DSdev901/trivia)";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

async function fetchJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": UA, Accept: "application/json" },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  });
  await Promise.all(workers);
  return results;
}

/** Strip MediaWiki markup into clean plain English. */
export function cleanWikitext(raw, { dropCitations = false } = {}) {
  let s = String(raw || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, " ")
    .replace(/<ref[^>]*\/>/gi, " ")
    .replace(/\{\{(?:in lang|lang|ill|nowrap|circa|c\.|abbr|snd|ndash|mdash)[^}]*\}\}/gi, (m) => {
      if (/ndash|snd/i.test(m)) return "–";
      if (/mdash/i.test(m)) return "—";
      const ill = m.match(/\{\{ill\|([^|}]+)/i);
      if (ill) return ill[1];
      const nowrap = m.match(/\{\{nowrap\|([^}]+)\}\}/i);
      if (nowrap) return nowrap[1];
      return " ";
    })
    .replace(/\{\{[^}]*\}\}/g, " ");

  if (dropCitations) {
    // Portal:Current_events appends "[https://... (Reuters)]" source citations.
    s = s.replace(/\[https?:\/\/[^\]]+\]/g, " ");
  } else {
    s = s
      .replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, "$1")
      .replace(/\[https?:\/\/[^\s\]]+\]/g, " ");
  }

  return s
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/'''?/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/\s+\(\s*\)/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function monthsInWindow(windowStart, windowEnd) {
  const out = [];
  const start = new Date(`${windowStart}T12:00:00Z`);
  const end = new Date(`${windowEnd}T12:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return out;
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const limit = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
  while (cur <= limit) {
    out.push({
      year: cur.getUTCFullYear(),
      monthIndex: cur.getUTCMonth(),
      monthName: MONTHS[cur.getUTCMonth()],
    });
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return out;
}

function daysInWindow(windowStart, windowEnd) {
  const out = [];
  const start = new Date(`${windowStart}T12:00:00Z`);
  const end = new Date(`${windowEnd}T12:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return out;
  for (let t = end.getTime(); t >= start.getTime(); t -= 86400000) {
    const d = new Date(t);
    out.push({
      iso: d.toISOString().slice(0, 10),
      year: d.getUTCFullYear(),
      month: String(d.getUTCMonth() + 1).padStart(2, "0"),
      monthName: MONTHS[d.getUTCMonth()],
      day: d.getUTCDate(),
      dd: String(d.getUTCDate()).padStart(2, "0"),
    });
  }
  return out;
}

/* ---------------- 1. Wikipedia Notable Deaths ---------------- */

async function fetchMonthDeathsWikitext(year, monthName) {
  const monthPage = `Deaths_in_${monthName}_${year}`;
  const mData = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${encodeURIComponent(monthPage)}&prop=wikitext&formatversion=2`
  );
  const mText = mData?.parse?.wikitext || "";
  if (mText && !/^#REDIRECT/i.test(mText.trim())) {
    return mText;
  }

  const yearPage = `Deaths_in_${year}`;
  const secData = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${encodeURIComponent(yearPage)}&prop=sections&formatversion=2`
  );
  const sec = (secData?.parse?.sections || []).find(
    (s) => s.line === monthName
  );
  if (!sec) return "";
  const wData = await fetchJson(
    `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${encodeURIComponent(yearPage)}&section=${sec.index}&prop=wikitext&formatversion=2`
  );
  return wData?.parse?.wikitext || "";
}

function parseMonthDeaths(wikitext, year, monthIndex, windowStart, windowEnd) {
  const entries = [];
  let currentDay = null;
  const mm = String(monthIndex + 1).padStart(2, "0");

  for (const rawLine of String(wikitext || "").split("\n")) {
    const line = rawLine.trim();
    const dayHeading = line.match(/^={2,4}\s*(\d{1,2})\s*={2,4}$/);
    if (dayHeading) {
      currentDay = Number(dayHeading[1]);
      continue;
    }
    if (!currentDay || !line.startsWith("*")) continue;
    const linkMatch = line.match(/^\*\s*\[\[([^\]|#]+?)(?:\|([^\]]+))?\]\]\s*,\s*(.+)$/);
    if (!linkMatch) continue;
    const wikiTitle = linkMatch[1].trim().replace(/ /g, "_");
    const name = (linkMatch[2] || linkMatch[1]).trim();
    const restRaw = linkMatch[3];
    const date = `${year}-${mm}-${String(currentDay).padStart(2, "0")}`;
    if (date < windowStart || date > windowEnd) continue;

    const cleanRest = cleanWikitext(restRaw)
      .replace(/\(death announced on this date\)\s*$/i, "")
      .replace(/\(body discovered on this date\)\s*$/i, "")
      .trim();
    const ageMatch = cleanRest.match(/^(?:c\.\s*)?(\d{1,3}(?:[–-]\d{1,3})?)\s*,\s*(.+)$/);
    const age = ageMatch ? ageMatch[1] : "";
    const bio = (ageMatch ? ageMatch[2] : cleanRest).replace(/\.$/, "").trim();
    if (!name || !bio) continue;

    entries.push({
      name,
      wikiTitle,
      age,
      bio,
      date,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`,
    });
  }
  return entries;
}

/**
 * Fetch Wikimedia's daily Top 1,000 most-viewed English Wikipedia articles
 * for every day in [windowStart, windowEnd]. Returns Map<wikiTitle, totalViews>.
 */
async function fetchDailyTopPageviews(windowStart, windowEnd) {
  const days = daysInWindow(windowStart, windowEnd);
  const viewsByTitle = new Map();
  const peakByTitle = new Map();

  await mapLimit(days, 4, async ({ year, month, dd }) => {
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${year}/${month}/${dd}`;
    const data = await fetchJson(url, 12000);
    const articles = data?.items?.[0]?.articles || [];
    for (const row of articles) {
      const title = String(row.article || "").trim();
      const v = Number(row.views) || 0;
      if (!title || !v) continue;
      viewsByTitle.set(title, (viewsByTitle.get(title) || 0) + v);
      peakByTitle.set(title, Math.max(peakByTitle.get(title) || 0, v));
    }
  });

  return { viewsByTitle, peakByTitle };
}

/**
 * Fetch notable deaths in [windowStart, windowEnd], ranked by Wikipedia Top-1000
 * pageview spikes. Zero per-article throttling and runs in ~1–2 seconds.
 */
export async function fetchNotableDeaths(
  windowStart,
  windowEnd,
  { minPageviews = 25000, maxItems = 45 } = {}
) {
  const months = monthsInWindow(windowStart, windowEnd);
  const raw = [];
  for (const { year, monthIndex, monthName } of months) {
    const wt = await fetchMonthDeathsWikitext(year, monthName);
    raw.push(...parseMonthDeaths(wt, year, monthIndex, windowStart, windowEnd));
  }

  const byTitle = new Map();
  for (const entry of raw) {
    if (!byTitle.has(entry.wikiTitle)) byTitle.set(entry.wikiTitle, entry);
  }
  const unique = [...byTitle.values()];

  const { viewsByTitle, peakByTitle } = await fetchDailyTopPageviews(
    windowStart,
    windowEnd
  );

  const scored = unique.map((entry) => {
    const pageviews = viewsByTitle.get(entry.wikiTitle) || 0;
    const peakViews = peakByTitle.get(entry.wikiTitle) || 0;
    const headline = entry.age
      ? `${entry.name} dies at ${entry.age}`
      : `${entry.name} dies`;
    const summary = entry.age
      ? `${entry.name}, ${entry.age}, ${entry.bio}.`
      : `${entry.name}, ${entry.bio}.`;

    return {
      headline,
      name: entry.name,
      wikiTitle: entry.wikiTitle,
      age: entry.age,
      bio: entry.bio,
      people: [entry.name],
      summary,
      date: entry.date,
      section: "deaths",
      tag: "Notable Death",
      url: entry.url,
      pageviews,
      peakViews,
    };
  });

  const notable = scored.filter((d) => d.pageviews >= minPageviews);
  const pool = notable.length >= 5 ? notable : scored;
  pool.sort(
    (a, b) =>
      b.pageviews - a.pageviews ||
      b.peakViews - a.peakViews ||
      b.date.localeCompare(a.date)
  );

  return {
    observed: unique.length,
    allScored: scored,
    items: pool.slice(0, maxItems),
  };
}

/* ---------------- 2. Wikipedia Portal:Current_events ---------------- */

function mapWikiCategory(heading) {
  const h = String(heading || "").toLowerCase();
  if (/armed conflict|attack|war/.test(h)) return { section: "world", tag: "Conflict" };
  if (/disaster|accident/.test(h)) return { section: "world", tag: "Disaster" };
  if (/politics|election/.test(h)) return { section: "world", tag: "Politics" };
  if (/international/.test(h)) return { section: "world", tag: "World" };
  if (/law|crime/.test(h)) return { section: "world", tag: "Law" };
  if (/business|econom/.test(h)) return { section: "world", tag: "Economy" };
  if (/science|technolog|health|environment/.test(h)) return { section: "world", tag: "Science" };
  if (/arts|culture/.test(h)) return { section: "entertainment", tag: "Culture" };
  if (/sport/.test(h)) return { section: "sports", tag: "Sports" };
  return { section: "world", tag: "World" };
}

function firstExternalUrl(wikitextLine) {
  const m = String(wikitextLine || "").match(/\[(https?:\/\/[^\s\]]+)/);
  return m ? m[1] : "";
}

function buildCuratedHeadline(sentence) {
  const cleanSent = String(sentence || "").trim();
  const firstClause = cleanSent.split(/(?<=[.!?])\s+/)[0] || cleanSent;
  if (firstClause.length <= 130) return firstClause.replace(/\.$/, "");
  return `${firstClause.slice(0, 122).replace(/\s+\S*$/, "")}…`;
}

function parseCurrentEventsDay(wikitext, iso) {
  const items = [];
  let category = { section: "world", tag: "World" };
  const topics = [];

  for (const rawLine of String(wikitext || "").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("{{") || line.startsWith("<!--") || line.startsWith("|")) {
      continue;
    }
    const catMatch = line.match(/^'''([^']+)'''$/);
    if (catMatch) {
      category = mapWikiCategory(catMatch[1]);
      topics.length = 0;
      continue;
    }
    const bullet = line.match(/^(\*+)\s*(.+)$/);
    if (!bullet) continue;
    const depth = bullet[1].length;
    const bodyRaw = bullet[2];
    const url = firstExternalUrl(bodyRaw);
    const text = cleanWikitext(bodyRaw, { dropCitations: true });
    if (!text) continue;

    // Short heading bullets without external citations set the parent topic context.
    const isTopicHeader = !url && text.length < 85 && !/[.!?]$/.test(text);
    if (isTopicHeader) {
      topics[depth - 1] = text;
      topics.length = depth;
      continue;
    }

    const parentTopic = topics.slice(0, depth - 1).filter(Boolean).join(" — ");
    const headline = buildCuratedHeadline(text);
    const summary =
      parentTopic && !text.toLowerCase().includes(parentTopic.split(" — ")[0].toLowerCase())
        ? `${parentTopic}: ${text}`
        : text;

    items.push({
      headline,
      summary: summary.slice(0, 420),
      date: iso,
      section: category.section,
      tag: category.tag,
      bucket: category.tag,
      url: url || `https://en.wikipedia.org/wiki/Portal:Current_events/${iso}`,
      top: true,
      wikiCurated: true,
    });
  }
  return items;
}

/**
 * Fetch human-curated daily bullets from Wikipedia Portal:Current_events
 * for the given date window.
 */
export async function fetchWikiCurrentEvents(windowStart, windowEnd) {
  const days = daysInWindow(windowStart, windowEnd);
  const perDay = await mapLimit(days, 4, async ({ iso, year, monthName, day }) => {
    const page = `Portal:Current_events/${year}_${monthName}_${day}`;
    const data = await fetchJson(
      `https://en.wikipedia.org/w/api.php?action=parse&format=json&page=${encodeURIComponent(page)}&prop=wikitext&formatversion=2`
    );
    const wt = data?.parse?.wikitext || "";
    if (!wt) return [];
    return parseCurrentEventsDay(wt, iso);
  });
  return perDay.flat();
}
