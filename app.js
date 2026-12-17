import {
  buildBookmarkedPresidentQuestions,
  buildEasyElementQuestions,
  buildElementQuestions,
  buildMovieQuestions,
  buildPresidentQuestions,
  createRotation,
  currentQuestion,
  keepInRotation,
  recordAnswer,
  removeFromRotation,
} from "./quiz.js";
import {
  bookmarkCount,
  clearBookmarks,
  factBookmarkId,
  isBookmarked,
  listBookmarks,
  movieBookmarkId,
  removeBookmark,
  toggleBookmark,
} from "./bookmarks.js";
import {
  clearFlags,
  factFlagId,
  flagCount,
  flagsAsText,
  isFlagged,
  listFlags,
  quizFlagId,
  removeFlag,
  toggleFlag,
} from "./flags.js";
import { isLocalHost } from "./env.js";
import {
  getDefaultBrowserVoiceUri,
  getSavedItemDelay,
  getSavedLoops,
  getSavedPlaylistLoops,
  getSavedRate,
  getSavedUnitLoops,
  getSavedVoiceUri,
  isUsableVoiceUri,
  itemDelayOptionsHtml,
  listEnglishVoices,
  loopOptionsHtml,
  MEDIA_ICONS,
  nextSpeechItem,
  prepareSpokenLine,
  prevSpeechItem,
  saveItemDelay,
  saveLoops,
  savePlaylistLoops,
  saveRate,
  saveUnitLoops,
  saveVoiceUri,
  shortVoiceName,
  skipPlaylistUnit,
  speakLines,
  speakPlaylist,
  speechSupported,
  stopSpeech,
  subscribeSpeechPlayback,
  toggleSpeechPause,
  toConversationalSpeech,
  toMovieQuestionSpeech,
  toPresidentRosterSpeech,
  unlockAudioForTap,
  unlockSpeech,
  voiceQualityTip,
  voiceSelectOptionsHtml,
} from "./speech.js";
import { renderCurrentEvents } from "./current-events.js";
import { renderTrending } from "./trending.js";
import {
  cleanupPeriodicTable,
  renderPeriodicTable,
} from "./periodic-table.js";
import {
  cleanupGeography,
  renderGeography,
} from "./geography.js";
import {
  capturedCanGoBack,
  capturedGoBack,
  cleanupCaptured,
  renderCaptured,
} from "./captured.js";
import { crumbsHtml, hashPath, href, parseHash } from "./routes.js";
import { homeWebBadgesHtml } from "./guestbook.js";

const els = {
  nav: document.getElementById("nav"),
  backBtn: document.getElementById("back-btn"),
  homeBtn: document.getElementById("home-btn"),
  categories: document.getElementById("view-categories"),
  hub: document.getElementById("view-hub"),
  batches: document.getElementById("view-batches"),
  presidents: document.getElementById("view-presidents"),
  detail: document.getElementById("view-detail"),
  quizSetup: document.getElementById("view-quiz-setup"),
  quiz: document.getElementById("view-quiz"),
  quizDone: document.getElementById("view-quiz-done"),
  flags: document.getElementById("view-flags"),
  bookmarks: document.getElementById("view-bookmarks"),
  currentEvents: document.getElementById("view-current-events"),
  trending: document.getElementById("view-trending"),
  periodicTable: document.getElementById("view-periodic-table"),
  geography: document.getElementById("view-geography"),
  captured: document.getElementById("view-captured"),
};

const VIEWS = [
  "categories",
  "hub",
  "batches",
  "presidents",
  "detail",
  "quizSetup",
  "quiz",
  "quizDone",
  "flags",
  "bookmarks",
  "currentEvents",
  "trending",
  "periodicTable",
  "geography",
  "captured",
];

const state = {
  categories: [],
  category: null,
  batch: null,
  president: null,
  view: "categories",
  quiz: null,
  lastResult: null,
};

function scrollPageTop() {
  window.scrollTo(0, 0);
}

const topHeader = document.querySelector(".top");
let lastScrollY = 0;
let navRetracted = false;
let navScrolled = false;
let navRaf = 0;
const navListeners = new Set();

function notifyNavState() {
  for (const fn of navListeners) fn();
}

function resetTopNav() {
  lastScrollY = Math.max(0, window.scrollY || 0);
  navRetracted = false;
  navScrolled = lastScrollY > 8;
  if (!topHeader) return;
  topHeader.classList.remove("is-retracted");
  topHeader.classList.toggle("is-scrolled", navScrolled);
  notifyNavState();
}

function initAutoHideNav() {
  if (!topHeader) return;
  const DELTA = 8;

  const update = () => {
    navRaf = 0;
    if (document.body.classList.contains("is-home")) {
      if (navRetracted || navScrolled) resetTopNav();
      return;
    }
    const y = Math.max(0, window.scrollY || 0);
    const maxY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const headerH = topHeader.offsetHeight || 64;

    const scrolled = y > 8;
    if (scrolled !== navScrolled) {
      navScrolled = scrolled;
      topHeader.classList.toggle("is-scrolled", scrolled);
    }

    // Always show near the top of the page.
    if (y <= Math.max(16, headerH * 0.5)) {
      if (navRetracted) {
        navRetracted = false;
        topHeader.classList.remove("is-retracted");
        notifyNavState();
      }
      lastScrollY = y;
      return;
    }

    // Ignore bottom rubber-band overscroll so bouncing doesn't flash the nav.
    if (maxY > 0 && y >= maxY - 4) {
      lastScrollY = y;
      return;
    }

    const diff = y - lastScrollY;
    if (Math.abs(diff) < DELTA) return;

    if (diff > 0 && y > headerH) {
      if (!navRetracted) {
        navRetracted = true;
        topHeader.classList.add("is-retracted");
        notifyNavState();
      }
    } else if (diff < 0) {
      if (navRetracted) {
        navRetracted = false;
        topHeader.classList.remove("is-retracted");
        notifyNavState();
      }
    }
    lastScrollY = y;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!navRaf) navRaf = requestAnimationFrame(update);
    },
    { passive: true }
  );
  window.addEventListener("resize", () => {
    if (!navRaf) navRaf = requestAnimationFrame(update);
  });
}

const STUDIED_KEY = "trivia-studied-v1";

function loadStudiedMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(STUDIED_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function getStudiedBatches(categoryId) {
  const arr = loadStudiedMap()[categoryId];
  return new Set(Array.isArray(arr) ? arr.map(Number) : []);
}

function markBatchStudied(categoryId, batchNum) {
  if (!categoryId || !batchNum) return;
  try {
    const map = loadStudiedMap();
    const set = new Set(Array.isArray(map[categoryId]) ? map[categoryId].map(Number) : []);
    set.add(Number(batchNum));
    map[categoryId] = [...set].sort((a, b) => a - b);
    localStorage.setItem(STUDIED_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage errors */
  }
}

function clearStudiedBatches(categoryId) {
  if (!categoryId) return;
  try {
    const map = loadStudiedMap();
    delete map[categoryId];
    localStorage.setItem(STUDIED_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage errors */
  }
}

const CAPTION_PREF_KEY = "trivia-caption-visible-v1";

function getCaptionPref() {
  try {
    return localStorage.getItem(CAPTION_PREF_KEY) !== "0";
  } catch {
    return true;
  }
}

function saveCaptionPref(visible) {
  try {
    localStorage.setItem(CAPTION_PREF_KEY, visible ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function initFloatingChrome() {
  const dock = document.getElementById("now-playing-dock");
  const captionBox = document.getElementById("now-playing-caption");
  const captionKicker = document.getElementById("now-playing-caption-kicker");
  const captionBmBtn = document.getElementById("now-playing-caption-bm");
  const captionText = document.getElementById("now-playing-caption-text");
  const captionAnswer = document.getElementById("now-playing-caption-answer");
  const captionNote = document.getElementById("now-playing-caption-note");
  const captionToggle = document.getElementById("now-playing-caption-toggle");
  const barBmBtn = document.getElementById("now-playing-bm");
  const voiceEl = document.getElementById("now-playing-voice");
  const statusEl = document.getElementById("now-playing-status");
  const prevBtn = document.getElementById("now-playing-prev");
  const pauseBtn = document.getElementById("now-playing-pause");
  const skipBtn = document.getElementById("now-playing-skip");
  const stopBtn = document.getElementById("now-playing-stop");
  const barEl = document.getElementById("now-playing-bar");

  let captionOpen = getCaptionPref();
  let lastPlayback = {
    active: false,
    paused: false,
    status: "",
    voiceLabel: "",
    canSkip: false,
    caption: null,
    hideCaption: false,
  };

  const renderDock = (st) => {
    lastPlayback = st;
    if (!dock) return;
    const isHome = document.body.classList.contains("is-home");
    const showBar = Boolean(st.active) && !isHome;
    dock.hidden = !showBar;
    document.body.classList.toggle("has-now-playing", showBar);
    barEl?.classList.toggle("is-paused", Boolean(st.paused));
    if (voiceEl) {
      const base = st.voiceLabel || "Audio";
      voiceEl.textContent = st.paused ? `${base} · Paused` : base;
    }
    if (statusEl) statusEl.textContent = st.status || "Reading aloud…";
    if (pauseBtn) {
      const paused = Boolean(st.paused);
      pauseBtn.innerHTML = paused ? MEDIA_ICONS.play : MEDIA_ICONS.pause;
      pauseBtn.setAttribute("aria-label", paused ? "Resume" : "Pause");
      pauseBtn.title = paused ? "Resume" : "Pause";
      pauseBtn.setAttribute("aria-pressed", String(paused));
      pauseBtn.classList.toggle("is-paused", paused);
    }
    if (prevBtn) prevBtn.hidden = !st.canSkip;
    if (skipBtn) skipBtn.hidden = !st.canSkip;
    document.querySelectorAll("[data-speech-pause-btn]").forEach((btn) => {
      const live = Boolean(st.active) && !btn.disabled;
      const paused = live && Boolean(st.paused);
      btn.innerHTML = paused ? MEDIA_ICONS.play : MEDIA_ICONS.pause;
      btn.setAttribute("aria-label", paused ? "Resume" : "Pause");
      btn.title = paused ? "Resume" : "Pause";
      btn.classList.toggle("is-paused", paused);
    });

    const allowCaption =
      showBar &&
      !st.hideCaption &&
      state.view !== "periodicTable" &&
      Boolean(st.caption && (st.caption.text || st.caption.answer));

    if (captionToggle) {
      captionToggle.hidden = !allowCaption;
      captionToggle.textContent = captionOpen ? "Hide text" : "Show text";
      captionToggle.setAttribute("aria-pressed", String(captionOpen));
    }

    const showCaption = allowCaption && captionOpen;
    if (captionBox) captionBox.hidden = !showCaption;
    document.body.classList.toggle("has-now-playing-caption", showCaption);

    const bmEntry = showBar ? st.caption?.bookmark || null : null;
    const bmOn = bmEntry ? isBookmarked(bmEntry.id) : false;
    if (captionBmBtn) {
      captionBmBtn.hidden = !bmEntry;
      if (bmEntry) {
        captionBmBtn.classList.toggle("is-on", bmOn);
        captionBmBtn.setAttribute("aria-pressed", String(bmOn));
        captionBmBtn.setAttribute("aria-label", bmOn ? "Remove bookmark" : "Bookmark current item");
        captionBmBtn.title = bmOn ? "Bookmarked" : "Bookmark current item";
        captionBmBtn.innerHTML = bookmarkIconHtml(bmOn);
      }
    }
    if (barBmBtn) {
      // Show on the bar whenever bookmarkable and the caption card is hidden.
      barBmBtn.hidden = !bmEntry || showCaption;
      if (bmEntry) {
        barBmBtn.classList.toggle("is-on", bmOn);
        barBmBtn.setAttribute("aria-pressed", String(bmOn));
        barBmBtn.setAttribute("aria-label", bmOn ? "Remove bookmark" : "Bookmark current item");
        barBmBtn.title = bmOn ? "Bookmarked" : "Bookmark current item";
        barBmBtn.innerHTML = bookmarkIconHtml(bmOn);
      }
    }

    if (showCaption && st.caption) {
      const { kicker = "", text = "", answer = "", note = "" } = st.caption;
      if (captionKicker) {
        captionKicker.textContent = kicker;
        captionKicker.hidden = !kicker;
      }
      if (captionText) {
        captionText.textContent = text;
        captionText.hidden = !text;
      }
      if (captionAnswer) {
        captionAnswer.textContent = answer;
        captionAnswer.hidden = !answer;
      }
      if (captionNote) {
        captionNote.textContent = note;
        captionNote.hidden = !note;
      }
    }
  };

  if (dock) {
    subscribeSpeechPlayback(renderDock);
    const toggleCurrentSpokenBookmark = () => {
      const bmEntry = lastPlayback.caption?.bookmark;
      if (!bmEntry) return;
      const now = toggleBookmark(bmEntry);
      renderDock(lastPlayback);
      // Keep any visible card/button on the current view in sync.
      document.querySelectorAll(`[data-bm-sync="${CSS.escape(bmEntry.id)}"]`).forEach((btn) => {
        btn.classList.toggle("is-on", now);
        btn.setAttribute("aria-pressed", String(now));
        if (btn.classList.contains("bookmark-pill-btn")) {
          btn.innerHTML = `${bookmarkIconHtml(now)}<span>${now ? "Bookmarked" : "Bookmark"}</span>`;
          btn.closest("li")?.classList.toggle("is-bookmarked", now);
        } else {
          btn.innerHTML = bookmarkIconHtml(now);
          btn.title = now ? "Bookmarked" : "Bookmark question";
          btn.closest(".movie-q")?.classList.toggle("is-bookmarked", now);
        }
      });
      // Refresh Study rounds bookmark shortcut count if present.
      const shortcut = document.querySelector("#batches-bm-shortcut");
      if (shortcut && state.category && bmEntry.categoryId === state.category.id) {
        const count = bookmarkCount(state.category.id);
        const isMov = state.category.type === "movies";
        shortcut.hidden = count === 0;
        const link = shortcut.querySelector("a");
        if (link && count > 0) {
          link.innerHTML = `${bookmarkIconHtml(true)}<span>Study ${count} bookmarked ${isMov ? (count === 1 ? "question" : "questions") : (count === 1 ? "fact" : "facts")} →</span>`;
        }
      }
    };

    captionBmBtn?.addEventListener("click", toggleCurrentSpokenBookmark);
    barBmBtn?.addEventListener("click", toggleCurrentSpokenBookmark);
    captionToggle?.addEventListener("click", () => {
      captionOpen = !captionOpen;
      saveCaptionPref(captionOpen);
      renderDock(lastPlayback);
    });
    prevBtn?.addEventListener("click", () => prevSpeechItem());
    pauseBtn?.addEventListener("click", () => toggleSpeechPause());
    skipBtn?.addEventListener("click", () => nextSpeechItem());
    stopBtn?.addEventListener("click", () => stopAllSpeech());
  }

  const topBtn = document.getElementById("scroll-top-btn");
  if (topBtn) {
    let raf = 0;
    const syncTopBtn = () => {
      raf = 0;
      const isHome = document.body.classList.contains("is-home");
      const showBtn = !isHome && (window.scrollY || 0) > 520;
      topBtn.hidden = !showBtn;
    };
    window.addEventListener(
      "scroll",
      () => {
        if (!raf) raf = requestAnimationFrame(syncTopBtn);
      },
      { passive: true }
    );
    window.addEventListener("hashchange", () => requestAnimationFrame(syncTopBtn));
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    syncTopBtn();
  }
}

function initQuizKeyboardShortcuts() {
  window.addEventListener("keydown", (event) => {
    if (state.view !== "quiz" || !state.quiz) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (allowsCaretFocus(document.activeElement)) return;
    const key = event.key.toLowerCase();

    if (!state.lastResult) {
      const idxMap = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
      if (key in idxMap) {
        const btn = els.quiz.querySelector(`.choice-btn[data-index="${idxMap[key]}"]`);
        if (btn && !btn.disabled) {
          event.preventDefault();
          btn.click();
        }
      }
      return;
    }

    if (key === "k") {
      const keep = document.getElementById("keep-q");
      if (keep) {
        event.preventDefault();
        keep.click();
      }
    } else if (key === "r" || key === "enter") {
      const rem = document.getElementById("remove-q");
      if (rem) {
        event.preventDefault();
        rem.click();
      }
    }
  });
}

function show(view) {
  const changed = state.view !== view;
  state.view = view;
  for (const key of VIEWS) {
    const el = els[key];
    if (!el) continue;
    el.hidden = key !== view;
  }
  els.nav.hidden = view === "categories";
  els.backBtn.hidden = view === "categories";
  document.body.classList.toggle("is-home", view === "categories");
  if (view !== "detail") unbindPresidentPin?.();
  if (changed) scrollPageTop();
  resetTopNav();
  const topBtn = document.getElementById("scroll-top-btn");
  if (topBtn && view === "categories") topBtn.hidden = true;
  if (view === "categories") {
    const dock = document.getElementById("now-playing-dock");
    if (dock) dock.hidden = true;
    document.body.classList.remove("has-now-playing", "has-now-playing-caption");
  }
  if (view === "periodicTable") {
    const cap = document.getElementById("now-playing-caption");
    if (cap) cap.hidden = true;
    document.body.classList.remove("has-now-playing-caption");
  }
}

function batchLabel(category, n) {
  const meta = category.batches?.find((b) => b.n === n);
  if (meta) return meta.label;
  if (category?.type === "presidents" && n < category.batchCount) {
    return `Presidents ${(n - 1) * 10 + 1}–${n * 10}`;
  }
  return `Section ${n}`;
}

function batchFilm(category, n) {
  const meta = category?.batches?.find((b) => b.n === n);
  return meta?.film || "";
}

function nextStudyNavHtml(category, batchNumber) {
  const unit = category.type === "movies" ? "round" : "section";
  const total = category.batchCount;
  const prev = batchNumber > 1 ? batchNumber - 1 : null;
  const next = batchNumber < total ? batchNumber + 1 : null;
  const prevBtn = prev
    ? `<a class="secondary-btn pager-btn pager-btn--prev" href="${href([category.id, "study", String(prev)])}">Previous ${unit}: ${escapeHtml(batchLabel(category, prev))}</a>`
    : `<span class="batch-next-placeholder"></span>`;
  const nextBtn = next
    ? `<a class="secondary-btn pager-btn pager-btn--next" href="${href([category.id, "study", String(next)])}">Next ${unit}: ${escapeHtml(batchLabel(category, next))}</a>`
    : `<a class="secondary-btn" href="${href([category.id, "study"])}">Back to ${unit}s</a>`;
  return `
    <div class="batch-next-row">${prevBtn}${nextBtn}</div>`;
}

async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

const batchCache = new Map();

async function loadBatch(category, batchNumber) {
  const key = `${category.id}:${batchNumber}`;
  const hit = batchCache.get(key);
  if (hit) return hit;
  const path = category.batchPath.replace("{n}", String(batchNumber).padStart(2, "0"));
  const data = await loadJSON(path);
  batchCache.set(key, data);
  return data;
}

function categoryMetaHtml(category, stamps) {
  const label = categoryMetaLabel(category);
  if (category?.id === "current-events") {
    const day = formatBriefingDay(stamps?.briefing?.generatedAt);
    const ran = day
      ? `<span class="home-briefing-ran">Last briefing: ${escapeHtml(day)}</span>`
      : `<span class="home-briefing-ran" hidden></span>`;
    return `<span class="meta category-card-meta"><span>${label}</span>${ran}</span>`;
  }
  if (category?.id === "netflix") {
    const day = formatBriefingDay(stamps?.netflix?.generatedAt);
    const ran = day
      ? `<span class="home-briefing-ran">Last updated: ${escapeHtml(day)}</span>`
      : `<span class="home-briefing-ran" hidden></span>`;
    return `<span class="meta category-card-meta"><span>${label}</span>${ran}</span>`;
  }
  return `<span class="meta">${label}</span>`;
}

function categoryMetaLabel(category) {
  if (category?.type === "current-events") {
    return "briefing · live feed";
  }
  if (category?.type === "netflix") {
    return "shows · movies";
  }
  if (category?.type === "trending") {
    return "cliff notes · weekly";
  }
  if (category?.type === "periodic-table") {
    return "118 elements · tours & quiz";
  }
  if (category?.type === "geography") {
    return "maps · pin · capitals · flags";
  }
  if (category?.type === "captured") {
    return "questions · search";
  }
  if (category?.type === "themed") {
    return "tuesday nights · listen & quiz";
  }
  if (category?.type === "movies") {
    return `${category.batchCount} rounds · listen & quiz`;
  }
  return `${category.batchCount} sections`;
}

function categoryKicker(category) {
  switch (category?.id) {
    case "current-events":
      return "Sports, entertainment, and world stories";
    case "netflix":
      return "New originals from the last four weeks";
    case "trending":
      return "Dolly Parton, House of the Dragon, and more in the air";
    case "themed":
      return "Harrison Ford, Harry Potter, Lord of the Rings, and Hunger Games Movies";
    case "harrison-ford":
      return "150 pub-quiz questions in fifteen rounds";
    case "harry-potter":
      return "210 pub-quiz questions in twenty-one rounds";
    case "lord-of-the-rings":
      return "150 pub-quiz questions in fifteen rounds";
    case "hunger-games":
      return "300 pub-quiz questions in thirty rounds";
    case "prior-saucer":
      return "Questions from uploaded photos";
    case "presidents":
      return "All 47 presidents — facts and quizzes";
    case "periodic-table":
      return "All 118 elements — tours and quizzes";
    case "geography":
      return "Pin maps, capitals, and flags";
    case "movies":
      return "20 rounds of pub-quiz film questions";
    default:
      return category?.description || "";
  }
}

function isSameLocalDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function categoryExtraHtml(category) {
  if (category?.id !== "current-events") return "";
  return `<p>Live news feed, and weekly Tuesday briefing</p>`;
}

function categoryMarkHtml(category) {
  const icons = {
    "current-events":
      '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M7.5 9h5M7.5 12h9M7.5 15h7"/>',
    netflix:
      '<rect x="4" y="5" width="16" height="14" rx="2.2"/><path d="M10 8.4v7.2L16.5 12z"/>',
    trending:
      '<path d="M5 16.5 9.2 10l3.2 3.4L19 6.5"/><path d="M14.5 6.5H19v4.5"/>',
    themed:
      '<rect x="5.5" y="7.2" width="13" height="11.3" rx="1.4"/><path d="M5.5 11h13M9.2 7.2V5.6M14.8 7.2V5.6"/>',
    "prior-saucer":
      '<path d="M8.2 8.4h1.8l.7-1.3h2.6l.7 1.3h1.8A2 2 0 0 1 17.8 10.4v5.1a2 2 0 0 1-2 2H8.2a2 2 0 0 1-2-2v-5.1a2 2 0 0 1 2-2z"/><circle cx="12" cy="12.8" r="2.2"/>',
    presidents:
      '<path d="M5.5 18.2V9.4L12 5.8l6.5 3.6v8.8"/><path d="M9 18.2v-4h6v4M4.5 18.2h15"/>',
    "periodic-table":
      '<path d="M9.4 5h5.2l.8 1.7h2.1A1.6 1.6 0 0 1 19.1 8.3v1.8c0 3.4-2.6 6.3-7.1 7.7-4.5-1.4-7.1-4.3-7.1-7.7V8.3A1.6 1.6 0 0 1 6.5 6.7h2.1z"/><path d="M9.5 11.4h5M12 8.9v5.8"/>',
    geography:
      '<circle cx="12" cy="12" r="7"/><path d="M12 5v14M5 12h14M7.3 7.4c1.7 1.3 3.2 1.3 4.7 0s3.1-1.3 4.7 0M7.3 16.6c1.7-1.3 3.2-1.3 4.7 0s3.1 1.3 4.7 0"/>',
    movies:
      '<path d="M5.5 9.3h13v9.2h-13z"/><path d="M5.5 9.3 18.5 6v3.3"/><path d="M8.3 12.4h7.4M8.3 15.4h5.5"/>',
  };
  const inner = icons[category?.id];
  if (!inner) return "";
  return `<span class="category-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">${inner}</svg></span>`;
}

const HIT_CACHE = "trivia-hit-shown";

let briefingStampPromise;
let netflixStampPromise;

function loadStamp(url) {
  return fetch(url, { credentials: "omit" })
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);
}

function loadBriefingStamp() {
  if (!briefingStampPromise) {
    briefingStampPromise = loadStamp(
      "data/current-events/briefing-stamp.json"
    );
  }
  return briefingStampPromise;
}

function loadNetflixStamp() {
  if (!netflixStampPromise) {
    netflixStampPromise = loadStamp("data/current-events/netflix-stamp.json");
  }
  return netflixStampPromise;
}

loadBriefingStamp();
loadNetflixStamp();

function formatBriefingDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  if (isSameLocalDay(iso)) return "today";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function cachedHitCount() {
  try {
    const n = Number(localStorage.getItem(HIT_CACHE));
    if (Number.isFinite(n) && n >= 0) {
      const v = Math.floor(n);
      return v >= 901 ? v - 900 : v;
    }
  } catch {
    /* private mode */
  }
  return 0;
}

function rememberHitCount(count) {
  try {
    localStorage.setItem(HIT_CACHE, String(count));
  } catch {
    /* private mode */
  }
}

async function apiBaseUrl() {
  try {
    const cfg = await loadJSON("data/api.json");
    return String(cfg.baseUrl || "").replace(/\/$/, "");
  } catch {
    return "";
  }
}

async function bumpHitCount() {
  const base = await apiBaseUrl();
  if (!base) return cachedHitCount();
  try {
    const res = await fetch(`${base}/api/hits`, {
      method: isLocalHost() ? "GET" : "POST",
    });
    if (!res.ok) return cachedHitCount();
    const data = await res.json();
    const n = Number(data.count);
    if (!Number.isFinite(n) || n < 0) return cachedHitCount();
    const count = Math.floor(n);
    rememberHitCount(count);
    return count;
  } catch {
    return cachedHitCount();
  }
}

function hitCounterHtml(count) {
  const digits = String(Math.max(0, count)).padStart(6, "0");
  const cells = [...digits]
    .map((d) => `<span>${d}</span>`)
    .join("");
  return `<p class="hit-counter"><span class="hit-counter-kicker">You are visitor</span> <span class="hit-counter-digits" aria-label="${count}">${cells}</span> <span class="home-welcome">Welcome!</span></p>`;
}

function setHitCounterDigits(count) {
  const el = els.categories.querySelector(".hit-counter-digits");
  if (!el) return;
  const digits = String(Math.max(0, count)).padStart(6, "0");
  el.setAttribute("aria-label", String(count));
  el.innerHTML = [...digits].map((d) => `<span>${d}</span>`).join("");
}

function currentEventsSparkleHtml() {
  return `<span class="new-sparkle" aria-label="New briefing today"><span class="new-sparkle-label" aria-hidden="true">New Briefing today</span></span>`;
}

async function decorateHomeExtras() {
  const count = await bumpHitCount();
  setHitCounterDigits(count);
}

const TRIVIA_NIGHTS = [
  { month: 7, day: 28, theme: "Red, White & Blue Trivia" },
  { month: 8, day: 25, theme: "SpongeBob SquarePants" },
  { month: 9, day: 29, theme: "Harrison Ford Movies" },
  { month: 10, day: 27, theme: "Harry Potter Movies" },
  { month: 11, day: 24, theme: "Lord of the Rings Movies" },
  { month: 12, day: 29, theme: "Hunger Games Movies" },
];

function triviaNightKey(night, year) {
  return new Date(year, night.month - 1, night.day).getTime();
}

function nextTriviaNightIndex(now = new Date()) {
  const year = now.getFullYear();
  const start = new Date(year, now.getMonth(), now.getDate()).getTime();
  const idx = TRIVIA_NIGHTS.findIndex((n) => triviaNightKey(n, year) >= start);
  return idx < 0 ? 0 : idx;
}

function homeTickerItemsHtml() {
  const next = nextTriviaNightIndex();
  const items = TRIVIA_NIGHTS.map((n, i) => {
    const label = `${n.month}/${n.day} ${n.theme}`;
    const upcoming = i === next ? `<span class="home-ticker-next">Next</span>` : "";
    return `<span class="home-ticker-item">${upcoming}${escapeHtml(label)}</span>`;
  }).join('<span class="home-ticker-dot" aria-hidden="true">***</span>');
  return `<span class="home-ticker-item">Flying Saucer Trivia Tuesdays</span><span class="home-ticker-dot" aria-hidden="true">***</span>${items}`;
}

function homeTickerHtml() {
  const strip = homeTickerItemsHtml();
  return `
    <div class="home-ticker" role="region" aria-label="Themed trivia">
      <p class="home-ticker-kicker">Themed trivia</p>
      <div class="home-ticker-track">
        <div class="home-ticker-copy">
          <div class="home-ticker-seq">${strip}</div>
          <div class="home-ticker-seq" aria-hidden="true">${strip}</div>
        </div>
      </div>
    </div>`;
}

function tickerCopyX(el) {
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return 0;
  return new DOMMatrix(t).m41;
}

function wrapTickerX(x, seq) {
  if (seq <= 0) return 0;
  x %= seq;
  if (x > 0) x -= seq;
  if (x <= -seq) x += seq;
  return x;
}

function bindHomeTickerDrag() {
  const ticker = document.querySelector("#view-categories .home-ticker");
  const track = ticker?.querySelector(".home-ticker-track");
  const copy = ticker?.querySelector(".home-ticker-copy");
  if (!ticker || !track || !copy) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let dragging = false;
  let startX = 0;
  let baseX = 0;
  let lastX = 0;

  const seqW = () => {
    const seq = copy.querySelector(".home-ticker-seq");
    return seq ? seq.getBoundingClientRect().width : copy.scrollWidth / 2;
  };

  const onMove = (event) => {
    if (!dragging) return;
    lastX = wrapTickerX(baseX + (event.clientX - startX), seqW());
    copy.style.transform = `translateX(${lastX}px)`;
  };

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
    const seq = seqW();
    const x = wrapTickerX(lastX, seq);
    const dur = parseFloat(getComputedStyle(copy).animationDuration) || 40;
    const progress = seq ? Math.min(1, Math.max(0, -x / seq)) : 0;
    ticker.classList.remove("is-dragging");
    copy.style.transform = "";
    copy.style.animation = "none";
    void copy.offsetWidth;
    copy.style.animation = "";
    copy.style.animationDelay = `-${progress * dur}s`;
  };

  track.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragging = true;
    startX = event.clientX;
    ticker.classList.add("is-dragging");
    baseX = tickerCopyX(copy);
    lastX = baseX;
    // CSS animations override inline transform even while paused.
    copy.style.animation = "none";
    copy.style.transform = `translateX(${baseX}px)`;
    try {
      track.setPointerCapture(event.pointerId);
    } catch (_) {
      /* constructed / uncaptured pointers still move via window */
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  });

  track.addEventListener("pointermove", onMove);
}

function homeCategories(categories) {
  return categories.filter((c) => c.home !== false);
}

function renderThemedHub(category) {
  const packs = (category.packs || [])
    .map((pack) => {
      const full = state.categories.find((c) => c.id === pack.id);
      if (!full) return null;
      return { ...full, blurb: pack.blurb || full.description };
    })
    .filter(Boolean);

  els.hub.innerHTML = `
    ${crumbsHtml([{ label: category.name, href: href([category.id]) }], escapeHtml)}
    <h2 class="section-title">${escapeHtml(category.name)}</h2>
    <p class="lede">Tuesday night themes you can study and quiz.</p>
    <div class="hub-actions">
      ${packs
        .map(
          (p) => `
      <a class="hub-card" href="${href([p.id])}">
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(p.blurb)}</p>
      </a>`
        )
        .join("")}
    </div>
  `;
}

function renderCategories(categories, stamps) {
  const fresh = isSameLocalDay(stamps?.briefing?.generatedAt);
  const visible = homeCategories(categories);
  // First card is full-width; with a 2-col home grid, an odd leftover after that
  // would sit alone in the last row — span it like the feature card.
  const orphanIndex =
    visible.length > 1 && (visible.length - 1) % 2 === 1
      ? visible.length - 1
      : -1;
  els.categories.innerHTML = `
    ${homeTickerHtml()}
    <div class="home-menu">
      ${visible
        .map(
          (c, i) => `
        <a class="category-card${
            i === 0
              ? " category-card--feature"
              : i === orphanIndex
                ? " category-card--orphan"
                : ""
          }${
            c.id === "current-events" && fresh ? " category-card--fresh" : ""
          }" href="${href([c.id])}">
          ${categoryMarkHtml(c)}
          <h2>${c.name}</h2>
          ${c.id === "current-events" && fresh ? currentEventsSparkleHtml() : ""}
          <p>${categoryKicker(c)}</p>
          ${categoryExtraHtml(c)}
          ${categoryMetaHtml(c, stamps)}
        </a>`
        )
        .join("")}
    </div>
    <div class="home-retro">
      ${hitCounterHtml(cachedHitCount())}
      ${homeWebBadgesHtml()}
    </div>
  `;
  bindHomeTickerDrag();
  void decorateHomeExtras();
}

function openCategory(id) {
  goToHash([id]);
}

function bookmarkIconHtml(filled = false) {
  return filled
    ? `<svg class="bm-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v15.6a.6.6 0 0 1-.96.48L12 16.4l-6.04 4.68a.6.6 0 0 1-.96-.48V5a1.5 1.5 0 0 1 1.5-1.5Z"/></svg>`
    : `<svg class="bm-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M6.5 4h11a1 1 0 0 1 1 1v15.1L12 15.6l-6.5 4.5V5a1 1 0 0 1 1-1Z"/></svg>`;
}

function renderHub(category) {
  const flagged = flagCount(category.id);
  const saved = bookmarkCount(category.id);
  const isMovies = category.type === "movies";
  // Flag-for-replacement is a local authoring tool — hidden on the live site.
  const canFlag = isLocalHost();

  els.hub.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
      ],
      escapeHtml
    )}
    <h2 class="section-title">${category.name}</h2>
    <p class="lede">${
      canFlag
        ? "Study the material, or quiz yourself until every question is cleared from rotation. Flag weak facts while reviewing so they can be replaced later."
        : "Study the material, bookmark tricky items, or quiz yourself until every question is cleared from rotation."
    }</p>
    <div class="hub-actions">
      <a class="hub-card" href="${href([category.id, "study"])}">
        <h3>Study</h3>
        <p>${
          isMovies
            ? `Browse ${category.batchCount} rounds and review each question and answer.`
            : "Browse sections and review each president’s facts."
        }</p>
      </a>
      <a class="hub-card" href="${href([category.id, "quiz"])}">
        <h3>Quiz</h3>
        <p>${
          isMovies
            ? "Pick one or more rounds and work through multiple-choice questions."
            : "Pick one or more sections and work through multiple-choice questions."
        }</p>
      </a>
      <a class="hub-card" href="${href([category.id, "bookmarks"])}">
        <h3 class="bm-inline-head">${bookmarkIconHtml(true)}<span>Bookmarked${saved ? ` (${saved})` : ""}</span></h3>
        <p>${
          saved
            ? `${saved} saved ${isMovies ? (saved === 1 ? "question" : "questions") : (saved === 1 ? "fact" : "facts")} — review, listen, or quiz just these.`
            : `Tap the bookmark icon on any ${isMovies ? "question" : "fact"} while studying or quizzing to build a custom review deck.`
        }</p>
      </a>
      ${
        canFlag
          ? `<a class="hub-card" href="${href([category.id, "flags"])}">
        <h3>Flagged for replacement</h3>
        <p>${
          flagged
            ? `${flagged} item${flagged === 1 ? "" : "s"} waiting to be rewritten.`
            : "Nothing flagged yet. Use Flag on any fact or quiz question."
        }</p>
      </a>`
          : ""
      }
    </div>
  `;
}

function startElementQuiz({
  focus,
  all,
  categoryLabels,
  scopeLabel,
  scopeId,
  difficulty = "hard",
}) {
  cleanupPeriodicTable();
  const easy = difficulty === "easy";
  const questions = easy
    ? buildEasyElementQuestions(focus, all, categoryLabels)
    : buildElementQuestions(focus, all, categoryLabels);
  if (!questions.length) {
    alert("Not enough element data to build a quiz for this group.");
    return;
  }
  state.quiz = {
    mode: "elements",
    difficulty: easy ? "easy" : "hard",
    scopeLabel,
    scopeId,
    focus,
    all,
    categoryLabels,
    rotation: createRotation(questions),
    total: questions.length,
  };
  state.lastResult = null;
  const modeLabel = easy ? "Easy" : "Hard";
  renderQuizQuestion();
  show("quiz");
}

function batchScopeOptions(category) {
  const isMovies = category.type === "movies";
  const unit = isMovies ? "Round" : "Section";
  const opts = [
    {
      value: "all",
      label: isMovies
        ? `All ${category.batchCount} rounds`
        : `All ${category.batchCount} sections (1–47)`,
      batches: Array.from({ length: category.batchCount }, (_, i) => i + 1),
    },
  ];
  if (isMovies) {
    const byFilm = new Map();
    for (let i = 0; i < category.batchCount; i += 1) {
      const n = i + 1;
      const film = batchFilm(category, n);
      if (!film) continue;
      if (!byFilm.has(film)) byFilm.set(film, []);
      byFilm.get(film).push(n);
    }
    for (const [film, nums] of byFilm) {
      const span =
        nums.length > 1
          ? `Rounds ${nums[0]}–${nums[nums.length - 1]}`
          : `Round ${nums[0]}`;
      opts.push({
        value: `film:${film}`,
        label: `${film} (${span})`,
        batches: nums,
      });
    }
  } else {
    for (let i = 0; i < category.batchCount; i += 1) {
      const n = i + 1;
      opts.push({
        value: `batch:${n}`,
        label: `${unit} ${n}: ${batchLabel(category, n)}`,
        batches: [n],
      });
    }
  }
  return opts;
}

async function renderBatches(category) {
  const isMovies = category.type === "movies";
  const unit = isMovies ? "Round" : "Section";
  const chrome = await getSpeechChrome();
  if (state.category !== category) return;

  const scopes = batchScopeOptions(category);
  const unitLoops = getSavedUnitLoops();
  const playlistLoops = getSavedPlaylistLoops();
  const studied = getStudiedBatches(category.id);
  const filmGroups = [];
  if (isMovies) {
    const byFilm = new Map();
    for (let i = 0; i < category.batchCount; i += 1) {
      const n = i + 1;
      const film = batchFilm(category, n);
      if (!film) continue;
      if (!byFilm.has(film)) byFilm.set(film, []);
      byFilm.get(film).push(n);
    }
    for (const [film, nums] of byFilm) filmGroups.push({ film, nums });
  }
  const initialSummary = `${shortVoiceName(chrome.selectedUri, chrome.rankedVoices)} · ${unitLoops}× each · ${playlistLoops}× all`;
  const scopeSelectHtml = scopes
    .map(
      (s) => `<option value="${escapeHtml(s.value)}">${escapeHtml(s.label)}</option>`
    )
    .join("");
  const modeFieldHtml = !isMovies
    ? `
            <label class="voice-field">
              <span>Read</span>
              <select id="batches-mode">
                <option value="roster">Names &amp; years</option>
                <option value="facts">All 10 trivia facts</option>
              </select>
            </label>`
    : "";
  const unitLoopLabel = isMovies ? "Each round" : "Each section";
  const allLoopLabel = isMovies ? "All rounds" : "All sections";
  const lede = isMovies
    ? "Play every round (or a single movie) hands-free — repeat each round X times and the full playlist Y times."
    : "Play names & years or every president’s 10 trivia facts across sections — repeat each section X times and all sections Y times.";

  const cards = Array.from({ length: category.batchCount }, (_, i) => {
    const n = i + 1;
    const film = batchFilm(category, n);
    const done = studied.has(n);
    return `
      <a class="batch-card${done ? " is-studied" : ""}" data-batch="${n}" data-film="${escapeHtml(film)}" href="${href([category.id, "study", String(n)])}">
        <div class="batch-card-top">
          ${film ? `<span class="batch-film">${escapeHtml(film)}</span>` : "<span></span>"}
          <span class="batch-studied-badge" ${done ? "" : "hidden"}>Studied ✓</span>
        </div>
        <h2>${unit} ${n}</h2>
        <p>${batchLabel(category, n)}</p>
        <span class="meta">Study mode</span>
      </a>`;
  }).join("");

  const filmFilterHtml =
    filmGroups.length > 1
      ? `
    <div class="film-filter-row">
      <label class="film-filter-field" for="batches-film-filter">
        <span>Movie</span>
        <select id="batches-film-filter">
          <option value="all">All movies (${category.batchCount} rounds)</option>
          ${filmGroups
            .map(
              ({ film, nums }) =>
                `<option value="${escapeHtml(film)}">${escapeHtml(film)} (${nums.length} ${nums.length === 1 ? "round" : "rounds"})</option>`
            )
            .join("")}
        </select>
      </label>
    </div>`
      : "";

  const savedCount = bookmarkCount(category.id);
  const studiedBarHtml = `
    <div class="studied-bar" id="batches-studied-bar" ${studied.size ? "" : "hidden"}>
      <span id="batches-studied-count">${studied.size} of ${category.batchCount} ${unit.toLowerCase()}s studied</span>
      <button type="button" class="text-btn studied-reset" id="batches-studied-reset">Clear progress</button>
    </div>`;

  const bookmarkShortcutHtml = `<div class="bookmark-shortcut-row" id="batches-bm-shortcut" ${savedCount ? "" : "hidden"}>
        <a class="bookmark-shortcut-link" href="${href([category.id, "bookmarks"])}">
          ${bookmarkIconHtml(true)}<span>Study ${savedCount} bookmarked ${isMovies ? (savedCount === 1 ? "question" : "questions") : (savedCount === 1 ? "fact" : "facts")} →</span>
        </a>
      </div>`;

  els.batches.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
        { label: "Study", href: href([category.id, "study"]) },
      ],
      escapeHtml
    )}
    <h2 class="section-title">Choose a ${unit.toLowerCase()}</h2>
    ${bookmarkShortcutHtml}
    <section class="speech-panel" aria-label="Listen across ${unit.toLowerCase()}s">
      <input type="checkbox" class="speech-fold" id="speech-fold-batches-${escapeHtml(category.id)}" aria-label="Show read-aloud options" />
      <div class="speech-panel-head">
        <label class="speech-fold-label" for="speech-fold-batches-${escapeHtml(category.id)}">
          <span class="speech-fold-title">Read aloud</span>
          <span class="speech-fold-summary" id="batches-fold-summary">${escapeHtml(initialSummary)}</span>
        </label>
        <div class="speech-copy">
          <p class="speech-kicker speech-kicker-wide">Hands-free playlist</p>
          <p class="speech-lede speech-lede-wide">${lede}</p>
        </div>
        <div class="speech-actions" role="group" aria-label="Playback">
          <button type="button" class="speech-btn speech-btn-primary" id="batches-listen">Listen</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="batches-prev" aria-label="Previous" title="Previous" disabled>${MEDIA_ICONS.prev}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="batches-pause" data-speech-pause-btn aria-label="Pause" title="Pause" disabled>${MEDIA_ICONS.pause}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="batches-skip" aria-label="Next" title="Next" disabled>${MEDIA_ICONS.next}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="batches-stop" aria-label="Stop" title="Stop" disabled>${MEDIA_ICONS.stop}</button>
        </div>
      </div>
      <div class="speech-panel-body">
        <p class="speech-lede speech-lede-mobile">${lede}</p>
        <div class="speech-settings">
          <label class="voice-field">
            <span>Scope</span>
            <select id="batches-scope">${scopeSelectHtml}</select>
          </label>
          ${modeFieldHtml}
          <label class="voice-field">
            <span id="batches-unit-loop-label">${unitLoopLabel}</span>
            <select id="batches-unit-loops">${loopOptionsHtml(unitLoops)}</select>
          </label>
          <label class="voice-field">
            <span>${allLoopLabel}</span>
            <select id="batches-playlist-loops">${loopOptionsHtml(playlistLoops)}</select>
          </label>
          <label class="voice-field">
            <span>Voice</span>
            <select id="batches-voice" ${chrome.canSpeak ? "" : "disabled"}>
              ${
                chrome.canSpeak
                  ? voiceSelectOptionsHtml(chrome.rankedVoices, chrome.selectedUri)
                  : `<option>No voices found</option>`
              }
            </select>
          </label>
          <label class="voice-field">
            <span>Speed</span>
            <select id="batches-rate">
              <option value="0.8" ${chrome.savedRate === 0.8 ? "selected" : ""}>Slower</option>
              <option value="0.9" ${chrome.savedRate === 0.9 ? "selected" : ""}>Natural</option>
              <option value="1" ${chrome.savedRate === 1 ? "selected" : ""}>Faster</option>
            </select>
          </label>
          <label class="voice-field">
            <span>Between items</span>
            <select id="batches-delay">${itemDelayOptionsHtml(chrome.savedItemDelay)}</select>
          </label>
        </div>
        <p class="speech-status" id="batches-status">${escapeHtml(chrome.tip)}</p>
      </div>
    </section>
    ${filmFilterHtml}
    ${studiedBarHtml}
    <div class="batch-grid">${cards}</div>
  `;

  const panel = els.batches.querySelector(".speech-panel");
  const listenBtn = els.batches.querySelector("#batches-listen");
  const prevBtn = els.batches.querySelector("#batches-prev");
  const pauseBtn = els.batches.querySelector("#batches-pause");
  const skipBtn = els.batches.querySelector("#batches-skip");
  const stopBtn = els.batches.querySelector("#batches-stop");
  const scopeSelect = els.batches.querySelector("#batches-scope");
  const modeSelect = els.batches.querySelector("#batches-mode");
  const unitLoopLabelEl = els.batches.querySelector("#batches-unit-loop-label");
  const unitLoopSelect = els.batches.querySelector("#batches-unit-loops");
  const playlistLoopSelect = els.batches.querySelector("#batches-playlist-loops");
  const voiceSelect = els.batches.querySelector("#batches-voice");
  const rateSelect = els.batches.querySelector("#batches-rate");
  const delaySelect = els.batches.querySelector("#batches-delay");
  const statusEl = els.batches.querySelector("#batches-status");
  const summaryEl = els.batches.querySelector("#batches-fold-summary");
  const studiedBar = els.batches.querySelector("#batches-studied-bar");
  const studiedCountEl = els.batches.querySelector("#batches-studied-count");
  const studiedResetBtn = els.batches.querySelector("#batches-studied-reset");

  const updateBatchesSummary = () => {
    if (!summaryEl) return;
    const v = shortVoiceName(voiceSelect?.value || chrome.selectedUri, chrome.rankedVoices);
    const u = Number(unitLoopSelect?.value || unitLoops) || 1;
    const p = Number(playlistLoopSelect?.value || playlistLoops) || 1;
    summaryEl.textContent = `${v} · ${u}× each · ${p}× all`;
  };

  const syncStudiedUI = () => {
    const nowSet = getStudiedBatches(category.id);
    els.batches.querySelectorAll(".batch-card").forEach((card) => {
      const done = nowSet.has(Number(card.dataset.batch));
      card.classList.toggle("is-studied", done);
      const badge = card.querySelector(".batch-studied-badge");
      if (badge) badge.hidden = !done;
    });
    if (studiedBar) studiedBar.hidden = nowSet.size === 0;
    if (studiedCountEl) {
      studiedCountEl.textContent = `${nowSet.size} of ${category.batchCount} ${unit.toLowerCase()}s studied`;
    }
  };

  studiedResetBtn?.addEventListener("click", () => {
    clearStudiedBatches(category.id);
    syncStudiedUI();
  });

  const filmFilterSelect = els.batches.querySelector("#batches-film-filter");
  const applyFilmFilter = (film) => {
    els.batches.querySelectorAll(".batch-card").forEach((card) => {
      card.hidden = film !== "all" && card.dataset.film !== film;
    });
  };
  filmFilterSelect?.addEventListener("change", () => {
    const film = filmFilterSelect.value || "all";
    applyFilmFilter(film);
    if (scopeSelect) {
      const targetVal = film === "all" ? "all" : `film:${film}`;
      if ([...scopeSelect.options].some((o) => o.value === targetVal)) {
        scopeSelect.value = targetVal;
      }
    }
  });
  scopeSelect?.addEventListener("change", () => {
    if (!filmFilterSelect) return;
    const val = scopeSelect.value || "all";
    const film = val.startsWith("film:") ? val.slice(5) : "all";
    if ([...filmFilterSelect.options].some((o) => o.value === film)) {
      filmFilterSelect.value = film;
      applyFilmFilter(film);
    }
  });

  const highlightBatch = (batchNum) => {
    els.batches.querySelectorAll(".batch-card").forEach((card) => {
      const on = Number(card.dataset.batch) === batchNum;
      card.classList.toggle("is-speaking", on);
      if (on && !card.hidden) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  };

  const setUI = (active, msg = "") => {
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
    if (skipBtn) skipBtn.disabled = !active;
    if (stopBtn) {
      stopBtn.disabled = !active;
      stopBtn.classList.toggle("is-active-stop", active);
    }
    panel?.classList.toggle("is-live", active);
    if (statusEl) statusEl.textContent = msg || chrome.tip;
    if (!active) highlightBatch(-1);
  };

  modeSelect?.addEventListener("change", () => {
    if (unitLoopLabelEl) {
      unitLoopLabelEl.textContent =
        modeSelect.value === "facts" ? "Each president" : "Each section";
    }
    updateBatchesSummary();
  });
  unitLoopSelect?.addEventListener("change", () => {
    saveUnitLoops(Number(unitLoopSelect.value));
    updateBatchesSummary();
  });
  playlistLoopSelect?.addEventListener("change", () => {
    savePlaylistLoops(Number(playlistLoopSelect.value));
    updateBatchesSummary();
  });
  voiceSelect?.addEventListener("change", () => {
    saveVoiceUri(voiceSelect.value);
    stopAllSpeech();
    updateBatchesSummary();
    setUI(false, `Voice set to “${voiceSelect.selectedOptions[0]?.text || "selected"}”.`);
  });
  rateSelect?.addEventListener("change", () => {
    saveRate(Number(rateSelect.value));
  });
  delaySelect?.addEventListener("change", () => {
    saveItemDelay(Number(delaySelect.value));
  });

  listenBtn?.addEventListener("click", async () => {
    if (!chrome.canSpeak) {
      setUI(false, "Browser speech isn’t available on this device.");
      return;
    }
    unlockAudioForTap();
    const chosen = scopes.find((s) => s.value === scopeSelect?.value) || scopes[0];
    const batchNums = chosen?.batches || [];
    if (!batchNums.length) return;
    setUI(true, "Loading playlist…");
    try {
      const loaded = await Promise.all(
        batchNums.map((n) => loadBatch(category, n))
      );
      if (state.category !== category || state.view !== "batches") {
        setUI(false, "");
        return;
      }
      const mode = modeSelect?.value || "roster";
      const units = [];
      if (isMovies) {
        for (const b of loaded) {
          const film = b.film || batchFilm(category, b.batch);
          const qs = b.questions || [];
          units.push({
            label: `Round ${b.batch}: ${b.title || b.range || batchLabel(category, b.batch)}`,
            lines: qs.map((q, idx) => toMovieQuestionSpeech(q, idx + 1)),
            captions: qs.map((q, idx) => ({
              kicker: `${film ? `${film} · ` : ""}Round ${b.batch} · Question ${idx + 1} of ${qs.length}`,
              text: String(q.question || "").trim(),
              answer: String(q.answer || "").trim(),
              note: String(q.note || "").trim(),
              bookmark: {
                id: movieBookmarkId(category.id, q.id || `${b.batch}-${idx}`),
                categoryId: category.id,
                kind: "movie",
                questionId: q.id || `${b.batch}-${idx}`,
                batch: b.batch,
                questionIndex: idx,
                film,
                question: q.question,
                answer: q.answer,
                note: q.note || "",
                choices: Array.isArray(q.choices) ? q.choices : [],
              },
            })),
            meta: { batch: b.batch },
          });
        }
      } else if (mode === "facts") {
        for (const b of loaded) {
          for (const p of b.presidents || []) {
            const facts = p.trivia || [];
            units.push({
              label: `#${p.number} ${p.name}`,
              lines: facts.map((fact, idx) =>
                toConversationalSpeech(p, fact, idx + 1)
              ),
              captions: facts.map((fact, idx) => ({
                kicker: `#${p.number} ${p.name} (${p.served}) · Fact ${idx + 1} of ${facts.length}`,
                text: String(fact || "").trim(),
                bookmark: {
                  id: factBookmarkId(category.id, p.number, idx),
                  categoryId: category.id,
                  kind: "fact",
                  batch: b.batch,
                  presidentNumber: p.number,
                  presidentName: p.name,
                  served: p.served,
                  factIndex: idx,
                  fact,
                },
              })),
              meta: { batch: b.batch },
            });
          }
        }
      } else {
        for (const b of loaded) {
          const ps = b.presidents || [];
          units.push({
            label: `Section ${b.batch} (${b.range})`,
            lines: ps.map((p) => toPresidentRosterSpeech(p)),
            captions: ps.map((p) => ({
              kicker: `Section ${b.batch} · President #${p.number}`,
              text: p.name,
              answer: p.served,
            })),
            meta: { batch: b.batch },
          });
        }
      }
      await speakPlaylist(units, {
        voiceUri: voiceSelect?.value || chrome.selectedUri,
        rate: Number(rateSelect?.value || chrome.savedRate),
        unitLoops: Number(unitLoopSelect?.value || unitLoops) || 1,
        playlistLoops: Number(playlistLoopSelect?.value || playlistLoops) || 1,
        itemDelaySec: Number(delaySelect?.value ?? chrome.savedItemDelay),
        onStartUnit: ({ unit }) => highlightBatch(unit.meta?.batch ?? -1),
        onFinishUnit: ({ unit }) => {
          if (unit.meta?.batch) {
            markBatchStudied(category.id, unit.meta.batch);
            syncStudiedUI();
          }
        },
        onStatus: (msg) => {
          if (statusEl) statusEl.textContent = msg;
        },
        onEnd: () => setUI(false, ""),
      });
    } catch (err) {
      setUI(false, err.message);
    }
  });

  prevBtn?.addEventListener("click", () => {
    prevSpeechItem();
  });

  pauseBtn?.addEventListener("click", () => {
    toggleSpeechPause();
  });

  skipBtn?.addEventListener("click", () => {
    nextSpeechItem();
  });

  stopBtn?.addEventListener("click", () => {
    stopAllSpeech();
    setUI(false, "");
  });
}

async function openBatch(batchNumber) {
  try {
    const batch = await loadBatch(state.category, batchNumber);
    state.batch = batch;
    state.president = null;
    if (state.category.type === "movies") {
      await renderMovieRound(batch);
    } else {
      await renderPresidents(batch);
    }
    show("presidents");
  } catch (err) {
    els.batches.innerHTML = `<p class="error">${err.message}</p>`;
    show("batches");
  }
}

/** A sentence whose word initials spell the section's last names, in order. */
function mnemonicHtml(batch) {
  const text = String(batch.mnemonic || "").trim();
  if (!text) return "";
  // Bold each word's first letter (escape per piece so "Grandma's" stays one word).
  const sentence = text
    .split(/(\s+)/)
    .map((tok) => {
      const i = tok.search(/[A-Za-z]/);
      if (i < 0) return escapeHtml(tok);
      return `${escapeHtml(tok.slice(0, i))}<strong>${escapeHtml(tok[i])}</strong>${escapeHtml(tok.slice(i + 1))}`;
    })
    .join("");
  const lastNames = (batch.presidents || []).map((p) => {
    if (p.name === "Martin Van Buren") return "Van Buren";
    if (p.name === "John Quincy Adams") return "Adams";
    return p.name.replace(/\./g, "").trim().split(/\s+/).pop();
  });
  const keys = lastNames
    .map((n) => `<span><strong>${escapeHtml(n.charAt(0))}</strong>${escapeHtml(n.slice(1))}</span>`)
    .join("");
  return `
    <aside class="mnemonic" aria-label="Memory trick">
      <p class="mnemonic-kicker">Memory trick</p>
      <p class="mnemonic-line">${sentence}</p>
      <p class="mnemonic-key">${keys}</p>
    </aside>`;
}

async function renderPresidents(batch) {
  const category = state.category;
  markBatchStudied(category.id, batch.batch);
  const chrome = await getSpeechChrome();
  if (state.batch !== batch) return;
  const unitLoops = getSavedUnitLoops();
  const playlistLoops = getSavedPlaylistLoops();
  const presSummary = `${shortVoiceName(chrome.selectedUri, chrome.rankedVoices)} · ${unitLoops}× each · ${playlistLoops}× section`;

  els.presidents.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
        { label: "Study", href: href([category.id, "study"]) },
        {
          label: batchLabel(category, batch.batch),
          href: href([category.id, "study", String(batch.batch)]),
        },
      ],
      escapeHtml
    )}
    <h2 class="section-title">Section ${batch.batch}: Presidents ${batch.range}</h2>
    <p class="lede">Tap a president for facts, or listen to names &amp; years or all 10 trivia facts per president.</p>
    ${mnemonicHtml(batch)}
    <section class="speech-panel" aria-label="Read aloud">
      <input type="checkbox" class="speech-fold" id="speech-fold-presidents-${batch.batch}" aria-label="Show read-aloud options" />
      <div class="speech-panel-head">
        <label class="speech-fold-label" for="speech-fold-presidents-${batch.batch}">
          <span class="speech-fold-title">Read aloud</span>
          <span class="speech-fold-summary" id="pres-sec-fold-summary">${escapeHtml(presSummary)}</span>
        </label>
        <div class="speech-copy">
          <p class="speech-kicker speech-kicker-wide">Read aloud</p>
          <p class="speech-lede speech-lede-wide">Repeat each president X times and the whole section Y times — names &amp; years or all 10 trivia facts.</p>
        </div>
        <div class="speech-actions" role="group" aria-label="Playback">
          <button type="button" class="speech-btn speech-btn-primary" id="pres-sec-listen">Listen</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pres-sec-prev" aria-label="Previous" title="Previous" disabled>${MEDIA_ICONS.prev}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pres-sec-pause" data-speech-pause-btn aria-label="Pause" title="Pause" disabled>${MEDIA_ICONS.pause}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pres-sec-skip" aria-label="Next" title="Next" disabled>${MEDIA_ICONS.next}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pres-sec-stop" aria-label="Stop" title="Stop" disabled>${MEDIA_ICONS.stop}</button>
        </div>
      </div>
      <div class="speech-panel-body">
        <p class="speech-lede speech-lede-mobile">Repeat each president X times and the whole section Y times — names &amp; years or all 10 trivia facts.</p>
        <div class="speech-settings">
          <label class="voice-field">
            <span>Read</span>
            <select id="pres-sec-mode">
              <option value="roster">Names &amp; years</option>
              <option value="facts">All 10 trivia facts</option>
            </select>
          </label>
          <label class="voice-field">
            <span>Each president</span>
            <select id="pres-sec-unit-loops">${loopOptionsHtml(unitLoops)}</select>
          </label>
          <label class="voice-field">
            <span>Whole section</span>
            <select id="pres-sec-all-loops">${loopOptionsHtml(playlistLoops)}</select>
          </label>
          <label class="voice-field">
            <span>Voice</span>
            <select id="pres-sec-voice" ${chrome.canSpeak ? "" : "disabled"}>
              ${
                chrome.canSpeak
                  ? voiceSelectOptionsHtml(chrome.rankedVoices, chrome.selectedUri)
                  : `<option>No voices found</option>`
              }
            </select>
          </label>
          <label class="voice-field">
            <span>Speed</span>
            <select id="pres-sec-rate">
              <option value="0.8" ${chrome.savedRate === 0.8 ? "selected" : ""}>Slower</option>
              <option value="0.9" ${chrome.savedRate === 0.9 ? "selected" : ""}>Natural</option>
              <option value="1" ${chrome.savedRate === 1 ? "selected" : ""}>Faster</option>
            </select>
          </label>
          <label class="voice-field">
            <span>Between items</span>
            <select id="pres-sec-delay">${itemDelayOptionsHtml(chrome.savedItemDelay)}</select>
          </label>
        </div>
        <p class="speech-status" id="pres-sec-status">${escapeHtml(chrome.tip)}</p>
      </div>
    </section>
    <div class="president-list">
      ${batch.presidents
        .map(
          (p, i) => `
        <button type="button" class="president-btn" data-index="${i}">
          <span class="num">#${p.number}</span>
          <span class="name">${p.name}</span>
          <span class="years">${p.served}</span>
        </button>`
        )
        .join("")}
    </div>
    ${nextStudyNavHtml(category, batch.batch)}
  `;

  const panel = els.presidents.querySelector(".speech-panel");
  const listenBtn = els.presidents.querySelector("#pres-sec-listen");
  const prevBtn = els.presidents.querySelector("#pres-sec-prev");
  const pauseBtn = els.presidents.querySelector("#pres-sec-pause");
  const skipBtn = els.presidents.querySelector("#pres-sec-skip");
  const stopBtn = els.presidents.querySelector("#pres-sec-stop");
  const modeSelect = els.presidents.querySelector("#pres-sec-mode");
  const unitLoopSelect = els.presidents.querySelector("#pres-sec-unit-loops");
  const allLoopSelect = els.presidents.querySelector("#pres-sec-all-loops");
  const voiceSelect = els.presidents.querySelector("#pres-sec-voice");
  const rateSelect = els.presidents.querySelector("#pres-sec-rate");
  const delaySelect = els.presidents.querySelector("#pres-sec-delay");
  const statusEl = els.presidents.querySelector("#pres-sec-status");
  const summaryEl = els.presidents.querySelector("#pres-sec-fold-summary");

  const updatePresSummary = () => {
    if (!summaryEl) return;
    const v = shortVoiceName(voiceSelect?.value || chrome.selectedUri, chrome.rankedVoices);
    const u = Number(unitLoopSelect?.value || unitLoops) || 1;
    const p = Number(allLoopSelect?.value || playlistLoops) || 1;
    summaryEl.textContent = `${v} · ${u}× each · ${p}× section`;
  };

  const highlightPres = (idx) => {
    els.presidents.querySelectorAll(".president-btn").forEach((btn) => {
      const on = Number(btn.dataset.index) === idx;
      btn.classList.toggle("is-speaking", on);
      if (on) btn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  };

  const setUI = (active, msg = "") => {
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
    if (skipBtn) skipBtn.disabled = !active;
    if (stopBtn) {
      stopBtn.disabled = !active;
      stopBtn.classList.toggle("is-active-stop", active);
    }
    panel?.classList.toggle("is-live", active);
    if (statusEl) statusEl.textContent = msg || chrome.tip;
    if (!active) highlightPres(-1);
  };

  unitLoopSelect?.addEventListener("change", () => {
    saveUnitLoops(Number(unitLoopSelect.value));
    updatePresSummary();
  });
  allLoopSelect?.addEventListener("change", () => {
    savePlaylistLoops(Number(allLoopSelect.value));
    updatePresSummary();
  });
  voiceSelect?.addEventListener("change", () => {
    saveVoiceUri(voiceSelect.value);
    stopAllSpeech();
    updatePresSummary();
    setUI(false, `Voice set to “${voiceSelect.selectedOptions[0]?.text || "selected"}”.`);
  });
  rateSelect?.addEventListener("change", () => saveRate(Number(rateSelect.value)));
  delaySelect?.addEventListener("change", () => saveItemDelay(Number(delaySelect.value)));

  listenBtn?.addEventListener("click", async () => {
    if (!chrome.canSpeak) {
      setUI(false, "Browser speech isn’t available on this device.");
      return;
    }
    unlockAudioForTap();
    const isFacts = modeSelect?.value === "facts";
    const units = batch.presidents.map((p, idx) => {
      const facts = p.trivia || [];
      return {
        label: `#${p.number} ${p.name}`,
        lines: isFacts
          ? facts.map((fact, fIdx) => toConversationalSpeech(p, fact, fIdx + 1))
          : [toPresidentRosterSpeech(p)],
        captions: isFacts
          ? facts.map((fact, fIdx) => ({
              kicker: `#${p.number} ${p.name} (${p.served}) · Fact ${fIdx + 1} of ${facts.length}`,
              text: String(fact || "").trim(),
              bookmark: {
                id: factBookmarkId(category.id, p.number, fIdx),
                categoryId: category.id,
                kind: "fact",
                batch: batch.batch,
                presidentNumber: p.number,
                presidentName: p.name,
                served: p.served,
                factIndex: fIdx,
                fact,
              },
            }))
          : [
              {
                kicker: `President #${p.number}`,
                text: p.name,
                answer: p.served,
              },
            ],
        meta: { index: idx },
      };
    });
    setUI(true, "Starting…");
    try {
      await speakPlaylist(units, {
        voiceUri: voiceSelect?.value || chrome.selectedUri,
        rate: Number(rateSelect?.value || chrome.savedRate),
        unitLoops: Number(unitLoopSelect?.value || unitLoops) || 1,
        playlistLoops: Number(allLoopSelect?.value || playlistLoops) || 1,
        itemDelaySec: Number(delaySelect?.value ?? chrome.savedItemDelay),
        unitPadMs: isFacts ? 2500 : 1200,
        onStartUnit: ({ unit }) => highlightPres(unit.meta?.index ?? -1),
        onStatus: (msg) => {
          if (statusEl) statusEl.textContent = msg;
        },
        onEnd: () => setUI(false, ""),
      });
    } catch (err) {
      setUI(false, err.message);
    }
  });

  prevBtn?.addEventListener("click", () => prevSpeechItem());
  pauseBtn?.addEventListener("click", () => toggleSpeechPause());
  skipBtn?.addEventListener("click", () => nextSpeechItem());
  stopBtn?.addEventListener("click", () => {
    stopAllSpeech();
    setUI(false, "");
  });

  els.presidents.querySelectorAll(".president-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      openPresident(batch.presidents[Number(btn.dataset.index)]);
    });
  });
}

