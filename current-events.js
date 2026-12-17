/** Current Events and Netflix category views. */

import {
  getDefaultBrowserVoiceUri,
  getSavedItemDelay,
  getSavedRate,
  getSavedVoiceUri,
  itemDelayOptionsHtml,
  listEnglishVoices,
  MEDIA_ICONS,
  nextSpeechItem,
  prepareSpokenLine,
  prevSpeechItem,
  saveItemDelay,
  saveRate,
  saveVoiceUri,
  speakLines,
  speechSupported,
  stopSpeech,
  toggleSpeechPause,
  unlockSpeech,
  voiceQualityTip,
  voiceSelectOptionsHtml,
} from "./speech.js";
import { isLocalHost } from "./env.js";
import {
  buildBriefing,
  buildFallbackNewsQuiz,
  highlightPeople,
  highlightQuizFacts,
  BRIEFING_FEATURED,
  BRIEFING_WEEK_DAYS,
} from "./briefing.js";
import { buildMovieQuestions } from "./quiz.js";
import { crumbsHtml, href } from "./routes.js";

const NEWS_SECTIONS = [
  { id: "world", label: "World", path: "data/current-events/world.json" },
  { id: "deaths", label: "Deaths", path: "data/current-events/deaths.json", optional: true },
  { id: "sports", label: "Sports", path: "data/current-events/sports.json" },
  { id: "entertainment", label: "Entertainment", path: "data/current-events/entertainment.json" },
];
const NETFLIX_SECTION = {
  id: "netflix",
  label: "Netflix",
  path: "data/current-events/netflix.json",
};

function visibleTabs() {
  if (ce.mode === "netflix") return [];
  const tabs = [{ id: "briefing", label: "Briefing" }];
  if (briefingQuizItems().length) {
    tabs.push({ id: "quiz", label: "Weekly quiz" });
  }
  tabs.push({ id: "feed", label: "Live feed" });
  return tabs;
}
const BRIEFING_FILTERS = [
  { id: "all", label: "All" },
  { id: "world", label: "World" },
  { id: "deaths", label: "Deaths" },
  { id: "sports", label: "Sports" },
  { id: "entertainment", label: "Entertainment" },
];

const NETFLIX_BREVITY_KEY = "trivia-netflix-brevity";

function readNetflixBrevity() {
  try {
    return localStorage.getItem(NETFLIX_BREVITY_KEY) === "1";
  } catch {
    return false;
  }
}

