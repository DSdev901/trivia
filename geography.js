/** Geography map quizzes: study, pin, name, type, capitals, flags. */

import { crumbsHtml, href, toSlug } from "./routes.js";

const PACKS_PATH = "data/geography/packs.json";
const MAPS = {
  continents: "data/geography/maps/continents.svg",
  "continents-oceans": "data/geography/maps/continents-oceans.svg",
  "world-countries": "data/geography/maps/world-countries.svg",
  "us-states": "data/geography/maps/us-states.svg",
  "canada-provinces": "data/geography/maps/canada-provinces.svg",
  "world-physical": "data/geography/maps/world-physical.svg",
  "na-physical": "data/geography/maps/na-physical.svg",
  "nba-teams": "data/geography/maps/nba-teams.svg",
  "mlb-teams": "data/geography/maps/mlb-teams.svg",
  "nhl-teams": "data/geography/maps/nhl-teams.svg",
  "mls-teams": "data/geography/maps/mls-teams.svg",
};

const ISO_CONT = {
  US: "NA", CA: "NA", MX: "NA", GT: "NA", BZ: "NA", SV: "NA", HN: "NA", NI: "NA",
  CR: "NA", PA: "NA", CU: "NA", JM: "NA", HT: "NA", DO: "NA", BS: "NA", TT: "NA",
  BB: "NA", GD: "NA", LC: "NA", VC: "NA", AG: "NA", KN: "NA", DM: "NA", GL: "NA",
  BR: "SA", AR: "SA", CL: "SA", PE: "SA", CO: "SA", VE: "SA", EC: "SA", BO: "SA",
  PY: "SA", UY: "SA", GY: "SA", SR: "SA", GF: "SA", FK: "SA",
  IS: "EU", IE: "EU", GB: "EU", PT: "EU", ES: "EU", FR: "EU", BE: "EU", NL: "EU",
  LU: "EU", DE: "EU", CH: "EU", AT: "EU", LI: "EU", IT: "EU", SM: "EU", VA: "EU",
  MT: "EU", MC: "EU", AD: "EU", PL: "EU", CZ: "EU", SK: "EU", HU: "EU", SI: "EU",
  HR: "EU", BA: "EU", RS: "EU", ME: "EU", MK: "EU", AL: "EU", GR: "EU", BG: "EU",
  RO: "EU", MD: "EU", UA: "EU", BY: "EU", LT: "EU", LV: "EU", EE: "EU", FI: "EU",
  SE: "EU", NO: "EU", DK: "EU", XK: "EU",
  MA: "AF", EH: "AF", DZ: "AF", TN: "AF", LY: "AF", EG: "AF", SD: "AF", SS: "AF",
  TD: "AF", NE: "AF", ML: "AF", MR: "AF", SN: "AF", GM: "AF", GW: "AF", GN: "AF",
  SL: "AF", LR: "AF", CI: "AF", GH: "AF", TG: "AF", BJ: "AF", NG: "AF", BF: "AF",
  CM: "AF", GQ: "AF", GA: "AF", CG: "AF", CD: "AF", CF: "AF", AO: "AF", ZM: "AF",
  MW: "AF", MZ: "AF", ZW: "AF", BW: "AF", NA: "AF", ZA: "AF", LS: "AF", SZ: "AF",
  MG: "AF", MU: "AF", SC: "AF", KM: "AF", DJ: "AF", ER: "AF", ET: "AF", SO: "AF",
  KE: "AF", UG: "AF", RW: "AF", BI: "AF", TZ: "AF", ST: "AF", CV: "AF",
  RU: "AS", TR: "AS", CY: "AS", GE: "AS", AM: "AS", AZ: "AS", KZ: "AS", UZ: "AS",
  TM: "AS", KG: "AS", TJ: "AS", AF: "AS", PK: "AS", IN: "AS", NP: "AS", BT: "AS",
  BD: "AS", LK: "AS", MV: "AS", CN: "AS", MN: "AS", KP: "AS", KR: "AS", JP: "AS",
  TW: "AS", VN: "AS", LA: "AS", KH: "AS", TH: "AS", MM: "AS", MY: "AS", SG: "AS",
  BN: "AS", ID: "AS", PH: "AS", TL: "AS", IR: "AS", IQ: "AS", SY: "AS", LB: "AS",
  IL: "AS", PS: "AS", JO: "AS", SA: "AS", YE: "AS", OM: "AS", AE: "AS", QA: "AS",
  BH: "AS", KW: "AS",
  AU: "OC", NZ: "OC", PG: "OC", SB: "OC", VU: "OC", NC: "OC", FJ: "OC", TO: "OC",
  WS: "OC", KI: "OC", TV: "OC", NR: "OC", PW: "OC", FM: "OC", MH: "OC",
};

const LANDLOCKED = new Set([
  "AD", "AF", "AM", "AT", "AZ", "BY", "BF", "BI", "BO", "BT", "BW", "CF", "CH",
  "CZ", "ET", "HU", "KG", "KZ", "LA", "LI", "LS", "LU", "MD", "MK", "ML", "MN",
  "MW", "NE", "NP", "PY", "RS", "RW", "SK", "SM", "SS", "SZ", "TD", "TJ", "TM",
  "UG", "UZ", "VA", "XK", "ZM", "ZW",
]);

/** Pacific countries/territories that stay specks on a real-scale world map. */
const PACIFIC_ISLAND_IDS = new Set([
  "FJ", "SB", "VU", "WS", "TO", "TV", "NR", "PW", "MH", "FM", "KI",
  "AS", "CK", "PF", "GU", "NC", "NU", "MP", "PN", "TK", "WF",
]);
const PACIFIC_MICRO_IDS = new Set([
  "NR", "TV", "PW", "WS", "TO", "TK", "NU", "AS", "GU", "MP", "WF", "PN", "CK",
]);
const PACIFIC_CHAIN_IDS = new Set(["KI", "FM", "MH", "PF"]);
const PACIFIC_MARK_DRAW_PX = 5.5;
const PACIFIC_LAND_SEE_PX = 22;

/** Pin and Type are the main map modes; the rest are practice variants. */
const MODE_META = {
  pin: {
    label: "Pin",
    blurb: "Find the named place on the map. Three tries, then the answer is shown.",
  },
  type: {
    label: "Type",
    blurb: "Type the name of the highlighted place.",
  },
  outline: {
    label: "Outlines",
    blurb: "Identify the place from its silhouette.",
  },
  name: {
    label: "Name",
    blurb: "A place is highlighted — choose its name from four options.",
  },
  choice: {
    label: "Multiple choice",
    blurb: "A place is highlighted — pick the matching answer from four options.",
  },
  capitals: {
    label: "Capitals",
    blurb: "Name the capital of the highlighted state, province, or country.",
  },
  abbr: {
    label: "Abbreviations",
    blurb: "Match names and two-letter postal codes.",
  },
  reverse: {
    label: "Reverse",
    blurb: "See the capital or flag — pick the country.",
  },
  study: {
    label: "Study",
    blurb: "Click places on the map or list to learn names and facts.",
  },
};

const geo = {
  root: null,
  groups: [],
  packs: [],
  group: null,
  section: null,
  pack: null,
  items: [],
  mapSvg: "",
  mode: null,
  queue: [],
  index: 0,
  correct: 0,
  wrong: 0,
  missed: [],
  runRetry: null,
  answered: false,
  selectedId: null,
  _mapLabel: null,
  _focusHalo: false,
  _panLimit: null,
  _zoomAnim: 0,
  _pinMisses: 0,
  _pinMissTimer: 0,
  largestCities: null,
  _citiesPromise: null,
  capitalDots: null,
  _capitalDotsPromise: null,
  allItems: [],
  mapSvgBare: "",
  waterFiltersByPack: {},
  _typeVp: null,
  _typeSettle: [],
};

const WATER_FILTER_KEYS = ["river", "lake", "ocean"];
const WATER_FILTER_LABELS = {
  river: "Rivers",
  lake: "Lakes",
  ocean: "Ocean & coasts",
};

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistractors(pool, correct, count, keyFn = (x) => x) {
  const correctKey = keyFn(correct);
  return shuffle(pool.filter((x) => keyFn(x) !== correctKey)).slice(0, count);
}

function normalizeAnswer(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\bst\b/g, "saint")
    .replace(/\s+/g, " ")
    .replace(/^the /, "")
    .trim();
}

const ANSWER_ALIAS_GROUPS = [
  ["united states", "usa", "us", "america", "united states of america"],
  ["united kingdom", "uk", "britain", "great britain", "england"],
  ["south korea", "republic of korea"],
  ["north korea", "dprk", "democratic peoples republic of korea"],
  ["united arab emirates", "uae"],
  ["washington d c", "washington dc", "dc"],
  ["czechia", "czech republic"],
  ["myanmar", "burma"],
  ["eswatini", "swaziland"],
  ["cabo verde", "cape verde"],
  ["ivory coast", "cote d ivoire", "cote divoire"],
  ["timor leste", "east timor"],
  ["north macedonia", "macedonia"],
  ["bosnia and herzegovina", "bosnia"],
  ["dr congo", "drc", "congo kinshasa", "democratic republic of the congo"],
  ["congo", "republic of the congo", "congo brazzaville"],
  ["vatican city", "vatican", "holy see"],
  ["netherlands", "holland"],
  ["yangtze chang jiang", "yangtze", "yangtze river", "chang jiang", "changjiang"],
  ["yellow river huang he", "yellow river", "huang he", "huanghe"],
  ["denali mount mckinley", "denali", "mount mckinley", "mt mckinley", "mckinley"],
  ["sea of japan east sea", "sea of japan", "east sea"],
  ["great wall of china", "great wall"],
  ["statue of liberty", "liberty"],
  ["christ the redeemer", "cristo redentor"],
  ["saint basil s cathedral", "st basil s cathedral", "st basils"],
  ["leptis magna", "leptis"],
  ["amur heilong jiang", "amur", "heilong jiang"],
  ["malabo", "ciudad de la paz", "oyala"],
  ["mbabane", "lobamba"],
  ["gqeberha port elizabeth", "gqeberha", "port elizabeth"],
  ["laayoun", "laayoune", "el aaiun", "el aioun"],
  ["n djamena", "ndjamena"],
  ["marrakesh", "marrakech"],
  ["addis ababa", "addis abeba"],
  ["kyiv", "kiev"],
  ["odessa", "odesa"],
  ["chennai madras", "chennai", "madras"],
  ["kolkata", "calcutta"],
  ["mumbai", "bombay"],
  ["ho chi minh city", "saigon", "ho chi minh"],
  ["beijing", "peking"],
  ["ulan bator", "ulaanbaatar"],
  ["aarhus", "arhus"],
  ["turkiye", "turkey"],
  ["micronesia", "federated states of micronesia", "the federated states of micronesia"],
  ["newfoundland and labrador", "newfoundland"],
  ["prince edward island", "pei"],
  ["saint john s", "saint johns", "st johns"],
  ["greater sudbury", "sudbury"],
  ["sault ste marie", "sault saint marie", "the soo"],
  ["northwest territories", "nwt"],
];

function answerNameParts(s) {
  return String(s || "")
    .split(",")
    .map((part) => normalizeAnswer(part.replace(/\([^)]*\)/g, " ")))
    .filter(Boolean);
}

function answersAliased(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  return ANSWER_ALIAS_GROUPS.some((group) => group.includes(a) && group.includes(b));
}

function answersMatch(input, expected, { kind } = {}) {
  const a = normalizeAnswer(input);
  const b = normalizeAnswer(expected);
  if (!a || !b) return false;
  if (answersAliased(a, b)) return true;
  const aParts = answerNameParts(input);
  const bParts = answerNameParts(expected);
  if (
    (aParts.length > 1 || bParts.length > 1) &&
    aParts.some((part) => bParts.some((other) => answersAliased(part, other)))
  ) {
    return true;
  }
  if (b === "washington d c" && a === "washington") return true;
  const strippedA = a.replace(
    /\b(river|mountains?|mt|mount|desert|sea|lake|ocean|range|strait|gulf|falls?|peninsula|canal)\b/g,
    " "
  ).replace(/\s+/g, " ").trim();
  const strippedB = b.replace(
    /\b(river|mountains?|mt|mount|desert|sea|lake|ocean|range|strait|gulf|falls?|peninsula|canal)\b/g,
    " "
  ).replace(/\s+/g, " ").trim();
  if (strippedA && strippedA.length >= 4 && strippedA === strippedB) return true;
  if (kind === "teams") {
    const last = b.split(" ").filter(Boolean).pop();
    if (last && last.length >= 4 && a === last) return true;
  }
  return false;
}

function byId(id) {
  return geo.items.find((i) => i.id === id) || null;
}

function currentItem() {
  return geo.queue[geo.index] || null;
}

function remaining() {
  return Math.max(0, geo.queue.length - geo.index);
}

function injectFeatureMarkers(svgText, items) {
  let svg = svgText.replace(/\sclass="geo-region[^"]*"/g, ' class="geo-land-bg"');
  const water = items.length > 0 && items.every((it) => it.kind === "water");
  const r = water
    ? items.length > 40
      ? 2.7
      : 3.05
    : items.length > 40
      ? 2
      : 2.35;
  const markers = items
    .filter((it) => Number.isFinite(it.x) && Number.isFinite(it.y))
    .map((it) => {
      const kind = it.kind ? ` geo-marker-${it.kind}` : "";
      return `<g class="geo-pin" data-id="${it.id}">
        <circle class="geo-marker-hit" cx="${it.x}" cy="${it.y}" r="${r}"/>
        <circle id="${it.id}" data-id="${it.id}" class="geo-region geo-marker${kind}" cx="${it.x}" cy="${it.y}" r="${r}" data-base-r="${r}"/>
      </g>`;
    })
    .join("\n  ");
  return svg.replace(/<\/svg>\s*$/i, `  ${markers}\n</svg>`);
}

function ensureMarkerPins(host) {
  const svg = host?.querySelector("svg");
  if (!svg || svg.dataset.geoPinsWrapped === "1") return;
  const NS = "http://www.w3.org/2000/svg";
  svg.querySelectorAll(".geo-region.geo-marker").forEach((el) => {
    if (el.closest(".geo-pin")) return;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "geo-pin");
    const id = el.dataset.id || el.id;
    if (id) g.setAttribute("data-id", id);
    const hit = document.createElementNS(NS, "circle");
    hit.setAttribute("class", "geo-marker-hit");
    hit.setAttribute("cx", el.getAttribute("cx") || "0");
    hit.setAttribute("cy", el.getAttribute("cy") || "0");
    hit.setAttribute("r", el.getAttribute("r") || "3");
    if (!el.dataset.baseR) el.dataset.baseR = el.getAttribute("r") || "3";
    el.parentNode?.insertBefore(g, el);
    g.append(hit, el);
  });
  svg.dataset.geoPinsWrapped = "1";
}

/** Nudge stacked pins apart so overlapping features stay separately tappable. */
function spreadClosePins(host) {
  if (isWaterPack()) return;
  const svg = host?.querySelector("svg");
  if (!svg || svg.dataset.geoPinsSpread === "1") return;
  if (!host.isConnected) return;
  const rect = svg.getBoundingClientRect();
  if (rect.width < 8) {
    requestAnimationFrame(() => spreadClosePins(host));
    return;
  }
  const pins = [...svg.querySelectorAll(".geo-pin")];
  if (pins.length < 2) {
    svg.dataset.geoPinsSpread = "1";
    return;
  }
  const vb = viewBoxParts(svg.getAttribute("viewBox"));
  const unit = vb.w / rect.width;
  const minDist = 22 * unit;
  const maxNudge = 28 * unit;
  const pts = [];
  for (const g of pins) {
    const c = g.querySelector(".geo-region") || g.querySelector("circle");
    if (!c) continue;
    const x = parseFloat(c.getAttribute("cx"));
    const y = parseFloat(c.getAttribute("cy"));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    pts.push({
      c,
      hit: g.querySelector(".geo-marker-hit"),
      x,
      y,
      ox: x,
      oy: y,
    });
  }
  for (let iter = 0; iter < 14; iter += 1) {
    let moved = false;
    for (let i = 0; i < pts.length; i += 1) {
      for (let j = i + 1; j < pts.length; j += 1) {
        const a = pts[i];
        const b = pts[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d < 1e-6) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        if (d >= minDist) continue;
        const push = (minDist - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const p of pts) {
    const ndx = p.x - p.ox;
    const ndy = p.y - p.oy;
    const n = Math.hypot(ndx, ndy);
    if (n > maxNudge) {
      p.x = p.ox + (ndx / n) * maxNudge;
      p.y = p.oy + (ndy / n) * maxNudge;
    }
    const x = trimNum(p.x);
    const y = trimNum(p.y);
    p.c.setAttribute("cx", x);
    p.c.setAttribute("cy", y);
    if (p.hit) {
      p.hit.setAttribute("cx", x);
      p.hit.setAttribute("cy", y);
    }
  }
  svg.dataset.geoPinsSpread = "1";
}

async function loadLargestCities() {
  if (geo.largestCities) return geo.largestCities;
  if (!geo._citiesPromise) {
    geo._citiesPromise = fetch("data/geography/largest-cities.json")
      .then((res) =>
        res.ok ? res.json() : { countries: {}, countryNames: {}, us: {}, ca: {} }
      )
      .catch(() => ({ countries: {}, countryNames: {}, us: {}, ca: {} }));
  }
  geo.largestCities = await geo._citiesPromise;
  return geo.largestCities;
}

async function loadCapitalDots() {
  if (geo.capitalDots) return geo.capitalDots;
  if (!geo._capitalDotsPromise) {
    geo._capitalDotsPromise = fetch("data/geography/capital-dots.json")
      .then((res) => (res.ok ? res.json() : { countries: {}, us: {}, ca: {} }))
      .catch(() => ({ countries: {}, us: {}, ca: {} }));
  }
  geo.capitalDots = await geo._capitalDotsPromise;
  return geo.capitalDots;
}

async function loadPack(packMeta) {
  const [res] = await Promise.all([
    fetch(`data/geography/${packMeta.id}.json`),
    loadLargestCities(),
    loadCapitalDots(),
  ]);
  if (!res.ok) throw new Error(`Failed to load ${packMeta.id}`);
  const data = await res.json();
  geo.pack = { ...packMeta, ...data };
  geo.allItems = data.items || [];
  applyWaterItemFilters();
  geo.mapSvg = "";
  geo.mapSvgBare = "";
  geo._baseViewBox = null;
  geo._packViewBox = null;
  geo._panLimit = null;
  if (packMeta.map && MAPS[packMeta.map]) {
    const mapRes = await fetch(MAPS[packMeta.map]);
    if (!mapRes.ok) throw new Error(`Failed to load map ${packMeta.map}`);
    let svg = await mapRes.text();
    svg = svg.replace(/<\?xml[^>]*>/i, "").trim();
    // Let CSS own fills so quiz countries share one color
    svg = svg.replace(/\sfill="[^"]*"/gi, "");
    geo.mapSvgBare = svg;
    if (geo.pack?.overlay === "markers") {
      svg = injectFeatureMarkers(svg, geo.items);
    }
    geo.mapSvg = svg;
  }
}

function quizKind() {
  return geo.pack?.quiz || "places";
}

function isWaterPack() {
  const id = (geo.pack?.id || "").toLowerCase();
  const name = (geo.pack?.name || "").toLowerCase();
  if (
    /(^|-)(rivers|lakes|waterways)(-|$)/.test(id) ||
    /\b(rivers|lakes|waterways)\b/.test(name)
  ) {
    return true;
  }
  const items = geo.items || [];
  return items.length > 0 && items.every((it) => it.kind === "water");
}

function inferWaterTypeClient(name) {
  const n = String(name || "");
  if (
    /\b(Lake|Reservoir|Lagoon|Laguna|Étang)\b/i.test(n) ||
    /^(Aral|Caspian|Tonlé Sap|Issyk-Kul|Balkhash)/i.test(n)
  ) {
    return "lake";
  }
  if (/\b(Ocean|Sea|Gulf|Strait|Bay|Channel|Sound|Bight|Passage|Cove|Canal|Mandeb|Port)\b/i.test(n)) {
    return "ocean";
  }
  return "river";
}

function itemWaterType(item) {
  return item?.waterType || inferWaterTypeClient(item?.name);
}

function waterFiltersForPack() {
  const id = geo.pack?.id || "";
  if (!geo.waterFiltersByPack[id]) {
    geo.waterFiltersByPack[id] = { river: true, lake: true, ocean: true };
  }
  return geo.waterFiltersByPack[id];
}

function waterFilterCounts() {
  const counts = { river: 0, lake: 0, ocean: 0 };
  for (const it of geo.allItems || []) {
    const type = itemWaterType(it);
    if (counts[type] != null) counts[type] += 1;
  }
  return counts;
}

function waterFilterBarHtml() {
  if (!isWaterPack()) return "";
  const filters = waterFiltersForPack();
  const counts = waterFilterCounts();
  return `<div class="geo-water-filters ce-filter" role="group" aria-label="Waterway types">
    <div class="ce-filter-toggles">
      ${WATER_FILTER_KEYS.map((key) => {
        const on = filters[key] !== false;
        const count = counts[key] || 0;
        return `<label class="ce-toggle">
          <input type="checkbox" data-water-filter="${key}" ${on ? "checked" : ""} ${
            count ? "" : "disabled"
          } />
          <span class="ce-toggle-switch" aria-hidden="true"></span>
          <span>${WATER_FILTER_LABELS[key]}${
            count ? ` <span class="ce-filter-count">(${count})</span>` : ""
          }</span>
        </label>`;
      }).join("")}
    </div>
  </div>`;
}

function applyWaterItemFilters() {
  const source = geo.allItems?.length ? geo.allItems : geo.items;
  geo.allItems = source || [];
  if (!isWaterPack()) {
    geo.items = [...geo.allItems];
    return;
  }
  const filters = waterFiltersForPack();
  geo.items = geo.allItems.filter((it) => filters[itemWaterType(it)]);
  if (geo.mapSvgBare && geo.pack?.overlay === "markers") {
    geo.mapSvg = injectFeatureMarkers(geo.mapSvgBare, geo.items);
    geo._packViewBox = null;
    geo._panLimit = null;
    const host = geo.root?.querySelector("#geo-map");
    if (host) delete host.dataset.geoFitted;
  }
}

function bindWaterFilters(scope = geo.root) {
  if (!scope || !isWaterPack()) return;
  scope.querySelectorAll("[data-water-filter]").forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.waterFilter;
      if (!key) return;
      const filters = waterFiltersForPack();
      const next = { ...filters, [key]: input.checked };
      if (!WATER_FILTER_KEYS.some((row) => next[row])) {
        input.checked = true;
        return;
      }
      filters[key] = input.checked;
      applyWaterItemFilters();
      renderPackModes();
    });
  });
}