function stopAllSpeech() {
  stopSpeech();
}

async function getSpeechChrome() {
  const canSpeak = speechSupported();
  const rankedVoices = canSpeak ? await listEnglishVoices() : [];
  const defaultUri = canSpeak ? await getDefaultBrowserVoiceUri() : "";
  const savedUri = getSavedVoiceUri();
  const selectedUri =
    (isUsableVoiceUri(rankedVoices, savedUri) && savedUri) ||
    defaultUri ||
    rankedVoices[0]?.uri ||
    "";
  if (!savedUri && selectedUri) saveVoiceUri(selectedUri);
  return {
    canSpeak,
    rankedVoices,
    selectedUri,
    savedRate: getSavedRate(),
    savedLoops: getSavedLoops(),
    savedItemDelay: getSavedItemDelay(),
    tip: canSpeak
      ? voiceQualityTip(rankedVoices)
      : "Read-aloud needs a Chromium browser with sound allowed (Brave/Chrome/Edge).",
  };
}

function speechControlIds(prefix) {
  const p = prefix || "speech";
  return {
    listen: `${p}-listen`,
    prev: `${p}-prev`,
    pause: `${p}-pause`,
    next: `${p}-next`,
    stop: `${p}-stop`,
    voice: `${p}-voice`,
    rate: `${p}-rate`,
    loops: `${p}-loops`,
    delay: `${p}-delay`,
    status: `${p}-status`,
  };
}