function saveNetflixBrevity(on) {
  try {
    localStorage.setItem(NETFLIX_BREVITY_KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
}

const ce = {
  data: {}, // sectionId -> payload
  briefing: null,
  mode: "news", // "news" | "netflix"
  tab: "briefing",
  briefingFilter: "all", // "all" | "world" | "deaths" | "sports" | "entertainment"
  briefingWindow: "week", // "week" (last 10 days) | "all" (full 3 weeks)
  briefingSportFilter: "all", // "all" | sport tag e.g. "NFL"
  briefingShowAll: false,
  newsQuiz: null, // { questions, index, score, answered, picked }
  feedFilter: "all", // "all" | "world" | "deaths" | "sports" | "entertainment"
  netflixFilter: "all", // "all" | "shows" | "movies"
  netflixTop10: false,
  netflixBrevity: readNetflixBrevity(),
  sportFilter: "all", // "all" | sport label e.g. "NFL"
  refreshing: false,
  notice: "",
  root: null,
  voices: [],
  canSpeak: false,
  playing: false,
};

// Episodic types count as shows; one-off releases count as movies.
const SHOW_TYPES = new Set([
  "Series",
  "Docuseries",
  "Documentary",
  "Reality",
  "Special",
  "Stand-up special",
  "Live event",
  "Talk Show",
]);
const NETFLIX_FILTERS = [
  { id: "all", label: "All" },
  { id: "shows", label: "Shows" },
  { id: "movies", label: "Movies" },
];

function netflixKind(item) {
  return SHOW_TYPES.has(item.type) ? "shows" : "movies";
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmtDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function fmtBriefingRunDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function fmtRange(a, b) {
  return `${fmtDate(a)} – ${fmtDate(b)}`;
}

function timeAgo(iso) {
  const then = new Date(iso).getTime();
  if (!then) return "unknown";
  const mins = Math.max(1, Math.round((Date.now() - then) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/* ---------------- speech text ---------------- */

const DAY_ORDINALS = [
  "", "first", "second", "third", "fourth", "fifth", "sixth", "seventh",
  "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth",
  "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth",
  "nineteenth", "twentieth", "twenty-first", "twenty-second",
  "twenty-third", "twenty-fourth", "twenty-fifth", "twenty-sixth",
  "twenty-seventh", "twenty-eighth", "twenty-ninth", "thirtieth",
  "thirty-first",
];

function spokenDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const month = d.toLocaleDateString(undefined, { month: "long" });
  return `${month} ${DAY_ORDINALS[d.getDate()] || d.getDate()}`;
}

function joinNames(names) {
  if (names.length <= 1) return names[0] || "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/** Money + abbreviations the generic speech prep doesn't know about. */
function newsSpeakCleanup(text) {
  return String(text || "")
    .replace(/\$(\d+(?:\.\d+)?)\s*B\b/g, "$1 billion dollars")
    .replace(/\$(\d+(?:\.\d+)?)\s*M\b/g, "$1 million dollars")
    .replace(/£(\d+(?:\.\d+)?)\s*M\b/g, "$1 million pounds")
    .replace(/£(\d+(?:\.\d+)?)\b/g, "$1 pounds")
    .replace(/\$(\d+(?:\.\d+)?)\b/g, "$1 dollars")
    .replace(/\bNo\.\s*(\d+)/g, "number $1")
    .replace(/\bvs\.\b/g, "versus")
    .replace(/\bWNBA\b/g, "W N B A")
    .replace(/\bNFL\b/g, "N F L")
    .replace(/\bNBA\b/g, "N B A")
    .replace(/\bNHL\b/g, "N H L")
    .replace(/\bPGA\b/g, "P G A")
    .replace(/\bUFC\b/g, "U F C")
    .replace(/\bWWE\b/g, "W W E")
    .replace(/\bFIFA\b/g, "F E E F A")
    .replace(/\bGIGN\b/g, "G I G N")
    .replace(/\bQB\b/g, "quarterback")
    .replace(/\bCB\b/g, "cornerback")
    .replace(/\bPTBNL\b/g, "player to be named later")
    .replace(/\bIMAX\b/g, "I MAX");
}

function netflixBlurb(item) {
  if (ce.netflixBrevity && item.brief) return item.brief;
  return item.synopsis;
}

function netflixSpeechLine(item) {
  // Labels like "Docuseries" / "Film" stay visual-only — not read aloud.
  const parts = [
    `${item.title}.`,
    `Released ${spokenDate(item.date)}.`,
    netflixBlurb(item),
  ];
  const stars = (item.starring || []).filter(Boolean);
  if (stars.length) parts.push(`Starring ${joinNames(stars)}.`);
  return prepareSpokenLine(newsSpeakCleanup(parts.join(" ")));
}

function storySpeechLine(item) {
  const hooks = item.hooks || {};
  const spoken = `${item.headline || ""} ${item.summary || ""}`.toLowerCase();
  const extras = [
    ...(hooks.what || []),
    ...(hooks.number || []),
    ...(hooks.where || []),
  ].filter((bit) => bit && !spoken.includes(String(bit).toLowerCase()));
  const key = extras.length ? ` Key facts: ${extras.join(", ")}.` : "";
  return prepareSpokenLine(
    newsSpeakCleanup(
      [`${item.headline}.`, `${spokenDate(item.date)}.`, key, item.summary]
        .filter(Boolean)
        .join(" ")
    )
  );
}

function speechLineFor(item) {
  return ce.tab === "netflix" ? netflixSpeechLine(item) : storySpeechLine(item);
}

/* ---------------- data ---------------- */

async function fetchSection(section, bust) {
  const url = bust ? `${section.path}?t=${Date.now()}` : section.path;
  const res = await fetch(url, bust ? { cache: "no-store" } : {});
  if (!res.ok) throw new Error(`Failed to load ${section.path}`);
  return res.json();
}

async function loadForMode(bust = false) {
  if (ce.mode === "netflix") {
    ce.data.netflix = await fetchSection(NETFLIX_SECTION, bust);
    return;
  }
  const entries = await Promise.all(
    NEWS_SECTIONS.map(async (s) => {
      try {
        return [s.id, await fetchSection(s, bust)];
      } catch (err) {
        if (s.optional) return [s.id, null];
        throw err;
      }
    })
  );
  Object.assign(ce.data, Object.fromEntries(entries));
  try {
    const briefingSection = {
      id: "briefing",
      path: "data/current-events/briefing.json",
    };
    ce.briefing = await fetchSection(briefingSection, bust);
  } catch {
    ce.briefing = null;
  }
}

function latestGeneratedAt() {
  if (ce.mode === "netflix") return ce.data.netflix?.generatedAt || "";
  return [
    ce.briefing?.generatedAt,
    ce.data.sports?.generatedAt,
    ce.data.entertainment?.generatedAt,
    ce.data.world?.generatedAt,
    ce.data.deaths?.generatedAt,
  ]
    .filter(Boolean)
    .sort()
    .pop();
}

function daysSince(iso) {
  const t = new Date(`${iso}T12:00:00`).getTime();
  if (!t) return 99;
  return Math.max(0, (Date.now() - t) / 86400000);
}

function fmtViews(n) {
  const v = Number(n) || 0;
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M views`;
  if (v >= 1000) return `${Math.round(v / 1000)}k views`;
  return "";
}

function briefingPayload() {
  if (ce.briefing?.items?.length) {
    // Respect pre-ranked balanced buckets & Copilot curated order.
    const hasDeaths = ce.briefing.items.some((i) => i.section === "deaths");
    if (!hasDeaths && ce.data.deaths?.items?.length) {
      return { ...buildBriefing(ce.data), source: "heuristic", model: null };
    }
    return ce.briefing;
  }
  return { ...buildBriefing(ce.data), source: "heuristic", model: null };
}

function briefingQuizItems() {
  const payload = briefingPayload();
  if (Array.isArray(payload.quiz) && payload.quiz.length) return payload.quiz;
  return buildFallbackNewsQuiz(payload.items || []);
}

function sportTag(item) {
  return item.sport || item.tag || "Sports";
}

function briefingWindowItems(allItems) {
  if (ce.briefingWindow !== "week") return allItems;
  const recent = allItems.filter(
    (i) =>
      daysSince(i.date) <= BRIEFING_WEEK_DAYS ||
      (i.section === "deaths" && (Number(i.pageviews) || 0) >= 400000)
  );
  return recent.length >= 10 ? recent : allItems;
}

function briefingItems() {
  const windowed = briefingWindowItems(briefingPayload().items || []);
  windowed.forEach((item, i) => {
    item._rank = i + 1;
  });
  if (ce.briefingFilter === "all") return windowed;
  const sectioned = windowed.filter((i) => i.section === ce.briefingFilter);
  if (
    ce.briefingFilter === "sports" &&
    ce.briefingSportFilter !== "all"
  ) {
    return sectioned.filter((i) => sportTag(i) === ce.briefingSportFilter);
  }
  return sectioned;
}

function combinedLiveItems() {
  const sports = (ce.data.sports?.items || []).map((item) => ({
    ...item,
    section: "sports",
  }));
  const entertainment = (ce.data.entertainment?.items || []).map((item) => ({
    ...item,
    section: "entertainment",
  }));
  const world = (ce.data.world?.items || []).map((item) => ({
    ...item,
    section: "world",
  }));
  const deaths = (ce.data.deaths?.items || []).map((item) => ({
    ...item,
    section: "deaths",
  }));
  return [...world, ...deaths, ...sports, ...entertainment].sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );
}

function liveFeedItems() {
  let items = combinedLiveItems();
  if (ce.feedFilter === "sports") {
    items = items.filter((i) => i.section === "sports");
    if (ce.sportFilter !== "all") {
      items = items.filter((i) => (i.sport || "Sports") === ce.sportFilter);
    }
  } else if (ce.feedFilter === "entertainment") {
    items = items.filter((i) => i.section === "entertainment");
  } else if (ce.feedFilter === "world") {
    items = items.filter((i) => i.section === "world");
  } else if (ce.feedFilter === "deaths") {
    items = items.filter((i) => i.section === "deaths");
  }
  return items;
}

function feedWindow() {
  const starts = [
    ce.data.sports?.windowStart,
    ce.data.entertainment?.windowStart,
    ce.data.world?.windowStart,
  ]
    .filter(Boolean)
    .sort();
  const ends = [
    ce.data.sports?.windowEnd,
    ce.data.entertainment?.windowEnd,
    ce.data.world?.windowEnd,
  ]
    .filter(Boolean)
    .sort();
  return {
    windowStart: starts[0] || "",
    windowEnd: ends[ends.length - 1] || "",
  };
}

function activeItems() {
  if (ce.tab === "briefing") return briefingItems();
  if (ce.tab === "feed") return liveFeedItems();
  const payload = ce.data[ce.tab];
  const items = [...(payload?.items || [])].sort((a, b) =>
    (b.date || "").localeCompare(a.date || "")
  );
  let out = items;
  if (ce.tab === "netflix") {
    if (ce.netflixFilter !== "all") {
      out = out.filter((i) => netflixKind(i) === ce.netflixFilter);
    }
    if (ce.netflixTop10) {
      out = out.filter((i) => i.top10 === true);
      out.sort(
        (a, b) =>
          (a.top10Rank || 99) - (b.top10Rank || 99) ||
          (b.date || "").localeCompare(a.date || "")
      );
    }
    return out;
  }
  return out;
}

/* ---------------- rendering ---------------- */

function netflixCard(item, idx) {
  const stars = (item.starring || []).filter(Boolean);
  const poster = item.image
    ? `<img class="ce-poster" src="${escapeHtml(item.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`
    : `<div class="ce-poster ce-poster-empty" aria-hidden="true"></div>`;
  return `
    <article class="ce-card ce-netflix-card" data-idx="${idx}">
      ${poster}
      <div class="ce-netflix-copy">
      <div class="ce-meta">
        <span class="ce-badge">${escapeHtml(item.type)}</span>
        <span class="ce-date">${fmtDate(item.date)}</span>
        ${
          ce.canSpeak
            ? `<button type="button" class="ce-speak" data-speak="${idx}" aria-label="Read this entry aloud" title="Read aloud">▶</button>`
            : ""
        }
      </div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(netflixBlurb(item))}</p>
      ${
        stars.length
          ? `<div class="ce-stars"><span class="ce-stars-label">Starring</span>${stars
              .map((s) => `<span class="ce-chip">${escapeHtml(s)}</span>`)
              .join("")}</div>`
          : ""
      }
      </div>
    </article>`;
}

function storyCard(item, idx) {
  return `
    <article class="ce-card ce-story-card" data-idx="${idx}">
      <div class="ce-meta">
        <div class="ce-meta-lead">
          <span class="ce-badge ce-badge-alt">${escapeHtml(item.sport || item.tag || "News")}</span>
          ${item.top ? `<span class="ce-badge ce-badge-top">Top story</span>` : ""}
        </div>
        <div class="ce-meta-end">
          <span class="ce-date">${fmtDate(item.date)}</span>
          ${
            ce.canSpeak
              ? `<button type="button" class="ce-speak" data-speak="${idx}" aria-label="Read this story aloud" title="Read aloud">▶</button>`
              : ""
          }
        </div>
      </div>
      <h3>${escapeHtml(item.headline)}</h3>
      <p>${escapeHtml(item.summary)}</p>
      ${
        item.url
          ? `<a class="ce-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Read the full story →</a>`
          : ""
      }
    </article>`;
}

function sectionLabel(id) {
  if (id === "sports") return "Sports";
  if (id === "entertainment") return "Entertainment";
  if (id === "world") return "World";
  if (id === "deaths") return "Deaths";
  if (id === "briefing") return "Briefing";
  if (id === "quiz") return "Weekly quiz";
  if (id === "netflix") return "Netflix";
  return id;
}

function briefingCard(item, idx) {
  const coverage = Number(item.coverage) || 1;
  const linkLabel =
    item.section === "deaths" && /wikipedia\.org/i.test(item.url || "")
      ? "Wikipedia bio →"
      : "Read the full story →";
  const link = item.url
    ? `<a class="ce-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${linkLabel}</a>`
    : "";
  const viewsText = item.pageviews ? fmtViews(item.pageviews) : "";
  const signal = viewsText
    ? `<span class="ce-coverage" aria-label="${escapeHtml(viewsText)}">${escapeHtml(viewsText)}</span>`
    : coverage > 1
      ? `<span class="ce-coverage" aria-label="Mentioned ${coverage} times">${coverage}x</span>`
      : item.wikiCurated
        ? `<span class="ce-coverage">Wiki curated</span>`
        : "";
  return `
    <article class="ce-card ce-story-card" data-idx="${idx}">
      <div class="ce-meta">
        <div class="ce-meta-lead">
          <span class="ce-rank" aria-label="Rank ${item._rank || idx + 1}">${item._rank || idx + 1}</span>
          ${
            ce.briefingFilter === "all"
              ? `<span class="ce-badge">${escapeHtml(sectionLabel(item.section))}</span>`
              : ""
          }
          <span class="ce-badge ce-badge-alt">${escapeHtml(item.tag || "News")}</span>
        </div>
        <div class="ce-meta-end">
          <span class="ce-date">${fmtDate(item.date)}</span>
          ${
            ce.canSpeak
              ? `<button type="button" class="ce-speak" data-speak="${idx}" aria-label="Read this story aloud" title="Read aloud">▶</button>`
              : ""
          }
        </div>
      </div>
      <h3>${highlightQuizFacts(item.headline, item)}</h3>
      <p>${highlightQuizFacts(item.summary, item)}</p>
      ${
        link || signal
          ? `<div class="ce-card-foot">${link}${signal}</div>`
          : ""
      }
    </article>`;
}

function briefingFilterBar(allItems) {
  const counts = { all: allItems.length, world: 0, deaths: 0, sports: 0, entertainment: 0 };
  for (const i of allItems) {
    if (counts[i.section] != null) counts[i.section] += 1;
  }
  return `
    <div class="ce-filter" role="group" aria-label="Filter briefing">
      ${BRIEFING_FILTERS.map(
        (f) => `
        <button type="button" class="ce-filter-chip ${
          ce.briefingFilter === f.id ? "is-on" : ""
        }" data-bfilter="${f.id}">${f.label} <span class="ce-filter-count">${
          counts[f.id]
        }</span></button>`
      ).join("")}
      <div class="ce-filter-toggles">
        <button type="button" class="ce-filter-chip ${
          ce.briefingWindow === "week" ? "is-on" : ""
        }" data-bwindow="week">This week</button>
        <button type="button" class="ce-filter-chip ${
          ce.briefingWindow === "all" ? "is-on" : ""
        }" data-bwindow="all">3 weeks</button>
      </div>
    </div>`;
}

function briefingSportFilterBar(allItems) {
  const sportsItems = allItems.filter((i) => i.section === "sports");
  const counts = new Map();
  for (const i of sportsItems) {
    const sport = sportTag(i);
    counts.set(sport, (counts.get(sport) || 0) + 1);
  }
  const sports = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  if (!sports.length) return "";
  if (ce.briefingSportFilter !== "all" && !counts.has(ce.briefingSportFilter)) {
    ce.briefingSportFilter = "all";
  }
  const chips = [
    { id: "all", label: "All sports", count: sportsItems.length },
    ...sports.map(([id, count]) => ({ id, label: id, count })),
  ];
  return `
    <div class="ce-filter" role="group" aria-label="Filter briefing by sport">
      ${chips
        .map(
          (f) => `
        <button type="button" class="ce-filter-chip ${
          ce.briefingSportFilter === f.id ? "is-on" : ""
        }" data-bsfilter="${escapeHtml(f.id)}">${escapeHtml(
            f.label
          )} <span class="ce-filter-count">${f.count}</span></button>`
        )
        .join("")}
    </div>`;
}