function waterwaysAliasId(id) {
  if (!id || id === "great-lakes") return "";
  if (/-(rivers|lakes)$/.test(id)) return id.replace(/-(rivers|lakes)$/, "-waterways");
  return "";
}

function isOutlineView() {
  return geo.mode === "outline" || quizKind() === "outlines";
}

function playUsesMap() {
  return (
    Boolean(geo.mapSvg) &&
    ["pin", "name", "type", "capitals", "outline", "choice"].includes(geo.mode)
  );
}

function playHighlightsTarget(afterAnswer = false) {
  if (!playUsesMap()) return false;
  if (geo.mode === "pin") return afterAnswer;
  return true;
}

function capitalQuizShowsDot() {
  if (geo.pack?.overlay === "markers") return false;
  if (isOutlineView()) return false;
  if (quizKind() === "flags") return false;
  if (geo.mode === "capitals") return true;
  if (quizKind() === "capitals") {
    return ["type", "name", "choice", "study", "pin"].includes(geo.mode);
  }
  if (geo.mode === "study") return true;
  return false;
}

function capitalDotTargetId(activeId, flash = null) {
  if (!capitalQuizShowsDot()) return "";
  if (geo.mode === "pin" && !geo.answered) return "";
  if (flash?.correctId) return flash.correctId;
  return activeId || "";
}

function capitalDotRecord(item) {
  const data = geo.capitalDots;
  if (!data || !item?.id) return null;
  const map = geo.pack?.map;
  if (map === "us-states") return data.us?.[item.id] || null;
  if (map === "canada-provinces") return data.ca?.[item.id] || null;
  return data.countries?.[item.id] || null;
}

function capitalDotXY(host, item) {
  const rec = capitalDotRecord(item);
  if (!rec) return null;
  if (Number.isFinite(rec.x) && Number.isFinite(rec.y)) {
    return { x: rec.x, y: rec.y };
  }
  if (!Number.isFinite(rec.fx) || !Number.isFinite(rec.fy)) return null;
  const el = regionsForId(host, item.id)[0];
  if (!el || typeof el.getBBox !== "function") return null;
  let box;
  try {
    box = el.getBBox();
  } catch {
    return null;
  }
  if (!box.width || !box.height) return null;
  return {
    x: box.x + rec.fx * box.width,
    y: box.y + rec.fy * box.height,
  };
}

function syncCapitalDot(host) {
  if (!host) return;
  host.querySelectorAll(".geo-capital-dot").forEach((n) => n.remove());
  const id = host.dataset.geoCapitalId || "";
  const item = id ? byId(id) : null;
  if (!item?.capital || !capitalQuizShowsDot()) return;
  const svg = host.querySelector("svg");
  const pt = svg ? capitalDotXY(host, item) : null;
  if (!pt) return;
  const vb = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  const unit = vb.width / Math.max(rect.width, 1);
  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "geo-capital-dot");
  g.setAttribute("pointer-events", "none");
  g.setAttribute("aria-hidden", "true");
  const halo = document.createElementNS(NS, "circle");
  halo.setAttribute("class", "geo-capital-dot-halo");
  halo.setAttribute("cx", String(pt.x));
  halo.setAttribute("cy", String(pt.y));
  halo.setAttribute("r", String(7.2 * unit));
  const core = document.createElementNS(NS, "circle");
  core.setAttribute("class", "geo-capital-dot-core");
  core.setAttribute("cx", String(pt.x));
  core.setAttribute("cy", String(pt.y));
  core.setAttribute("r", String(3.8 * unit));
  g.append(halo, core);
  svg.appendChild(g);
}

function packItemIds() {
  return new Set(geo.items.map((i) => i.id));
}

function resetMapViewBox() {
  const svg = geo.root?.querySelector("#geo-map svg");
  if (!svg) return;
  const vb = geo._packViewBox || geo._baseViewBox;
  if (vb) svg.setAttribute("viewBox", vb);
  geo._panLimit = vb || geo._panLimit;
  syncMapReset();
}

function viewBoxParts(raw) {
  const [x, y, w, h] = String(raw || "0 0 1000 520")
    .trim()
    .split(/\s+/)
    .map(Number);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    w: w > 0 ? w : 1000,
    h: h > 0 ? h : 520,
  };
}

function panLimitBox() {
  return viewBoxParts(geo._panLimit || geo._packViewBox || geo._baseViewBox);
}

function clampViewBox(vb) {
  const limit = panLimitBox();
  let { x, y, w, h } = vb;
  if (w > limit.w + 0.05 || h > limit.h + 0.05) {
    const s = Math.min(limit.w / w, limit.h / h, 1);
    w *= s;
    h *= s;
  }
  if (w >= limit.w - 0.05) x = limit.x + (limit.w - w) / 2;
  else x = Math.min(Math.max(x, limit.x), limit.x + limit.w - w);
  if (h >= limit.h - 0.05) y = limit.y + (limit.h - h) / 2;
  else y = Math.min(Math.max(y, limit.y), limit.y + limit.h - h);
  return { x, y, w, h };
}

function ensureBaseViewBox(svg) {
  if (!geo._baseViewBox) {
    geo._baseViewBox =
      svg.getAttribute("viewBox") ||
      `0 0 ${svg.width?.baseVal?.value || 1000} ${svg.height?.baseVal?.value || 520}`;
  }
}

const PATH_NUM_RE = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const CLUSTER_GAP = 45;
const DATELINE_FRACTION = 0.45;
const WIDE_COUNTRY_FRACTION = 0.3;

function trimNum(n) {
  return String(Math.round(n * 1000) / 1000);
}

function pairsFromPath(d) {
  const nums = [];
  String(d).replace(PATH_NUM_RE, (n) => {
    nums.push(parseFloat(n));
    return n;
  });
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  return pts;
}

function boxFromPts(pts) {
  if (!pts.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    area: Math.max(0.01, (maxX - minX) * (maxY - minY)),
  };
}

function subpathRecords(d) {
  return String(d)
    .split(/(?=[Mm])/)
    .filter((chunk) => /^[Mm]/.test(chunk))
    .map((raw) => {
      const box = boxFromPts(pairsFromPath(raw));
      return box ? { ...box, raw } : null;
    })
    .filter(Boolean);
}

function circleRecord(el) {
  const cx = parseFloat(el.getAttribute("cx"));
  const cy = parseFloat(el.getAttribute("cy"));
  const r = parseFloat(el.getAttribute("r") || "5") || 5;
  if (Number.isNaN(cx) || Number.isNaN(cy)) return null;
  return {
    minX: cx - r,
    minY: cy - r,
    maxX: cx + r,
    maxY: cy + r,
    cx,
    cy,
    area: 4 * r * r,
  };
}

function elementParts(el) {
  if (el.tagName.toLowerCase() === "circle") {
    const rec = circleRecord(el);
    return rec ? [rec] : [];
  }
  const d = el.getAttribute("d");
  return d ? subpathRecords(d) : [];
}

function rectDist(a, b) {
  const dx = Math.max(0, b.minX - a.maxX, a.minX - b.maxX);
  const dy = Math.max(0, b.minY - a.maxY, a.minY - b.maxY);
  return Math.hypot(dx, dy);
}

function clusterParts(parts, gap = CLUSTER_GAP) {
  const n = parts.length;
  if (!n) return [];
  const parent = parts.map((_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      if (rectDist(parts[i], parts[j]) <= gap) {
        const ri = find(i);
        const rj = find(j);
        if (ri !== rj) parent[rj] = ri;
      }
    }
  }
  const groups = new Map();
  parts.forEach((part, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(part);
  });
  return [...groups.values()]
    .map((group) => {
      const minX = Math.min(...group.map((p) => p.minX));
      const minY = Math.min(...group.map((p) => p.minY));
      const maxX = Math.max(...group.map((p) => p.maxX));
      const maxY = Math.max(...group.map((p) => p.maxY));
      return {
        minX,
        minY,
        maxX,
        maxY,
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
        area: group.reduce((sum, p) => sum + p.area, 0),
      };
    })
    .sort((a, b) => b.area - a.area);
}

function mainlandForEl(el) {
  return clusterParts(elementParts(el))[0] || null;
}

/** Skip specks (Prince Edward Islands, etc.) that inflate a country's bbox. */
function compactMainlandForEl(el, core = null) {
  const parts = elementParts(el);
  if (!parts.length) return null;
  const maxA = Math.max(...parts.map((p) => p.area));
  const kept = parts.filter((p) => p.area >= maxA * 0.02);
  const clusters = clusterParts(kept.length ? kept : parts);
  if (!clusters.length) return null;
  if (!core || clusters.length === 1) return clusters[0];
  let nearest = clusters[0];
  let nearestD = Infinity;
  for (const c of clusters) {
    const d = Math.hypot(c.cx - core.x, c.cy - core.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = c;
    }
  }
  const largest = clusters[0];
  const far = Math.hypot(largest.cx - core.x, largest.cy - core.y);
  if (far > Math.max(nearestD * 1.8, 70)) return nearest;
  return largest;
}

function clipWideBox(box, core, mapW) {
  if (!box || !core || !mapW) return box;
  const w = box.maxX - box.minX;
  if (w < mapW * 0.18) return box;
  const reach = mapW * 0.14;
  const minX = Math.max(box.minX, core.x - reach);
  const maxX = Math.min(box.maxX, core.x + reach);
  if (maxX - minX < 8) return box;
  return {
    ...box,
    minX,
    maxX,
    cx: (minX + maxX) / 2,
    area: (maxX - minX) * Math.max(0, box.maxY - box.minY),
  };
}

function regionsForId(host, id) {
  return [...host.querySelectorAll(`.geo-region[data-id="${CSS.escape(id)}"]`)];
}

function sourceRegionsForId(host, id) {
  return regionsForId(host, id).filter((el) => !el.classList.contains("geo-island-mark"));
}

function bboxUnion(boxes) {
  if (!boxes.length) return null;
  return {
    minX: Math.min(...boxes.map((b) => b.minX)),
    minY: Math.min(...boxes.map((b) => b.minY)),
    maxX: Math.max(...boxes.map((b) => b.maxX)),
    maxY: Math.max(...boxes.map((b) => b.maxY)),
  };
}

function unwrapDx(cx, coreX, mapW) {
  if (cx - coreX > mapW * DATELINE_FRACTION) return -mapW;
  if (coreX - cx > mapW * DATELINE_FRACTION) return mapW;
  return 0;
}

function shiftPathXs(d, dx) {
  let expectingX = true;
  return String(d).replace(PATH_NUM_RE, (num) => {
    if (expectingX) {
      expectingX = false;
      return trimNum(parseFloat(num) + dx);
    }
    expectingX = true;
    return num;
  });
}

function packCorePoint(host, ids) {
  const cxs = [];
  const cys = [];
  for (const id of ids) {
    sourceRegionsForId(host, id).forEach((el) => {
      const m = mainlandForEl(el);
      if (!m) return;
      cxs.push(m.cx);
      cys.push(m.cy);
    });
  }
  if (!cxs.length) return null;
  cxs.sort((a, b) => a - b);
  cys.sort((a, b) => a - b);
  return {
    x: cxs[Math.floor(cxs.length / 2)],
    y: cys[Math.floor(cys.length / 2)],
  };
}

function mapSize(svg) {
  const raw = (geo._baseViewBox || svg.getAttribute("viewBox") || "0 0 1000 520")
    .split(/\s+/)
    .map(Number);
  return { mapW: raw[2] || 1000, mapH: raw[3] || 520 };
}

function isWorldCountriesMap() {
  return geo.pack?.map === "world-countries";
}

function packFitBounds(host, ids, { mapW, mapH, core }) {
  const boxes = [];
  for (const id of ids) {
    sourceRegionsForId(host, id).forEach((el) => {
      const m = mainlandForEl(el);
      if (!m) return;
      let { minX, minY, maxX, maxY, cx, cy } = m;
      const dx = core ? unwrapDx(cx, core.x, mapW) : 0;
      if (dx) {
        minX += dx;
        maxX += dx;
        cx += dx;
      }
      if (maxX - minX > mapW * WIDE_COUNTRY_FRACTION) return;
      boxes.push({ minX, minY, maxX, maxY, cx, cy });
    });
  }
  if (!boxes.length) return { useFullMap: true };
  const cxs = boxes.map((b) => b.cx).sort((a, b) => a - b);
  const cys = boxes.map((b) => b.cy).sort((a, b) => a - b);
  const mx = cxs[Math.floor(cxs.length / 2)];
  const my = cys[Math.floor(cys.length / 2)];
  const dists = boxes.map((b) => Math.hypot(b.cx - mx, b.cy - my)).sort((a, b) => a - b);
  const mad = dists[Math.floor(dists.length / 2)] || 1;
  const radius = Math.max(200, mad * 3);
  let kept = boxes.filter((b) => Math.hypot(b.cx - mx, b.cy - my) <= radius);
  if (kept.length < Math.max(2, Math.floor(boxes.length * 0.4))) kept = boxes;
  const bounds = bboxUnion(kept);
  if (!bounds) return { useFullMap: true };
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  if (w > mapW * 0.62 && h > mapH * 0.55) return { useFullMap: true };
  return bounds;
}

function simpleBoundsForIds(host, ids) {
  const boxes = [];
  for (const id of ids) {
    sourceRegionsForId(host, id).forEach((el) => {
      try {
        const b = el.getBBox();
        if (!b.width && !b.height) return;
        boxes.push({
          minX: b.x,
          minY: b.y,
          maxX: b.x + b.width,
          maxY: b.y + b.height,
        });
      } catch {
        /* ignore */
      }
    });
  }
  return bboxUnion(boxes);
}

function markerSpan(pts) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
}

function markerFitScale(pts) {
  const { w, h } = markerSpan(pts);
  return Math.min(390 / Math.max(w, 1), 500 / Math.max(h, 1));
}

/** Far island groups (Hawaii, Alaska) stay reachable by pan, not the opening camera. */
function markerCameraIds(host, ids) {
  // Pin mode asks you to find every marker, so none may start off-screen
  // (Western Australia, Honolulu and the Denmark Strait were cropped out).
  if (geo.mode === "pin") return ids;
  const pts = [];
  for (const id of ids) {
    const a = regionAnchor(host, id);
    if (a) pts.push({ id, x: a.x, y: a.y });
  }
  if (pts.length < 8) return ids;
  const keep = new Set(pts.map((p) => p.id));
  let current = pts;
  for (let pass = 0; pass < 4; pass += 1) {
    let best = null;
    for (const axis of ["x", "y"]) {
      const sorted = [...current].sort((a, b) => a[axis] - b[axis]);
      const span = sorted[sorted.length - 1][axis] - sorted[0][axis];
      if (span <= 0) continue;
      for (let i = 0; i < sorted.length - 1; i += 1) {
        const gap = sorted[i + 1][axis] - sorted[i][axis];
        if (gap < span * 0.42) continue;
        const left = sorted.slice(0, i + 1);
        const right = sorted.slice(i + 1);
        const small = left.length <= right.length ? left : right;
        if (small.length > 2) continue;
        const trial = current.filter((p) => !small.some((s) => s.id === p.id));
        if (trial.length < Math.max(6, Math.floor(pts.length * 0.72))) continue;
        const gain = markerFitScale(trial) / markerFitScale(current);
        if (gain > 1.08 && (!best || gain > best.gain)) {
          best = { gain, drop: small.map((p) => p.id) };
        }
      }
    }
    if (!best) break;
    best.drop.forEach((id) => keep.delete(id));
    current = current.filter((p) => keep.has(p.id));
  }
  return current.map((p) => p.id);
}

function mainlandBoundsForIds(host, ids) {
  const boxes = [];
  for (const id of ids) {
    sourceRegionsForId(host, id).forEach((el) => {
      const m = compactMainlandForEl(el);
      if (m) boxes.push(m);
    });
  }
  return bboxUnion(boxes);
}

function unwrapPackRegions(host, svg) {
  if (!isWorldCountriesMap() || host.dataset.geoUnwrapped === "1") return;
  const ids = [...packItemIds()];
  if (ids.length < 3) return;
  const { mapW, mapH } = mapSize(svg);
  const core = packCorePoint(host, ids);
  if (!core) return;
  const preview = packFitBounds(host, ids, { mapW, mapH, core });
  if (!preview || preview.useFullMap) return;

  ids.forEach((id) => {
    sourceRegionsForId(host, id).forEach((el) => {
      if (el.tagName.toLowerCase() === "circle") {
        const rec = circleRecord(el);
        if (!rec) return;
        const dx = unwrapDx(rec.cx, core.x, mapW);
        if (dx) {
          const nx = trimNum(rec.cx + dx);
          el.setAttribute("cx", nx);
          const hit = el.closest(".geo-pin")?.querySelector(".geo-marker-hit");
          if (hit) hit.setAttribute("cx", nx);
        }
        return;
      }
      const d = el.getAttribute("d");
      if (!d) return;
      const next = d
        .split(/(?=[Mm])/)
        .map((chunk) => {
          if (!/^[Mm]/.test(chunk)) return chunk;
          const rec = subpathRecords(chunk)[0];
          if (!rec) return chunk;
          const dx = unwrapDx(rec.cx, core.x, mapW);
          return dx ? shiftPathXs(chunk, dx) : chunk;
        })
        .join("");
      if (next !== d) el.setAttribute("d", next);
    });
  });
  host.dataset.geoUnwrapped = "1";
}