function speechPanelHtml(foldId, lede, chrome, idPrefix = "speech") {
  const {
    rankedVoices,
    selectedUri,
    savedRate,
    savedLoops,
    savedItemDelay,
    canSpeak,
    tip,
  } = chrome;
  const ids = speechControlIds(idPrefix);
  const summaryId = `${idPrefix || "speech"}-fold-summary`;
  const summaryText = `${shortVoiceName(selectedUri, rankedVoices)}${savedLoops > 1 ? ` · ${savedLoops}×` : ""}`;
  const loopOptions = Array.from({ length: 10 }, (_, i) => {
    const n = i + 1;
    return `<option value="${n}" ${savedLoops === n ? "selected" : ""}>${n}${
      n === 1 ? " (default)" : ""
    }</option>`;
  }).join("");
  return `
        <section class="speech-panel" aria-label="Read aloud">
          <input type="checkbox" class="speech-fold" id="${foldId}" aria-label="Show read-aloud options" />
          <div class="speech-panel-head">
            <label class="speech-fold-label" for="${foldId}">
              <span class="speech-fold-title">Read aloud</span>
              <span class="speech-fold-summary" id="${summaryId}">${escapeHtml(summaryText)}</span>
            </label>
            <div class="speech-copy">
              <p class="speech-kicker speech-kicker-wide">Read aloud</p>
              <p class="speech-lede speech-lede-wide">${lede}</p>
            </div>
            <div class="speech-actions" role="group" aria-label="Playback">
              <button type="button" class="speech-btn speech-btn-primary" id="${ids.listen}">Listen</button>
              <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="${ids.prev}" aria-label="Previous" title="Previous" disabled>${MEDIA_ICONS.prev}</button>
              <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="${ids.pause}" data-speech-pause-btn aria-label="Pause" title="Pause" disabled>${MEDIA_ICONS.pause}</button>
              <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="${ids.next}" aria-label="Next" title="Next" disabled>${MEDIA_ICONS.next}</button>
              <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="${ids.stop}" aria-label="Stop" title="Stop">${MEDIA_ICONS.stop}</button>
            </div>
          </div>
          <div class="speech-panel-body">
            <p class="speech-lede speech-lede-mobile">${lede}</p>
            <div class="speech-settings">
            <label class="voice-field">
              <span>Voice</span>
              <select id="${ids.voice}" ${canSpeak ? "" : "disabled"}>
                ${
                  canSpeak
                    ? voiceSelectOptionsHtml(rankedVoices, selectedUri)
                    : `<option>No voices found</option>`
                }
              </select>
            </label>
            <label class="voice-field">
              <span>Speed</span>
              <select id="${ids.rate}">
                <option value="0.8" ${savedRate === 0.8 ? "selected" : ""}>Slower</option>
                <option value="0.9" ${savedRate === 0.9 ? "selected" : ""}>Natural</option>
                <option value="1" ${savedRate === 1 ? "selected" : ""}>Faster</option>
              </select>
            </label>
            <label class="voice-field">
              <span>Loops</span>
              <select id="${ids.loops}">${loopOptions}</select>
            </label>
            <label class="voice-field">
              <span>Between items</span>
              <select id="${ids.delay}">${itemDelayOptionsHtml(savedItemDelay)}</select>
            </label>
            </div>
            <p class="speech-status" id="${ids.status}">${escapeHtml(tip)}</p>
          </div>
        </section>`;
}