function briefingListHtml(items, allItems) {
  const idxOf = (item) => {
    const i = allItems.indexOf(item);
    return i < 0 ? 0 : i;
  };
  return `<div class="ce-list">${items
    .map((item) => briefingCard(item, idxOf(item)))
    .join("")}</div>`;
}

function groupedCardsHtml(items, idxOf, cardFn) {
  const order = ["world", "deaths", "sports", "entertainment"];
  const groups = new Map(order.map((id) => [id, []]));
  for (const item of items) {
    const key = order.includes(item.section) ? item.section : "world";
    groups.get(key).push(item);
  }
  return order
    .filter((id) => groups.get(id).length)
    .map(
      (id) => `
      <section class="ce-group">
        <h3 class="ce-group-title">${escapeHtml(sectionLabel(id))}</h3>
        <div class="ce-list">${groups
          .get(id)
          .map((item) => cardFn(item, idxOf(item)))
          .join("")}</div>
      </section>`
    )
    .join("");
}

function feedFilterBar(allItems) {
  const counts = { all: allItems.length, world: 0, deaths: 0, sports: 0, entertainment: 0 };
  for (const i of allItems) {
    if (counts[i.section] != null) counts[i.section] += 1;
  }
  return `
    <div class="ce-filter" role="group" aria-label="Filter live feed">
      ${BRIEFING_FILTERS.map(
        (f) => `
        <button type="button" class="ce-filter-chip ${
          ce.feedFilter === f.id ? "is-on" : ""
        }" data-ffilter="${f.id}">${f.label} <span class="ce-filter-count">${
          counts[f.id]
        }</span></button>`
      ).join("")}
    </div>`;
}