function coverOcean(svg, minX, minY, w, h) {
  const rect = svg.querySelector("rect.geo-ocean-bg");
  if (!rect) return;
  const pad = 250;
  rect.setAttribute("x", String(minX - pad));
  rect.setAttribute("y", String(minY - pad));
  rect.setAttribute("width", String(w + pad * 2));
  rect.setAttribute("height", String(h + pad * 2));
}

const PLACE_ZOOM = 0.35;

function pullbackPadRatio(padRatio) {
  return ((1 + 2 * padRatio) / PLACE_ZOOM - 1) / 2;
}

function packFitPadRatio() {
  if (isWaterPack()) return 0.22;
  if (geo.pack?.overlay === "markers") return 0.12;
  if (isOceaniaIslandPack()) return 0.08;
  return 0.03;
}

function paddedViewBox(bounds, padRatio) {
  const { minX, minY, maxX, maxY } = bounds;
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const markers = geo.pack?.overlay === "markers";
  const minPad = markers ? 16 : 8;
  const padX = Math.max(minPad, bw * padRatio);
  const padY = Math.max(minPad, bh * padRatio);
  const minSpan = markers ? 0 : 30 / PLACE_ZOOM;
  return {
    x: minX - padX,
    y: minY - padY,
    w: Math.max(minSpan, bw + padX * 2),
    h: Math.max(minSpan, bh + padY * 2),
  };
}

function viewBoxAttr(vb) {
  return `${vb.x} ${vb.y} ${vb.w} ${vb.h}`;
}

function unionViewBox(a, b) {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.w, b.x + b.w);
  const maxY = Math.max(a.y + a.h, b.y + b.h);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function expandViewBox(vb, ratio) {
  const padX = Math.max(0, vb.w * ratio);
  const padY = Math.max(0, vb.h * ratio);
  return { x: vb.x - padX, y: vb.y - padY, w: vb.w + padX * 2, h: vb.h + padY * 2 };
}

function intersectViewBox(a, b) {
  const minX = Math.max(a.x, b.x);
  const minY = Math.max(a.y, b.y);
  const maxX = Math.min(a.x + a.w, b.x + b.w);
  const maxY = Math.min(a.y + a.h, b.y + b.h);
  if (maxX - minX < 1 || maxY - minY < 1) return b;
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function fullMapViewBox() {
  return viewBoxParts(geo._baseViewBox || geo._packViewBox);
}

function applyViewBox(svg, bounds, padRatio, storeAsPack) {
  const vb = paddedViewBox(bounds, padRatio);
  svg.setAttribute("viewBox", viewBoxAttr(vb));
  coverOcean(svg, vb.x, vb.y, vb.w, vb.h);
  if (storeAsPack) geo._packViewBox = viewBoxAttr(vb);
  geo._panLimit = viewBoxAttr(vb);
  return vb;
}

function allRegionIds(host) {
  return [
    ...new Set(
      [...host.querySelectorAll(".geo-region")]
        .map((el) => el.dataset.id || el.id)
        .filter(Boolean)
    ),
  ];
}

function quizBoundsForIds(host, ids, { mapW, mapH, core, coreOnly = false } = {}) {
  const boxes = [];
  for (const id of ids) {
    sourceRegionsForId(host, id).forEach((el) => {
      const m = compactMainlandForEl(el, core);
      if (!m) return;
      let { minX, minY, maxX, maxY, cx, cy, area } = m;
      const dx = core ? unwrapDx(cx, core.x, mapW || 1000) : 0;
      if (dx) {
        minX += dx;
        maxX += dx;
        cx += dx;
      }
      let box = { minX, minY, maxX, maxY, cx, cy, area };
      if (coreOnly) box = clipWideBox(box, core, mapW);
      boxes.push(box);
    });
  }
  const used = coreOnly ? coreLandBoxes(boxes) : boxes;
  let bounds = bboxUnion(used);
  if (coreOnly && bounds && used.length < boxes.length) {
    bounds = keepDroppedInView(bounds, boxes.filter((b) => !used.includes(b)));
  }
  if (!bounds) return { useFullMap: true };
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  if (mapW && mapH && w > mapW * 0.62 && h > mapH * 0.55) return { useFullMap: true };
  return bounds;
}

/**
 * The core framing drops outliers so the main cluster is bigger, but every
 * quiz place must still start on screen (Iceland, Cyprus, Cape Verde, Morocco
 * were off-screen on phones). Small outliers are included whole; big ones
 * only by the edge nearest the core.
 */
function keepDroppedInView(bounds, dropped) {
  let { minX, minY, maxX, maxY } = bounds;
  const coreSpan = Math.max(maxX - minX, maxY - minY);
  for (const b of dropped) {
    const bw = b.maxX - b.minX;
    const bh = b.maxY - b.minY;
    if (Math.max(bw, bh) <= coreSpan * 0.25) {
      minX = Math.min(minX, b.minX);
      minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX);
      maxY = Math.max(maxY, b.maxY);
      continue;
    }
    // Large place: bring in the strip nearest the core, ~25% of its size deep.
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const nx = Math.min(Math.max(cx, b.minX), b.maxX);
    const ny = Math.min(Math.max(cy, b.minY), b.maxY);
    const px = nx + Math.sign(b.cx - nx) * bw * 0.25;
    const py = ny + Math.sign(b.cy - ny) * bh * 0.25;
    minX = Math.min(minX, px);
    minY = Math.min(minY, py);
    maxX = Math.max(maxX, px);
    maxY = Math.max(maxY, py);
  }
  return { ...bounds, minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function coreLandBoxes(boxes) {
  if (isOceaniaIslandPack()) return boxes;
  if (boxes.length < 8) return boxes;
  const cxs = boxes.map((b) => b.cx).sort((a, b) => a - b);
  const cys = boxes.map((b) => b.cy).sort((a, b) => a - b);
  const mx = cxs[Math.floor(cxs.length / 2)];
  const my = cys[Math.floor(cys.length / 2)];
  const maxA = Math.max(...boxes.map((b) => b.area || 0));
  const dists = boxes.map((b) => Math.hypot(b.cx - mx, b.cy - my));
  const mad =
    [...dists].sort((a, b) => a - b)[Math.floor(dists.length / 2)] || 1;
  const kept = boxes.filter((b, i) => {
    const huge = (b.area || 0) >= maxA * 0.25;
    if (huge && dists[i] > mad * 1.7) return false;
    if ((b.area || 0) >= maxA * 0.04) return true;
    return dists[i] <= mad * 1.7;
  });
  if (kept.length < Math.max(4, Math.floor(boxes.length * 0.65))) return boxes;
  return kept;
}

function boundsForFitIds(host, svg, ids, { coreOnly = false } = {}) {
  if (geo.pack?.overlay === "markers") return simpleBoundsForIds(host, ids);
  if (isWorldCountriesMap()) {
    if (ids.length <= 1) return mainlandBoundsForIds(host, ids);
    const { mapW, mapH } = mapSize(svg);
    const core = packCorePoint(host, ids);
    return quizBoundsForIds(host, ids, { mapW, mapH, core, coreOnly });
  }
  return simpleBoundsForIds(host, ids);
}

/** Extra land the player can pan into; the camera still fits only quiz places. */
function panIdsForPack(host, inPack) {
  const ids = [...inPack];
  if (!host || geo.pack?.overlay === "markers") return ids;

  const all = allRegionIds(host);
  if (ids.length && all.length && ids.length < all.length * 0.85) {
    if (geo.pack?.map === "us-states" || geo.pack?.map === "canada-provinces") return all;
    if (!isWorldCountriesMap()) return all;
  }

  if (!isWorldCountriesMap()) return ids;
  const conts = new Set(ids.map((id) => ISO_CONT[id]).filter(Boolean));
  if (conts.size !== 1) return ids;
  const contIds = Object.keys(ISO_CONT).filter((iso) => ISO_CONT[iso] === [...conts][0]);
  if (!contIds.length || ids.length >= contIds.length * 0.85) return ids;
  return contIds;
}

function fitMapToIds(ids, { padRatio = 0.12, storeAsPack = false, panIds = null } = {}) {
  const host = geo.root?.querySelector("#geo-map");
  const svg = host?.querySelector("svg");
  if (!host || !svg) return;
  ensureBaseViewBox(svg);
  unwrapPackRegions(host, svg);

  const cameraIds =
    geo.pack?.overlay === "markers" ? markerCameraIds(host, ids) : ids;
  const bounds = boundsForFitIds(host, svg, cameraIds, { coreOnly: true });
  if (!bounds || bounds.useFullMap) {
    resetMapViewBox();
    if (storeAsPack) geo._packViewBox = geo._baseViewBox;
    geo._panLimit = geo._packViewBox || geo._baseViewBox;
    return;
  }

  const packVb = applyViewBox(svg, bounds, padRatio, storeAsPack);
  const panSource = panIds?.length ? panIds : ids;
  const panBounds = boundsForFitIds(host, svg, panSource);
  const full = expandViewBox(fullMapViewBox(), 0.04);
  const water = isWaterPack();
  let panVb = expandViewBox(packVb, water ? 1.2 : 0.35);
  if (panBounds?.useFullMap) panVb = full;
  else if (panBounds) {
    panVb = unionViewBox(
      panVb,
      paddedViewBox(panBounds, Math.max(padRatio, water ? 1.05 : 0.45))
    );
    panVb = intersectViewBox(panVb, full);
  }
  panVb = unionViewBox(packVb, panVb);
  geo._panLimit = viewBoxAttr(panVb);
  coverOcean(svg, panVb.x, panVb.y, panVb.w, panVb.h);
}

function paintMap(activeId = null, { dimOthers = false, flash = null } = {}) {
  const host = geo.root?.querySelector("#geo-map");
  if (!host) return;
  ensureMarkerPins(host);
  const outline = isOutlineView() && activeId;
  const correctId = flash?.correctId ?? (flash?.ok ? flash.id : null);
  const wrongId = flash?.wrongId ?? (flash && flash.ok === false ? flash.id : null);
  host.classList.toggle("is-outline-mode", Boolean(outline));
  host.classList.toggle("is-feature-map", geo.pack?.overlay === "markers");
  host.classList.toggle("is-water-pack", isWaterPack());
  const inPack = packItemIds();
  const scopePack = inPack.size > 0 && Boolean(geo.mapSvg) && !outline;
  host.classList.toggle("is-region-scope", scopePack);
  host.querySelectorAll(".geo-region").forEach((el) => {
    const id = el.dataset.id || el.id;
    if (outline) {
      const on = id === activeId;
      el.classList.toggle("is-silhouette", on);
      el.classList.toggle("is-hidden-outline", !on);
      el.classList.toggle("is-out", false);
      el.classList.toggle("is-active", on);
      el.classList.toggle("is-dim", false);
      el.classList.toggle("is-correct", correctId === id);
      el.classList.toggle("is-wrong", wrongId === id);
      return;
    }
    el.classList.toggle("is-silhouette", false);
    el.classList.toggle("is-hidden-outline", false);
    const out = scopePack && !inPack.has(id);
    el.classList.toggle("is-out", out);
    el.classList.toggle("is-active", !out && id === activeId && !correctId && !wrongId);
    el.classList.toggle(
      "is-dim",
      !out && dimOthers && id !== activeId && id !== correctId && id !== wrongId
    );
    el.classList.toggle("is-correct", !out && correctId === id);
    el.classList.toggle("is-wrong", !out && wrongId === id && Boolean(correctId));
    el.classList.toggle("is-miss-flash", !out && wrongId === id && !correctId);
  });
  host.querySelectorAll(".geo-island-link").forEach((el) => {
    const id = el.dataset.id;
    const out = scopePack && !inPack.has(id);
    el.classList.toggle("is-active", !out && id === activeId && !correctId && !wrongId);
    el.classList.toggle(
      "is-dim",
      !out && dimOthers && id !== activeId && id !== correctId && id !== wrongId
    );
    el.classList.toggle("is-correct", !out && correctId === id);
    el.classList.toggle("is-wrong", !out && wrongId === id && Boolean(correctId));
    el.classList.toggle("is-miss-flash", !out && wrongId === id && !correctId);
  });
  if (outline) {
    if (host.dataset.geoOutlineId !== activeId) {
      fitMapToIds([activeId], { padRatio: pullbackPadRatio(0.05) });
      host.dataset.geoOutlineId = activeId;
    }
  } else if (scopePack) {
    if (host.dataset.geoFitted !== "1") {
      const packIds = [...inPack];
      fitMapToIds(packIds, {
        padRatio: packFitPadRatio(),
        storeAsPack: !geo._packViewBox,
        panIds: panIdsForPack(host, inPack),
      });
      if (geo._packViewBox) {
        host.querySelector("svg")?.setAttribute("viewBox", geo._packViewBox);
      }
      host.dataset.geoFitted = "1";
    }
  } else {
    resetMapViewBox();
  }
  if (!outline) {
    ensureBorderOverlay(host);
    syncTinyIslandScale(host);
    spreadClosePins(host);
  }
  host.dataset.geoCapitalId = capitalDotTargetId(activeId, flash);
  if (outline) setMapLabel(host, null);
  else if (correctId) {
    scheduleFocusPlace(host, correctId);
  } else if (geo.mode === "study" && activeId) {
    const svg = host.querySelector("svg");
    stopFocusZoom();
    if (svg && geo._packViewBox) svg.setAttribute("viewBox", geo._packViewBox);
    scheduleFocusPlace(host, activeId);
  } else if (!geo.mode && activeId) {
    scheduleFocusPlace(host, activeId);
  } else if (wrongId) {
    geo._focusHalo = false;
    setMapLabel(host, wrongId, { miss: true });
    syncTinyHitPads(host);
  } else {
    setMapLabel(host, null);
    syncTinyHitPads(host);
  }
  syncCapitalDot(host);
  paintBorderRivers(host, activeId || correctId);
  syncMapReset(host);
  requestAnimationFrame(() => {
    if (host.isConnected) {
      syncCapitalDot(host);
      syncMapReset(host);
    }
  });
}

function clientToSvgPoint(svg, clientX, clientY) {
  try {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const p = pt.matrixTransform(ctm.inverse());
      if (Number.isFinite(p.x) && Number.isFinite(p.y)) return { x: p.x, y: p.y };
    }
  } catch {
    /* fall through */
  }
  const rect = svg.getBoundingClientRect();
  const vb = viewBoxParts(svg.getAttribute("viewBox"));
  return {
    x: vb.x + ((clientX - rect.left) / Math.max(rect.width, 1)) * vb.w,
    y: vb.y + ((clientY - rect.top) / Math.max(rect.height, 1)) * vb.h,
  };
}

function usesMarkerPins(host) {
  return geo.pack?.overlay === "markers" || Boolean(host?.querySelector(".geo-pin"));
}

function waterwayKey(s) {
  return foldPlaceName(s)
    .replace(/\b(river|rivers|lake|lakes|the)\b/g, " ")
    .replace(/\s+/g, "");
}

function paintBorderRivers(host, activeId) {
  const groups = host.querySelectorAll(".geo-river-border-g");
  if (!groups.length) return;
  const item = byId(activeId);
  const keys = [];
  if (item) {
    for (const raw of [item.id, item.name, item.waterway]) {
      const k = waterwayKey(raw);
      if (k.length >= 3) keys.push(k);
    }
  }
  groups.forEach((el) => {
    const river = waterwayKey(el.getAttribute("data-name") || el.dataset.river || "");
    const on =
      Boolean(item) &&
      keys.some(
        (k) => k === river || (k.length >= 4 && (k.includes(river) || river.includes(k)))
      );
    el.classList.toggle("is-active", on);
  });
}

function mapPxScale(svg, vbRaw) {
  const vb = viewBoxParts(vbRaw || svg.getAttribute("viewBox"));
  const rect = svg.getBoundingClientRect();
  return Math.min(rect.width / Math.max(vb.w, 1), rect.height / Math.max(vb.h, 1));
}

function markerTapRadiusSvg(svg) {
  const px = window.matchMedia("(pointer: coarse)").matches ? 44 : 30;
  return px / Math.max(mapPxScale(svg), 1e-9);
}

function nearestMarkerId(host, svg, pt) {
  const maxR = markerTapRadiusSvg(svg);
  const maxR2 = maxR * maxR;
  let best = null;
  let bestD = Infinity;
  for (const item of geo.items) {
    const a = regionAnchor(host, item.id);
    if (!a) continue;
    const d2 = (pt.x - a.x) ** 2 + (pt.y - a.y) ** 2;
    if (d2 <= maxR2 && d2 < bestD) {
      bestD = d2;
      best = item.id;
    }
  }
  return best;
}

function isOceaniaIslandPack() {
  if (geo.pack?.overlay === "markers" || isWaterPack()) return false;
  if (!isWorldCountriesMap()) return false;
  const blob = `${geo.pack?.id || ""} ${geo.pack?.name || ""}`.toLowerCase();
  if (/oceania|polynesia|micronesia|melanesia/.test(blob)) return true;
  const items = geo.items || [];
  if (items.length < 3) return false;
  const n = items.filter((it) => PACIFIC_ISLAND_IDS.has(it.id)).length;
  return n >= 3 && n >= items.length * 0.4;
}

function pacificIslandPoints(host, id) {
  const pts = [];
  for (const el of sourceRegionsForId(host, id)) {
    const parts = elementParts(el);
    if (parts.length) {
      for (const p of parts) pts.push({ x: p.cx, y: p.cy });
    } else {
      const a = regionAnchor(host, id);
      if (a) pts.push({ x: a.x, y: a.y });
    }
  }
  host.querySelectorAll(`.geo-island-mark[data-id="${CSS.escape(id)}"]`).forEach((el) => {
    const x = parseFloat(el.getAttribute("cx"));
    const y = parseFloat(el.getAttribute("cy"));
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push({ x, y });
  });
  return pts;
}

function isHardToHitIsland(host, id) {
  if (!PACIFIC_ISLAND_IDS.has(id)) return false;
  if (PACIFIC_MICRO_IDS.has(id) || PACIFIC_CHAIN_IDS.has(id)) return true;
  const svg = host.querySelector("svg");
  if (!svg) return true;
  const cluster = islandClusterPx(host, id, mapPxScale(svg));
  return cluster.long < PACIFIC_LAND_SEE_PX || cluster.short < 10;
}

function nearestPacificIslandId(host, svg, e) {
  const pt = clientToSvgPoint(svg, e.clientX, e.clientY);
  if (!pt) return null;
  const maxR = markerTapRadiusSvg(svg);
  const maxR2 = maxR * maxR;
  let best = null;
  let bestD = Infinity;
  for (const id of packItemIds()) {
    if (!PACIFIC_ISLAND_IDS.has(id)) continue;
    for (const p of pacificIslandPoints(host, id)) {
      const d2 = (pt.x - p.x) ** 2 + (pt.y - p.y) ** 2;
      if (d2 <= maxR2 && d2 < bestD) {
        bestD = d2;
        best = id;
      }
    }
  }
  return best;
}

function mapTargetId(e) {
  const host = e.currentTarget?.closest?.("#geo-map") || geo.root?.querySelector("#geo-map");
  const svg = host?.querySelector("svg");
  if (host && svg && usesMarkerPins(host)) {
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY);
    if (pt) {
      const nearest = nearestMarkerId(host, svg, pt);
      if (nearest) return nearest;
    }
    if (geo.pack?.overlay === "markers") return null;
  }
  const stack = document.elementsFromPoint(e.clientX, e.clientY);
  let tinyId = null;
  let tinyD = Infinity;
  let strokeId = null;
  let boosted = null;
  const oceania = isOceaniaIslandPack();
  for (const node of stack) {
    if (
      node.classList?.contains("geo-map-nav") ||
      node.classList?.contains("geo-map-hint") ||
      node.classList?.contains("geo-map-reset") ||
      node.closest?.(".geo-map-reset") ||
      node.classList?.contains("geo-play-close") ||
      node.closest?.(".geo-play-close") ||
      node.id === "geo-map"
    ) {
      continue;
    }
    if (node.classList?.contains("geo-tiny-hit") || node.classList?.contains("geo-island-mark")) {
      // Pads overlap; take the one centred nearest the finger, not the first in DOM order.
      const d = node.dataset.id ? padDistance(node, e.clientX, e.clientY) : Infinity;
      if (d < tinyD) {
        tinyD = d;
        tinyId = node.dataset.id;
      }
      continue;
    }
    const id = regionIdFromNode(node);
    if (id) {
      if (oceania && host && isHardToHitIsland(host, id)) {
        tinyId = tinyId || id;
        continue;
      }
      // A neighbour's border stroke overlaps the edge of small places; only
      // let it win if no region's fill is under the finger.
      if (!nodeFillContains(node, e.clientX, e.clientY)) {
        strokeId = strokeId || id;
        continue;
      }
      // An enlarged tiny country drawn over a real one: if the finger is on
      // the real country's land too, pick whichever centre is closer.
      if (node.classList?.contains("is-boosted") && !boosted) {
        boosted = { id, d: anchorScreenDistance(host, svg, id, e) };
        continue;
      }
      if (boosted && boosted.id !== id) {
        return anchorScreenDistance(host, svg, id, e) < boosted.d ? id : boosted.id;
      }
      return id;
    }
  }
  if (boosted) return boosted.id;
  if (strokeId) return strokeId;
  if (oceania && host && svg) {
    const snap = nearestPacificIslandId(host, svg, e);
    if (snap) return snap;
  }
  return tinyId;
}