function bindSpeechPanel(root, chrome, { getLines, getCaptions, highlight, idPrefix = "speech" }) {
  const { canSpeak, selectedUri, savedRate, savedLoops, savedItemDelay, tip } =
    chrome;
  const ids = speechControlIds(idPrefix);
  const statusEl = root.querySelector(`#${ids.status}`);
  const prevBtn = root.querySelector(`#${ids.prev}`);
  const pauseBtn = root.querySelector(`#${ids.pause}`);
  const nextBtn = root.querySelector(`#${ids.next}`);
  const stopBtn = root.querySelector(`#${ids.stop}`);
  const voiceSelect = root.querySelector(`#${ids.voice}`);
  const rateSelect = root.querySelector(`#${ids.rate}`);
  const loopSelect = root.querySelector(`#${ids.loops}`);
  const itemDelaySelect = root.querySelector(`#${ids.delay}`);
  const listenBtn = root.querySelector(`#${ids.listen}`);
  const speechPanel = root.querySelector(".speech-panel");
  const summaryEl = root.querySelector(`#${idPrefix || "speech"}-fold-summary`);

  const updateSummary = () => {
    if (!summaryEl) return;
    const v = shortVoiceName(voiceSelect?.value || selectedUri, chrome.rankedVoices);
    const l = Number(loopSelect?.value || savedLoops) || 1;
    summaryEl.textContent = `${v}${l > 1 ? ` · ${l}×` : ""}`;
  };

  function currentTip() {
    return canSpeak
      ? tip
      : "Read-aloud needs a Chromium browser with sound allowed (Brave/Chrome/Edge).";
  }

  function setSpeakingUI(active, message = "") {
    if (stopBtn) {
      stopBtn.disabled = !active;
      stopBtn.classList.toggle("is-active-stop", active);
    }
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
    speechPanel?.classList.toggle("is-live", active);
    if (statusEl) statusEl.textContent = message || currentTip();
    if (!active) highlight?.(-1);
  }

  setSpeakingUI(false, tip);

  async function playAll() {
    if (!canSpeak) {
      setSpeakingUI(
        false,
        "Browser speech isn’t available. Allow sound in Brave, then hard-refresh."
      );
      return;
    }
    const lines = getLines().map((line) => prepareSpokenLine(line));
    const loops = Number(loopSelect?.value || savedLoops) || 1;
    const itemDelaySec = Number(itemDelaySelect?.value ?? savedItemDelay);
    setSpeakingUI(true, loops > 1 ? `Starting… (${loops} loops)` : "Starting…");
    try {
      await speakLines(lines, {
        voiceUri: voiceSelect?.value || selectedUri,
        rate: Number(rateSelect?.value || savedRate),
        loops,
        loopPadMs: 7000,
        itemDelaySec,
        captions: typeof getCaptions === "function" ? getCaptions() : undefined,
        onStartLine: (lineIndex) => highlight?.(lineIndex),
        onStatus: (msg) => {
          if (statusEl) statusEl.textContent = msg;
        },
        onEnd: () => setSpeakingUI(false, ""),
      });
      setSpeakingUI(false, "");
    } catch (err) {
      setSpeakingUI(false, err.message);
    }
  }

  voiceSelect?.addEventListener("change", () => {
    saveVoiceUri(voiceSelect.value);
    stopAllSpeech();
    updateSummary();
    setSpeakingUI(false, `Voice set to “${voiceSelect.selectedOptions[0]?.text || "selected"}”.`);
  });
  rateSelect?.addEventListener("change", () => {
    saveRate(Number(rateSelect.value));
  });
  loopSelect?.addEventListener("change", () => {
    saveLoops(Number(loopSelect.value));
    updateSummary();
  });
  itemDelaySelect?.addEventListener("change", () => {
    saveItemDelay(Number(itemDelaySelect.value));
  });
  listenBtn?.addEventListener("click", () => {
    unlockAudioForTap();
    playAll();
  });
  prevBtn?.addEventListener("click", () => {
    prevSpeechItem();
  });
  pauseBtn?.addEventListener("click", () => {
    toggleSpeechPause();
  });
  nextBtn?.addEventListener("click", () => {
    nextSpeechItem();
  });
  stopBtn?.addEventListener("click", () => {
    stopAllSpeech();
    setSpeakingUI(false, "");
  });
}

async function renderMovieRound(batch) {
  const category = state.category;
  markBatchStudied(category.id, batch.batch);
  const title = batch.title || batch.range || batchLabel(category, batch.batch);
  const chrome = await getSpeechChrome();
  if (state.batch !== batch) return;
  const canFlag = isLocalHost();

  const film = batch.film || batchFilm(category, batch.batch);

  els.presidents.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
        { label: "Study", href: href([category.id, "study"]) },
        {
          label: batchLabel(category, batch.batch),
          href: href([category.id, "study", String(batch.batch)]),
        },
      ],
      escapeHtml
    )}
    ${film ? `<p class="round-film">${escapeHtml(film)}</p>` : ""}
    <h2 class="section-title">Round ${batch.batch}: ${escapeHtml(title)}</h2>
    <p class="lede">Ten pub-quiz questions. Expand a card for the answer, or listen to the whole round.</p>
    ${speechPanelHtml("speech-fold-movies-round", "Hear this round’s questions and answers in order.", chrome, "movies-round")}
    <div class="round-toolbar">
      <button type="button" class="secondary-btn round-reveal-btn" id="movie-toggle-all">Reveal all answers</button>
      <span class="round-reveal-count" id="movie-reveal-count">0 / ${batch.questions.length} shown</span>
    </div>
    <div class="president-list movie-q-list">
      ${batch.questions
        .map((q, i) => {
          const ansId = `movie-ans-${batch.batch}-${i}`;
          const flagId = factFlagId(state.category.id, `${batch.batch}-${i}`, 0);
          const flagged = canFlag && isFlagged(flagId);
          const bmId = movieBookmarkId(category.id, q.id || `${batch.batch}-${i}`);
          const saved = isBookmarked(bmId);
          return `
        <article class="movie-q${saved ? " is-bookmarked" : ""}" data-index="${i}">
          <div class="movie-q-row">
            <div class="movie-q-rail">
              <span class="num">#${i + 1}</span>
              <button type="button" class="bookmark-icon-btn${saved ? " is-on" : ""}" data-index="${i}" data-bm-sync="${escapeHtml(bmId)}" aria-pressed="${saved}" aria-label="${saved ? "Remove bookmark" : "Bookmark question"}" title="${saved ? "Bookmarked" : "Bookmark question"}">${bookmarkIconHtml(saved)}</button>
            </div>
            <button type="button" class="movie-q-toggle" data-index="${i}" aria-expanded="false" aria-controls="${ansId}">
              <span class="prompt">${escapeHtml(q.question)}</span>
              <svg class="movie-q-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M9.4 6.6a1 1 0 0 1 1.4 0l5.2 5.2a1 1 0 0 1 0 1.4l-5.2 5.2a1 1 0 1 1-1.4-1.4L13.9 12 9.4 7.6a1 1 0 0 1 0-1.4Z"/>
              </svg>
            </button>
          </div>
          <div class="movie-q-answer" id="${ansId}" hidden>
            <div class="movie-q-answer-inner">
              <p class="movie-q-answer-text">${escapeHtml(q.answer)}</p>
              ${q.note ? `<p class="movie-q-note">${escapeHtml(q.note)}</p>` : ""}
              ${
                canFlag
                  ? `<button type="button" class="flag-btn movie-q-flag ${flagged ? "is-on" : ""}" data-index="${i}">${
                      flagged ? "Flagged" : "Flag for replacement"
                    }</button>`
                  : ""
              }
            </div>
          </div>
        </article>`;
        })
        .join("")}
    </div>
    ${nextStudyNavHtml(category, batch.batch)}
  `;

  const toggleAllBtn = els.presidents.querySelector("#movie-toggle-all");
  const revealCountEl = els.presidents.querySelector("#movie-reveal-count");

  function syncRevealState() {
    const cards = [...els.presidents.querySelectorAll(".movie-q")];
    const openCount = cards.filter((c) => c.classList.contains("is-open")).length;
    const allOpen = cards.length > 0 && openCount === cards.length;
    if (toggleAllBtn) {
      toggleAllBtn.textContent = allOpen ? "Hide all answers" : "Reveal all answers";
    }
    if (revealCountEl) {
      revealCountEl.textContent = `${openCount} / ${cards.length} shown`;
    }
  }

  function setMovieOpen(card, open) {
    const btn = card.querySelector(".movie-q-toggle");
    const panel = card.querySelector(".movie-q-answer");
    card.classList.toggle("is-open", open);
    btn?.setAttribute("aria-expanded", String(open));
    if (panel) panel.hidden = !open;
    syncRevealState();
  }

  toggleAllBtn?.addEventListener("click", () => {
    const cards = [...els.presidents.querySelectorAll(".movie-q")];
    const allOpen = cards.length > 0 && cards.every((c) => c.classList.contains("is-open"));
    cards.forEach((card) => setMovieOpen(card, !allOpen));
  });

  bindSpeechPanel(els.presidents, chrome, {
    idPrefix: "movies-round",
    getLines: () =>
      batch.questions.map((q, i) => toMovieQuestionSpeech(q, i + 1)),
    getCaptions: () =>
      batch.questions.map((q, i) => ({
        kicker: `${film ? `${film} · ` : ""}Round ${batch.batch} · Question ${i + 1} of ${batch.questions.length}`,
        text: String(q.question || "").trim(),
        answer: String(q.answer || "").trim(),
        note: String(q.note || "").trim(),
        bookmark: {
          id: movieBookmarkId(category.id, q.id || `${batch.batch}-${i}`),
          categoryId: category.id,
          kind: "movie",
          questionId: q.id || `${batch.batch}-${i}`,
          batch: batch.batch,
          questionIndex: i,
          film,
          question: q.question,
          answer: q.answer,
          note: q.note || "",
          choices: Array.isArray(q.choices) ? q.choices : [],
        },
      })),
    highlight: (lineIndex) => {
      els.presidents.querySelectorAll(".movie-q").forEach((card) => {
        const on = Number(card.dataset.index) === lineIndex;
        card.classList.toggle("is-speaking", on);
        if (on) setMovieOpen(card, true);
      });
    },
  });

  els.presidents.querySelectorAll(".movie-q-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".movie-q");
      if (!card) return;
      setMovieOpen(card, !card.classList.contains("is-open"));
    });
  });

  els.presidents.querySelectorAll(".bookmark-icon-btn").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const index = Number(btn.dataset.index);
      const q = batch.questions[index];
      if (!q) return;
      const bmId = movieBookmarkId(category.id, q.id || `${batch.batch}-${index}`);
      const now = toggleBookmark({
        id: bmId,
        categoryId: category.id,
        kind: "movie",
        questionId: q.id || `${batch.batch}-${index}`,
        batch: batch.batch,
        questionIndex: index,
        film,
        question: q.question,
        answer: q.answer,
        note: q.note || "",
        choices: Array.isArray(q.choices) ? q.choices : [],
      });
      btn.classList.toggle("is-on", now);
      btn.setAttribute("aria-pressed", String(now));
      btn.setAttribute("aria-label", now ? "Remove bookmark" : "Bookmark question");
      btn.title = now ? "Bookmarked" : "Bookmark question";
      btn.innerHTML = bookmarkIconHtml(now);
      btn.closest(".movie-q")?.classList.toggle("is-bookmarked", now);
    });
  });

  els.presidents.querySelectorAll(".movie-q-flag").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      const index = Number(btn.dataset.index);
      const item = batch.questions[index];
      const id = factFlagId(state.category.id, `${batch.batch}-${index}`, 0);
      const now = toggleFlag({
        id,
        type: "fact",
        categoryId: state.category.id,
        presidentNumber: `${batch.batch}-${index}`,
        presidentName: item.answer,
        factIndex: 0,
        batch: batch.batch,
        text: `${item.question} → ${item.answer}`,
      });
      btn.classList.toggle("is-on", now);
      btn.textContent = now ? "Flagged" : "Flag for replacement";
    });
  });
}

function openPresident(president) {
  state.president = president;
  renderPresidentDetail();
  show("detail");
}

function presidentNavHtml(prev, next) {
  const prevBtn = prev
    ? `<button type="button" class="president-nav-btn" data-president-nav="prev">
        <span class="president-nav-dir">Previous</span>
        <span class="president-nav-name">#${prev.number} ${escapeHtml(prev.name)}</span>
      </button>`
    : `<span class="president-nav-placeholder"></span>`;
  const nextBtn = next
    ? `<button type="button" class="president-nav-btn" data-president-nav="next">
        <span class="president-nav-dir">Next</span>
        <span class="president-nav-name">#${next.number} ${escapeHtml(next.name)}</span>
      </button>`
    : `<span class="president-nav-placeholder"></span>`;
  return `<nav class="president-nav" aria-label="President">${prevBtn}${nextBtn}</nav>`;
}

async function findNeighborPresidents(batch, president) {
  const list = batch?.presidents || [];
  const i = list.findIndex((p) => Number(p.number) === Number(president.number));
  const out = { prev: null, next: null };
  if (i < 0) return out;
  if (i > 0) out.prev = list[i - 1];
  if (i < list.length - 1) out.next = list[i + 1];
  const category = state.category;
  if (!category) return out;
  try {
    if (!out.prev && batch.batch > 1) {
      const prevBatch = await loadBatch(category, batch.batch - 1);
      const prevList = prevBatch.presidents || [];
      out.prev = prevList[prevList.length - 1] || null;
    }
    if (!out.next && batch.batch < category.batchCount) {
      const nextBatch = await loadBatch(category, batch.batch + 1);
      out.next = nextBatch.presidents?.[0] || null;
    }
  } catch {
    /* keep in-section neighbors */
  }
  return out;
}

async function goNeighborPresident(delta) {
  const category = state.category;
  const batch = state.batch;
  const president = state.president;
  if (!category || !batch || !president) return;
  const list = batch.presidents || [];
  const i = list.findIndex((p) => Number(p.number) === Number(president.number));
  const targetI = i + delta;
  stopAllSpeech();
  if (i >= 0 && targetI >= 0 && targetI < list.length) {
    openPresident(list[targetI]);
    window.scrollTo(0, 0);
    return;
  }
  const nextBatchNum = batch.batch + delta;
  if (nextBatchNum < 1 || nextBatchNum > category.batchCount) return;
  const nextBatch = await loadBatch(category, nextBatchNum);
  if (state.president !== president) return;
  const neighbors = nextBatch.presidents || [];
  const pick = delta > 0 ? neighbors[0] : neighbors[neighbors.length - 1];
  if (!pick) return;
  state.batch = nextBatch;
  openPresident(pick);
  const nextHash = href([category.id, "study", String(nextBatch.batch)]);
  if (hashPath() !== nextHash) history.replaceState(null, "", nextHash);
  window.scrollTo(0, 0);
}

let unbindPresidentPin = null;

function bindPresidentPin() {
  unbindPresidentPin?.();
  unbindPresidentPin = null;
  const identity = els.detail.querySelector(".detail-identity");
  const anchor = els.detail.querySelector(".detail-identity-anchor");
  const topEl = document.querySelector(".top");
  if (!identity || !anchor) return;

  const mq = window.matchMedia("(max-width: 860px)");
  const apply = () => {
    const navVisible =
      topEl &&
      !topEl.classList.contains("is-retracted") &&
      topEl.offsetHeight > 0;
    const navBottom = navVisible ? topEl.offsetHeight : 0;
    identity.style.top = `max(${navBottom}px, env(safe-area-inset-top, 0px))`;
    if (mq.matches) {
      identity.style.left = "";
      identity.style.right = "";
    } else {
      const box = anchor.getBoundingClientRect();
      identity.style.left = `${Math.max(0, box.left)}px`;
      identity.style.right = `${Math.max(0, window.innerWidth - box.right)}px`;
    }
    anchor.style.minHeight = `${identity.offsetHeight}px`;
  };

  apply();
  navListeners.add(apply);
  window.addEventListener("scroll", apply, { passive: true });
  window.addEventListener("resize", apply);
  window.visualViewport?.addEventListener("resize", apply);
  window.visualViewport?.addEventListener("scroll", apply);
  mq.addEventListener("change", apply);
  unbindPresidentPin = () => {
    navListeners.delete(apply);
    window.removeEventListener("scroll", apply);
    window.removeEventListener("resize", apply);
    window.visualViewport?.removeEventListener("resize", apply);
    window.visualViewport?.removeEventListener("scroll", apply);
    mq.removeEventListener("change", apply);
    identity.style.top = "";
    identity.style.position = "";
    identity.style.left = "";
    identity.style.right = "";
    if (anchor) anchor.style.minHeight = "";
    unbindPresidentPin = null;
  };
}

async function renderPresidentDetail() {
  const president = state.president;
  const batchNum = state.batch.batch;
  const [chrome, neighbors] = await Promise.all([
    getSpeechChrome(),
    findNeighborPresidents(state.batch, president),
  ]);

  if (state.view !== "detail" || state.president !== president) return;

  unbindPresidentPin?.();
  els.detail.innerHTML = `
    <article class="detail detail--president">
      <header class="detail-header">
        <div class="detail-identity-anchor">
          <div class="detail-identity">
            <p class="detail-number">President #${president.number}</p>
            <h1>${president.name}</h1>
            <p class="detail-served">${president.served}</p>
          </div>
        </div>
        ${
          isLocalHost()
            ? `<p class="flag-hint">Flag any weak fact for replacement — it saves on this device.</p>`
            : ""
        }
        ${speechPanelHtml(
          "speech-fold-president",
          "Hear this president’s facts in order.",
          chrome,
          "president"
        )}
      </header>
      <ol class="facts">
        ${president.trivia
          .map((fact, i) => {
            const canFlag = isLocalHost();
            const id = factFlagId(state.category.id, president.number, i);
            const flagged = canFlag && isFlagged(id);
            const bmId = factBookmarkId(state.category.id, president.number, i);
            const saved = isBookmarked(bmId);
            return `
              <li data-n="${i + 1}" class="${flagged ? "is-flagged" : ""}${saved ? " is-bookmarked" : ""}" data-fact-index="${i}">
                <div class="fact-text">${escapeHtml(fact)}</div>
                <div class="fact-actions">
                  <button type="button" class="bookmark-pill-btn ${saved ? "is-on" : ""}" data-bm-index="${i}" data-bm-sync="${escapeHtml(bmId)}" aria-pressed="${saved}">
                    ${bookmarkIconHtml(saved)}<span>${saved ? "Bookmarked" : "Bookmark"}</span>
                  </button>
                  ${
                    canFlag
                      ? `<button type="button" class="flag-btn ${flagged ? "is-on" : ""}" data-index="${i}" aria-pressed="${flagged}">
                    ${flagged ? "Flagged" : "Flag for replacement"}
                  </button>`
                      : ""
                  }
                </div>
              </li>`;
          })
          .join("")}
      </ol>
      ${presidentNavHtml(neighbors.prev, neighbors.next)}
    </article>
  `;

  bindSpeechPanel(els.detail, chrome, {
    idPrefix: "president",
    getLines: () =>
      president.trivia.map((fact, i) =>
        toConversationalSpeech(president, fact, i + 1)
      ),
    getCaptions: () =>
      president.trivia.map((fact, i) => ({
        kicker: `#${president.number} ${president.name} (${president.served}) · Fact ${i + 1} of ${president.trivia.length}`,
        text: String(fact || "").trim(),
        bookmark: {
          id: factBookmarkId(state.category.id, president.number, i),
          categoryId: state.category.id,
          kind: "fact",
          batch: batchNum,
          presidentNumber: president.number,
          presidentName: president.name,
          served: president.served,
          factIndex: i,
          fact,
        },
      })),
    highlight: (lineIndex) => {
      els.detail.querySelectorAll(".facts li").forEach((li) => {
        const on = Number(li.dataset.factIndex) === lineIndex;
        li.classList.toggle("is-speaking", on);
        if (on) li.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    },
  });

  els.detail.querySelectorAll(".bookmark-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const factIndex = Number(btn.dataset.bmIndex);
      const bmId = factBookmarkId(state.category.id, president.number, factIndex);
      const now = toggleBookmark({
        id: bmId,
        categoryId: state.category.id,
        kind: "fact",
        batch: batchNum,
        presidentNumber: president.number,
        presidentName: president.name,
        served: president.served,
        factIndex,
        fact: president.trivia[factIndex],
      });
      btn.classList.toggle("is-on", now);
      btn.setAttribute("aria-pressed", String(now));
      btn.innerHTML = `${bookmarkIconHtml(now)}<span>${now ? "Bookmarked" : "Bookmark"}</span>`;
      btn.closest("li")?.classList.toggle("is-bookmarked", now);
    });
  });

  els.detail.querySelectorAll(".flag-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopAllSpeech();
      const factIndex = Number(btn.dataset.index);
      const id = factFlagId(state.category.id, president.number, factIndex);
      toggleFlag({
        id,
        type: "fact",
        categoryId: state.category.id,
        presidentNumber: president.number,
        presidentName: president.name,
        factIndex,
        batch: batchNum,
        text: president.trivia[factIndex],
      });
      renderPresidentDetail();
    });
  });

  els.detail.querySelectorAll("[data-president-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      void goNeighborPresident(btn.dataset.presidentNav === "next" ? 1 : -1);
    });
  });

  bindPresidentPin();
}