function netflixFilterBar(allItems) {
  const hasTop10 = allItems.some((i) => i.top10 === true);
  if (ce.netflixTop10 && !hasTop10) ce.netflixTop10 = false;
  const pool = ce.netflixTop10
    ? allItems.filter((i) => i.top10 === true)
    : allItems;
  const typeCounts = { all: pool.length, shows: 0, movies: 0 };
  for (const i of pool) typeCounts[netflixKind(i)] += 1;
  const typed =
    ce.netflixFilter === "all"
      ? allItems
      : allItems.filter((i) => netflixKind(i) === ce.netflixFilter);
  const top10InType = typed.filter((i) => i.top10 === true).length;
  const typeBar = NETFLIX_FILTERS.map(
    (f) => `
        <button type="button" class="ce-filter-chip ${
          ce.netflixFilter === f.id ? "is-on" : ""
        }" data-nfilter="${f.id}">${f.label} <span class="ce-filter-count">${
      typeCounts[f.id]
    }</span></button>`
  ).join("");
  const top10Toggle = hasTop10
    ? `
      <label class="ce-toggle">
        <input type="checkbox" id="netflix-top10" ${
          ce.netflixTop10 ? "checked" : ""
        } />
        <span class="ce-toggle-switch" aria-hidden="true"></span>
        <span class="ce-toggle-text">Top 10 <span class="ce-filter-count">${top10InType}</span></span>
      </label>`
    : "";
  const hasBriefs = allItems.some((i) => String(i.brief || "").trim());
  const brevityToggle = hasBriefs
    ? `
      <label class="ce-toggle">
        <input type="checkbox" id="netflix-brevity" ${
          ce.netflixBrevity ? "checked" : ""
        } />
        <span class="ce-toggle-switch" aria-hidden="true"></span>
        <span class="ce-toggle-text">Brevity</span>
      </label>`
    : "";
  const toggles =
    top10Toggle || brevityToggle
      ? `<div class="ce-filter-toggles">${top10Toggle}${brevityToggle}</div>`
      : "";
  return `
    <div class="ce-filter" role="group" aria-label="Filter Netflix releases">
      ${typeBar}${toggles}
    </div>`;
}