/** Screen distance from the tap to a place's anchor (its main landmass centre). */
function anchorScreenDistance(host, svg, id, e) {
  const a = host && svg ? regionAnchor(host, id) : null;
  const m = svg?.getScreenCTM();
  if (!a || !m) return 1e9;
  const p = new DOMPoint(a.x, a.y).matrixTransform(m);
  return Math.hypot(p.x - e.clientX, p.y - e.clientY);
}

/** Screen distance from a point to a pad circle's centre. */
function padDistance(node, clientX, clientY) {
  try {
    const m = node.getScreenCTM();
    const cx = parseFloat(node.getAttribute("cx"));
    const cy = parseFloat(node.getAttribute("cy"));
    if (!m || !Number.isFinite(cx) || !Number.isFinite(cy)) return 1e9;
    const p = new DOMPoint(cx, cy).matrixTransform(m);
    return Math.hypot(p.x - clientX, p.y - clientY);
  } catch {
    return 1e9;
  }
}

/** True unless `node` is a path whose fill (not just stroke) misses the point. */
function nodeFillContains(node, clientX, clientY) {
  if (node.closest?.(".geo-pin")) return true;
  if (typeof node.isPointInFill !== "function") return true;
  try {
    const m = node.getScreenCTM();
    if (!m) return true;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return node.isPointInFill(p);
  } catch {
    return true;
  }
}

function regionIdFromNode(node) {
  if (!node?.closest) return null;
  const pin = node.closest(".geo-pin");
  if (pin) {
    const visual = pin.querySelector(".geo-region");
    if (visual?.classList.contains("is-out")) return null;
    return pin.dataset.id || visual?.dataset.id || visual?.id || null;
  }
  const el = node.closest(".geo-region");
  if (!el || el.classList.contains("is-out") || el.classList.contains("geo-marker")) return null;
  return el.dataset.id || el.id || null;
}

function pinTargetNoun() {
  const id = (geo.pack?.id || "").toLowerCase();
  const name = (geo.pack?.name || "").toLowerCase();
  const blob = `${id} ${name}`;
  if (blob.includes("landmark")) return "landmark";
  if (blob.includes("cities") || blob.includes("city")) return "city";
  if (blob.includes("waterway") || blob.includes("river") || blob.includes("lake")) {
    return "waterway";
  }
  if (geo.pack?.overlay === "markers") {
    const kinds = new Set(geo.items.map((i) => i.kind).filter(Boolean));
    if (kinds.size === 1) {
      const k = [...kinds][0];
      if (k === "landmark") return "landmark";
      if (k === "city") return "city";
    }
    return "place";
  }
  const q = quizKind();
  if (geo.pack?.map === "canada-provinces") return "province or territory";
  if (geo.pack?.map === "us-states") return "state";
  if (q === "capitals" || q === "countries") return "country";
  if (q === "teams") return "team";
  if (blob.includes("continent")) return "continent";
  return "region";
}

function regionAnchor(host, id) {
  const els = sourceRegionsForId(host, id);
  if (!els.length) return null;
  const el = els[0];
  const tag = el.tagName.toLowerCase();
  if (tag === "circle" || el.classList.contains("geo-marker")) {
    const cx = parseFloat(el.getAttribute("cx"));
    const cy = parseFloat(el.getAttribute("cy"));
    const r = parseFloat(el.getAttribute("r") || "5") || 5;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      return { x: cx, y: cy, w: r * 2, h: r * 2, el };
    }
  }
  const m = compactMainlandForEl(el);
  if (m) {
    return {
      x: m.cx,
      y: m.cy,
      w: m.maxX - m.minX,
      h: m.maxY - m.minY,
      el,
    };
  }
  try {
    const b = el.getBBox();
    if (!b.width && !b.height) return null;
    return {
      x: b.x + b.width / 2,
      y: b.y + b.height / 2,
      w: b.width,
      h: b.height,
      el,
    };
  } catch {
    return null;
  }
}

function placePixelSize(svg, anchor, vbRaw) {
  const s = mapPxScale(svg, vbRaw);
  return {
    pxW: anchor.w * s,
    pxH: anchor.h * s,
    rect: svg.getBoundingClientRect(),
  };
}

function placeInViewBox(vb, anchor, edge = 0.1) {
  const padX = vb.w * edge;
  const padY = vb.h * edge;
  return (
    anchor.x >= vb.x + padX &&
    anchor.y >= vb.y + padY &&
    anchor.x <= vb.x + vb.w - padX &&
    anchor.y <= vb.y + vb.h - padY
  );
}

const FOCUS_SEE_PX = 16;
const FOCUS_TARGET_PX = 28 * (2 / 3);
const FOCUS_MAX_SCALE = 7 * (2 / 3);

function maybeFocusTinyPlace(host, id) {
  const svg = host.querySelector("svg");
  const anchor = regionAnchor(host, id);
  geo._focusHalo = false;
  if (!svg || !anchor) return true;
  const currentRaw = svg.getAttribute("viewBox");
  const current = viewBoxParts(currentRaw);
  const px = placePixelSize(svg, anchor, currentRaw);
  if (px.rect.width < 8 || px.rect.height < 8) return false;
  const longPx = Math.max(px.pxW, px.pxH);
  const tinyDot =
    anchor.el.classList.contains("geo-island-dot") ||
    anchor.el.tagName.toLowerCase() === "circle";
  geo._focusHalo = longPx < 44 || tinyDot || usesMarkerPins(host);
  if (geo.pack?.overlay === "markers") {
    stopFocusZoom();
    return true;
  }
  const inView = placeInViewBox(current, anchor, 0.06);
  const needsZoom = tinyDot || longPx < FOCUS_SEE_PX;
  if (!needsZoom) {
    stopFocusZoom();
    return true;
  }
  if (inView && longPx >= FOCUS_TARGET_PX) {
    stopFocusZoom();
    return true;
  }

  const scale = Math.min(
    FOCUS_MAX_SCALE,
    Math.max(1, FOCUS_TARGET_PX / Math.max(longPx, 0.25))
  );
  let nw = current.w / scale;
  let nh = current.h / scale;
  const limit = panLimitBox();
  const minW = Math.max(limit.w * 0.12, current.w / FOCUS_MAX_SCALE);
  if (nw < minW) {
    const s = minW / nw;
    nw = minW;
    nh *= s;
  }
  const next = clampViewBox({
    x: anchor.x - nw / 2,
    y: anchor.y - nh / 2,
    w: nw,
    h: nh,
  });
  animateFocusView(host, svg, current, next, { x: anchor.x, y: anchor.y });
  return true;
}

function stopFocusZoom() {
  if (!geo._zoomAnim) return;
  cancelAnimationFrame(geo._zoomAnim);
  geo._zoomAnim = 0;
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function viewBoxClose(a, b) {
  return (
    Math.abs(a.x - b.x) < 0.05 &&
    Math.abs(a.y - b.y) < 0.05 &&
    Math.abs(a.w - b.w) < 0.05 &&
    Math.abs(a.h - b.h) < 0.05
  );
}

function viewIsHome(svg) {
  const home = geo._packViewBox || geo._baseViewBox;
  if (!home || !svg) return true;
  const a = viewBoxParts(svg.getAttribute("viewBox"));
  const b = viewBoxParts(home);
  const span = Math.max(b.w, b.h, 1);
  return (
    Math.abs(a.w - b.w) / span < 0.03 &&
    Math.abs(a.h - b.h) / span < 0.03 &&
    Math.abs(a.x - b.x) / span < 0.03 &&
    Math.abs(a.y - b.y) / span < 0.03
  );
}

function mapResetButton(host) {
  const stage = host?.closest(".geo-map-stage") || host?.parentElement;
  return stage?.querySelector(".geo-map-reset") || host?.querySelector(".geo-map-reset");
}

function syncMapReset(host = geo.root?.querySelector("#geo-map")) {
  const btn = mapResetButton(host);
  const svg = host?.querySelector("svg");
  if (!btn || !svg) return;
  btn.hidden = viewIsHome(svg);
}

const FOCUS_ZOOM_MS = 800;

function animateFocusView(host, svg, from, to, focus = null) {
  stopFocusZoom();
  if (viewBoxClose(from, to)) {
    svg.setAttribute("viewBox", `${to.x} ${to.y} ${to.w} ${to.h}`);
    syncTinyIslandScale(host);
    syncMapReset(host);
    return;
  }
  const pt = focus || { x: to.x + to.w / 2, y: to.y + to.h / 2 };
  const fromRx = (pt.x - from.x) / Math.max(from.w, 0.01);
  const fromRy = (pt.y - from.y) / Math.max(from.h, 0.01);
  const toRx = (pt.x - to.x) / Math.max(to.w, 0.01);
  const toRy = (pt.y - to.y) / Math.max(to.h, 0.01);
  const logFromW = Math.log(Math.max(from.w, 0.01));
  const logFromH = Math.log(Math.max(from.h, 0.01));
  const logToW = Math.log(Math.max(to.w, 0.01));
  const logToH = Math.log(Math.max(to.h, 0.01));
  const start = performance.now();
  const step = (now) => {
    if (!host.isConnected) {
      geo._zoomAnim = 0;
      return;
    }
    const t = Math.min(1, (now - start) / FOCUS_ZOOM_MS);
    const e = easeInOutQuad(t);
    const w = Math.exp(lerp(logFromW, logToW, e));
    const h = Math.exp(lerp(logFromH, logToH, e));
    const rx = lerp(fromRx, toRx, e);
    const ry = lerp(fromRy, toRy, e);
    const vb = clampViewBox({
      x: pt.x - rx * w,
      y: pt.y - ry * h,
      w,
      h,
    });
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    syncTinyIslandScale(host);
    drawMapLabel(host);
    syncMapReset(host);
    if (t < 1) {
      geo._zoomAnim = requestAnimationFrame(step);
      return;
    }
    geo._zoomAnim = 0;
    svg.setAttribute("viewBox", `${to.x} ${to.y} ${to.w} ${to.h}`);
    syncTinyIslandScale(host);
    drawMapLabel(host);
    syncTinyHitPads(host);
    syncMapReset(host);
  };
  geo._zoomAnim = requestAnimationFrame(step);
}

function scheduleFocusPlace(host, id) {
  let tries = 0;
  const run = () => {
    if (!host.isConnected) return;
    const ok = maybeFocusTinyPlace(host, id);
    if (!ok && tries < 2) {
      tries += 1;
      requestAnimationFrame(run);
      return;
    }
    if (!ok) return;
    setMapLabel(host, id);
    if (!geo._zoomAnim) syncTinyHitPads(host);
  };
  run();
}

function ensureBorderOverlay(host) {
  if (!host || isOutlineView()) return;
  const svg = host.querySelector("svg");
  if (!svg || svg.querySelector(".geo-border-overlay")) return;
  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "geo-border-overlay");
  g.setAttribute("pointer-events", "none");
  svg.querySelectorAll(".geo-region, .geo-land-bg").forEach((el) => {
    if (el.classList.contains("geo-marker") || el.classList.contains("geo-island-dot")) {
      return;
    }
    const d = el.getAttribute("d");
    if (!d) return;
    const line = document.createElementNS(NS, "path");
    line.setAttribute("d", d);
    line.setAttribute("class", "geo-border-line");
    g.appendChild(line);
  });
  if (!g.childNodes.length) return;
  // Above rivers when present (hybrid water + border); otherwise above land fills.
  const water = svg.querySelector(".geo-waterways");
  const land = svg.querySelector(".geo-region, .geo-land-bg");
  if (water) water.after(g);
  else if (land) land.parentNode?.appendChild(g);
  else svg.appendChild(g);
}

function elFullBox(el) {
  const tag = el.tagName.toLowerCase();
  if (tag === "circle") return circleRecord(el);
  const parts = elementParts(el);
  if (!parts.length) return null;
  const u = bboxUnion(parts);
  if (!u) return null;
  return {
    ...u,
    cx: (u.minX + u.maxX) / 2,
    cy: (u.minY + u.maxY) / 2,
    w: u.maxX - u.minX,
    h: u.maxY - u.minY,
  };
}

function largestPartSize(el) {
  const parts = elementParts(el);
  if (!parts.length) return null;
  let best = parts[0];
  let bestSpan = 0;
  for (const p of parts) {
    const span = Math.max(p.maxX - p.minX, p.maxY - p.minY);
    if (span > bestSpan) {
      bestSpan = span;
      best = p;
    }
  }
  return { w: best.maxX - best.minX, h: best.maxY - best.minY };
}

function placeAnchorCached(host, id) {
  host._geoAnchors ??= new Map();
  if (!host._geoAnchors.has(id)) {
    const a = regionAnchor(host, id);
    if (a) {
      a.full = elFullBox(a.el);
      a.part = largestPartSize(a.el) || { w: a.w, h: a.h };
    }
    host._geoAnchors.set(id, a);
  }
  return host._geoAnchors.get(id);
}

const TINY_LAND_SEE_PX = 8;
const TINY_LAND_DRAW_PX = 16;
const TINY_LAND_FULL_PX = 24;
/** Largest on-screen span a boosted (scaled-up) country may cover. */
const TINY_LAND_BOOST_MAX_PX = 28;
const ENCLAVE_STROKE_PX = 48;

function landPixelSize(anchor, sx, sy) {
  const w = anchor.part?.w ?? anchor.w;
  const h = anchor.part?.h ?? anchor.h;
  return Math.max(w * sx, h * sy);
}

function tinyLandIds(host, svg) {
  if (host._tinyLandIds) return host._tinyLandIds;
  const s = mapPxScale(svg, geo._packViewBox || svg.getAttribute("viewBox"));
  const ids = [];
  for (const id of packItemIds()) {
    const a = placeAnchorCached(host, id);
    if (!a) continue;
    if (landPixelSize(a, s, s) >= TINY_LAND_SEE_PX) continue;
    ids.push(id);
  }
  host._tinyLandIds = ids;
  return ids;
}

function clearIslandBoost(el) {
  if (!el || el.dataset.geoBoosted !== "1") return;
  el.removeAttribute("transform");
  el.classList.remove("is-boosted");
  delete el.dataset.geoBoosted;
}

/** Keep waterway pins a steady screen size when the camera is tight. */
const WATER_PIN_DRAW_PX = 4.5;

function syncMarkerPinScale(host) {
  if (!host || !isWaterPack() || !usesMarkerPins(host)) return;
  const svg = host.querySelector("svg");
  if (!svg) return;
  if (!host.isConnected) return;
  const rect = svg.getBoundingClientRect();
  if (rect.width < 8) {
    requestAnimationFrame(() => syncMarkerPinScale(host));
    return;
  }
  const s = mapPxScale(svg);
  const zoomed = WATER_PIN_DRAW_PX / Math.max(s, 1e-9);
  svg.querySelectorAll(".geo-pin .geo-region.geo-marker").forEach((el) => {
    const base = parseFloat(el.dataset.baseR || el.getAttribute("r") || "3") || 3;
    if (!el.dataset.baseR) el.dataset.baseR = String(base);
    el.setAttribute("r", trimNum(Math.min(base, zoomed)));
  });
}

function islandClusterPx(host, id, s) {
  let long = 0;
  let short = 0;
  for (const el of sourceRegionsForId(host, id)) {
    if (el.classList.contains("geo-island-dot") || el.tagName.toLowerCase() === "circle") {
      const rec = circleRecord(el);
      if (!rec) continue;
      const px = rec.r * 2 * s;
      if (px > long) {
        long = px;
        short = px;
      }
      continue;
    }
    const m = compactMainlandForEl(el) || mainlandForEl(el);
    if (!m) continue;
    const w = (m.maxX - m.minX) * s;
    const h = (m.maxY - m.minY) * s;
    const span = Math.max(w, h);
    if (span > long) {
      long = span;
      short = Math.min(w, h);
    }
  }
  return { long, short };
}

function islandNeedsMark(id, cluster) {
  if (PACIFIC_MICRO_IDS.has(id)) return true;
  if (PACIFIC_CHAIN_IDS.has(id)) return true;
  if (!PACIFIC_ISLAND_IDS.has(id)) return false;
  return cluster.long < PACIFIC_LAND_SEE_PX || cluster.short < 10;
}

function appendIslandMark(svg, id, x, y, r, src) {
  const NS = "http://www.w3.org/2000/svg";
  const mark = document.createElementNS(NS, "circle");
  mark.setAttribute("class", "geo-region geo-island-dot geo-island-mark");
  mark.dataset.id = id;
  mark.setAttribute("cx", String(x));
  mark.setAttribute("cy", String(y));
  mark.setAttribute("r", String(r));
  ["is-active", "is-correct", "is-wrong", "is-miss-flash", "is-dim"].forEach((cls) => {
    if (src?.classList.contains(cls)) mark.classList.add(cls);
  });
  svg.appendChild(mark);
}

function orderChainPoints(pts) {
  if (pts.length <= 2) return [...pts].sort((a, b) => a.x - b.x);
  const leftover = [...pts].sort((a, b) => a.x - b.x);
  const ordered = [leftover.shift()];
  while (leftover.length) {
    const cur = ordered[ordered.length - 1];
    let bestI = 0;
    let bestD = Infinity;
    leftover.forEach((p, i) => {
      const d = (p.x - cur.x) ** 2 + (p.y - cur.y) ** 2;
      if (d < bestD) {
        bestD = d;
        bestI = i;
      }
    });
    ordered.push(leftover.splice(bestI, 1)[0]);
  }
  return ordered;
}