function renderFlags() {
  if (!isLocalHost()) {
    goHome();
    return;
  }
  const flags = listFlags(state.category.id);
  els.flags.innerHTML = `
    ${crumbsHtml(
      [
        { label: state.category.name, href: href([state.category.id]) },
        { label: "Flagged", href: href([state.category.id, "flags"]) },
      ],
      escapeHtml
    )}
    <h2 class="section-title">Flagged for replacement</h2>
    <p class="lede">These stay on this browser until you clear them. Copy the list when you want them rewritten.</p>
    ${
      flags.length
        ? `<div class="flag-list">
            ${flags
              .map(
                (f) => `
              <article class="flag-card">
                <header>
                  <span class="flag-type">${f.type === "fact" ? "Study fact" : "Quiz question"}</span>
                  <button type="button" class="text-btn unflag-btn" data-id="${escapeHtml(f.id)}">Unflag</button>
                </header>
                <p class="flag-meta">${
                  f.type === "fact"
                    ? `Section ${f.batch ?? "?"} · #${f.presidentNumber} ${escapeHtml(f.presidentName)} · fact ${f.factIndex + 1}`
                    : `Quiz ID: ${escapeHtml(f.questionId)}`
                }</p>
                <p class="flag-text">${escapeHtml(f.text)}</p>
              </article>`
              )
              .join("")}
          </div>
          <div class="setup-actions" style="margin-top: 1.25rem">
            <button type="button" class="primary-btn" id="copy-flags">Copy list</button>
            <button type="button" class="secondary-btn" id="clear-flags">Clear all flags</button>
          </div>
          <p class="copy-status" id="copy-status" hidden></p>`
        : `<p class="empty-flags">No flagged items yet. In Study, open a president and tap <strong>Flag for replacement</strong> on any fact. In Quiz, you can flag after answering.</p>`
    }
  `;

  els.flags.querySelectorAll(".unflag-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      removeFlag(btn.dataset.id);
      renderFlags();
    });
  });

  const copyBtn = document.getElementById("copy-flags");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const text = flagsAsText(state.category.id);
      const status = document.getElementById("copy-status");
      try {
        await navigator.clipboard.writeText(text);
        status.hidden = false;
        status.textContent = "Copied to clipboard.";
      } catch {
        status.hidden = false;
        status.textContent = "Could not copy automatically — select and copy manually.";
      }
    });
  }

  const clearBtn = document.getElementById("clear-flags");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (confirm("Clear all flagged items for this category?")) {
        clearFlags(state.category.id);
        renderFlags();
      }
    });
  }
}

async function startBookmarkedQuiz(category, items) {
  const isMovies = category.type === "movies";
  let questions = [];
  if (isMovies) {
    questions = buildMovieQuestions(
      items.map((bm) => ({
        id: bm.questionId || bm.id,
        question: bm.question,
        answer: bm.answer,
        note: bm.note || "",
        choices: bm.choices || [],
        _batch: bm.batch,
        _questionIndex: bm.questionIndex ?? 0,
        _film: bm.film || "",
      }))
    );
  } else if (category.id === "presidents") {
    const batchNums = Array.from({ length: category.batchCount }, (_, i) => i + 1);
    const batches = await Promise.all(batchNums.map((n) => loadBatch(category, n)));
    const allPresidents = batches.flatMap((b) => b.presidents || []);
    questions = buildBookmarkedPresidentQuestions(items, allPresidents);
  }
  if (!questions.length) {
    alert("Not enough quiz choices saved for these bookmarked items.");
    return;
  }
  state.quiz = {
    mode: isMovies ? "movies" : "presidents",
    fromBookmarks: true,
    scopeLabel: `Bookmarked (${questions.length})`,
    batchNumbers: [],
    rotation: createRotation(questions),
    total: questions.length,
  };
  state.lastResult = null;
  renderQuizQuestion();
  show("quiz");
}

async function renderBookmarks(category) {
  const isMovies = category.type === "movies";
  const allItems = listBookmarks(category.id);
  const chrome = await getSpeechChrome();
  if (state.category !== category) return;

  const films = isMovies
    ? [...new Set(allItems.map((b) => b.film).filter(Boolean))]
    : [];

  if (!allItems.length) {
    els.bookmarks.innerHTML = `
      ${crumbsHtml(
        [
          { label: category.name, href: href([category.id]) },
          { label: "Bookmarked", href: href([category.id, "bookmarks"]) },
        ],
        escapeHtml
      )}
      <h2 class="section-title bm-inline-head">${bookmarkIconHtml(true)}<span>Bookmarked</span></h2>
      <p class="lede">No bookmarked ${isMovies ? "questions" : "facts"} yet.</p>
      <p class="empty-flags">Tap the bookmark icon on any ${
        isMovies ? "question in Study or Quiz mode" : "fact in Study or Quiz mode"
      } to save it here for focused review, audio playback, and quizzing.</p>
      <div class="setup-actions">
        <a class="primary-btn" href="${href([category.id, "study"])}">Browse Study</a>
        <a class="secondary-btn" href="${href([category.id, "quiz"])}">Start Quiz</a>
      </div>
    `;
    return;
  }

  const filterHtml =
    films.length > 1
      ? `
    <div class="film-filter-row">
      <label class="film-filter-field" for="bm-film-filter">
        <span>Movie</span>
        <select id="bm-film-filter">
          <option value="all">All movies (${allItems.length})</option>
          ${films
            .map((f) => {
              const c = allItems.filter((b) => b.film === f).length;
              return `<option value="${escapeHtml(f)}">${escapeHtml(f)} (${c})</option>`;
            })
            .join("")}
        </select>
      </label>
    </div>`
      : "";

  const cardsHtml = allItems
    .map((bm, i) => {
      if (bm.kind === "movie") {
        const ansId = `bm-ans-${i}`;
        const meta = [bm.film, bm.batch ? `Round ${bm.batch}` : ""].filter(Boolean).join(" · ");
        return `
        <article class="movie-q is-bookmarked" data-index="${i}" data-bm-id="${escapeHtml(bm.id)}" data-film="${escapeHtml(bm.film || "")}">
          <div class="movie-q-row">
            <div class="movie-q-rail">
              <span class="num">#${i + 1}</span>
              <button type="button" class="bookmark-icon-btn is-on" data-remove-bm="${escapeHtml(bm.id)}" aria-pressed="true" aria-label="Remove bookmark" title="Remove bookmark">${bookmarkIconHtml(true)}</button>
            </div>
            <button type="button" class="movie-q-toggle" data-index="${i}" aria-expanded="false" aria-controls="${ansId}">
              <span class="prompt">
                ${meta ? `<span class="bm-card-meta">${escapeHtml(meta)}</span>` : ""}
                <span>${escapeHtml(bm.question)}</span>
              </span>
              <svg class="movie-q-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M9.4 6.6a1 1 0 0 1 1.4 0l5.2 5.2a1 1 0 0 1 0 1.4l-5.2 5.2a1 1 0 1 1-1.4-1.4L13.9 12 9.4 7.6a1 1 0 0 1 0-1.4Z"/>
              </svg>
            </button>
          </div>
          <div class="movie-q-answer" id="${ansId}" hidden>
            <div class="movie-q-answer-inner">
              <p class="movie-q-answer-text">${escapeHtml(bm.answer)}</p>
              ${bm.note ? `<p class="movie-q-note">${escapeHtml(bm.note)}</p>` : ""}
            </div>
          </div>
        </article>`;
      }
      return `
        <article class="bm-fact-card" data-index="${i}" data-bm-id="${escapeHtml(bm.id)}" data-film="">
          <div class="bm-fact-head">
            <span class="bm-card-meta">#${bm.presidentNumber} ${escapeHtml(bm.presidentName)}${bm.served ? ` (${escapeHtml(bm.served)})` : ""}</span>
            <button type="button" class="bookmark-icon-btn is-on" data-remove-bm="${escapeHtml(bm.id)}" aria-pressed="true" aria-label="Remove bookmark" title="Remove bookmark">${bookmarkIconHtml(true)}</button>
          </div>
          <p class="bm-fact-text">${escapeHtml(bm.fact)}</p>
        </article>`;
    })
    .join("");

  els.bookmarks.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
        { label: "Bookmarked", href: href([category.id, "bookmarks"]) },
      ],
      escapeHtml
    )}
    <h2 class="section-title bm-inline-head">${bookmarkIconHtml(true)}<span>Bookmarked (${allItems.length})</span></h2>
    <p class="lede">Review, listen to, or quiz just the ${
      isMovies ? "questions" : "facts"
    } you’ve bookmarked in ${escapeHtml(category.name)}.</p>
    <div class="setup-actions bm-top-actions">
      <button type="button" class="primary-btn quiz-cta" id="bm-start-quiz">Quiz bookmarked (${allItems.length})</button>
      <button type="button" class="text-btn" id="bm-clear-all">Clear all</button>
    </div>
    ${speechPanelHtml(
      `speech-fold-bookmarks-${escapeHtml(category.id)}`,
      `Listen to your bookmarked ${isMovies ? "questions and answers" : "facts"} in order.`,
      chrome,
      "bookmarks"
    )}
    ${filterHtml}
    ${
      isMovies
        ? `<div class="round-toolbar">
            <button type="button" class="secondary-btn round-reveal-btn" id="bm-toggle-all">Reveal all answers</button>
            <span class="round-reveal-count" id="bm-reveal-count">0 / ${allItems.length} shown</span>
          </div>`
        : ""
    }
    <div class="president-list movie-q-list" id="bm-list">${cardsHtml}</div>
  `;

  const filmSelect = els.bookmarks.querySelector("#bm-film-filter");
  const quizBtn = els.bookmarks.querySelector("#bm-start-quiz");
  const toggleAllBtn = els.bookmarks.querySelector("#bm-toggle-all");
  const revealCountEl = els.bookmarks.querySelector("#bm-reveal-count");

  const visibleEntries = () => {
    const f = filmSelect?.value || "all";
    return f === "all" ? allItems : allItems.filter((b) => b.film === f);
  };

  const syncRevealState = () => {
    const cards = [...els.bookmarks.querySelectorAll(".movie-q")].filter((c) => !c.hidden);
    const openCount = cards.filter((c) => c.classList.contains("is-open")).length;
    const allOpen = cards.length > 0 && openCount === cards.length;
    if (toggleAllBtn) {
      toggleAllBtn.textContent = allOpen ? "Hide all answers" : "Reveal all answers";
    }
    if (revealCountEl) {
      revealCountEl.textContent = `${openCount} / ${cards.length} shown`;
    }
  };

  const setMovieOpen = (card, open) => {
    const btn = card.querySelector(".movie-q-toggle");
    const panel = card.querySelector(".movie-q-answer");
    card.classList.toggle("is-open", open);
    btn?.setAttribute("aria-expanded", String(open));
    if (panel) panel.hidden = !open;
    syncRevealState();
  };

  filmSelect?.addEventListener("change", () => {
    const f = filmSelect.value || "all";
    els.bookmarks.querySelectorAll("[data-bm-id]").forEach((card) => {
      card.hidden = f !== "all" && card.dataset.film !== f;
    });
    const vis = visibleEntries();
    if (quizBtn) quizBtn.textContent = `Quiz bookmarked (${vis.length})`;
    syncRevealState();
  });

  toggleAllBtn?.addEventListener("click", () => {
    const cards = [...els.bookmarks.querySelectorAll(".movie-q")].filter((c) => !c.hidden);
    const allOpen = cards.length > 0 && cards.every((c) => c.classList.contains("is-open"));
    cards.forEach((card) => setMovieOpen(card, !allOpen));
  });

  els.bookmarks.querySelectorAll(".movie-q-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".movie-q");
      if (!card) return;
      setMovieOpen(card, !card.classList.contains("is-open"));
    });
  });

  els.bookmarks.querySelectorAll("[data-remove-bm]").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      stopAllSpeech();
      removeBookmark(btn.dataset.removeBm);
      void renderBookmarks(category);
    });
  });

  els.bookmarks.querySelector("#bm-clear-all")?.addEventListener("click", () => {
    if (confirm(`Remove all ${allItems.length} bookmarks for ${category.name}?`)) {
      stopAllSpeech();
      clearBookmarks(category.id);
      void renderBookmarks(category);
    }
  });

  quizBtn?.addEventListener("click", () => {
    stopAllSpeech();
    void startBookmarkedQuiz(category, visibleEntries());
  });

  bindSpeechPanel(els.bookmarks, chrome, {
    idPrefix: "bookmarks",
    getLines: () =>
      visibleEntries().map((bm, idx) =>
        bm.kind === "movie"
          ? toMovieQuestionSpeech(
              { question: bm.question, answer: bm.answer, note: bm.note },
              (bm.questionIndex ?? idx) + 1
            )
          : toConversationalSpeech(
              { number: bm.presidentNumber, name: bm.presidentName, served: bm.served },
              bm.fact,
              (bm.factIndex ?? idx) + 1
            )
      ),
    getCaptions: () => {
      const vis = visibleEntries();
      return vis.map((bm, idx) =>
        bm.kind === "movie"
          ? {
              kicker: `${bm.film ? `${bm.film} · ` : ""}${bm.batch ? `Round ${bm.batch} · ` : ""}Bookmarked ${idx + 1} of ${vis.length}`,
              text: bm.question,
              answer: bm.answer,
              note: bm.note || "",
            }
          : {
              kicker: `#${bm.presidentNumber} ${bm.presidentName} · Bookmarked ${idx + 1} of ${vis.length}`,
              text: bm.fact,
            }
      );
    },
    highlight: (lineIndex) => {
      const vis = visibleEntries();
      const targetId = lineIndex >= 0 ? vis[lineIndex]?.id : null;
      els.bookmarks.querySelectorAll("[data-bm-id]").forEach((card) => {
        const on = Boolean(targetId) && card.dataset.bmId === targetId;
        card.classList.toggle("is-speaking", on);
        if (on) {
          if (card.classList.contains("movie-q")) setMovieOpen(card, true);
          card.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
      });
    },
  });
}