function sportFilterBar(allItems) {
  const counts = new Map();
  for (const i of allItems) {
    const sport = i.sport || "Sports";
    counts.set(sport, (counts.get(sport) || 0) + 1);
  }
  const sports = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0])
  );
  if (!sports.length) return "";
  // Reset stale filter if that sport vanished after a refresh.
  if (ce.sportFilter !== "all" && !counts.has(ce.sportFilter)) {
    ce.sportFilter = "all";
  }
  const chips = [
    { id: "all", label: "All", count: allItems.length },
    ...sports.map(([id, count]) => ({ id, label: id, count })),
  ];
  return `
    <div class="ce-filter" role="group" aria-label="Filter by sport">
      ${chips
        .map(
          (f) => `
        <button type="button" class="ce-filter-chip ${
          ce.sportFilter === f.id ? "is-on" : ""
        }" data-sfilter="${escapeHtml(f.id)}">${escapeHtml(
            f.label
          )} <span class="ce-filter-count">${f.count}</span></button>`
        )
        .join("")}
    </div>`;
}

function ensureNewsQuiz() {
  const source = briefingQuizItems();
  if (!source.length) return null;
  if (!ce.newsQuiz || !ce.newsQuiz.questions?.length) {
    const built = buildMovieQuestions(
      source.map((q) => ({ ...q, _batch: 1, _film: sectionLabel(q.section) }))
    );
    const notesById = new Map(source.map((q) => [q.id, q.note || ""]));
    ce.newsQuiz = {
      questions: built.map((q) => ({ ...q, note: notesById.get(q.id) || "" })),
      index: 0,
      score: 0,
      answered: 0,
      picked: null,
    };
  }
  return ce.newsQuiz;
}

function renderNewsQuizBody() {
  const qState = ensureNewsQuiz();
  if (!qState || !qState.questions.length) {
    return `<p class="lede">No weekly quiz questions are ready yet.</p>`;
  }
  const total = qState.questions.length;
  if (qState.index >= total) {
    const pct = Math.round((qState.score / total) * 100);
    return `
      <div class="quiz-shell ce-news-quiz-done">
        <p class="quiz-film">Weekly news quiz complete</p>
        <p class="quiz-prompt">You got ${qState.score} of ${total} (${pct}%).</p>
        <div class="setup-actions">
          <button type="button" class="primary-btn" id="ce-quiz-restart">Quiz again</button>
          <a class="secondary-btn" href="${href(["current-events"])}">Back to briefing</a>
        </div>
      </div>`;
  }
  const q = qState.questions[qState.index];
  const picked = qState.picked;
  const isCorrect = picked !== null && q.choices[picked] === q.correct;
  const choicesHtml = q.choices
    .map((choice, i) => {
      let cls = "choice-btn";
      if (picked !== null) {
        if (choice === q.correct) cls += " is-correct";
        else if (i === picked) cls += " is-wrong";
      }
      return `
        <button type="button" class="${cls}" data-ce-choice="${i}" ${
          picked !== null ? "disabled" : ""
        }>
          <span class="choice-letter">${String.fromCharCode(65 + i)}</span>
          <span class="choice-text">${escapeHtml(choice)}</span>
        </button>`;
    })
    .join("");
  const feedbackHtml =
    picked !== null
      ? `
        <div class="quiz-feedback ${isCorrect ? "is-correct" : "is-wrong"}">
          <p class="feedback-verdict">${
            isCorrect ? "Correct!" : `Answer: ${escapeHtml(q.correct)}`
          }</p>
          ${q.note ? `<p class="feedback-detail">${escapeHtml(q.note)}</p>` : ""}
          <div class="feedback-actions">
            <button type="button" class="primary-btn" id="ce-quiz-next">${
              qState.index + 1 < total ? "Next question" : "See score"
            }</button>
          </div>
        </div>`
      : "";
  return `
    <div class="quiz-shell ce-news-quiz">
      <div class="quiz-progress" aria-live="polite">
        <span>Question ${qState.index + 1} / ${total}</span>
        <span>Score: ${qState.score} / ${qState.answered}</span>
      </div>
      ${q.film ? `<p class="quiz-film">${escapeHtml(q.film)}</p>` : ""}
      <p class="quiz-prompt">${escapeHtml(q.prompt)}</p>
      <div class="quiz-answer-dock">
        <div class="choice-list">${choicesHtml}</div>
        ${feedbackHtml}
      </div>
    </div>`;
}

function renderBody() {
  if (ce.tab === "quiz") {
    return renderNewsQuizBody();
  }
  if (ce.tab === "briefing") {
    const payload = briefingPayload();
    const allItems = briefingWindowItems(payload.items || []);
    const items = briefingItems();
    const rankedBy =
      payload.curated
        ? "Curated for Tuesday pub trivia across world, deaths, sports, and entertainment."
        : "Balanced across world, notable deaths, sports, and entertainment.";
    const runDay = fmtBriefingRunDay(payload.generatedAt || ce.briefing?.generatedAt);
    const quizCount = briefingQuizItems().length;
    const quizBtn = quizCount
      ? ` <a class="ce-inline-quiz" href="${href(["current-events", "quiz"])}">Quiz this week’s news (${quizCount}) →</a>`
      : "";
    const runNote = runDay
      ? `<p class="ce-briefing-ran">Briefing last ran <strong>${escapeHtml(
          runDay
        )}</strong> — the most likely Tuesday trivia stories across world, deaths, sports, and pop culture.${quizBtn}</p>`
      : "";
    const sportBar =
      ce.briefingFilter === "sports" ? briefingSportFilterBar(allItems) : "";
    const filters = `<div class="ce-filters">${briefingFilterBar(allItems)}${sportBar}</div>`;
    if (!items.length) {
      return `${runNote}${filters}<p class="lede">Nothing found for this filter in the current window.</p>`;
    }
    const featuredCap = payload.curatedCount || BRIEFING_FEATURED;
    const featured = items.slice(0, featuredCap);
    const rest = items.slice(featuredCap);
    const archive = rest.length
      ? ce.briefingShowAll
        ? `<section class="ce-archive">
        <div class="ce-archive-head">
          <h3 class="ce-archive-title">More ranked stories</h3>
          <button type="button" class="text-btn" id="ce-briefing-toggle">Hide extra stories</button>
        </div>
        ${briefingListHtml(rest, items)}
      </section>`
        : `<p class="ce-archive-more">
        <button type="button" class="secondary-btn" id="ce-briefing-toggle">Show more stories (${items.length})</button>
      </p>`
      : "";
    const scope = `Top ${featured.length} of ${items.length} stories`;
    return `
    ${runNote}
    <p class="ce-window">Covering ${fmtRange(payload.windowStart, payload.windowEnd)} · ${scope} · ${rankedBy} People, titles, numbers, and places are in <strong>bold</strong>.</p>
    ${filters}
    ${briefingListHtml(featured, items)}
    ${archive}`;
  }
  if (ce.tab === "feed") {
    const allLive = combinedLiveItems();
    const items = liveFeedItems();
    const win = feedWindow();
    const sportBar =
      ce.feedFilter === "sports" ? sportFilterBar(allLive.filter((i) => i.section === "sports")) : "";
    const filters = `<div class="ce-filters">${feedFilterBar(allLive)}${sportBar}</div>`;
    if (!items.length) {
      return `${filters}<p class="lede">Nothing found for this filter in the current window.</p>`;
    }
    const idxOf = (item) => {
      const i = items.indexOf(item);
      return i < 0 ? 0 : i;
    };
    const cards =
      ce.feedFilter === "all"
        ? groupedCardsHtml(items, idxOf, storyCard)
        : `<div class="ce-list">${items.map((item, i) => storyCard(item, i)).join("")}</div>`;
    return `
    <p class="ce-window">Covering ${fmtRange(win.windowStart, win.windowEnd)} · ${
      items.length
    } stories · Rolling sports, entertainment, and world headlines, newest first.</p>
    ${filters}
    ${cards}`;
  }
  const payload = ce.data.netflix;
  if (!payload) return `<p class="error">No data for this section yet.</p>`;
  const items = activeItems();
  const filterBar = netflixFilterBar([...(payload.items || [])]);
  if (!items.length) {
    return `${filterBar}<p class="lede">Nothing found for this filter in the current window.</p>`;
  }
  return `
    <p class="ce-window">Covering ${fmtRange(payload.windowStart, payload.windowEnd)} · ${
      items.length
    } releases</p>
    ${filterBar}
    <div class="ce-grid">${items.map(netflixCard).join("")}</div>`;
}