function thinChainParts(parts, minPx, s) {
  const minD = minPx / Math.max(s, 1e-9);
  const kept = [];
  for (const p of [...parts].sort((a, b) => b.area - a.area)) {
    if (kept.some((k) => Math.hypot(k.cx - p.cx, k.cy - p.cy) < minD)) continue;
    kept.push(p);
  }
  return kept;
}

function appendIslandLink(svg, id, pts, src) {
  if (pts.length < 2) return;
  const NS = "http://www.w3.org/2000/svg";
  const ordered = orderChainPoints(pts);
  const d = ordered
    .map((p, i) => `${i ? "L" : "M"} ${trimNum(p.x)} ${trimNum(p.y)}`)
    .join(" ");
  const line = document.createElementNS(NS, "path");
  line.setAttribute("class", "geo-island-link");
  line.dataset.id = id;
  line.setAttribute("d", d);
  ["is-active", "is-correct", "is-wrong", "is-miss-flash", "is-dim"].forEach((cls) => {
    if (src?.classList.contains(cls)) line.classList.add(cls);
  });
  svg.appendChild(line);
}

function syncPacificIslandMarks(host) {
  if (!host || isOutlineView() || geo.pack?.overlay === "markers") return;
  if (!isOceaniaIslandPack()) return;
  const svg = host.querySelector("svg");
  if (!svg) return;
  svg.querySelectorAll(".geo-island-mark, .geo-island-link").forEach((n) => n.remove());
  const s = mapPxScale(svg);
  const drawPx = window.matchMedia("(pointer: coarse)").matches
    ? PACIFIC_MARK_DRAW_PX + 1
    : PACIFIC_MARK_DRAW_PX;
  const zoomed = drawPx / Math.max(s, 1e-9);
  const partLimit = 12;

  for (const id of packItemIds()) {
    if (!PACIFIC_ISLAND_IDS.has(id)) continue;
    const els = sourceRegionsForId(host, id);
    if (!els.length) continue;
    const a = placeAnchorCached(host, id);
    if (!a) continue;
    const cluster = islandClusterPx(host, id, s);
    if (!islandNeedsMark(id, cluster)) continue;

    const el = els[0];
    if (el.classList.contains("geo-island-dot")) {
      const base = parseFloat(el.dataset.baseR || el.getAttribute("r") || "5.5") || 5.5;
      if (!el.dataset.baseR) el.dataset.baseR = String(base);
      el.setAttribute("r", trimNum(Math.min(base, zoomed)));
      continue;
    }
    clearIslandBoost(el);

    if (PACIFIC_CHAIN_IDS.has(id)) {
      const parts = els
        .flatMap((node) => elementParts(node))
        .filter((p) => Math.max(p.maxX - p.minX, p.maxY - p.minY) * s < PACIFIC_LAND_SEE_PX);
      const groups = thinChainParts(clusterParts(parts, 24), 16, s).slice(0, partLimit);
      if (groups.length) {
        const pts = groups.map((g) => ({ x: g.cx, y: g.cy }));
        appendIslandLink(svg, id, pts, el);
        pts.forEach((p) => appendIslandMark(svg, id, p.x, p.y, zoomed, el));
        continue;
      }
    }
    appendIslandMark(svg, id, a.x, a.y, zoomed, el);
  }
}

function addPacificHitPads(svg, host, id, minR) {
  const NS = "http://www.w3.org/2000/svg";
  const addHit = (cx, cy, hitR) => {
    const hit = document.createElementNS(NS, "circle");
    hit.setAttribute("class", "geo-tiny-hit");
    hit.dataset.id = id;
    hit.setAttribute("cx", String(cx));
    hit.setAttribute("cy", String(cy));
    hit.setAttribute("r", String(hitR));
    svg.appendChild(hit);
  };
  for (const el of sourceRegionsForId(host, id)) {
    const parts = elementParts(el);
    if (!parts.length) {
      const a = regionAnchor(host, id);
      if (a) addHit(a.x, a.y, Math.max(minR, Math.max(a.w, a.h) / 2));
      continue;
    }
    for (const p of parts) {
      const span = Math.max(p.maxX - p.minX, p.maxY - p.minY);
      addHit(p.cx, p.cy, Math.max(minR, span / 2));
    }
  }
  host.querySelectorAll(`.geo-island-mark[data-id="${CSS.escape(id)}"]`).forEach((mark) => {
    const cx = parseFloat(mark.getAttribute("cx"));
    const cy = parseFloat(mark.getAttribute("cy"));
    const markR = parseFloat(mark.getAttribute("r") || "0") || 0;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      addHit(cx, cy, Math.max(minR, markR));
    }
  });
}

function syncTinyIslandScale(host) {
  syncMarkerPinScale(host);
  if (!host || isOutlineView() || geo.pack?.overlay === "markers") return;
  const svg = host.querySelector("svg");
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  const s = mapPxScale(svg);
  const sx = s;
  const sy = s;
  const unit = 1 / Math.max(s, 1e-9);
  const ids = tinyLandIds(host, svg);
  const NS = "http://www.w3.org/2000/svg";
  host.querySelectorAll(".geo-island-boost").forEach((n) => n.remove());
  syncPacificIslandMarks(host);
  const marked = new Set(
    [...host.querySelectorAll(".geo-island-mark, .geo-island-dot")].map((el) => el.dataset.id)
  );

  for (const id of ids) {
    if (marked.has(id)) {
      const cached = placeAnchorCached(host, id);
      if (cached) clearIslandBoost(cached.el);
      continue;
    }
    const a = placeAnchorCached(host, id);
    if (!a) continue;
    const landPx = landPixelSize(a, sx, sy);
    const full = a.full;
    const fullPx = full ? Math.max(full.w * sx, full.h * sy) : landPx;
    if (landPx >= TINY_LAND_SEE_PX) {
      clearIslandBoost(a.el);
      continue;
    }
    // Scale is sized from the largest island, but the transform scales the
    // whole country; cap it so spread-out archipelagos (Bahamas, Cape Verde,
    // Marshall Islands) don't balloon over their neighbours and steal taps.
    const scale = Math.min(
      24,
      TINY_LAND_DRAW_PX / Math.max(landPx, 0.2),
      Math.max(1, TINY_LAND_BOOST_MAX_PX / Math.max(fullPx, 0.2))
    );
    if (fullPx < TINY_LAND_FULL_PX && scale > 1.08) {
      a.el.setAttribute(
        "transform",
        `translate(${a.x} ${a.y}) scale(${scale.toFixed(3)}) translate(${-a.x} ${-a.y})`
      );
      a.el.dataset.geoBoosted = "1";
      a.el.classList.add("is-boosted");
      continue;
    }
    clearIslandBoost(a.el);
    const boost = document.createElementNS(NS, "circle");
    boost.setAttribute("class", "geo-island-boost");
    ["is-active", "is-correct", "is-wrong", "is-miss-flash", "is-dim"].forEach((cls) => {
      if (a.el.classList.contains(cls)) boost.classList.add(cls);
    });
    boost.setAttribute("cx", String(a.x));
    boost.setAttribute("cy", String(a.y));
    boost.setAttribute("r", String((TINY_LAND_DRAW_PX / 2) * unit));
    svg.appendChild(boost);
  }
  syncEnclaveStrokes(host, sx, sy);
}

function syncEnclaveStrokes(host, sx, sy) {
  for (const id of packItemIds()) {
    if (!LANDLOCKED.has(id)) continue;
    const a = placeAnchorCached(host, id);
    if (!a) continue;
    const compactPx = Math.max(a.w * sx, a.h * sy);
    a.el.classList.toggle("is-enclave", compactPx < ENCLAVE_STROKE_PX);
  }
}

function syncTinyHitPads(host) {
  if (!host) return;
  host.querySelectorAll(".geo-tiny-hit").forEach((n) => n.remove());
  if (isOutlineView() || geo.pack?.overlay === "markers") return;
  const svg = host.querySelector("svg");
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  if (rect.width < 8) return;
  const s = mapPxScale(svg);
  const minR = markerTapRadiusSvg(svg);
  const inPack = packItemIds();
  const NS = "http://www.w3.org/2000/svg";
  const oceania = isOceaniaIslandPack();
  for (const id of inPack) {
    if (oceania && PACIFIC_ISLAND_IDS.has(id)) {
      addPacificHitPads(svg, host, id, minR);
      continue;
    }
    const anchor = regionAnchor(host, id);
    if (!anchor) continue;
    const longPx = Math.max(anchor.w, anchor.h) * s;
    const tinyDot =
      anchor.el.classList.contains("geo-island-dot") ||
      anchor.el.tagName.toLowerCase() === "circle";
    if (longPx >= 28 && !tinyDot) continue;
    const hit = document.createElementNS(NS, "circle");
    hit.setAttribute("class", "geo-tiny-hit");
    hit.dataset.id = id;
    hit.setAttribute("cx", String(anchor.x));
    hit.setAttribute("cy", String(anchor.y));
    hit.setAttribute("r", String(Math.max(minR, Math.max(anchor.w, anchor.h) / 2)));
    svg.appendChild(hit);
  }
}

function setMapLabel(host, id, { miss = false } = {}) {
  const item = id ? byId(id) : null;
  geo._mapLabel = item ? { id: item.id, name: item.name, miss } : null;
  if (!id || miss) geo._focusHalo = false;
  drawMapLabel(host);
}

function drawMapLabel(host) {
  if (!host) return;
  host.querySelectorAll(".geo-marker-label, .geo-focus-mark").forEach((n) => n.remove());
  const spec = geo._mapLabel;
  if (!spec) {
    syncCapitalDot(host);
    return;
  }
  const svg = host.querySelector("svg");
  const anchor = regionAnchor(host, spec.id);
  if (!svg || !anchor) {
    syncCapitalDot(host);
    return;
  }

  const vb = svg.viewBox.baseVal;
  const rect = svg.getBoundingClientRect();
  const unit = vb.width / Math.max(rect.width, 1);
  const NS = "http://www.w3.org/2000/svg";

  if (geo._focusHalo) {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "geo-focus-mark");
    g.setAttribute("pointer-events", "none");
    const ring = document.createElementNS(NS, "circle");
    ring.setAttribute("class", "geo-focus-ring");
    ring.setAttribute("cx", String(anchor.x));
    ring.setAttribute("cy", String(anchor.y));
    ring.setAttribute("r", String(15 * unit));
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "geo-focus-dot");
    dot.setAttribute("cx", String(anchor.x));
    dot.setAttribute("cy", String(anchor.y));
    dot.setAttribute("r", String(4.2 * unit));
    g.append(ring, dot);
    svg.appendChild(g);
  }

  const fontSize = 13 * unit;
  const padX = 6.5 * unit;
  const padY = 3.4 * unit;
  const gap = (geo._focusHalo ? 18 : 10) * unit;
  const placeAbove = anchor.y - vb.y > fontSize * 3;

  const label = document.createElementNS(NS, "g");
  label.setAttribute("class", spec.miss ? "geo-marker-label is-miss" : "geo-marker-label");
  label.setAttribute("pointer-events", "none");
  const text = document.createElementNS(NS, "text");
  text.setAttribute("class", "geo-marker-label-text");
  text.setAttribute("x", String(anchor.x));
  text.setAttribute("y", String(placeAbove ? anchor.y - gap : anchor.y + gap));
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("dominant-baseline", placeAbove ? "auto" : "hanging");
  text.setAttribute("font-size", String(fontSize));
  text.textContent = spec.name;
  label.appendChild(text);
  svg.appendChild(label);

  let bbox;
  try {
    bbox = text.getBBox();
  } catch {
    syncCapitalDot(host);
    return;
  }
  if (!bbox.width || !bbox.height) {
    syncCapitalDot(host);
    return;
  }
  const bg = document.createElementNS(NS, "rect");
  bg.setAttribute("class", "geo-marker-label-bg");
  bg.setAttribute("x", String(bbox.x - padX));
  bg.setAttribute("y", String(bbox.y - padY));
  bg.setAttribute("width", String(bbox.width + padX * 2));
  bg.setAttribute("height", String(bbox.height + padY * 2));
  bg.setAttribute("rx", String(3.2 * unit));
  label.insertBefore(bg, text);
  syncCapitalDot(host);
}

function zoomViewBox(src, factor, mx, my) {
  const vb = { x: src.x, y: src.y, w: src.w, h: src.h };
  let nw = vb.w * factor;
  let nh = vb.h * factor;
  const limit = panLimitBox();
  const minW = limit.w * 0.01;
  if (nw < minW) {
    const s = minW / nw;
    nw = minW;
    nh *= s;
  }
  if (nw > limit.w || nh > limit.h) {
    const s = Math.min(limit.w / nw, limit.h / nh);
    nw *= s;
    nh *= s;
  }
  vb.x += (vb.w - nw) * mx;
  vb.y += (vb.h - nh) * my;
  vb.w = nw;
  vb.h = nh;
  return vb;
}

function ensureNavLayer(host) {
  let nav = host.querySelector(".geo-map-nav");
  if (nav) return nav;
  nav = document.createElement("div");
  nav.className = "geo-map-nav";
  nav.setAttribute("aria-hidden", "true");
  host.appendChild(nav);
  return nav;
}

function bindMapControls(host) {
  const svg = host?.querySelector("svg");
  if (!host || !svg || host.dataset.navBound === "1") return;
  host.dataset.navBound = "1";
  ensureBaseViewBox(svg);
  const nav = ensureNavLayer(host);

  const PAN_SLOP = 10;
  const contacts = new Map();
  let dragging = false;
  let last = null;
  let downPt = null;
  let pinch = null;
  let moved = false;
  let winBound = false;
  let navRaf = 0;
  let finishTimer = 0;
  let lastTouchAt = 0;

  const applyMapReset = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    moved = false;
    stopFocusZoom();
    resetMapViewBox();
    syncTinyIslandScale(host);
    drawMapLabel(host);
    syncTinyHitPads(host);
    syncMapReset(host);
  };
  const resetBtn = mapResetButton(host);
  resetBtn?.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    moved = false;
  });
  resetBtn?.addEventListener("pointerup", applyMapReset);
  resetBtn?.addEventListener("touchend", applyMapReset, { passive: false });
  resetBtn?.addEventListener("click", applyMapReset);

  const readVb = () => {
    const raw = (svg.getAttribute("viewBox") || geo._baseViewBox).split(/\s+/).map(Number);
    return { x: raw[0], y: raw[1], w: raw[2], h: raw[3] };
  };
  const writeVb = (vb, { live = false } = {}) => {
    stopFocusZoom();
    const next = clampViewBox(vb);
    svg.setAttribute("viewBox", `${next.x} ${next.y} ${next.w} ${next.h}`);
    syncMapReset(host);
    if (live) return;
    syncTinyIslandScale(host);
    drawMapLabel(host);
  };
  const finishNav = () => {
    if (contacts.size) return;
    syncTinyIslandScale(host);
    syncTinyHitPads(host);
    drawMapLabel(host);
  };
  const scheduleFinishNav = () => {
    clearTimeout(finishTimer);
    finishTimer = window.setTimeout(() => {
      finishTimer = 0;
      finishNav();
    }, 120);
  };
  const capturePtr = (el, e) => {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* Safari can throw if the pointer already ended. */
    }
  };
  const releasePtr = (el, e) => {
    try {
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
  };

  host.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (contacts.size) return;
      stopFocusZoom();
      const vb = readVb();
      const rect = svg.getBoundingClientRect();
      const mx = (e.clientX - rect.left) / rect.width;
      const my = (e.clientY - rect.top) / rect.height;
      const factor = e.deltaY > 0 ? 1.12 : 1 / 1.12;
      writeVb(zoomViewBox(vb, factor, mx, my));
      finishNav();
    },
    { passive: false }
  );

  const pinchDist = () => {
    const pts = [...contacts.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };
  const pinchMid = () => {
    const pts = [...contacts.values()];
    return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  };
  const beginPinch = () => {
    const dist = pinchDist();
    const mid = pinchMid();
    const rect = svg.getBoundingClientRect();
    pinch = dist
      ? {
          dist,
          vb: readVb(),
          mid: { x: mid.x, y: mid.y },
          mx: (mid.x - rect.left) / Math.max(rect.width, 1),
          my: (mid.y - rect.top) / Math.max(rect.height, 1),
        }
      : null;
  };
  const applyPinch = () => {
    const dist = pinchDist();
    if (!dist) return;
    if (!pinch) beginPinch();
    if (!pinch) return;
    const rect = svg.getBoundingClientRect();
    const mid = pinchMid();
    const vb = zoomViewBox(pinch.vb, pinch.dist / dist, pinch.mx, pinch.my);
    vb.x -= ((mid.x - pinch.mid.x) / Math.max(rect.width, 1)) * vb.w;
    vb.y -= ((mid.y - pinch.mid.y) / Math.max(rect.height, 1)) * vb.h;
    writeVb(vb, { live: true });
  };
  const startPanFrom = (pt) => {
    dragging = true;
    last = { x: pt.x, y: pt.y };
    downPt = { x: pt.x, y: pt.y };
  };
  const unbindWin = () => {
    if (!winBound || contacts.size) return;
    winBound = false;
    window.removeEventListener("pointermove", onPtrMove);
    window.removeEventListener("pointerup", onPtrEnd);
    window.removeEventListener("pointercancel", onPtrEnd);
    window.removeEventListener("lostpointercapture", onPtrEnd);
    window.removeEventListener("touchmove", onWinTouchMove, true);
    window.removeEventListener("touchend", onWinTouchEnd, true);
    window.removeEventListener("touchcancel", onWinTouchEnd, true);
  };
  const settleFingers = () => {
    if (contacts.size >= 2) return;
    pinch = null;
    if (contacts.size === 1) {
      startPanFrom([...contacts.values()][0]);
      return;
    }
    dragging = false;
    last = null;
    downPt = null;
    host.classList.remove("is-panning");
    scheduleFinishNav();
    unbindWin();
  };
  const applyContacts = () => {
    if (contacts.size >= 2) {
      moved = true;
      dragging = false;
      last = null;
      downPt = null;
      applyPinch();
      host.classList.add("is-panning");
      return;
    }
    if (pinch) {
      pinch = null;
      const pt = [...contacts.values()][0];
      if (pt) startPanFrom(pt);
    }
    if (contacts.size !== 1 || !dragging || !last || !downPt) return;
    const pt = [...contacts.values()][0];
    if (!moved) {
      const dist = Math.hypot(pt.x - downPt.x, pt.y - downPt.y);
      if (dist < PAN_SLOP) return;
      moved = true;
      host.classList.add("is-panning");
    }
    const vb = readVb();
    const rect = svg.getBoundingClientRect();
    const dx = ((pt.x - last.x) / Math.max(rect.width, 1)) * vb.w;
    const dy = ((pt.y - last.y) / Math.max(rect.height, 1)) * vb.h;
    vb.x -= dx;
    vb.y -= dy;
    writeVb(vb, { live: true });
    last = { x: pt.x, y: pt.y };
  };
  const dropExtraTouches = (touchList) => {
    if (!contacts.size) return;
    const touches = [...touchList];
    if (!touches.length) {
      contacts.clear();
      return;
    }
    if (contacts.size <= touches.length) return;
    const used = new Set();
    const keep = new Map();
    for (const t of touches) {
      let bestId = null;
      let bestD = Infinity;
      for (const [id, p] of contacts) {
        if (used.has(id)) continue;
        const d = Math.hypot(p.x - t.clientX, p.y - t.clientY);
        if (d < bestD) {
          bestD = d;
          bestId = id;
        }
      }
      if (bestId == null) continue;
      used.add(bestId);
      keep.set(bestId, { x: t.clientX, y: t.clientY });
    }
    contacts.clear();
    for (const [id, p] of keep) contacts.set(id, p);
  };
  const scheduleNav = () => {
    if (navRaf) return;
    navRaf = requestAnimationFrame(() => {
      navRaf = 0;
      applyContacts();
    });
  };
  const flushNav = () => {
    if (navRaf) {
      cancelAnimationFrame(navRaf);
      navRaf = 0;
    }
    applyContacts();
  };

  const onPtrMove = (e) => {
    if (!contacts.has(e.pointerId)) return;
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    scheduleNav();
  };
  const onPtrEnd = (e) => {
    if (!contacts.has(e.pointerId)) return;
    contacts.delete(e.pointerId);
    releasePtr(nav, e);
    flushNav();
    settleFingers();
  };
  const onWinTouchMove = (e) => {
    if (!contacts.size) return;
    e.preventDefault();
    dropExtraTouches(e.touches);
    const used = new Set();
    for (const t of e.changedTouches) {
      let bestId = null;
      let bestD = Infinity;
      for (const [id, p] of contacts) {
        if (used.has(id)) continue;
        const d = Math.hypot(p.x - t.clientX, p.y - t.clientY);
        if (d < bestD) {
          bestD = d;
          bestId = id;
        }
      }
      if (bestId == null) continue;
      used.add(bestId);
      contacts.set(bestId, { x: t.clientX, y: t.clientY });
    }
    scheduleNav();
  };
  const onWinTouchEnd = (e) => {
    if (!contacts.size) return;
    dropExtraTouches(e.touches);
    flushNav();
    settleFingers();
  };
  const bindWin = () => {
    if (winBound) return;
    winBound = true;
    window.addEventListener("pointermove", onPtrMove);
    window.addEventListener("pointerup", onPtrEnd);
    window.addEventListener("pointercancel", onPtrEnd);
    window.addEventListener("lostpointercapture", onPtrEnd);
    window.addEventListener("touchmove", onWinTouchMove, { passive: false, capture: true });
    window.addEventListener("touchend", onWinTouchEnd, { capture: true });
    window.addEventListener("touchcancel", onWinTouchEnd, { capture: true });
  };
  const abortNav = () => {
    contacts.clear();
    pinch = null;
    dragging = false;
    last = null;
    downPt = null;
    host.classList.remove("is-panning");
    if (navRaf) {
      cancelAnimationFrame(navRaf);
      navRaf = 0;
    }
    unbindWin();
    scheduleFinishNav();
  };

  /* Overlay is the touch target so island/hit-pad rebuilds cannot cancel the
     gesture. Window listeners keep move/end if Safari retargets. */
  nav.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (e.pointerType === "touch") lastTouchAt = performance.now();
    if (e.pointerType === "mouse" && performance.now() - lastTouchAt < 800) return;
    clearTimeout(finishTimer);
    finishTimer = 0;
    stopFocusZoom();
    if (e.isPrimary) {
      for (const id of [...contacts.keys()]) {
        if (id === e.pointerId) continue;
        let live = false;
        try {
          live = nav.hasPointerCapture(id);
        } catch {
          live = false;
        }
        if (!live) contacts.delete(id);
      }
    }
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    capturePtr(nav, e);
    bindWin();
    if (contacts.size >= 2) {
      dragging = false;
      last = null;
      downPt = null;
      moved = true;
      beginPinch();
      host.classList.add("is-panning");
      return;
    }
    moved = false;
    startPanFrom(e);
  });
  nav.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length >= 2) e.preventDefault();
      bindWin();
    },
    { passive: false }
  );
  nav.addEventListener("pointermove", onPtrMove);
  nav.addEventListener("pointerup", onPtrEnd);
  nav.addEventListener("pointercancel", onPtrEnd);
  nav.addEventListener("lostpointercapture", onPtrEnd);
  const vis = () => {
    if (!host.isConnected) {
      document.removeEventListener("visibilitychange", vis);
      abortNav();
      return;
    }
    if (document.hidden) abortNav();
  };
  document.addEventListener("visibilitychange", vis);
  host.addEventListener(
    "click",
    (e) => {
      if (e.target?.closest?.(".geo-map-reset, .geo-play-close")) return;
      if (!moved) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );
}