function renderQuizSetup(category) {
  const isMovies = category.type === "movies";
  const unit = isMovies ? "Round" : "Section";
  const filmGroups = [];
  if (isMovies) {
    const byFilm = new Map();
    for (let i = 0; i < category.batchCount; i += 1) {
      const n = i + 1;
      const film = batchFilm(category, n);
      if (!film) continue;
      if (!byFilm.has(film)) byFilm.set(film, []);
      byFilm.get(film).push(n);
    }
    for (const [film, nums] of byFilm) filmGroups.push({ film, nums });
  }

  const renderCheckCard = (n, showFilmTag = true) => {
    const film = batchFilm(category, n);
    return `
      <label class="batch-check">
        <input type="checkbox" name="quiz-batch" value="${n}" data-film="${escapeHtml(film)}" checked />
        <span class="batch-check-body">
          ${showFilmTag && film ? `<span class="batch-check-film">${escapeHtml(film)}</span>` : ""}
          <strong>${unit} ${n}</strong>
          <span>${batchLabel(category, n)}</span>
        </span>
      </label>`;
  };

  const listHtml =
    filmGroups.length > 1
      ? `<div class="quiz-film-groups" id="quiz-batch-list">
          ${filmGroups
            .map(
              ({ film, nums }, idx) => `
            <section class="quiz-film-group" data-film="${escapeHtml(film)}">
              <div class="quiz-film-head">
                <label class="quiz-film-toggle" for="quiz-film-cb-${idx}">
                  <input type="checkbox" id="quiz-film-cb-${idx}" class="quiz-film-cb" data-film="${escapeHtml(film)}" checked />
                  <span class="quiz-film-name">${escapeHtml(film)}</span>
                </label>
                <span class="quiz-film-count" data-film-count="${escapeHtml(film)}">${nums.length} / ${nums.length}</span>
              </div>
              <div class="batch-check-list quiz-film-items">
                ${nums.map((n) => renderCheckCard(n, false)).join("")}
              </div>
            </section>`
            )
            .join("")}
        </div>`
      : `<div class="batch-check-list" id="quiz-batch-list">${Array.from(
          { length: category.batchCount },
          (_, i) => renderCheckCard(i + 1, true)
        ).join("")}</div>`;

  els.quizSetup.innerHTML = `
    ${crumbsHtml(
      [
        { label: category.name, href: href([category.id]) },
        { label: "Quiz", href: href([category.id, "quiz"]) },
      ],
      escapeHtml
    )}
    <h2 class="section-title">Quiz setup</h2>
    <p class="lede">Select the ${
      isMovies ? "rounds" : "sections"
    } to include. After each answer you’ll see if you were right, then choose whether to keep that question in rotation.</p>
    <div class="setup-actions quiz-select-actions">
      <button type="button" class="text-btn" id="select-all">Select all</button>
      <button type="button" class="text-btn" id="select-none">Select none</button>
    </div>
    ${listHtml}
    <div class="setup-actions">
      <button type="button" class="primary-btn quiz-cta" id="start-quiz">Start quiz</button>
    </div>
    <p class="setup-error" id="setup-error" hidden></p>
  `;

  const inputs = () => [...els.quizSetup.querySelectorAll('input[name="quiz-batch"]')];
  const startBtn = document.getElementById("start-quiz");

  const syncSetupState = () => {
    const all = inputs();
    const checked = all.filter((i) => i.checked);
    if (startBtn) {
      startBtn.disabled = checked.length === 0;
      if (checked.length === 0) {
        startBtn.textContent = "Select at least one";
      } else if (isMovies) {
        const qCount = checked.length * 10;
        startBtn.textContent = `Start quiz (${qCount} questions)`;
      } else {
        startBtn.textContent = `Start quiz (${checked.length} ${checked.length === 1 ? "section" : "sections"})`;
      }
    }
    els.quizSetup.querySelectorAll(".quiz-film-group").forEach((groupEl) => {
      const film = groupEl.dataset.film;
      const groupInputs = all.filter((i) => i.dataset.film === film);
      const count = groupInputs.filter((i) => i.checked).length;
      const cb = groupEl.querySelector(".quiz-film-cb");
      if (cb) {
        cb.checked = groupInputs.length > 0 && count === groupInputs.length;
        cb.indeterminate = count > 0 && count < groupInputs.length;
      }
      const badge = groupEl.querySelector(".quiz-film-count");
      if (badge) badge.textContent = `${count} / ${groupInputs.length}`;
    });
  };

  inputs().forEach((input) => {
    input.addEventListener("change", syncSetupState);
  });

  els.quizSetup.querySelectorAll(".quiz-film-cb").forEach((cb) => {
    cb.addEventListener("change", () => {
      const film = cb.dataset.film;
      const on = cb.checked;
      inputs()
        .filter((i) => i.dataset.film === film)
        .forEach((i) => {
          i.checked = on;
        });
      syncSetupState();
    });
  });

  document.getElementById("select-all").addEventListener("click", () => {
    inputs().forEach((input) => {
      input.checked = true;
    });
    syncSetupState();
  });

  document.getElementById("select-none").addEventListener("click", () => {
    inputs().forEach((input) => {
      input.checked = false;
    });
    syncSetupState();
  });

  syncSetupState();

  startBtn.addEventListener("click", () => {
    const selected = inputs()
      .filter((input) => input.checked)
      .map((input) => Number(input.value));
    startQuiz(selected);
  });
}

async function startQuiz(batchNumbers) {
  const errorEl = document.getElementById("setup-error");
  if (!batchNumbers.length) {
    errorEl.hidden = false;
    errorEl.textContent = "Select at least one section.";
    return;
  }

  try {
    errorEl.hidden = true;
    errorEl.textContent = "";
    const batches = await Promise.all(
      batchNumbers.map((n) => loadBatch(state.category, n))
    );

    let questions;
    if (state.category.type === "movies") {
      const items = batches.flatMap((batch) => {
        const film = batch.film || batchFilm(state.category, batch.batch);
        return (batch.questions || []).map((q, idx) => ({
          ...q,
          _batch: batch.batch,
          _questionIndex: idx,
          _film: film,
        }));
      });
      questions = buildMovieQuestions(items);
    } else if (state.category.id === "presidents") {
      const presidents = batches.flatMap((batch) =>
        batch.presidents.map((p) => ({ ...p, _batch: batch.batch }))
      );
      questions = buildPresidentQuestions(presidents);
    } else {
      throw new Error("Quiz generation is not available for this category yet.");
    }

    if (questions.length < 1) {
      errorEl.hidden = false;
      errorEl.textContent = "Not enough material to build quiz questions from those sections.";
      return;
    }

    state.quiz = {
      mode: state.category.type === "movies" ? "movies" : "presidents",
      batchNumbers,
      rotation: createRotation(questions),
      total: questions.length,
    };
    state.lastResult = null;
    renderQuizQuestion();
    show("quiz");
  } catch (err) {
    errorEl.hidden = false;
    errorEl.textContent = err.message;
  }
}

function elementQuizFlagText(question) {
  const bits = [question.prompt];
  if (question.tile?.symbol) bits.push(`symbol ${question.tile.symbol}`);
  if (question.tile?.Z != null) bits.push(`Z ${question.tile.Z}`);
  if (question.quote) bits.push(question.quote);
  if (question.profile) bits.push(`Z ${question.profile.Z} ${question.profile.categoryLabel}`);
  return `${bits.join(" — ")} → ${question.correct}`;
}

function elementQuizPromptHtml(question) {
  const ask = `<p class="quiz-prompt quiz-el-ask">${escapeHtml(question.prompt)}</p>`;

  if (question.kind === "element-tile" && question.tile) {
    const face = question.tile.symbol
      ? escapeHtml(question.tile.symbol)
      : escapeHtml(String(question.tile.Z));
    const sub = question.tile.symbol ? "Symbol" : "Atomic number";
    return `${ask}
      <div class="quiz-el-tile" aria-label="${sub} ${face}">
        <span class="quiz-el-tile-face">${face}</span>
        <span class="quiz-el-tile-sub">${sub}</span>
      </div>`;
  }

  if (question.kind === "element-quote" && question.quote) {
    return `${ask}
      <blockquote class="quiz-el-quote">
        <p>${escapeHtml(question.quote)}</p>
      </blockquote>`;
  }

  if (question.kind === "element-profile" && question.profile) {
    const p = question.profile;
    const stats = [
      ["Z", String(p.Z)],
      p.period != null ? ["Period", String(p.period)] : null,
      p.group != null && Number(p.group) > 0 ? ["Group", String(p.group)] : null,
      p.atomicMass ? ["Mass", String(p.atomicMass)] : null,
    ].filter(Boolean);

    const origin = [];
    if (p.discoveredBy) {
      origin.push({
        k: "Found",
        v: p.discoveredYear ? `${p.discoveredBy} · ${p.discoveredYear}` : p.discoveredBy,
      });
    }
    if (p.namedAfter) origin.push({ k: "Named for", v: p.namedAfter });

    const facts = p.facts || [];
    const catClass = `pt-cat-${p.category || "unknown"}`;

    return `${ask}
      <article class="quiz-el-card ${catClass}">
        <header class="quiz-el-card-head">
          <span class="quiz-el-card-fam">${escapeHtml(p.categoryLabel)}</span>
          <span class="quiz-el-card-mark" aria-hidden="true">?</span>
        </header>
        <dl class="quiz-el-stats">
          ${stats
            .map(
              ([k, v]) => `
            <div>
              <dt>${escapeHtml(k)}</dt>
              <dd>${escapeHtml(v)}</dd>
            </div>`
            )
            .join("")}
        </dl>
        ${
          origin.length
            ? `<dl class="quiz-el-meta">${origin
                .map(
                  (row) => `
              <div>
                <dt>${escapeHtml(row.k)}</dt>
                <dd>${escapeHtml(row.v)}</dd>
              </div>`
                )
                .join("")}</dl>`
            : ""
        }
        ${
          facts.length
            ? `<ul class="quiz-el-facts">${facts
                .map((fact) => `<li>${escapeHtml(fact)}</li>`)
                .join("")}</ul>`
            : ""
        }
      </article>`;
  }

  return `<p class="quiz-prompt">${escapeHtml(question.prompt).replace(/\n/g, "<br />")}</p>`;
}

function renderQuizQuestion() {
  const { rotation, total } = state.quiz;
  const question = currentQuestion(rotation);

  if (!question) {
    renderQuizDone();
    show("quizDone");
    return;
  }

  scrollPageTop();
  const remaining = rotation.remaining.length;
  const progressRemoved = rotation.removed;
  const answered = rotation.answered;
  const qFlagId = quizFlagId(state.category.id, question.id);
  const flagged = isFlagged(qFlagId);
  const canBookmarkQuiz =
    state.quiz.mode === "movies" ||
    (state.quiz.mode === "presidents" && question.fact != null && question.presidentNumber != null);
  const qBookmarkId = canBookmarkQuiz
    ? state.quiz.mode === "movies"
      ? movieBookmarkId(state.category.id, question.id)
      : factBookmarkId(state.category.id, question.presidentNumber, question.factIndex)
    : "";
  const bookmarked = canBookmarkQuiz && isBookmarked(qBookmarkId);
  const promptHtml = question.kind
    ? elementQuizPromptHtml(question)
    : `<p class="quiz-prompt">${escapeHtml(question.prompt).replace(/\n/g, "<br />")}</p>`;

  const pct = total > 0 ? Math.round((progressRemoved / total) * 100) : 0;

  els.quiz.innerHTML = `
    <div class="quiz-shell">
      <div class="quiz-progress" aria-live="polite">
        <span>${remaining} in rotation</span>
        <span>${progressRemoved} / ${total} cleared</span>
        <span>${answered} answered</span>
      </div>
      <div class="quiz-progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${progressRemoved}">
        <span class="quiz-progress-fill" style="width:${pct}%"></span>
      </div>
      ${question.film ? `<p class="quiz-film">${escapeHtml(question.film)}</p>` : ""}
      ${promptHtml}
      <div class="quiz-answer-dock">
      <div class="choice-list" id="choice-list">
        ${question.choices
          .map(
            (choice, i) => `
          <button type="button" class="choice-btn" data-index="${i}">
            <span class="choice-letter">${String.fromCharCode(65 + i)}</span>
            <span class="choice-text">${escapeHtml(choice)}</span>
          </button>`
          )
          .join("")}
      </div>
      <p class="quiz-kbd-hint" id="quiz-kbd-hint">Keys: A–D or 1–4 to answer</p>
      ${
        canBookmarkQuiz || isLocalHost()
          ? `<div class="quiz-flag-row">
        ${
          canBookmarkQuiz
            ? `<button type="button" class="bookmark-pill-btn ${bookmarked ? "is-on" : ""}" id="bookmark-quiz-q" aria-pressed="${bookmarked}">
          ${bookmarkIconHtml(bookmarked)}<span>${bookmarked ? "Bookmarked" : "Bookmark"}</span>
        </button>`
            : ""
        }
        ${
          isLocalHost()
            ? `<button type="button" class="flag-btn ${flagged ? "is-on" : ""}" id="flag-quiz-q" aria-pressed="${flagged}">
          ${flagged ? "Flagged for replacement" : "Flag question for replacement"}
        </button>`
            : ""
        }
      </div>`
          : ""
      }
      <div id="quiz-feedback" class="quiz-feedback" hidden></div>
      </div>
    </div>
  `;

  document.getElementById("bookmark-quiz-q")?.addEventListener("click", () => {
    const entry =
      state.quiz.mode === "movies"
        ? {
            id: qBookmarkId,
            categoryId: state.category.id,
            kind: "movie",
            questionId: question.id,
            batch: question.batch,
            questionIndex: question.questionIndex ?? 0,
            film: question.film || "",
            question: question.prompt,
            answer: question.correct,
            note: question.note || "",
            choices: question.rawChoices || question.choices || [],
          }
        : {
            id: qBookmarkId,
            categoryId: state.category.id,
            kind: "fact",
            batch: question.batch,
            presidentNumber: question.presidentNumber,
            presidentName: question.presidentName,
            served: question.served || "",
            factIndex: question.factIndex,
            fact: question.fact,
          };
    const now = toggleBookmark(entry);
    const btn = document.getElementById("bookmark-quiz-q");
    if (btn) {
      btn.classList.toggle("is-on", now);
      btn.setAttribute("aria-pressed", String(now));
      btn.innerHTML = `${bookmarkIconHtml(now)}<span>${now ? "Bookmarked" : "Bookmark"}</span>`;
    }
  });

  document.getElementById("flag-quiz-q")?.addEventListener("click", () => {
    const nowFlagged = toggleFlag({
      id: qFlagId,
      type: "quiz",
      categoryId: state.category.id,
      questionId: question.id,
      text: question.kind
        ? elementQuizFlagText(question)
        : `${question.prompt.replace(/\n/g, " ")} → ${question.correct}`,
      batch: question.batch,
    });
    const btn = document.getElementById("flag-quiz-q");
    btn.classList.toggle("is-on", nowFlagged);
    btn.setAttribute("aria-pressed", String(nowFlagged));
    btn.textContent = nowFlagged
      ? "Flagged for replacement"
      : "Flag question for replacement";
  });

  els.quiz.querySelectorAll(".choice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      onAnswer(question.choices[Number(btn.dataset.index)]);
    });
  });
}

function onAnswer(choice) {
  const result = recordAnswer(state.quiz.rotation, choice);
  if (!result) return;
  state.lastResult = result;

  const { question, isCorrect } = result;
  els.quiz.querySelector(".quiz-shell")?.classList.add("is-answered");
  const list = document.getElementById("choice-list");
  list.querySelectorAll(".choice-btn").forEach((btn) => {
    btn.disabled = true;
    const value = question.choices[Number(btn.dataset.index)];
    if (value === question.correct) btn.classList.add("is-correct");
    if (value === choice && !isCorrect) btn.classList.add("is-wrong");
  });

  const feedback = document.getElementById("quiz-feedback");
  feedback.hidden = false;
  const kbdHint = document.getElementById("quiz-kbd-hint");
  if (kbdHint) kbdHint.textContent = "Keys: K keep in rotation · R or Enter clear & next";
  feedback.innerHTML = `
    <div class="feedback-banner ${isCorrect ? "feedback-correct" : "feedback-wrong"}">
      <strong>${isCorrect ? "Correct" : "Wrong"}</strong>
      ${
        isCorrect
          ? "<span>Nice work.</span>"
          : `<span>The right answer is <em>${escapeHtml(question.correct)}</em>.</span>`
      }
      ${question.note ? `<p class="feedback-note">${escapeHtml(question.note)}</p>` : ""}
    </div>
    <p class="feedback-ask">Keep this question in rotation, or clear it?</p>
    <div class="feedback-actions">
      <button type="button" class="primary-btn" id="keep-q">Keep in rotation</button>
      <button type="button" class="secondary-btn" id="remove-q">Remove from rotation</button>
    </div>
  `;

  document.getElementById("keep-q").addEventListener("click", () => {
    keepInRotation(state.quiz.rotation);
    state.lastResult = null;
    renderQuizQuestion();
  });

  document.getElementById("remove-q").addEventListener("click", () => {
    removeFromRotation(state.quiz.rotation);
    state.lastResult = null;
    renderQuizQuestion();
  });
}