function speechPanelHtml() {
  if (!ce.canSpeak) {
    return `
      <section class="speech-panel ce-speech" aria-label="Read aloud">
        <p class="speech-status">Read-aloud needs a browser with speech synthesis (Chrome/Edge/Brave/Safari) and sound allowed.</p>
      </section>`;
  }
  const savedRate = getSavedRate();
  const savedUri = getSavedVoiceUri();
  const savedItemDelay = getSavedItemDelay();
  const tabLabel =
    ce.mode === "netflix"
      ? "Netflix"
      : visibleTabs().find((s) => s.id === ce.tab)?.label || "";
  const listenHint =
    ce.mode === "netflix"
      ? "Hear Netflix originals from the last four weeks, newest first."
      : ce.tab === "briefing"
      ? "Hear the top briefing stories, quiz-sticky answers first."
      : ce.tab === "feed"
      ? "Hear the live sports, entertainment, and world feed, newest first."
      : `Hear the ${tabLabel} feed like a news brief, newest first.`;
  return `
    <section class="speech-panel ce-speech" aria-label="Read aloud">
      <input type="checkbox" class="speech-fold" id="speech-fold-ce" aria-label="Show read-aloud options" />
      <div class="speech-panel-head">
        <label class="speech-fold-label" for="speech-fold-ce">Read aloud</label>
        <div class="speech-copy">
          <p class="speech-kicker speech-kicker-wide">Read aloud</p>
          <p class="speech-lede speech-lede-wide">${escapeHtml(listenHint)}</p>
        </div>
        <div class="speech-actions" role="group" aria-label="Playback">
          <button type="button" class="speech-btn speech-btn-primary" id="ce-listen">Listen</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="ce-prev" aria-label="Previous" title="Previous" disabled>${MEDIA_ICONS.prev}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="ce-pause" data-speech-pause-btn aria-label="Pause" title="Pause" disabled>${MEDIA_ICONS.pause}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="ce-next" aria-label="Next" title="Next" disabled>${MEDIA_ICONS.next}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="ce-stop" aria-label="Stop" title="Stop">${MEDIA_ICONS.stop}</button>
        </div>
      </div>
      <div class="speech-panel-body">
        <p class="speech-lede speech-lede-mobile">${escapeHtml(listenHint)}</p>
        <div class="speech-settings">
        <label class="voice-field">
          <span>Voice</span>
          <select id="ce-voice-select" ${ce.canSpeak ? "" : "disabled"}>
            ${
              ce.canSpeak
                ? voiceSelectOptionsHtml(ce.voices, savedUri)
                : `<option>No voices found</option>`
            }
          </select>
        </label>
        <label class="voice-field">
          <span>Speed</span>
          <select id="ce-rate-select">
            <option value="0.8" ${savedRate === 0.8 ? "selected" : ""}>Slower</option>
            <option value="0.9" ${savedRate === 0.9 ? "selected" : ""}>Natural</option>
            <option value="1" ${savedRate === 1 ? "selected" : ""}>Faster</option>
          </select>
        </label>
        <label class="voice-field">
          <span>Between items</span>
          <select id="ce-item-delay-select">${itemDelayOptionsHtml(savedItemDelay)}</select>
        </label>
      </div>
      <p class="speech-status" id="ce-speech-status">${escapeHtml(
        voiceQualityTip(ce.voices)
      )}</p>
      </div>
    </section>`;
}