function mapHtml() {
  if (!geo.mapSvg) return "";
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const zoomHint = coarse ? "pinch to zoom" : "pinch or scroll to zoom";
  const pinHint = geo.mode === "pin" ? " · tap a place to answer" : "";
  const previewHint =
    !geo.mode && geo.pack ? ` · tap a ${pinTargetNoun()} for its name` : "";
  const hint =
    geo.mode === "study"
      ? ""
      : `<p class="geo-map-hint">Drag to pan · ${zoomHint}${pinHint}${previewHint}</p>`;
  return `<div class="geo-map-stage">
    <div class="geo-map-frame is-zoomable" id="geo-map">${geo.mapSvg}
    <div class="geo-map-nav" aria-hidden="true"></div>
    ${hint}
    </div>
    <button type="button" class="geo-map-reset" hidden aria-label="Reset map" title="Reset map">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M15 3h6v6h-2V6.4l-3.8 3.8-1.4-1.4L17.6 5H15V3zM3 9V3h6v2H6.4l3.8 3.8-1.4 1.4L5 6.4V9H3zm6 12H3v-6h2v2.6l3.8-3.8 1.4 1.4L6.4 19H9v2zm12-6v6h-6v-2h2.6l-3.8-3.8 1.4-1.4 3.8 3.8V15h2z"/>
      </svg>
    </button>
  </div>`;
}

function progressHtml() {
  if (geo.mode === "study") return "";
  const total = geo.queue.length;
  const done = geo.index + (geo.answered ? 1 : 0);
  return `
    <div class="geo-progress" aria-live="polite">
      <span>${remaining()} left</span>
      <span>${geo.correct} correct</span>
      <span>${geo.wrong} wrong</span>
      <span>${Math.min(done, total)} / ${total}</span>
    </div>`;
}

function choiceButtons(choices) {
  return `
    <div class="choice-list geo-choices" id="geo-choices">
      ${choices
        .map(
          (c, i) => `
        <button type="button" class="choice-btn" data-choice="${escapeHtml(c)}">
          <span class="choice-letter">${String.fromCharCode(65 + i)}</span>
          <span class="choice-text">${escapeHtml(c)}</span>
        </button>`
        )
        .join("")}
    </div>`;
}

function promptFlag(item) {
  if (!item?.flag) return "";
  return `<span class="geo-flag" aria-hidden="true">${item.flag}</span> `;
}

function promptForMode(item) {
  const mode = geo.mode;
  const kind = quizKind();
  if (mode === "pin") {
    if (kind === "capitals" && item.capital) {
      return `Find ${promptFlag(item)}<strong>${escapeHtml(item.capital)}</strong> on the map.`;
    }
    return `Find ${promptFlag(item)}<strong>${escapeHtml(item.name)}</strong> on the map.`;
  }
  if (mode === "outline") return `What place is this outline?`;
  if (mode === "name") {
    if (isOutlineView()) return `What place is this outline?`;
    if (kind === "capitals") return `What is the capital of the highlighted country?`;
    return `What is the highlighted place called?`;
  }
  if (mode === "capitals")
    return `What is the capital of ${promptFlag(item)}<strong>${escapeHtml(item.name)}</strong>?`;
  if (mode === "abbr") {
    const unit = geo.pack?.map === "canada-provinces" ? "province or territory" : "state";
    return geo._abbrAskName
      ? `What is the postal abbreviation for <strong>${escapeHtml(item.name)}</strong>?`
      : `Which ${unit} uses the abbreviation <strong>${escapeHtml(item.abbr)}</strong>?`;
  }
  if (mode === "type") {
    if (kind === "capitals")
      return `Type the capital of ${promptFlag(item)}<strong>${escapeHtml(item.name)}</strong>.`;
    if (kind === "flags")
      return `<span class="geo-flag-xl" aria-hidden="true">${item.flag}</span><br />Type the country.`;
    if (kind === "teams")
      return `Type the team highlighted on the map (${escapeHtml(item.city || "home city")}).`;
    if (isOutlineView()) return `Type the name of this outline.`;
    if (geo.mapSvg) return `Type the name of the highlighted place.`;
    return `Type the name of this place.`;
  }
  if (mode === "reverse") {
    if (kind === "flags")
      return `<span class="geo-flag-xl" aria-hidden="true">${item.flag}</span><br />Which country is this?`;
    return `Which country has the capital <strong>${escapeHtml(item.capital)}</strong>?`;
  }
  if (mode === "choice") {
    if (kind === "flags")
      return `<span class="geo-flag-xl" aria-hidden="true">${item.flag}</span><br />Which country is this?`;
    if (kind === "capitals")
      return `What is the capital of ${promptFlag(item)}<strong>${escapeHtml(item.name)}</strong>?`;
    if (isOutlineView()) return `What place is this outline?`;
    return `Which place is this?`;
  }
  return escapeHtml(item.name);
}

function expectedAnswer(item) {
  const mode = geo.mode;
  const kind = quizKind();
  if (mode === "capitals") return item.capital;
  if (mode === "abbr") {
    return geo._abbrAskName ? item.abbr : item.name;
  }
  if (
    (mode === "type" || mode === "choice" || mode === "name") &&
    kind === "capitals"
  ) {
    return item.capital;
  }
  if (mode === "reverse" || kind === "flags") return item.name;
  return item.name;
}