function renderQuizDone() {
  const quiz = state.quiz;
  const { rotation, total } = quiz;
  const isElements = quiz.mode === "elements";
  const fromBookmarks = Boolean(quiz.fromBookmarks);
  const scopeText = isElements
    ? `${quiz.difficulty === "easy" ? "Easy · " : "Hard · "}${
        quiz.scopeLabel || "Elements"
      }`
    : fromBookmarks
      ? quiz.scopeLabel || "Bookmarked"
      : (quiz.batchNumbers || []).map((n) => `Section ${n}`).join(", ");
  els.quizDone.innerHTML = `
    <div class="quiz-done">
      <h2 class="section-title">Rotation cleared</h2>
      <p class="lede">You’ve removed every question from this quiz.</p>
      <ul class="stats">
        <li><strong>${total}</strong> questions cleared</li>
        <li><strong>${rotation.correctCount}</strong> correct answers</li>
        <li><strong>${rotation.wrongCount}</strong> wrong answers</li>
        <li><strong>${rotation.kept}</strong> times kept for another pass</li>
        <li>${isElements || fromBookmarks ? "Scope" : "Sections"}: ${escapeHtml(scopeText)}</li>
      </ul>
      <div class="setup-actions">
        <button type="button" class="primary-btn quiz-cta" id="quiz-again">Quiz again</button>
        <button type="button" class="secondary-btn" id="quiz-to-hub">${
          isElements ? "Back to table" : fromBookmarks ? "Back to bookmarks" : "Back to section"
        }</button>
      </div>
    </div>
  `;

  document.getElementById("quiz-again").addEventListener("click", () => {
    if (isElements) {
      startElementQuiz({
        focus: quiz.focus,
        all: quiz.all,
        categoryLabels: quiz.categoryLabels,
        scopeLabel: quiz.scopeLabel,
        scopeId: quiz.scopeId,
        difficulty: quiz.difficulty || "hard",
      });
      return;
    }
    if (fromBookmarks) {
      void startBookmarkedQuiz(state.category, listBookmarks(state.category.id));
      return;
    }
    renderQuizSetup(state.category);
    show("quizSetup");
  });

  document.getElementById("quiz-to-hub").addEventListener("click", () => {
    state.quiz = null;
    if (isElements) goToHash(["periodic-table"]);
    else if (fromBookmarks) goToHash([state.category.id, "bookmarks"]);
    else goToHash([state.category.id]);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function goToHash(parts) {
  const next = href(parts);
  if (hashPath() === next) {
    void applyRoute();
    return;
  }
  location.hash = next;
}

function setPageTitle(parts) {
  const bits = (parts || []).filter(Boolean);
  document.title = bits.length ? `${bits.join(" · ")} — General Trivia` : "General Trivia";
}

function quizInProgress() {
  return Boolean(state.view === "quiz" && state.quiz?.rotation?.remaining?.length);
}

function confirmLeaveQuiz() {
  if (!quizInProgress()) return true;
  return confirm("Leave this quiz? Your current rotation progress will be lost.");
}

function quizStaysOnRoute(catId, rest) {
  if (!state.quiz || state.category?.id !== catId) return false;
  if (state.quiz.mode === "elements") return catId === "periodic-table";
  return rest[0] === "quiz";
}

let routeSeq = 0;

async function applyRoute() {
  const seq = ++routeSeq;
  const { category: catId, rest } = parseHash();

  if (quizInProgress() && !quizStaysOnRoute(catId, rest)) {
    if (!confirmLeaveQuiz()) {
      const back =
        state.quiz.mode === "elements"
          ? href(["periodic-table"])
          : href([state.category.id, "quiz"]);
      history.replaceState(null, "", back);
      return;
    }
    state.quiz = null;
    state.lastResult = null;
  }

  if (!catId) {
    stopAllSpeech();
    cleanupPeriodicTable();
    cleanupGeography();
    cleanupCaptured();
    state.category = null;
    state.batch = null;
    state.president = null;
    state.quiz = null;
    state.lastResult = null;
    setPageTitle([]);
    show("categories");
    return;
  }

  const category = state.categories.find((c) => c.id === catId);
  if (!category) {
    goToHash([]);
    return;
  }

  if (state.view === "quiz" && quizStaysOnRoute(catId, rest)) return;
  if (state.view === "quizDone" && quizStaysOnRoute(catId, rest)) return;
  if (
    state.view === "detail" &&
    rest[0] === "study" &&
    String(state.batch?.batch) === rest[1]
  ) {
    return;
  }

  stopAllSpeech();
  if (catId !== "geography") cleanupGeography();
  if (catId !== "periodic-table") cleanupPeriodicTable();
  if (catId !== "prior-saucer") cleanupCaptured();

  state.category = category;

  if (category.type === "current-events") {
    els.currentEvents.dataset.mode = "news";
    show("currentEvents");
    await renderCurrentEvents({ els, mode: "news", tab: rest[0] });
    if (seq !== routeSeq) return;
    const bits =
      rest[0] === "feed"
        ? [category.name, "Live feed"]
        : rest[0] === "quiz"
          ? [category.name, "Weekly quiz"]
          : [category.name];
    setPageTitle(bits);
    return;
  }
  if (category.type === "netflix") {
    els.currentEvents.dataset.mode = "netflix";
    show("currentEvents");
    await renderCurrentEvents({ els, mode: "netflix" });
    if (seq !== routeSeq) return;
    setPageTitle([category.name]);
    return;
  }
  if (category.type === "trending") {
    show("trending");
    await renderTrending({ els, showId: rest[0] || "" });
    if (seq !== routeSeq) return;
    setPageTitle([category.name, rest[0]].filter(Boolean));
    return;
  }
  if (category.type === "themed") {
    if (rest[0]) {
      goToHash([rest[0], ...rest.slice(1)]);
      return;
    }
    renderThemedHub(category);
    show("hub");
    setPageTitle([category.name]);
    return;
  }
  if (category.type === "periodic-table") {
    if (state.view !== "periodicTable") {
      void renderPeriodicTable({ els, onStartQuiz: startElementQuiz });
    }
    show("periodicTable");
    setPageTitle([category.name]);
    return;
  }
  if (category.type === "geography") {
    show("geography");
    await renderGeography({
      els,
      groupId: rest[0] || "",
      packId: rest[1] || "",
      mode: rest[2] || "",
      nested: rest[3] || "",
    });
    if (seq !== routeSeq) return;
    setPageTitle([category.name, rest[0], rest[1], rest[2]].filter(Boolean));
    return;
  }
  if (category.type === "captured") {
    if (state.view !== "captured") void renderCaptured({ els });
    show("captured");
    setPageTitle([category.name]);
    return;
  }

  if (rest[0] === "study") {
    const n = Number(rest[1]);
    if (n) {
      if (state.batch?.batch === n && state.view === "presidents") {
        setPageTitle([category.name, batchLabel(category, n)]);
        show("presidents");
        return;
      }
      try {
        await openBatch(n);
      } catch {
        /* openBatch renders the error */
      }
      if (seq !== routeSeq) return;
      setPageTitle([category.name, batchLabel(category, n)]);
      return;
    }
    state.batch = null;
    show("batches");
    await renderBatches(category);
    if (seq !== routeSeq) return;
    setPageTitle([category.name, "Study"]);
    return;
  }
  if (rest[0] === "quiz") {
    state.quiz = null;
    renderQuizSetup(category);
    show("quizSetup");
    setPageTitle([category.name, "Quiz"]);
    return;
  }
  if (rest[0] === "bookmarks") {
    show("bookmarks");
    await renderBookmarks(category);
    if (seq !== routeSeq) return;
    setPageTitle([category.name, "Bookmarked"]);
    return;
  }
  if (rest[0] === "flags") {
    renderFlags();
    show("flags");
    setPageTitle([category.name, "Flagged"]);
    return;
  }

  state.batch = null;
  renderHub(category);
  show("hub");
  setPageTitle([category.name]);
}

function goHome() {
  goToHash([]);
}

function goBack() {
  if (state.view === "detail") {
    stopAllSpeech();
    state.president = null;
    show("presidents");
    return;
  }
  if (state.view === "quiz") {
    if (!confirmLeaveQuiz()) return;
    const wasElements = state.quiz?.mode === "elements";
    const wasBookmarks = Boolean(state.quiz?.fromBookmarks);
    state.quiz = null;
    state.lastResult = null;
    if (wasElements) {
      void renderPeriodicTable({ els, onStartQuiz: startElementQuiz });
      show("periodicTable");
      return;
    }
    if (wasBookmarks) {
      void renderBookmarks(state.category);
      show("bookmarks");
      return;
    }
    renderQuizSetup(state.category);
    show("quizSetup");
    return;
  }
  if (state.view === "quizDone") {
    state.quiz = null;
    if (state.category?.type === "periodic-table") {
      goToHash(["periodic-table"]);
      return;
    }
    goToHash([state.category.id]);
    return;
  }
  if (state.view === "captured" && capturedCanGoBack() && capturedGoBack()) {
    return;
  }
  const { parts } = parseHash();
  if (parts.length <= 1) {
    const here = state.categories.find((c) => c.id === parts[0]);
    if (here?.parentId) {
      goToHash([here.parentId]);
      return;
    }
    goToHash([]);
    return;
  }
  goToHash(parts.slice(0, -1));
}

els.backBtn.addEventListener("click", goBack);
els.homeBtn.addEventListener("click", () => goToHash([]));

const KONAMI_SEQ = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "KeyB",
  "KeyA",
];

const KONAMI_FACTS = [
  "Oxford University is older than the Aztec Empire.",
  "Bananas are berries. Strawberries are not.",
  "The shortest war on record, Britain vs. Zanzibar in 1896, lasted 38 minutes.",
  "A group of flamingos is called a flamboyance.",
  "Honey sealed in some ancient Egyptian tombs is still edible.",
  "Venus spins backwards compared with most planets in the solar system.",
  "The first computer bug was a moth found in a Harvard Mark II in 1947.",
  "There are more possible games of chess than atoms in the observable universe.",
  "Netscape Navigator 1.0 shipped in December 1994. This page is still waiting for the plugin.",
];

function konamiTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

const POINTER_FOCUS_SKIP = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "image",
  "hidden",
  "range",
  "color",
]);

function allowsCaretFocus(el) {
  if (!el || el === document.body || el === document.documentElement) {
    return false;
  }
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    return true;
  }
  if (el instanceof HTMLInputElement) {
    return !POINTER_FOCUS_SKIP.has(el.type);
  }
  return false;
}

function suppressPointerFocus() {
  document.addEventListener(
    "mousedown",
    (event) => {
      const el = event.target instanceof Element ? event.target : null;
      if (!el || el.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      if (el.closest("button, a, summary, [role='button']")) {
        event.preventDefault();
      }
      window.getSelection()?.removeAllRanges();
    },
    true
  );
  document.addEventListener(
    "click",
    (event) => {
      if (event.detail === 0) return;
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || allowsCaretFocus(active)) return;
      active.blur();
      window.getSelection()?.removeAllRanges();
    },
    true
  );
}

function showWin95IllegalOp() {
  if (document.querySelector(".win95-overlay")) return;
  const fact =
    KONAMI_FACTS[Math.floor(Math.random() * KONAMI_FACTS.length)];
  const overlay = document.createElement("div");
  overlay.className = "win95-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "win95-title");
  overlay.innerHTML = `
    <div class="win95-dialog">
      <div class="win95-titlebar">
        <span id="win95-title">General Trivia</span>
        <button type="button" class="win95-x" aria-label="Close">×</button>
      </div>
      <div class="win95-body">
        <span class="win95-icon" aria-hidden="true"></span>
        <p>This program has performed an illegal operation and will be shut down.<br /><br />If the problem persists, contact the program vendor.</p>
      </div>
      <p class="win95-fact" hidden><strong>Details:</strong> ${escapeHtml(fact)}</p>
      <div class="win95-actions">
        <button type="button" class="win95-btn" data-win95-details>Details &gt;&gt;</button>
        <button type="button" class="win95-btn" data-win95-close>Close</button>
      </div>
    </div>`;
  const factEl = overlay.querySelector(".win95-fact");
  const detailsBtn = overlay.querySelector("[data-win95-details]");
  const onKey = (ev) => {
    if (ev.key !== "Escape") return;
    ev.preventDefault();
    close();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  };
  overlay.querySelector(".win95-x").addEventListener("click", close);
  overlay.querySelector("[data-win95-close]").addEventListener("click", close);
  detailsBtn.addEventListener("click", () => {
    const open = factEl.hasAttribute("hidden");
    factEl.toggleAttribute("hidden", !open);
    detailsBtn.textContent = open ? "Details <<" : "Details >>";
  });
  overlay.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  overlay.querySelector("[data-win95-close]").focus();
}

function bindKonamiEgg() {
  if (window.__triviaKonami) return;
  window.__triviaKonami = true;
  let i = 0;
  document.addEventListener("keydown", (ev) => {
    if (konamiTypingTarget(document.activeElement)) {
      i = 0;
      return;
    }
    if (ev.repeat) return;
    const expected = KONAMI_SEQ[i];
    const got = ev.code === "KeyB" || ev.code === "KeyA" ? ev.code : ev.key;
    if (got === expected || ev.code === expected) {
      i += 1;
      if (i === KONAMI_SEQ.length) {
        i = 0;
        showWin95IllegalOp();
      }
      return;
    }
    i = ev.key === KONAMI_SEQ[0] || ev.code === KONAMI_SEQ[0] ? 1 : 0;
  });
}

bindKonamiEgg();
suppressPointerFocus();

async function init() {
  document.body.classList.toggle("is-home", !parseHash().category);
  try {
    const [data, briefing, netflix] = await Promise.all([
      loadJSON("data/categories.json"),
      loadBriefingStamp(),
      loadNetflixStamp(),
    ]);
    state.categories = data.categories;
    renderCategories(state.categories, { briefing, netflix });
    if (!location.hash) history.replaceState(null, "", "#/");
    window.addEventListener("hashchange", () => void applyRoute());
    await applyRoute();
  } catch (err) {
    // Local runs usually fail because no static server is running; on the
    // live site a load failure is a network problem, so the advice differs.
    const hint = isLocalHost()
      ? `From this folder run: <code>python3 -m http.server 8080</code> then open <code>http://localhost:8080</code>.`
      : `Check your connection and reload the page.`;
    els.categories.innerHTML = `<p class="error">${err.message}. ${hint}</p>`;
  }
}

init();

const VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, interactive-widget=resizes-content";

function forceLayoutReset() {
  if (allowsCaretFocus(document.activeElement)) return;
  const root = document.documentElement;
  root.style.height = `${Math.max(window.innerHeight, 1) + 1}px`;
  void root.offsetHeight;
  root.style.height = "";
  window.scrollTo(0, window.scrollY);
}

function snapPageScale() {
  if (allowsCaretFocus(document.activeElement)) return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) {
    meta.setAttribute(
      "content",
      "width=device-width, initial-scale=1, maximum-scale=1.0001, viewport-fit=cover, interactive-widget=resizes-content"
    );
    requestAnimationFrame(() => {
      meta.setAttribute("content", VIEWPORT_CONTENT);
      forceLayoutReset();
    });
  } else {
    forceLayoutReset();
  }
}

function scaledAwayFrom1() {
  const scale = window.visualViewport?.scale ?? 1;
  return Math.abs(scale - 1) > 0.01;
}

let snapTimer = 0;
function scheduleSnapIfScaled() {
  if (allowsCaretFocus(document.activeElement)) return;
  clearTimeout(snapTimer);
  snapTimer = window.setTimeout(() => {
    if (allowsCaretFocus(document.activeElement)) return;
    if (scaledAwayFrom1()) snapPageScale();
  }, 450);
}

const blockPageGesture = (e) => e.preventDefault();
document.addEventListener("gesturestart", blockPageGesture, { passive: false });
document.addEventListener("gesturechange", blockPageGesture, { passive: false });
document.addEventListener("gestureend", blockPageGesture, { passive: false });

window.addEventListener("pageshow", snapPageScale);
window.addEventListener("orientationchange", () => {
  window.setTimeout(snapPageScale, 200);
});
/* Wait until the rubber-band settles. Snapping mid-bounce (or on every
   visualViewport resize) is what left Safari stuck zoomed-in. */
window.addEventListener(
  "touchend",
  (e) => {
    if (e.touches.length) return;
    scheduleSnapIfScaled();
  },
  { passive: true }
);
window.addEventListener(
  "touchcancel",
  (e) => {
    if (e.touches.length) return;
    scheduleSnapIfScaled();
  },
  { passive: true }
);

initAutoHideNav();
initFloatingChrome();
initQuizKeyboardShortcuts();