function render() {
  if (!ce.root) return;
  if (ce.mode !== "netflix" && ce.tab !== "briefing" && ce.tab !== "feed" && ce.tab !== "quiz") {
    ce.tab = "briefing";
  }
  const updated = latestGeneratedAt();
  const canRefresh = isLocalHost();
  ce.root.innerHTML = `
    ${crumbsHtml(
      ce.mode === "netflix"
        ? [{ label: "Netflix", href: href(["netflix"]) }]
        : [
            { label: "News Feed", href: href(["current-events"]) },
            ...(ce.tab === "feed"
              ? [{ label: "Live feed", href: href(["current-events", "feed"]) }]
              : ce.tab === "quiz"
                ? [{ label: "Weekly quiz", href: href(["current-events", "quiz"]) }]
                : []),
          ],
      escapeHtml
    )}
    <div class="ce-head">
      <div>
        <h2 class="section-title">${ce.mode === "netflix" ? "Netflix" : "News Feed"}</h2>
        <p class="lede">${
          ce.mode === "netflix"
            ? "Netflix originals from the last four weeks. Filter by shows or movies."
            : "Briefing surfaces the most likely Tuesday trivia stories across world news, notable deaths, sports milestones, and entertainment. Live feed is the rolling headlines."
        }</p>
      </div>
      <div class="ce-refresh-wrap">
        ${updated ? `<span class="ce-updated">Updated ${timeAgo(updated)}</span>` : ""}
        ${
          canRefresh
            ? `<button type="button" class="ce-refresh" id="ce-refresh" ${ce.refreshing ? "disabled" : ""}>
          <span class="ce-refresh-icon ${ce.refreshing ? "is-spinning" : ""}">⟳</span>
          ${ce.refreshing ? "Refreshing…" : "Refresh"}
        </button>`
            : ""
        }
      </div>
    </div>
    ${ce.notice ? `<p class="ce-notice">${escapeHtml(ce.notice)}</p>` : ""}
    ${ce.tab === "quiz" ? "" : speechPanelHtml()}
    ${
      ce.mode === "netflix"
        ? ""
        : `<div class="ce-tabs" role="tablist">
      ${visibleTabs()
        .map((s) => {
          const tabHref =
            s.id === "feed"
              ? href(["current-events", "feed"])
              : s.id === "quiz"
                ? href(["current-events", "quiz"])
                : href(["current-events"]);
          return `
        <a role="tab" class="ce-tab ${s.id === ce.tab ? "is-active" : ""}"
          href="${tabHref}" data-tab="${s.id}" aria-selected="${s.id === ce.tab}">${s.label}</a>`;
        })
        .join("")}
    </div>`
    }
    <div class="ce-body">${renderBody()}</div>
  `;

  ce.root.querySelectorAll(".ce-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopPlayback();
    });
  });

  document.getElementById("netflix-top10")?.addEventListener("change", (e) => {
    stopPlayback();
    ce.netflixTop10 = e.target.checked;
    window.scrollTo(0, 0);
    render();
  });

  document.getElementById("netflix-brevity")?.addEventListener("change", (e) => {
    stopPlayback();
    ce.netflixBrevity = e.target.checked;
    saveNetflixBrevity(ce.netflixBrevity);
    render();
  });

  ce.root.querySelectorAll(".ce-filter-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopPlayback();
      if (btn.dataset.nfilter) ce.netflixFilter = btn.dataset.nfilter;
      if (btn.dataset.sfilter) ce.sportFilter = btn.dataset.sfilter;
      if (btn.dataset.bfilter) {
        ce.briefingFilter = btn.dataset.bfilter;
        ce.briefingSportFilter = "all";
        ce.briefingShowAll = false;
      }
      if (btn.dataset.bwindow) {
        ce.briefingWindow = btn.dataset.bwindow;
        ce.briefingShowAll = false;
      }
      if (btn.dataset.ffilter) {
        ce.feedFilter = btn.dataset.ffilter;
        if (btn.dataset.ffilter !== "sports") ce.sportFilter = "all";
      }
      if (btn.dataset.bsfilter) {
        ce.briefingFilter = "sports";
        ce.briefingSportFilter = btn.dataset.bsfilter;
        ce.briefingShowAll = false;
      }
      window.scrollTo(0, 0);
      render();
    });
  });

  document.getElementById("ce-briefing-toggle")?.addEventListener("click", () => {
    stopPlayback();
    ce.briefingShowAll = !ce.briefingShowAll;
    render();
  });

  ce.root.querySelectorAll("[data-ce-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qState = ce.newsQuiz;
      if (!qState || qState.picked !== null) return;
      const idx = Number(btn.dataset.ceChoice);
      const q = qState.questions[qState.index];
      qState.picked = idx;
      qState.answered += 1;
      if (q.choices[idx] === q.correct) qState.score += 1;
      render();
    });
  });

  document.getElementById("ce-quiz-next")?.addEventListener("click", () => {
    if (!ce.newsQuiz) return;
    ce.newsQuiz.index += 1;
    ce.newsQuiz.picked = null;
    window.scrollTo(0, 0);
    render();
  });

  document.getElementById("ce-quiz-restart")?.addEventListener("click", () => {
    ce.newsQuiz = null;
    window.scrollTo(0, 0);
    render();
  });

  document.getElementById("ce-refresh")?.addEventListener("click", refreshData);

  ce.root.querySelectorAll(".ce-speak").forEach((btn) => {
    btn.addEventListener("click", () => {
      unlockSpeech();
      playItems([Number(btn.dataset.speak)]);
    });
  });

  ce.root.querySelectorAll("img.ce-poster").forEach((img) => {
    img.addEventListener("error", () => {
      const ph = document.createElement("div");
      ph.className = "ce-poster ce-poster-empty";
      ph.setAttribute("aria-hidden", "true");
      img.replaceWith(ph);
    });
  });

  if (ce.canSpeak) bindSpeechControls();
}

/* ---------------- playback ---------------- */

function statusEl() {
  return document.getElementById("ce-speech-status");
}

function setSpeakingUI(active, message = "") {
  ce.playing = active;
  const listenBtn = document.getElementById("ce-listen");
  const prevBtn = document.getElementById("ce-prev");
  const pauseBtn = document.getElementById("ce-pause");
  const nextBtn = document.getElementById("ce-next");
  const stopBtn = document.getElementById("ce-stop");
  if (listenBtn) {
    listenBtn.disabled = active;
    listenBtn.classList.toggle("is-playing", active);
  }
  if (prevBtn) prevBtn.disabled = !active;
  if (pauseBtn) {
    pauseBtn.disabled = !active;
    if (!active) {
      pauseBtn.innerHTML = MEDIA_ICONS.pause;
      pauseBtn.setAttribute("aria-label", "Pause");
      pauseBtn.title = "Pause";
      pauseBtn.classList.remove("is-paused");
    }
  }
  if (nextBtn) nextBtn.disabled = !active;
  if (stopBtn) {
    stopBtn.disabled = !active;
    stopBtn.classList.toggle("is-active-stop", active);
  }
  ce.root?.querySelector(".ce-speech")?.classList.toggle("is-live", active);
  const status = statusEl();
  if (status) {
    status.textContent =
      message || (ce.canSpeak ? voiceQualityTip(ce.voices) : "");
  }
  if (!active) {
    ce.root?.querySelectorAll(".ce-card.is-speaking").forEach((c) => {
      c.classList.remove("is-speaking");
    });
  }
}