function foldPlaceName(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function foldedContains(haystack, needle) {
  if (!needle) return false;
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^| )${esc}(?: |$)`).test(haystack);
}

function packNationalScope() {
  const id = (geo.pack?.id || "").toLowerCase();
  const nameFold = foldPlaceName(geo.pack?.name || "");
  if (
    /^(us|usa)(-|$)/.test(id) ||
    /\bu s\b/.test(nameFold) ||
    foldedContains(nameFold, "united states")
  ) {
    return "united states";
  }
  if (id === "canada" || id.startsWith("canada-") || foldedContains(nameFold, "canada")) {
    return "canada";
  }
  if (
    /^(uk|gb)(-|$)/.test(id) ||
    /\bu k\b/.test(nameFold) ||
    foldedContains(nameFold, "united kingdom") ||
    foldedContains(nameFold, "great britain")
  ) {
    return "united kingdom";
  }
  return "";
}

function packAlreadyNamesCountry(country) {
  const c = foldPlaceName(country);
  const scope = packNationalScope();
  if (
    scope &&
    (c === scope ||
      (scope === "united states" && c === "united states of america") ||
      (scope === "united kingdom" && c === "great britain"))
  ) {
    return true;
  }
  const nameFold = foldPlaceName(geo.pack?.name || "");
  const idFold = foldPlaceName(geo.pack?.id || "");
  return foldedContains(nameFold, c) || foldedContains(idFold, c);
}

function promptAlreadyNamesCountry(item, country) {
  const c = foldPlaceName(country);
  if (!c) return true;
  const prompt = foldPlaceName(String(promptForMode(item) || "").replace(/<[^>]+>/g, " "));
  return foldedContains(prompt, c) || packAlreadyNamesCountry(country);
}

function confirmParts(item) {
  const kind = quizKind();
  const mode = geo.mode;
  const expected = expectedAnswer(item);
  if (mode === "reverse") return { place: expected, country: "" };
  if (item.capital && (mode === "capitals" || kind === "capitals")) {
    return { place: item.capital, country: item.name || "" };
  }
  if (item.kind === "landmark" || item.kind === "water") {
    if (packNationalScope()) return { place: expected, country: "" };
    return { place: expected, country: item.country || "" };
  }
  return { place: expected, country: "" };
}

function isCountryIdentityQuiz() {
  const kind = quizKind();
  if (kind === "flags" || kind === "capitals") return true;
  if (kind !== "countries") return false;
  const map = geo.pack?.map;
  return map !== "us-states" && map !== "canada-provinces";
}

function confirmShowsRevealFlag(item) {
  if (!item?.flag) return false;
  if (isCountryIdentityQuiz()) return true;
  const mode = geo.mode;
  return mode === "pin" || mode === "type" || mode === "outline";
}

function revealFlagHtml(item) {
  if (!item?.flag) return "";
  return `<span class="geo-flag-reveal" aria-hidden="true">${item.flag}</span>`;
}

function largestCitiesFor(item) {
  const data = geo.largestCities;
  if (!data || !item?.id) return [];
  if (geo.pack?.map === "us-states") return data.us?.[item.id] || [];
  if (geo.pack?.map === "canada-provinces") return data.ca?.[item.id] || [];
  const kind = quizKind();
  if (
    kind === "countries" ||
    kind === "capitals" ||
    kind === "flags" ||
    kind === "outlines"
  ) {
    return data.countries?.[item.id] || [];
  }
  return [];
}

function cityQuizCountryCodes() {
  const data = geo.largestCities;
  const all = Object.keys(data?.countries || {});
  const id = (geo.pack?.id || "").toLowerCase();
  if (id.startsWith("us-cities")) return ["US"];
  if (id.startsWith("canada-cities")) return ["CA"];
  if (id.startsWith("australia-cities")) return ["AU"];
  if (id === "anz-cities") return ["AU", "NZ", "PG"];
  let cont = "";
  const extra = [];
  if (id.startsWith("europe-cities")) {
    cont = "EU";
    extra.push("RU", "TR", "CY", "GE", "AM", "AZ", "KZ", "XK");
  } else if (id.startsWith("asia-cities")) {
    cont = "AS";
  } else if (id.startsWith("africa-cities")) {
    cont = "AF";
  } else if (id.startsWith("sa-cities")) {
    cont = "SA";
  }
  if (!cont) return all;
  return all.filter((cc) => ISO_CONT[cc] === cont || extra.includes(cc));
}

function foldCityName(s) {
  return normalizeAnswer(s);
}

function cityNamesMatch(itemName, listedName) {
  if (answersMatch(itemName, listedName)) return true;
  const a = foldCityName(itemName);
  const b = foldCityName(listedName);
  if (!a || !b) return false;
  if (a === b) return true;
  return a.startsWith(`${b} `) || b.startsWith(`${a} `);
}

function countryInPhrase(name) {
  const fold = foldPlaceName(name);
  if (
    fold.startsWith("united ") ||
    fold.startsWith("netherlands") ||
    fold.startsWith("philippines") ||
    fold.startsWith("bahamas") ||
    fold.startsWith("gambia") ||
    fold.startsWith("maldives") ||
    fold.startsWith("seychelles") ||
    fold.startsWith("czech") ||
    fold.startsWith("central african") ||
    fold.startsWith("dominican republic") ||
    fold.startsWith("solomon islands") ||
    fold.startsWith("marshall islands") ||
    fold.startsWith("comoros") ||
    fold.startsWith("united arab") ||
    fold === "congo" ||
    fold.startsWith("dr congo") ||
    fold.startsWith("democratic republic")
  ) {
    return `the ${name}`;
  }
  return name;
}

function cityCountryRank(item) {
  const data = geo.largestCities;
  if (!data?.countries || item?.kind !== "city" || !item.name) return null;
  const names = data.countryNames || {};
  const hits = [];
  for (const cc of cityQuizCountryCodes()) {
    const cities = data.countries[cc] || [];
    const idx = cities.findIndex((name) => cityNamesMatch(item.name, name));
    if (idx < 0 || idx > 2) continue;
    const country = names[cc];
    if (!country) continue;
    if (foldCityName(item.name) === foldCityName(country)) continue;
    hits.push({ rank: idx + 1, country, cc });
  }
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) {
    const fact = foldPlaceName(item.fact || "");
    const narrowed = hits.filter((h) => fact.includes(foldPlaceName(h.country)));
    if (narrowed.length === 1) return narrowed[0];
  }
  return null;
}

function cityRankSentence(item) {
  const hit = cityCountryRank(item);
  if (!hit) return "";
  const place = countryInPhrase(hit.country);
  if (hit.rank === 1) return `Largest city of ${place}.`;
  if (hit.rank === 2) return `2nd-largest city of ${place}.`;
  return `3rd-largest city of ${place}.`;
}

function factAlreadyStatesCountryRank(fact, rank, countryName) {
  const f = foldPlaceName(fact);
  if (!f || !f.includes(foldPlaceName(countryName))) return false;
  if (rank === 1) {
    return (
      /\blargest city of\b/.test(f) &&
      !/\b(second|third|2nd|3rd)\b/.test(f)
    );
  }
  if (rank === 2) {
    return /\b(second largest|2nd largest) city\b/.test(f);
  }
  return /\b(third largest|3rd largest) city\b/.test(f);
}

function cityRankFactHtml(item) {
  const sentence = cityRankSentence(item);
  if (!sentence) return "";
  return `<span class="geo-identity-cap">${escapeHtml(sentence)}</span>`;
}

function studyRankHtml(item) {
  const hit = cityCountryRank(item);
  if (!hit) return "";
  if (factAlreadyStatesCountryRank(item.fact, hit.rank, hit.country)) return "";
  const sentence = cityRankSentence(item);
  if (!sentence) return "";
  return `<p class="geo-meta-line">${escapeHtml(sentence)}</p>`;
}

function largestCitiesHtml(item, showingCapital) {
  if (!isCountryIdentityQuiz() && (geo.mode !== "pin" || !showingCapital)) {
    return "";
  }
  const cities = largestCitiesFor(item)
    .map((name) => String(name || "").trim())
    .filter(Boolean)
    .slice(0, 3);
  if (!cities.length) return "";
  const capitalFold = foldPlaceName(item.capital || "");
  if (
    cities.length === 1 &&
    capitalFold &&
    foldPlaceName(cities[0]) === capitalFold
  ) {
    return "";
  }
  const items = cities
    .map(
      (name, i) => `
        <li>
          <span class="geo-city-n" aria-hidden="true">${i + 1}</span>
          <span class="geo-city-name">${escapeHtml(name)}</span>
        </li>`
    )
    .join("");
  return `
    <div class="geo-cities">
      <p class="geo-city-rank-label" id="geo-city-rank-label">Largest cities</p>
      <ol class="geo-city-rank" data-count="${cities.length}" aria-labelledby="geo-city-rank-label">
        ${items}
      </ol>
    </div>`;
}

function confirmStatusHtml(ok) {
  return ok
    ? `<span class="geo-identity-status">Correct</span>`
    : `<span class="geo-identity-status">Not quite</span>`;
}

function confirmCapitalHtml(capital) {
  if (!capital) return "";
  return `<span class="geo-identity-cap">Capital <strong>${escapeHtml(
    capital
  )}</strong></span>`;
}

function confirmCardHtml(ok, placeHtml, extrasHtml, cities, flag) {
  const main = `<span class="geo-identity-main">${confirmStatusHtml(
    ok
  )}${placeHtml}${extrasHtml}</span>`;
  if (!flag) {
    return `<span class="quiz-feedback-copy">${main}${cities}</span>`;
  }
  return `<div class="geo-identity">${flag}<span class="quiz-feedback-copy">${main}</span>${cities}</div>`;
}

function confirmAnswerHtml(ok, item) {
  if (isCountryIdentityQuiz()) {
    const country = item.name || expectedAnswer(item);
    return confirmCardHtml(
      ok,
      `<strong class="geo-identity-place">${escapeHtml(country)}</strong>`,
      confirmCapitalHtml(item.capital),
      largestCitiesHtml(item, true),
      revealFlagHtml(item)
    );
  }
  const { place, country: rawCountry } = confirmParts(item);
  const country =
    rawCountry &&
    foldPlaceName(rawCountry) !== foldPlaceName(place) &&
    !promptAlreadyNamesCountry(item, rawCountry)
      ? rawCountry
      : "";
  const where = country ? ` · ${escapeHtml(country)}` : "";
  const showingCapital = Boolean(
    item.capital &&
      place === item.name &&
      (ok || confirmShowsRevealFlag(item))
  );
  return confirmCardHtml(
    ok,
    `<strong class="geo-identity-place">${escapeHtml(place)}${where}</strong>`,
    `${confirmCapitalHtml(showingCapital ? item.capital : "")}${cityRankFactHtml(item)}${waterFactsConfirmHtml(item)}`,
    largestCitiesHtml(item, showingCapital),
    confirmShowsRevealFlag(item) ? revealFlagHtml(item) : ""
  );
}

function buildChoices(item) {
  const mode = geo.mode;
  const kind = quizKind();
  let correct = expectedAnswer(item);
  let poolKeys;

  if (
    mode === "capitals" ||
    ((mode === "choice" || mode === "name") && kind === "capitals")
  ) {
    poolKeys = geo.items.map((i) => i.capital).filter(Boolean);
    correct = item.capital;
  } else if (mode === "abbr") {
    if (geo._abbrAskName) {
      poolKeys = geo.items.map((i) => i.abbr);
      correct = item.abbr;
    } else {
      poolKeys = geo.items.map((i) => i.name);
      correct = item.name;
    }
  } else {
    poolKeys = geo.items.map((i) => i.name);
    correct = item.name;
  }

  const distractors = pickDistractors(poolKeys, correct, 3);
  if (distractors.length < 3) return shuffle([correct, ...distractors]);
  return shuffle([correct, ...distractors]);
}

function packById(id) {
  const found =
    (geo.group?.packs || []).find((p) => p.id === id) ||
    geo.packs.find((p) => p.id === id) ||
    null;
  if (found) return found;
  const alias = waterwaysAliasId(id);
  if (!alias) return null;
  return (
    (geo.group?.packs || []).find((p) => p.id === alias) ||
    geo.packs.find((p) => p.id === alias) ||
    null
  );
}

function groupForPack(packId) {
  const alias = waterwaysAliasId(packId);
  return (
    geo.groups.find((g) =>
      (g.packs || []).some((p) => p.id === packId || (alias && p.id === alias))
    ) || null
  );
}

function groupHref() {
  return geo.group ? href(["geography", geo.group.id]) : href(["geography"]);
}

function packHref(pack = geo.pack, group = geo.group) {
  if (!pack) return groupHref();
  const g = group || groupForPack(pack.id);
  const gid = g?.id;
  if (!gid) return href(["geography", pack.id]);
  const region = sectionForPack(g, pack.id);
  if (isRegionSection(region)) {
    return href(["geography", gid, toSlug(region.name), pack.id]);
  }
  return href(["geography", gid, pack.id]);
}

function playCloseHtml() {
  return `<a class="geo-play-close" href="${packHref()}" aria-label="Close">
         <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
           <path fill="currentColor" d="M6.7 6.7a1 1 0 0 1 1.4 0L12 10.6l3.9-3.9a1 1 0 1 1 1.4 1.4L13.4 12l3.9 3.9a1 1 0 1 1-1.4 1.4L12 13.4l-3.9 3.9a1 1 0 1 1-1.4-1.4L10.6 12 6.7 8.1a1 1 0 0 1 0-1.4Z"/>
         </svg>
       </a>`;
}

function modeHref(mode, pack = geo.pack, group = geo.group) {
  if (!pack) return groupHref();
  const base = packHref(pack, group);
  return `${base}/${encodeURIComponent(String(mode))}`;
}

function geoCrumbs(tailLabel) {
  const items = [{ label: "Geography", href: href(["geography"]) }];
  if (geo.group) {
    items.push({ label: geo.group.name, href: href(["geography", geo.group.id]) });
  }
  const region = activeRegionSection();
  if (region && geo.group) {
    items.push({
      label: region.name,
      href: href(["geography", geo.group.id, toSlug(region.name)]),
    });
  }
  if (geo.pack) {
    items.push({
      label: packTitleInSection(geo.pack, region?.name),
      href: packHref(),
    });
  }
  if (tailLabel) items.push({ label: tailLabel, href: "" });
  return crumbsHtml(items, escapeHtml);
}

function continentCardHtml(g) {
  const n = (g.packs || []).length;
  return `
    <a class="geo-continent-card" href="${href(["geography", g.id])}">
      <h3>${escapeHtml(g.name)}</h3>
      <p>${escapeHtml(g.blurb || "Map quizzes by region.")}</p>
      <span class="meta">${n} quiz${n === 1 ? "" : "zes"}</span>
    </a>`;
}

function hubGroups() {
  const world = [];
  const rest = [];
  for (const g of geo.groups) {
    if (g.id === "world") world.push(g);
    else rest.push(g);
  }
  rest.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return [...world, ...rest];
}

function packTitlePrefixes(sectionName) {
  const name = String(sectionName || "").trim();
  if (!name || name === "The continent" || name === "Flags & outlines" || name === "Sports") {
    return [];
  }
  const prefixes = [`${name}:`];
  if (name === "United States") prefixes.push("The U.S.:", "U.S.:");
  if (name === "Caribbean") prefixes.push("The Caribbean:");
  if (name === "Australia & New Zealand") {
    prefixes.push("Australia:", "Australia and New Zealand:");
  }
  return prefixes;
}

function packTitleInSection(pack, sectionName) {
  const name = String(pack?.name || "");
  for (const prefix of packTitlePrefixes(sectionName)) {
    if (name.startsWith(prefix)) return name.slice(prefix.length).trim() || name;
  }
  if (sectionName && name === sectionName) {
    if (pack.quiz === "countries") return "Countries";
    if (pack.quiz === "capitals") return "Capitals";
    if (pack.quiz === "flags") return "Flags";
    if (pack.quiz === "outlines") return "Outlines";
  }
  return name;
}

const FLAT_SECTION_NAMES = new Set([
  "The continent",
  "Flags & outlines",
  "Sports",
  "Start here",
  "Physical features",
  "Practice & flags",
  "Quizzes",
]);

function isRegionSection(sec) {
  return Boolean(sec?.name) && !FLAT_SECTION_NAMES.has(sec.name) && sec.name !== "Regions";
}

function sectionPacks(group, sec) {
  return (sec?.packIds || [])
    .map((id) => (group?.packs || []).find((p) => p.id === id) || packById(id))
    .filter(Boolean);
}

function sectionForPack(group, packId) {
  if (!group || !packId) return null;
  const alias = waterwaysAliasId(packId);
  return (
    (group.sections || []).find(
      (s) =>
        (s.packIds || []).includes(packId) ||
        (alias && (s.packIds || []).includes(alias))
    ) || null
  );
}

function sectionBySlug(group, slug) {
  if (!group || !slug) return null;
  return (group.sections || []).find((s) => toSlug(s.name) === slug) || null;
}

function activeRegionSection() {
  if (isRegionSection(geo.section)) return geo.section;
  if (geo.pack && geo.group) {
    const sec = sectionForPack(geo.group, geo.pack.id);
    if (isRegionSection(sec)) return sec;
  }
  return null;
}

function sectionCardBlurb(sec, packs) {
  if (sec.blurb) return sec.blurb;
  const titles = packs.map((p) => packTitleInSection(p, sec.name)).filter(Boolean);
  if (!titles.length) return "Quizzes and maps for this region.";
  return titles.join(" · ");
}

function packCardHtml(p, groupId, sectionName) {
  const gid = groupId || geo.group?.id || groupForPack(p.id)?.id;
  const g = gid ? geo.groups.find((row) => row.id === gid) || geo.group : geo.group;
  const title = packTitleInSection(p, sectionName);
  return `
    <a class="geo-pack-card" href="${packHref(p, g)}">
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(p.blurb)}</p>
      <span class="meta">${p.itemCount} places · ${(p.modes || [])
        .map((m) => MODE_META[m]?.label || m)
        .join(" · ")}</span>
    </a>`;
}

function regionCardHtml(sec, group) {
  const packs = sectionPacks(group, sec);
  const n = packs.length;
  return `
    <a class="geo-continent-card" href="${href(["geography", group.id, toSlug(sec.name)])}">
      <h3>${escapeHtml(sec.name)}</h3>
      <p>${escapeHtml(sectionCardBlurb(sec, packs))}</p>
      <span class="meta">${n} quiz${n === 1 ? "" : "zes"}</span>
    </a>`;
}

function sectionBlockHtml(sec, group) {
  const packs = sectionPacks(group, sec);
  if (!packs.length) return "";
  const slug = toSlug(sec.name);
  const lede = sec.blurb
    ? `<p class="geo-section-lede">${escapeHtml(sec.blurb)}</p>`
    : "";
  return `
    <section class="geo-group" id="geo-sec-${escapeHtml(slug)}">
      <h3 class="geo-group-title">
        <a class="geo-section-link" href="${href(["geography", group.id, slug])}">${escapeHtml(sec.name)}</a>
      </h3>
      ${lede}
      <div class="geo-pack-grid">
        ${packs.map((p) => packCardHtml(p, group.id, sec.name)).join("")}
      </div>
    </section>`;
}

function regionsBlockHtml(regions, group) {
  if (!regions.length) return "";
  return `
    <section class="geo-group geo-group--regions" id="geo-sec-regions">
      <h3 class="geo-group-title">
        <a class="geo-section-link" href="${href(["geography", group.id, "regions"])}">Regions</a>
      </h3>
      <div class="geo-continent-grid">
        ${regions.map((sec) => regionCardHtml(sec, group)).join("")}
      </div>
    </section>`;
}

function scrollPageTop() {
  if (document.activeElement?.id === "geo-type-input") return;
  window.scrollTo(0, 0);
}

function renderHub() {
  stopTypeViewport();
  geo.group = null;
  geo.section = null;
  geo.pack = null;
  geo.mode = null;
  scrollPageTop();
  geo.root.innerHTML = `
    <div class="geo-shell">
      ${geoCrumbs()}
      <div class="geo-head">
        <div>
          <h2 class="section-title">Geography</h2>
          <p class="lede">Choose a continent, then a quiz — <strong>Pin</strong> the map or <strong>Type</strong> the name.</p>
        </div>
      </div>
      <div class="geo-continent-grid">
        ${hubGroups().map(continentCardHtml).join("")}
      </div>
    </div>`;
}

function renderGroup() {
  stopTypeViewport();
  const g = geo.group;
  if (!g) {
    renderHub();
    return;
  }
  geo.section = null;
  scrollPageTop();
  const sections =
    g.sections?.length > 0
      ? g.sections
      : [{ name: "Quizzes", packIds: (g.packs || []).map((p) => p.id) }];
  const firstRegion = sections.findIndex(isRegionSection);
  const before = sections.filter(
    (sec, i) => !isRegionSection(sec) && (firstRegion < 0 || i < firstRegion)
  );
  const regions = sections.filter(isRegionSection);
  const after = sections.filter(
    (sec, i) => !isRegionSection(sec) && firstRegion >= 0 && i > firstRegion
  );
  geo.root.innerHTML = `
    <div class="geo-shell">
      ${geoCrumbs()}
      <div class="geo-head">
        <div>
          <p class="speech-kicker">Geography</p>
          <h2 class="section-title">${escapeHtml(g.name)}</h2>
          <p class="lede">${escapeHtml(g.blurb || "Map quizzes by region.")}</p>
        </div>
      </div>
      ${before.map((sec) => sectionBlockHtml(sec, g)).join("")}
      ${regionsBlockHtml(regions, g)}
      ${after.map((sec) => sectionBlockHtml(sec, g)).join("")}
    </div>`;
}

function renderRegion(sec) {
  stopTypeViewport();
  const g = geo.group;
  if (!g || !sec) {
    renderGroup();
    return;
  }
  geo.section = sec;
  geo.pack = null;
  geo.mode = null;
  scrollPageTop();
  const packs = sectionPacks(g, sec);
  geo.root.innerHTML = `
    <div class="geo-shell">
      ${geoCrumbs()}
      <div class="geo-head">
        <div>
          <p class="speech-kicker">${escapeHtml(g.name)}</p>
          <h2 class="section-title">${escapeHtml(sec.name)}</h2>
          <p class="lede">${escapeHtml(sectionCardBlurb(sec, packs))}</p>
        </div>
      </div>
      <div class="geo-pack-grid">
        ${packs.map((p) => packCardHtml(p, g.id, sec.name)).join("")}
      </div>
    </div>`;
}

function renderPackModes() {
  stopTypeViewport();
  const pack = geo.pack;
  scrollPageTop();
  geo.root.innerHTML = `
    <div class="geo-shell">
      ${geoCrumbs()}
      <div class="geo-head">
        <div>
          <p class="speech-kicker">Geography pack</p>
          <h2 class="section-title">${escapeHtml(pack.name)}</h2>
          <p class="lede">${escapeHtml(pack.blurb || "")}</p>
        </div>
      </div>
      ${isWaterPack() ? waterFilterBarHtml() : ""}
      <div class="geo-mode-grid">
        ${(pack.modes || [])
          .map((m) => {
            const meta = MODE_META[m] || { label: m, blurb: "" };
            return `
              <a class="geo-mode-card" href="${modeHref(m, pack)}">
                <h3>${escapeHtml(meta.label)}</h3>
                <p>${escapeHtml(meta.blurb)}</p>
              </a>`;
          })
          .join("")}
      </div>
      ${
        geo.mapSvg
          ? `<div class="geo-preview">
              <p class="speech-kicker">Map preview</p>
              ${mapHtml()}
            </div>`
          : ""
      }
    </div>`;

  // Focus preview on this pack's region
  if (geo.mapSvg) {
    paintMap(null);
    bindMapControls(geo.root.querySelector("#geo-map"));
    bindPreviewIdentify();
  }
  bindWaterFilters();
}

function bindPreviewIdentify() {
  geo.root.querySelector("#geo-map")?.addEventListener("click", (e) => {
    if (e.target?.closest?.(".geo-map-reset, .geo-play-close")) return;
    const id = mapTargetId(e);
    if (!id || !byId(id) || !packItemIds().has(id)) return;
    geo.selectedId = id;
    paintMap(id);
  });
}

function startMode(mode, retryItems = null) {
  const pinChanged = (geo.mode === "pin") !== (mode === "pin");
  geo.mode = mode;
  applyWaterItemFilters();
  // Marker camera framing depends on pin mode; refit when crossing it.
  if (pinChanged && geo.pack?.overlay === "markers") {
    geo._packViewBox = null;
    geo._panLimit = null;
  }
  const retry = Array.isArray(retryItems) && retryItems.length
    ? retryItems.map((item) => byId(item.id || item)).filter(Boolean)
    : null;
  const pool = retry
    ? retry
    : mode === "capitals"
      ? geo.items.filter((i) => i.capital)
      : geo.items;
  geo.runRetry = retry;
  if (!pool.length) {
    geo.root.innerHTML = `
      <div class="geo-shell">
        ${geoCrumbs(MODE_META[mode]?.label || mode)}
        <p class="error">No waterways match the current filters. Go back to modes and turn a type back on.</p>
        <div class="setup-actions">
          <a class="secondary-btn" href="${packHref()}">Back to modes</a>
        </div>
      </div>`;
    return;
  }
  geo.queue = mode === "study" ? [...geo.items] : shuffle(pool);
  geo.index = 0;
  geo.correct = 0;
  geo.wrong = 0;
  geo.missed = [];
  geo.answered = false;
  geo.selectedId = null;
  geo._pinMisses = 0;
  clearPinMissFlash();
  renderPlay();
}

function renderStudy() {
  const item = byId(geo.selectedId) || geo.items[0];
  geo.selectedId = item?.id || null;
  scrollPageTop();
  geo.root.innerHTML = `
    <div class="geo-shell geo-play geo-play--study${
      geo.pack?.overlay === "markers" ? " geo-play--markers" : ""
    }${isWaterPack() ? " geo-play--water" : ""}">
      ${geoCrumbs("Study")}
      <div class="geo-play-layout ${geo.mapSvg ? "" : "no-map"}">
        ${geo.mapSvg ? `<div class="geo-map-wrap">${mapHtml()}${playCloseHtml()}</div>` : playCloseHtml()}
        <aside class="geo-side">
          <div class="geo-detail" id="geo-detail">
            ${studyDetailHtml(item)}
          </div>
          <div class="geo-study-index">
            <p class="speech-kicker">${geo.items.length} ${
              geo.items.length === 1 ? "place" : "places"
            }</p>
            <div class="geo-item-list" role="list">
            ${geo.items
              .map(
                (i) => `
              <button type="button" class="geo-item-btn ${
                i.id === geo.selectedId ? "is-on" : ""
              }" data-id="${escapeHtml(i.id)}" role="listitem">
                ${i.flag ? `<span class="geo-flag">${i.flag}</span>` : ""}
                <span class="geo-item-name">${escapeHtml(i.name)}</span>
              </button>`
              )
              .join("")}
            </div>
          </div>
        </aside>
      </div>
    </div>`;

  paintMap(geo.selectedId);
  const map = geo.root.querySelector("#geo-map");
  map?.querySelector("svg")?.setAttribute("preserveAspectRatio", "xMidYMid slice");
  bindMapControls(map);
  bindStudy();
}

function factTokens(text) {
  return new Set(
    foldPlaceName(text)
      .split(" ")
      .filter((w) => w.length > 2)
  );
}

function factsOverlap(a, b) {
  const A = factTokens(a);
  const B = factTokens(b);
  if (!A.size || !B.size) return false;
  let n = 0;
  for (const t of A) if (B.has(t)) n += 1;
  return n / Math.min(A.size, B.size) >= 0.7;
}

function waterFacts(item) {
  if (!item) return [];
  const raw =
    Array.isArray(item.facts) && item.facts.length
      ? item.facts
      : item.fact
        ? [item.fact]
        : [];
  const seen = new Set();
  const out = [];
  for (const row of raw) {
    const text = String(row || "").trim();
    if (!text) continue;
    const key = foldPlaceName(text);
    if (seen.has(key)) continue;
    if (out.some((kept) => factsOverlap(kept, text))) continue;
    seen.add(key);
    out.push(text);
    if (out.length === 3) break;
  }
  return out;
}

function waterFactsHtml(item) {
  const facts = waterFacts(item);
  if (!facts.length) return "";
  if (facts.length === 1) return `<p class="lede">${escapeHtml(facts[0])}</p>`;
  return `<ul class="geo-water-facts">${facts
    .map((row) => `<li>${escapeHtml(row)}</li>`)
    .join("")}</ul>`;
}

function waterFactsConfirmHtml(item) {
  if (item?.kind !== "water") return "";
  if (geo.root?.querySelector("#geo-water-menu")) return "";
  return waterFacts(item)
    .map((row) => `<span class="geo-identity-cap geo-water-fact">${escapeHtml(row)}</span>`)
    .join("");
}

function waterMenuHtml(item) {
  const facts = waterFacts(item);
  if (!facts.length) return "";
  return `<ul class="geo-water-facts">${facts
    .map((row) => `<li>${escapeHtml(row)}</li>`)
    .join("")}</ul>`;
}

function fillWaterMenu(item) {
  const menu = geo.root?.querySelector("#geo-water-menu");
  if (!menu) return;
  const html = waterMenuHtml(item);
  menu.innerHTML = html;
  if (geo.mode === "pin") menu.hidden = false;
  else menu.hidden = !html;
}

function studyDetailHtml(item) {
  if (!item) return `<p class="lede">Select a place.</p>`;
  const flag = item.flag
    ? `<span class="geo-flag-reveal" aria-hidden="true">${item.flag}</span>`
    : "";
  return `
    <div class="geo-identity">
      ${flag}
      <div class="geo-identity-copy">
        <h3>${escapeHtml(item.name)}</h3>
        ${item.capital ? `<p class="geo-meta-line">Capital <strong>${escapeHtml(item.capital)}</strong></p>` : ""}
      </div>
    </div>
    ${item.abbr ? `<p class="geo-meta-line">Abbreviation <strong>${escapeHtml(item.abbr)}</strong></p>` : ""}
    ${item.city ? `<p class="geo-meta-line">City <strong>${escapeHtml(item.city)}</strong></p>` : ""}
    ${studyRankHtml(item)}
    ${waterFactsHtml(item)}`;
}

function selectStudyItem(id) {
  if (!id || !byId(id)) return;
  geo.selectedId = id;
  const root = geo.root;
  if (!root?.querySelector(".geo-play--study")) {
    renderStudy();
    return;
  }
  const detail = root.querySelector("#geo-detail");
  if (detail) detail.innerHTML = studyDetailHtml(byId(id));
  root.querySelectorAll(".geo-item-btn").forEach((btn) => {
    btn.classList.toggle("is-on", btn.dataset.id === id);
  });
  root
    .querySelector(`.geo-item-btn[data-id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ block: "nearest" });
  paintMap(id);
}