function highlightCard(index) {
  ce.root?.querySelectorAll(".ce-card").forEach((c) => {
    c.classList.toggle("is-speaking", Number(c.dataset.idx) === index);
  });
  ce.root
    ?.querySelector(`.ce-card[data-idx="${index}"]`)
    ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function playItems(indices) {
  if (!ce.canSpeak) return;
  const items = activeItems();
  const chosen = indices.filter((i) => items[i]).map((i) => items[i]);
  const lines = chosen.map((it) => speechLineFor(it));
  const captions = chosen.map((it) => ({
    kicker: [it.section, it.source].filter(Boolean).join(" · ") || "News",
    text: String(it.title || it.headline || "").trim(),
    note: String(it.why || it.summary || "").trim(),
  }));
  if (!lines.length) return;
  setSpeakingUI(true, "Starting…");
  try {
    await speakLines(lines, {
      voiceUri: document.getElementById("ce-voice-select")?.value || getSavedVoiceUri(),
      rate: Number(document.getElementById("ce-rate-select")?.value || getSavedRate()),
      itemDelaySec: Number(
        document.getElementById("ce-item-delay-select")?.value ?? getSavedItemDelay()
      ),
      captions,
      onStartLine: (lineIndex) => highlightCard(indices[lineIndex]),
      onStatus: (msg) => {
        const status = statusEl();
        if (status) status.textContent = msg;
      },
      onEnd: () => setSpeakingUI(false, ""),
    });
    setSpeakingUI(false, "");
  } catch (err) {
    setSpeakingUI(false, err.message);
  }
}

function stopPlayback() {
  stopSpeech();
  setSpeakingUI(false, "");
}

function bindSpeechControls() {
  document.getElementById("ce-listen")?.addEventListener("click", () => {
    unlockSpeech();
    const items = activeItems();
    const n =
      ce.tab === "briefing" && !ce.briefingShowAll
        ? Math.min(BRIEFING_FEATURED, items.length)
        : items.length;
    playItems(items.slice(0, n).map((_, i) => i));
  });
  document.getElementById("ce-prev")?.addEventListener("click", () => prevSpeechItem());
  document.getElementById("ce-pause")?.addEventListener("click", () => toggleSpeechPause());
  document.getElementById("ce-next")?.addEventListener("click", () => nextSpeechItem());
  document.getElementById("ce-stop")?.addEventListener("click", stopPlayback);
  document.getElementById("ce-voice-select")?.addEventListener("change", (e) => {
    saveVoiceUri(e.target.value);
    stopPlayback();
    const status = statusEl();
    if (status) {
      status.textContent = `Voice set to “${e.target.selectedOptions[0]?.text || "selected"}”.`;
    }
  });
  document.getElementById("ce-rate-select")?.addEventListener("change", (e) => {
    saveRate(Number(e.target.value));
  });
  document.getElementById("ce-item-delay-select")?.addEventListener("change", (e) => {
    saveItemDelay(Number(e.target.value));
  });
}

/* ---------------- refresh ---------------- */

async function refreshData() {
  // Local-only: the live static site has no refresh endpoint to call.
  if (ce.refreshing || !isLocalHost()) return;
  stopPlayback();
  ce.refreshing = true;
  ce.notice = "";
  render();
  try {
    // One-click live refresh is available when the app is served by
    // scripts/serve.mjs; static servers (python http.server) 404 here.
    const res = await fetch("/api/refresh-current-events", { method: "POST" });
    if (!res.ok) throw new Error("no live endpoint");
    const payload = await res.json();
    ce.data = {
      ...ce.data,
      netflix: payload.netflix ?? ce.data.netflix,
      sports: payload.sports ?? ce.data.sports,
      entertainment: payload.entertainment ?? ce.data.entertainment,
      world: payload.world ?? ce.data.world,
      deaths: payload.deaths ?? ce.data.deaths,
    };
    ce.briefing = payload.briefing || ce.briefing;
    ce.newsQuiz = null;
    ce.notice = "Live data pulled just now.";
  } catch {
    await loadForMode(true);
    ce.notice =
      "Showing the latest saved data. For a live refresh, serve the app with: node scripts/serve.mjs (or run ./refresh-current-events.command first).";
  } finally {
    ce.refreshing = false;
    render();
  }
}

/* ---------------- entry ---------------- */

export async function renderCurrentEvents({ els, mode = "news", tab } = {}) {
  const nextMode = mode === "netflix" ? "netflix" : "news";
  const nextTab =
    nextMode === "netflix"
      ? "netflix"
      : tab === "feed"
        ? "feed"
        : tab === "quiz"
          ? "quiz"
          : "briefing";
  if (ce.mode !== nextMode || ce.tab !== nextTab) {
    stopPlayback();
    if (nextTab === "quiz") ce.newsQuiz = null;
  }
  ce.root = els.currentEvents;
  ce.mode = nextMode;
  ce.tab = nextTab;
  ce.notice = "";
  ce.canSpeak = speechSupported();
  const needsLoad =
    ce.mode === "netflix" ? !ce.data.netflix : !ce.data.sports || !ce.data.entertainment;
  if (needsLoad) {
    ce.root.innerHTML = `<p class="lede">${
      ce.mode === "netflix" ? "Loading Netflix…" : "Loading News Feed…"
    }</p>`;
    try {
      await loadForMode();
    } catch (err) {
      ce.root.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
      return;
    }
  }
  if (ce.canSpeak && !ce.voices.length) {
    ce.voices = await listEnglishVoices();
    const savedUri = getSavedVoiceUri();
    if (!savedUri) {
      const defaultUri = await getDefaultBrowserVoiceUri();
      if (defaultUri) saveVoiceUri(defaultUri);
    }
  }
  render();
}