function bindStudy() {
  geo.root.querySelectorAll(".geo-item-btn").forEach((btn) => {
    btn.addEventListener("click", () => selectStudyItem(btn.dataset.id));
  });
  geo.root.querySelector("#geo-map")?.addEventListener("click", (e) => {
    const id = mapTargetId(e);
    if (!id || !byId(id)) return;
    selectStudyItem(id);
  });
}

function renderPlay() {
  stopTypeViewport();
  if (geo.mode === "study") {
    renderStudy();
    return;
  }
  const item = currentItem();
  if (!item) {
    renderDone();
    return;
  }

  if (geo.mode === "abbr") {
    geo._abbrAskName = Math.random() < 0.5;
  }

  const showMap = playUsesMap();
  scrollPageTop();

  let prompt = "";
  let controls = "";
  if (geo.mode === "pin") {
    prompt = `
      <p class="geo-prompt">${promptForMode(item)}</p>
      <p class="geo-hint" id="geo-pin-hint">${pinHintText()}</p>`;
  } else if (geo.mode === "type" || geo.mode === "outline") {
    prompt = `<p class="geo-prompt">${promptForMode(item)}</p>`;
    controls = `
      <form class="geo-type-form" id="geo-type-form">
        <input type="text" id="geo-type-input" class="geo-type-input" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Type your answer" />
        <button type="submit" class="primary-btn">Check</button>
      </form>`;
  } else {
    prompt = `<p class="geo-prompt">${promptForMode(item)}</p>`;
    controls = choiceButtons(buildChoices(item));
  }

  const flagsPlay = quizKind() === "flags";
  const choiceOnMap =
    showMap && Boolean(controls) && geo.mode !== "type" && geo.mode !== "outline";
  const playClass = [
    "geo-shell",
    "geo-play",
    showMap ? "geo-play--map" : "",
    geo.pack?.overlay === "markers" ? "geo-play--markers" : "",
    flagsPlay ? "geo-play--flags" : "",
    geo.mode === "pin" ? "geo-play--pin" : "",
    geo.mode === "type" || geo.mode === "outline" ? "geo-play--type" : "",
    choiceOnMap ? "geo-play--choice" : "",
    isWaterPack() ? "geo-play--water" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const closeHtml = showMap ? `${playCloseHtml()}${mapCountHtml()}` : "";
  const actionsHtml = controls
    ? `<div class="geo-quiz-actions">${controls}</div>`
    : "";
  const nextInCluster = choiceOnMap || (isWaterPack() && showMap);
  const feedbackHtml = `<div id="geo-feedback" class="quiz-feedback" hidden></div>`;
  const nextHtml = `
          <div class="geo-next-row" id="geo-next-row" hidden>
            <button type="button" class="secondary-btn pager-btn pager-btn--next" id="geo-next">Next</button>
          </div>`;
  const panelInner = showMap
    ? `<div class="geo-prompt-row">
         <div class="geo-chrome-main">
           <div class="geo-prompt-copy">${prompt}</div>
           ${feedbackHtml}
         </div>
         <div class="geo-chrome-end">
           ${nextInCluster ? "" : nextHtml}
         </div>
       </div>`
    : prompt;
  const waterDock = isWaterPack() && showMap
    ? `<div class="geo-water-menu" id="geo-water-menu"${
        geo.mode === "pin" ? "" : " hidden"
      }></div>`
    : "";
  const answerHtml = showMap
    ? `<div class="geo-answer-bar">
          <div class="geo-answer-cluster">
            ${actionsHtml}
            ${waterDock}
            ${nextInCluster ? nextHtml : ""}
          </div>
        </div>`
    : flagsPlay
      ? `${actionsHtml}
        <div class="geo-answer-bar">
          <div class="geo-answer-cluster">
            ${feedbackHtml}
          </div>
          ${nextHtml}
        </div>`
      : `${actionsHtml}
          ${feedbackHtml}
          ${nextHtml}`;

  geo.root.innerHTML = `
    <div class="${playClass}">
      ${geoCrumbs(MODE_META[geo.mode]?.label || geo.mode)}
      <div class="geo-toolbar">
        <a class="secondary-btn" href="${packHref()}">Modes</a>
        <p class="speech-kicker">${escapeHtml(geo.pack.name)} · ${escapeHtml(
          MODE_META[geo.mode]?.label || geo.mode
        )}</p>
        ${progressHtml()}
      </div>
      <div class="geo-play-layout ${showMap ? "" : "no-map"}">
        ${showMap ? `<div class="geo-map-wrap">${mapHtml()}</div>${closeHtml}` : ""}
        <aside class="geo-side">
          <div class="geo-quiz-panel" id="geo-quiz-panel">${panelInner}</div>
          ${answerHtml}
        </aside>
      </div>
    </div>`;

  if (playHighlightsTarget()) {
    paintMap(item.id);
  } else if (showMap) {
    paintMap(null);
  }

  bindMapControls(geo.root.querySelector("#geo-map"));
  bindPlay();
}

const PIN_MISS_LIMIT = 3;

function pinHintText() {
  const left = PIN_MISS_LIMIT - (geo._pinMisses || 0);
  if (left >= PIN_MISS_LIMIT) {
    return `Tap the correct ${escapeHtml(pinTargetNoun())}. You get ${PIN_MISS_LIMIT} tries.`;
  }
  return left === 1 ? "Not that one. Last try." : `Not that one. ${left} tries left.`;
}

/** Compact progress shown on the map on phones, where the toolbar is hidden. */
function mapCountHtml() {
  if (geo.mode === "study") return "";
  const total = geo.queue.length;
  const n = Math.min(geo.index + 1, total);
  return `<div class="geo-map-count" id="geo-map-count" aria-label="Question ${n} of ${total}, ${geo.correct} correct">
      <span>${n}/${total}</span><span class="geo-map-count-ok">✓ ${geo.correct}</span>
    </div>`;
}
const PIN_MISS_MS = 1500;

function clearPinMissFlash() {
  if (!geo._pinMissTimer) return;
  clearTimeout(geo._pinMissTimer);
  geo._pinMissTimer = 0;
}

function flashPinMiss(id) {
  const host = geo.root?.querySelector("#geo-map");
  if (!host || !byId(id)) return;
  clearPinMissFlash();
  paintMap(null, { flash: { wrongId: id } });
  geo._pinMissTimer = setTimeout(() => {
    geo._pinMissTimer = 0;
    if (geo.answered || !host.isConnected) return;
    paintMap(null);
  }, PIN_MISS_MS);
}

const COMPACT_PLAY_MQ =
  "(max-width: 860px), (hover: none) and (max-height: 640px)";

function isCompactPlay() {
  return window.matchMedia(COMPACT_PLAY_MQ).matches;
}

function typePlayActive() {
  return Boolean(geo.root?.querySelector(".geo-play--type"));
}

function clearTypeSettle() {
  for (const id of geo._typeSettle) clearTimeout(id);
  geo._typeSettle = [];
}

function settleTypeViewport() {
  if (!typePlayActive()) return;
  if (document.activeElement?.id === "geo-type-input") return;
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  const root = document.documentElement;
  const vv = window.visualViewport;
  const h = Math.max(window.innerHeight, Math.round(vv?.height ?? 0), 1);
  root.style.height = `${h + 1}px`;
  void root.offsetHeight;
  root.style.height = "";
  window.scrollTo(0, 0);
}

function queueTypeSettle() {
  clearTypeSettle();
  for (const ms of [0, 80, 200, 450]) {
    geo._typeSettle.push(window.setTimeout(settleTypeViewport, ms));
  }
}

function stopTypeViewport() {
  const bind = geo._typeVp;
  if (bind) {
    bind.input?.removeEventListener("blur", bind.onBlur);
    window.visualViewport?.removeEventListener("resize", bind.onVv);
    window.visualViewport?.removeEventListener("scroll", bind.onVv);
    window.removeEventListener("resize", bind.onVv);
    geo._typeVp = null;
  }
  clearTypeSettle();
  document.documentElement.style.height = "";
}

function bindTypeViewport(input) {
  stopTypeViewport();
  if (!input || !isCompactPlay()) return;
  const onBlur = () => {
    if (!typePlayActive()) return;
    queueTypeSettle();
  };
  const onVv = () => {
    if (!typePlayActive()) {
      stopTypeViewport();
      return;
    }
    if (document.activeElement === input) return;
    const vv = window.visualViewport;
    if (window.scrollY > 1 || (vv?.offsetTop ?? 0) > 1) queueTypeSettle();
  };
  input.addEventListener("blur", onBlur);
  window.visualViewport?.addEventListener("resize", onVv);
  window.visualViewport?.addEventListener("scroll", onVv);
  window.addEventListener("resize", onVv);
  geo._typeVp = { input, onBlur, onVv };
}

function shieldMapFromFocusClick(mapWrap) {
  if (!mapWrap) return;
  mapWrap.style.pointerEvents = "none";
  window.setTimeout(() => {
    if (mapWrap.isConnected) mapWrap.style.pointerEvents = "";
  }, 700);
}

function bindPlay() {
  geo.root.querySelector("#geo-next")?.addEventListener("click", () => {
    geo.index += 1;
    geo.answered = false;
    geo._pinMisses = 0;
    clearPinMissFlash();
    renderPlay();
  });

  if (geo.mode === "pin") {
    geo.root.querySelector("#geo-map")?.addEventListener("click", (e) => {
      if (geo.answered) return;
      const id = mapTargetId(e);
      if (!id) return;
      const item = currentItem();
      if (!item) return;
      if (id === item.id) {
        judge(true, id);
        return;
      }
      geo._pinMisses += 1;
      if (geo._pinMisses >= PIN_MISS_LIMIT) {
        judge(false, id);
        return;
      }
      const hint = geo.root.querySelector("#geo-pin-hint");
      if (hint) hint.textContent = pinHintText();
      flashPinMiss(id);
    });
    return;
  }

  if (geo.mode === "type" || geo.mode === "outline") {
    const form = geo.root.querySelector("#geo-type-form");
    const input = geo.root.querySelector("#geo-type-input");
    const compact = isCompactPlay();
    const mapWrap = geo.root.querySelector(".geo-map-wrap");
    bindTypeViewport(input);
    input?.addEventListener("focus", () => {
      if (compact) {
        shieldMapFromFocusClick(mapWrap);
        return;
      }
      requestAnimationFrame(() => {
        input.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    });
    if (!compact) input?.focus({ preventScroll: true });
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (geo.answered) return;
      const item = currentItem();
      const ok = answersMatch(input.value, expectedAnswer(item), {
        kind: quizKind(),
      });
      judge(ok);
    });
    return;
  }

  geo.root.querySelectorAll("#geo-choices .choice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (geo.answered) return;
      const item = currentItem();
      const ok = btn.dataset.choice === expectedAnswer(item);
      judge(ok, null, btn);
    });
  });
}

function judge(ok, clickedMapId = null, clickedBtn = null) {
  clearPinMissFlash();
  geo.answered = true;
  if (ok) geo.correct += 1;
  else {
    geo.wrong += 1;
    const missed = currentItem();
    if (missed) geo.missed.push(missed);
  }

  const item = currentItem();
  const feedback = geo.root.querySelector("#geo-feedback");
  const nextRow = geo.root.querySelector("#geo-next-row");
  if (feedback) {
    feedback.hidden = false;
    feedback.className = `quiz-feedback ${ok ? "is-correct" : "is-wrong"}`;
    feedback.innerHTML = confirmAnswerHtml(ok, item);
  }
  fillWaterMenu(item);
  const count = geo.root.querySelector("#geo-map-count");
  if (count) count.outerHTML = mapCountHtml();
  if (nextRow) nextRow.hidden = false;
  geo.root.querySelector(".geo-play")?.classList.add("is-answered");

  if (playHighlightsTarget(true)) {
    paintMap(item.id, {
      flash: {
        correctId: item.id,
        wrongId:
          !ok && clickedMapId && clickedMapId !== item.id ? clickedMapId : null,
      },
    });
  }

  geo.root.querySelectorAll("#geo-choices .choice-btn").forEach((btn) => {
    btn.disabled = true;
    const isRight = btn.dataset.choice === expectedAnswer(item);
    if (isRight) btn.classList.add("is-correct");
    if (btn === clickedBtn && !ok) btn.classList.add("is-wrong");
  });

  const input = geo.root.querySelector("#geo-type-input");
  if (input) input.disabled = true;
}

function renderDone() {
  stopTypeViewport();
  const total = geo.queue.length;
  const canRetry = geo.missed.length > 0;
  scrollPageTop();
  geo.root.innerHTML = `
    <div class="geo-shell">
      <div class="quiz-done">
        <h2 class="section-title">Quiz complete</h2>
        <p class="lede">${escapeHtml(geo.pack.name)} · ${escapeHtml(
          MODE_META[geo.mode]?.label || geo.mode
        )}</p>
        <ul class="stats">
          <li><strong>${total}</strong> questions</li>
          <li><strong>${geo.correct}</strong> correct</li>
          <li class="quiz-stat--missed">
            <span><strong>${geo.wrong}</strong> wrong</span>
            ${
              canRetry
                ? `<button type="button" class="quiz-cta quiz-retry" id="geo-retry">Retry</button>`
                : ""
            }
          </li>
          <li><strong>${
            total ? Math.round((geo.correct / total) * 100) : 0
          }%</strong> accuracy</li>
        </ul>
        <div class="setup-actions">
          <button type="button" class="primary-btn quiz-cta" id="geo-try-again">Try again</button>
        </div>
      </div>
    </div>`;

  geo.root.querySelector("#geo-try-again")?.addEventListener("click", () => {
    startMode(geo.mode, geo.runRetry);
  });
  geo.root.querySelector("#geo-retry")?.addEventListener("click", () => {
    startMode(geo.mode, geo.missed);
  });
}

async function openPack(packId) {
  const meta = packById(packId);
  if (!meta) return;
  try {
    await loadPack(meta);
    renderPackModes();
  } catch (err) {
    geo.root.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }
}

export function cleanupGeography() {
  geo.group = null;
  geo.section = null;
  geo.pack = null;
  geo.mode = null;
  geo.queue = [];
  geo.missed = [];
  geo.runRetry = null;
  geo.items = [];
  geo.allItems = [];
  geo.mapSvg = "";
  geo.mapSvgBare = "";
  geo._baseViewBox = null;
  geo._packViewBox = null;
  geo._panLimit = null;
  geo._mapLabel = null;
  geo._pinMisses = 0;
  clearPinMissFlash();
  stopFocusZoom();
  stopTypeViewport();
}

async function ensureIndex() {
  if (geo.groups.length) return;
  const res = await fetch(PACKS_PATH);
  if (!res.ok) throw new Error(`Failed to load ${PACKS_PATH}`);
  const data = await res.json();
  geo.groups = data.groups || [];
  geo.packs = data.packs || geo.groups.flatMap((g) => g.packs || []);
}

function regionSlugsForGroup(group) {
  const slugs = new Set();
  for (const sec of group.sections || []) {
    if (isRegionSection(sec)) slugs.add(toSlug(sec.name));
  }
  return slugs;
}

function groupHasRegions(group) {
  return (group?.sections || []).some(isRegionSection);
}

function isSectionSlug(group, token) {
  if (!group || !token) return false;
  if ((group.packs || []).some((p) => p.id === token)) return false;
  if (token === "regions" && groupHasRegions(group)) return true;
  if ((group.sections || []).some((s) => toSlug(s.name) === token)) return true;
  return regionSlugsForGroup(group).has(token);
}

async function showGeographyRoute({ groupId, packId, mode, nested } = {}) {
  let group = groupId ? geo.groups.find((g) => g.id === groupId) || null : null;
  let packToken = packId || "";
  let playMode = mode || "";
  let extra = nested || "";
  let section = "";

  if (packToken && !group) group = groupForPack(packToken);
  if (group && packToken && isSectionSlug(group, packToken)) {
    section = packToken;
    if (playMode && packById(playMode)) {
      packToken = playMode;
      playMode = extra;
    } else {
      packToken = "";
      playMode = "";
    }
  }
  if (packToken && !packById(packToken)) {
    packToken = "";
    playMode = "";
  }

  geo.group = group;
  geo.section = section && group ? sectionBySlug(group, section) : null;

  if (!packToken) {
    geo.pack = null;
    geo.mode = null;
    if (!group) {
      renderHub();
      return;
    }
    if (section === "regions") {
      renderGroup();
      requestAnimationFrame(() => {
        geo.root?.querySelector("#geo-sec-regions")?.scrollIntoView({ block: "start" });
      });
      return;
    }
    if (geo.section && isRegionSection(geo.section)) {
      renderRegion(geo.section);
      return;
    }
    renderGroup();
    if (section) {
      requestAnimationFrame(() => {
        geo.root
          ?.querySelector(
            `#geo-sec-${CSS.escape(section)}, #geo-region-${CSS.escape(section)}`
          )
          ?.scrollIntoView({ block: "start" });
      });
    }
    return;
  }

  const already =
    geo.pack?.id === packToken &&
    geo.items.length &&
    geo.mode === playMode &&
    playMode &&
    geo.root?.querySelector(".geo-play, .quiz-done");
  if (already) return;
  stopTypeViewport();

  if (geo.pack?.id !== packToken || !geo.items.length) {
    const meta = packById(packToken);
    if (!meta) {
      if (group) renderGroup();
      else renderHub();
      return;
    }
    await loadPack(meta);
  }
  geo.group = group || groupForPack(packToken) || geo.group;
  if (!geo.section && geo.group) {
    const fromPack = sectionForPack(geo.group, packToken);
    if (isRegionSection(fromPack)) geo.section = fromPack;
  }

  if (playMode && (geo.pack.modes || []).includes(playMode)) {
    startMode(playMode);
    return;
  }
  geo.mode = null;
  renderPackModes();
}

export async function renderGeography({ els, groupId, packId, mode, nested } = {}) {
  geo.root = els.geography;
  try {
    await ensureIndex();
    await showGeographyRoute({ groupId, packId, mode, nested });
  } catch (err) {
    geo.root.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }
}

/** Used by app back navigation — true if inside a pack/mode. */
export function geographyCanGoBack() {
  return Boolean(geo.pack || geo.group);
}

export function geographyGoBack() {
  if (geo.mode) {
    geo.mode = null;
    renderPackModes();
    return true;
  }
  if (geo.pack) {
    geo.pack = null;
    const region = activeRegionSection();
    if (region && geo.group) renderRegion(region);
    else if (geo.group) renderGroup();
    else renderHub();
    return true;
  }
  if (geo.section && geo.group) {
    geo.section = null;
    renderGroup();
    return true;
  }
  if (geo.group) {
    geo.group = null;
    renderHub();
    return true;
  }
  return false;
}
