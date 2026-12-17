/** Interactive periodic table with trivia facts and spoken tours. */

import {
  getSavedItemDelay,
  getSavedPlaylistLoops,
  getSavedRate,
  getSavedUnitLoops,
  getSavedVoiceUri,
  itemDelayOptionsHtml,
  listEnglishVoices,
  loopOptionsHtml,
  MEDIA_ICONS,
  nextSpeechItem,
  prepareSpokenLine,
  prevSpeechItem,
  saveItemDelay,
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
  unlockAudioForTap,
  voiceQualityTip,
  voiceSelectOptionsHtml,
} from "./speech.js";
import { crumbsHtml, href } from "./routes.js";

const DATA_PATH = "data/periodic-table/elements.json";

const CATEGORY_ORDER = [
  "alkali-metal",
  "alkaline-earth",
  "transition-metal",
  "post-transition",
  "metalloid",
  "nonmetal",
  "halogen",
  "noble-gas",
  "lanthanide",
  "actinide",
];

const pt = {
  root: null,
  data: null,
  selectedZ: 1,
  /** Empty = all elements; otherwise one or more category ids. */
  focusCategories: [],
  voices: [],
  canSpeak: false,
  playing: false,
  tourIds: [],
  tourSession: 0,
  onStartQuiz: null,
};

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function byZ(z) {
  return pt.data?.elements?.find((e) => e.Z === z) || null;
}

function labelFor(cat) {
  return pt.data?.categoryLabels?.[cat] || cat;
}

function setStatus(msg) {
  const el = pt.root?.querySelector("#pt-speech-status");
  if (el) el.textContent = msg;
}

function stopTour() {
  pt.tourSession += 1;
  stopSpeech();
  pt.playing = false;
  pt.tourIds = [];
  pt.root?.querySelector(".pt-shell")?.classList.remove("is-speaking");
  const listen = pt.root?.querySelector("#pt-listen");
  const prev = pt.root?.querySelector("#pt-prev-unit");
  const pause = pt.root?.querySelector("#pt-pause");
  const skip = pt.root?.querySelector("#pt-skip");
  if (listen) listen.disabled = false;
  if (prev) prev.disabled = true;
  if (pause) {
    pause.disabled = true;
    pause.innerHTML = MEDIA_ICONS.pause;
    pause.setAttribute("aria-label", "Pause");
    pause.title = "Pause";
    pause.classList.remove("is-paused");
  }
  if (skip) skip.disabled = true;
  highlight(pt.selectedZ, { scroll: false });
}

function spokenScript(el) {
  return elementSpokenScript(el, pt.data?.categoryLabels);
}

/**
 * Read-aloud lines for one element. Exported so the Heart clip generator
 * (scripts/kokoro/generate-clips.mjs) records exactly what is spoken here.
 */
export function elementSpokenScript(el, categoryLabels = {}) {
  const labelFor = (cat) => categoryLabels?.[cat] || cat;
  const lines = [];
  lines.push(
    prepareSpokenLine(
      `${el.name}. Symbol ${el.symbol.split("").join(" ")}. Atomic number ${el.Z}.`
    )
  );
  const family = labelFor(el.category);
  if (family) {
    lines.push(prepareSpokenLine(`${el.name} is in the ${family} family.`));
  }
  if (el.discoveredBy) {
    const when = el.discoveredYear
      ? ` in ${el.discoveredYear}`
      : "";
    lines.push(
      prepareSpokenLine(
        el.discoveredBy === "known since antiquity"
          ? `${el.name} has been known since antiquity.`
          : `Discovered by ${el.discoveredBy}${when}.`
      )
    );
  }
  if (el.namedAfter) {
    lines.push(prepareSpokenLine(`Named after ${el.namedAfter}.`));
  }
  for (const fact of el.facts || []) {
    lines.push(prepareSpokenLine(fact));
  }
  return lines;
}

const FOCUS_KEY = "trivia-helper-pt-listen-focus";

function getSavedListenFocus() {
  try {
    const v = localStorage.getItem(FOCUS_KEY);
    if (v === "panel" || v === "table") return v;
  } catch {
    /* ignore */
  }
  return "table";
}

function saveListenFocus(focus) {
  try {
    localStorage.setItem(FOCUS_KEY, focus === "panel" ? "panel" : "table");
  } catch {
    /* ignore */
  }
}

function applyListenFocusClass() {
  pt.root?.querySelector(".pt-detail-card")?.classList.toggle(
    "is-listen-focus",
    Boolean(pt.playing && getSavedListenFocus() === "panel")
  );
}

function scrollTableCellIntoView(z) {
  const cell = pt.root?.querySelector(`.pt-cell[data-z="${z}"]`);
  const stage = pt.root?.querySelector(".pt-stage");
  if (!cell || !stage) return;
  const cellRect = cell.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const pad = 10;
  let dx = 0;
  if (cellRect.left < stageRect.left + pad) {
    dx = cellRect.left - stageRect.left - pad;
  } else if (cellRect.right > stageRect.right - pad) {
    dx = cellRect.right - stageRect.right + pad;
  }
  if (!dx) return;
  const pageX = window.scrollX;
  const pageY = window.scrollY;
  stage.scrollLeft += dx;
  window.scrollTo(pageX, pageY);
}

function stepElement(delta) {
  const z = pt.selectedZ + delta;
  if (!byZ(z)) return false;
  if (pt.playing) stopTour();
  const pageX = window.scrollX;
  const pageY = window.scrollY;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest("#pt-detail")) {
    active.blur();
  }
  selectElement(z, { scroll: false, slide: delta });
  const pinPage = () => window.scrollTo(pageX, pageY);
  pinPage();
  scrollTableCellIntoView(z);
  pinPage();
  requestAnimationFrame(() => {
    pinPage();
    requestAnimationFrame(pinPage);
  });
  return true;
}

function scrollListenFocus(z) {
  if (!pt.root) return;
  applyListenFocusClass();
  if (pt.playing && getSavedListenFocus() === "panel") {
    pt.root.querySelector("#pt-detail")?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth",
    });
    return;
  }
  const cell = pt.root.querySelector(`.pt-cell[data-z="${z}"]`);
  cell?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
}

function highlight(z, { scroll = true } = {}) {
  if (!pt.root) return;
  pt.root.querySelectorAll(".pt-cell.is-active, .pt-cell.is-tour").forEach((n) => {
    n.classList.remove("is-active", "is-tour");
  });
  const cell = pt.root.querySelector(`.pt-cell[data-z="${z}"]`);
  if (cell) {
    cell.classList.add(pt.playing ? "is-tour" : "is-active");
  }
  applyListenFocusClass();
  if (scroll) scrollListenFocus(z);
}

function isAllSelected(cats = pt.focusCategories) {
  return !cats?.length;
}

function elementsForScope(cats = pt.focusCategories) {
  const all = pt.data?.elements || [];
  if (isAllSelected(cats)) return all;
  const set = new Set(cats);
  return all.filter((e) => set.has(e.category));
}

function scopeLabel(cats = pt.focusCategories) {
  if (isAllSelected(cats)) return "All elements";
  const labels = cats.map((c) => labelFor(c));
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} + ${labels[1]}`;
  return `${labels.length} families`;
}

function scopeId(cats = pt.focusCategories) {
  return isAllSelected(cats) ? "all" : [...cats];
}

function toggleFocusCategory(cat) {
  if (cat === "all") {
    pt.focusCategories = [];
    return;
  }
  const cur = [...(pt.focusCategories || [])];
  if (!cur.length) {
    pt.focusCategories = [cat];
    return;
  }
  const idx = cur.indexOf(cat);
  if (idx >= 0) {
    cur.splice(idx, 1);
    pt.focusCategories = cur;
    return;
  }
  cur.push(cat);
  const next = CATEGORY_ORDER.filter((c) => cur.includes(c));
  pt.focusCategories =
    next.length >= CATEGORY_ORDER.length ? [] : next;
}

function applyCategoryFilter() {
  if (!pt.root) return;
  const cats = pt.focusCategories || [];
  const allOn = isAllSelected(cats);
  const set = new Set(cats);

  pt.root.querySelectorAll(".pt-cell[data-z]").forEach((cell) => {
    const z = Number(cell.dataset.z);
    const el = byZ(z);
    const on = allOn || set.has(el?.category);
    cell.classList.toggle("is-dim", !on);
  });

  pt.root.querySelectorAll(".pt-legend-btn").forEach((btn) => {
    const cat = btn.dataset.cat;
    const on = cat === "all" ? allOn : set.has(cat);
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", String(on));
  });

  const quizCopy = pt.root.querySelector(".pt-quiz-panel .speech-lede");
  if (quizCopy) {
    const n = elementsForScope().length;
    const label = scopeLabel();
    quizCopy.innerHTML = `Quiz the current filter: <strong>${escapeHtml(
      label
    )}</strong> (${n} elements). Tap <strong>All</strong>, or one or more families above.
          <strong>Easy</strong> shows a full clue sheet. <strong>Hard</strong> mixes symbols, numbers, families, and facts.`;
  }
  const disabled = elementsForScope().length < 1;
  const scopeShort = scopeLabel();
  const easyBtn = pt.root.querySelector("#pt-quiz-easy");
  const hardBtn = pt.root.querySelector("#pt-quiz-hard");
  if (easyBtn) {
    easyBtn.disabled = disabled;
    easyBtn.textContent = `Easy · ${scopeShort}`;
  }
  if (hardBtn) {
    hardBtn.disabled = disabled;
    hardBtn.textContent = `Hard · ${scopeShort}`;
  }
}

function selectElement(z, { speakOne = false, scroll = true, slide = 0 } = {}) {
  const el = byZ(z);
  if (!el) return;
  pt.selectedZ = z;
  highlight(z, { scroll });
  renderDetail(slide);
  bindDetailSpeech();
  if (speakOne && pt.canSpeak && !pt.playing) {
    void speakElement(el);
  }
}

const detailSwipe = {
  id: null,
  using: null,
  startX: 0,
  startY: 0,
  dx: 0,
  axis: null,
  lockY: 0,
  unbind: null,
};

const SWIPE_AXIS_PX = 16;
const SWIPE_H_RATIO = 1.5;

function swipeAxis(dx, dy) {
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx < SWIPE_AXIS_PX && ady < SWIPE_AXIS_PX) return null;
  if (ady >= adx || adx < ady * SWIPE_H_RATIO) return "v";
  return "h";
}

function unbindDetailSwipe() {
  detailSwipe.unbind?.();
  detailSwipe.unbind = null;
  detailSwipe.id = null;
  detailSwipe.using = null;
  detailSwipe.axis = null;
}

function bindDetailSwipe() {
  unbindDetailSwipe();
  const panel = pt.root?.querySelector("#pt-detail");
  if (!panel) return;

  const cardEl = () => panel.querySelector(".pt-detail-card");
  let hMoveGuard = false;

  const resetCard = () => {
    const el = cardEl();
    if (!el) return;
    el.style.transform = "";
    el.style.opacity = "";
  };

  const setHMoveGuard = (on) => {
    if (on === hMoveGuard) return;
    hMoveGuard = on;
    if (on) {
      window.addEventListener("touchmove", onTouchMove, {
        passive: false,
        capture: true,
      });
      return;
    }
    window.removeEventListener("touchmove", onTouchMove, true);
  };

  const begin = (x, y, id, using) => {
    if (detailSwipe.id != null) return;
    detailSwipe.id = id;
    detailSwipe.using = using;
    detailSwipe.startX = x;
    detailSwipe.startY = y;
    detailSwipe.dx = 0;
    detailSwipe.axis = null;
    detailSwipe.lockY = window.scrollY;
  };

  const lockHorizontal = () => {
    if (detailSwipe.axis === "h") return;
    detailSwipe.axis = "h";
    panel.classList.add("is-swiping");
    detailSwipe.lockY = window.scrollY;
    setHMoveGuard(true);
  };

  const move = (x, y, e) => {
    if (detailSwipe.id == null) return;
    const dx = x - detailSwipe.startX;
    const dy = y - detailSwipe.startY;
    detailSwipe.dx = dx;
    if (!detailSwipe.axis) {
      const next = swipeAxis(dx, dy);
      if (!next) return;
      if (next === "v") {
        detailSwipe.axis = "v";
        return;
      }
      lockHorizontal();
    }
    if (detailSwipe.axis !== "h") return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    window.scrollTo(window.scrollX, detailSwipe.lockY);
    const el = cardEl();
    if (!el) return;
    const nextZ = dx < 0 ? pt.selectedZ + 1 : pt.selectedZ - 1;
    const xOff = byZ(nextZ) ? dx : dx * 0.22;
    el.style.transform = `translateX(${xOff}px)`;
    el.style.opacity = String(1 - Math.min(0.35, Math.abs(xOff) / 420));
    panel.querySelector("#pt-prev")?.classList.toggle("is-swipe-hint", dx < 0);
    panel.querySelector("#pt-next")?.classList.toggle("is-swipe-hint", dx > 0);
  };

  const end = () => {
    if (detailSwipe.id == null) return;
    const dx = detailSwipe.dx;
    const axis = detailSwipe.axis;
    detailSwipe.id = null;
    detailSwipe.using = null;
    detailSwipe.axis = null;
    detailSwipe.dx = 0;
    setHMoveGuard(false);
    panel.classList.remove("is-swiping");
    panel.querySelector("#pt-prev")?.classList.remove("is-swipe-hint");
    panel.querySelector("#pt-next")?.classList.remove("is-swipe-hint");
    resetCard();
    if (axis !== "h" || Math.abs(dx) < 28) return;
    stepElement(dx < 0 ? 1 : -1);
  };

  const onTouchStart = (e) => {
    if (e.target.closest("button")) return;
    if (!e.target.closest(".pt-detail-card")) return;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    begin(t.clientX, t.clientY, t.identifier, "touch");
  };

  const onTouchMove = (e) => {
    if (detailSwipe.using !== "touch") return;
    const t =
      [...e.touches].find((p) => p.identifier === detailSwipe.id) || e.touches[0];
    if (!t) return;
    move(t.clientX, t.clientY, e);
  };

  const onTouchEnd = (e) => {
    if (detailSwipe.using !== "touch") return;
    if ([...e.touches].some((p) => p.identifier === detailSwipe.id)) return;
    end();
  };

  const coarsePointer = () => window.matchMedia("(pointer: coarse)").matches;

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest("button")) return;
    if (!e.target.closest(".pt-detail-card")) return;
    if (detailSwipe.id != null) return;
    // Fingers use touch events so a non-passive window touchmove is not
    // installed until the axis actually locks horizontal.
    if (e.pointerType === "touch") return;
    if (e.pointerType === "mouse" && !coarsePointer()) return;
    begin(e.clientX, e.clientY, e.pointerId, "pointer");
  };

  const onPointerMove = (e) => {
    if (detailSwipe.using !== "pointer") return;
    if (e.pointerId !== detailSwipe.id) return;
    move(e.clientX, e.clientY, e);
  };

  const onPointerUp = (e) => {
    if (detailSwipe.using !== "pointer") return;
    if (e.pointerId !== detailSwipe.id) return;
    end();
  };

  panel.addEventListener("touchstart", onTouchStart, { passive: true });
  panel.addEventListener("touchmove", onTouchMove, { passive: false, capture: true });
  panel.addEventListener("touchend", onTouchEnd);
  panel.addEventListener("touchcancel", onTouchEnd);
  window.addEventListener("touchend", onTouchEnd, { capture: true });
  window.addEventListener("touchcancel", onTouchEnd, { capture: true });
  panel.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  detailSwipe.unbind = () => {
    setHMoveGuard(false);
    panel.removeEventListener("touchstart", onTouchStart);
    panel.removeEventListener("touchmove", onTouchMove, true);
    panel.removeEventListener("touchend", onTouchEnd);
    panel.removeEventListener("touchcancel", onTouchEnd);
    window.removeEventListener("touchend", onTouchEnd, true);
    window.removeEventListener("touchcancel", onTouchEnd, true);
    panel.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
  };
}

async function speakElement(el) {
  stopTour();
  pt.playing = true;
  pt.root?.querySelector(".pt-shell")?.classList.add("is-speaking");
  highlight(el.Z);
  setStatus(`Reading ${el.name}…`);
  try {
    await speakLines(spokenScript(el), {
      voiceUri: getSavedVoiceUri(),
      rate: getSavedRate(),
      hideCaption: true,
      onStatus: setStatus,
      onEnd: () => {
        pt.playing = false;
        pt.root?.querySelector(".pt-shell")?.classList.remove("is-speaking");
        highlight(pt.selectedZ, { scroll: false });
        setStatus(voiceQualityTip(pt.voices));
      },
    });
  } catch (err) {
    pt.playing = false;
    setStatus(err.message);
  }
}

async function speakTour() {
  const list = elementsForScope();
  if (!list.length) {
    setStatus("No elements in that selection.");
    return;
  }
  stopSpeech();
  const session = (pt.tourSession += 1);
  pt.playing = true;
  pt.tourIds = list.map((e) => e.Z);
  pt.root?.querySelector(".pt-shell")?.classList.add("is-speaking");
  const listen = pt.root?.querySelector("#pt-listen");
  const prev = pt.root?.querySelector("#pt-prev-unit");
  const pause = pt.root?.querySelector("#pt-pause");
  const skip = pt.root?.querySelector("#pt-skip");
  if (listen) listen.disabled = true;
  if (prev) prev.disabled = false;
  if (pause) {
    pause.disabled = false;
    pause.innerHTML = MEDIA_ICONS.pause;
    pause.setAttribute("aria-label", "Pause");
    pause.title = "Pause";
    pause.classList.remove("is-paused");
  }
  if (skip) skip.disabled = false;

  const repeatBy = pt.root?.querySelector("#pt-repeat-by")?.value || "family";
  const unitLoops = Math.max(
    1,
    Math.min(
      20,
      Number(pt.root?.querySelector("#pt-unit-loop-select")?.value || getSavedUnitLoops()) || 1
    )
  );
  const playlistLoops = Math.max(
    1,
    Math.min(
      20,
      Number(pt.root?.querySelector("#pt-playlist-loop-select")?.value || getSavedPlaylistLoops()) || 1
    )
  );
  const itemDelaySec = Number(
    pt.root?.querySelector("#pt-item-delay-select")?.value ?? getSavedItemDelay()
  );

  // Build playlist units either by family (in CATEGORY_ORDER) or per individual element.
  let units = [];
  if (repeatBy === "element") {
    units = list.map((el) => ({
      label: `${el.name} (#${el.Z})`,
      lines: [spokenScript(el).join(" ")],
      meta: { elements: [el] },
    }));
  } else {
    const byCat = new Map();
    for (const el of list) {
      const cat = el.category || "other";
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat).push(el);
    }
    const orderedCats = [
      ...CATEGORY_ORDER.filter((c) => byCat.has(c)),
      ...[...byCat.keys()].filter((c) => !CATEGORY_ORDER.includes(c)),
    ];
    units = orderedCats.map((cat) => {
      const els = byCat.get(cat);
      return {
        label: labelFor(cat),
        lines: els.map((el) => spokenScript(el).join(" ")),
        meta: { elements: els },
      };
    });
  }

  setStatus(`Touring ${scopeLabel()} (${list.length})…`);

  const finishTourUI = (msg = "") => {
    if (session !== pt.tourSession) return;
    pt.playing = false;
    pt.tourIds = [];
    pt.root?.querySelector(".pt-shell")?.classList.remove("is-speaking");
    if (listen) listen.disabled = false;
    if (prev) prev.disabled = true;
    if (pause) {
      pause.disabled = true;
      pause.innerHTML = MEDIA_ICONS.pause;
      pause.setAttribute("aria-label", "Pause");
      pause.title = "Pause";
      pause.classList.remove("is-paused");
    }
    if (skip) skip.disabled = true;
    highlight(pt.selectedZ, { scroll: false });
    setStatus(msg || voiceQualityTip(pt.voices));
  };

  try {
    await speakPlaylist(units, {
      voiceUri: getSavedVoiceUri(),
      rate: getSavedRate(),
      unitLoops,
      playlistLoops,
      itemDelaySec,
      hideCaption: true,
      unitPadMs: repeatBy === "element" ? 1400 : 2500,
      onStartLine: ({ unit, lineIndex }) => {
        if (!pt.playing || session !== pt.tourSession) return;
        const el = unit.meta?.elements?.[lineIndex];
        if (!el) return;
        pt.selectedZ = el.Z;
        highlight(el.Z);
        renderDetail();
        bindDetailSpeech();
        if (getSavedListenFocus() === "panel") scrollListenFocus(el.Z);
      },
      onStatus: setStatus,
      onEnd: () => finishTourUI(),
    });
  } catch (err) {
    finishTourUI(err.message);
  }

  if (session === pt.tourSession && pt.playing) {
    finishTourUI();
  }
}

function cellHtml(el) {
  return `
    <button type="button" class="pt-cell pt-cat-${escapeHtml(el.category)}"
      data-z="${el.Z}" aria-label="${escapeHtml(el.name)}, atomic number ${el.Z}">
      <span class="pt-z">${el.Z}</span>
      <span class="pt-symbol">${escapeHtml(el.symbol)}</span>
      <span class="pt-name">${escapeHtml(el.name)}</span>
    </button>`;
}

function placeholderHtml(label) {
  return `<div class="pt-cell pt-placeholder" aria-hidden="true"><span class="pt-name">${escapeHtml(label)}</span></div>`;
}

function buildMainGrid() {
  const byKey = new Map();
  for (const el of pt.data.elements) {
    if (el.category === "lanthanide" || el.category === "actinide") continue;
    if (el.group >= 1 && el.group <= 18) {
      byKey.set(`${el.period}-${el.group}`, el);
    }
  }
  // La / Ac sit in group 3 of periods 6 / 7 in many layouts
  const la = byZ(57);
  const ac = byZ(89);
  if (la) byKey.set("6-3", la);
  if (ac) byKey.set("7-3", ac);

  const cells = [];
  for (let period = 1; period <= 7; period += 1) {
    for (let group = 1; group <= 18; group += 1) {
      const el = byKey.get(`${period}-${group}`);
      if (el) {
        cells.push(cellHtml(el));
      } else if (
        (period === 6 && group === 3) ||
        (period === 7 && group === 3)
      ) {
        cells.push(
          placeholderHtml(period === 6 ? "57–71" : "89–103")
        );
      } else {
        cells.push(`<div class="pt-cell pt-empty" aria-hidden="true"></div>`);
      }
    }
  }
  return cells.join("");
}

function buildFBlock(kind) {
  const list = pt.data.elements.filter((e) => e.category === kind);
  return list.map(cellHtml).join("");
}

function renderDetail(slide = 0) {
  const panel = pt.root?.querySelector("#pt-detail");
  if (!panel) return;
  const el = byZ(pt.selectedZ);
  if (!el) {
    panel.innerHTML = `<p class="lede">Select an element.</p>`;
    return;
  }
  const year =
    el.discoveredYear != null ? String(el.discoveredYear) : "ancient times";
  const slideClass =
    slide > 0 ? " is-slide-next" : slide < 0 ? " is-slide-prev" : "";
  const canPrev = Boolean(byZ(el.Z - 1));
  const canNext = Boolean(byZ(el.Z + 1));
  panel.innerHTML = `
    <div class="pt-detail-swipe-row">
      <button type="button" class="pt-detail-step" id="pt-prev" aria-label="Previous element"${
        canPrev ? "" : " disabled"
      }>‹</button>
      <p class="pt-detail-swipe-label">swipe card</p>
      <button type="button" class="pt-detail-step" id="pt-next" aria-label="Next element"${
        canNext ? "" : " disabled"
      }>›</button>
    </div>
    <div class="pt-detail-card pt-cat-${escapeHtml(el.category)}${slideClass}">
      <div class="pt-detail-head">
        <div class="pt-detail-symbol" aria-hidden="true">${escapeHtml(el.symbol)}</div>
        <div class="pt-detail-titles">
          <p class="pt-detail-kicker">Period ${el.period}${
            el.group ? ` · Group ${el.group}` : ""
          }</p>
          <h3>${escapeHtml(el.name)}</h3>
          <p class="pt-detail-meta">Atomic number <strong>${el.Z}</strong>
            · Mass <strong>${escapeHtml(el.atomicMass)}</strong></p>
        </div>
      </div>
      <dl class="pt-dl">
        <div><dt>Family</dt><dd>${escapeHtml(labelFor(el.category))}</dd></div>
        <div><dt>Discovered</dt><dd>${escapeHtml(el.discoveredBy || "—")}${
          el.discoveredYear ? ` (${year})` : ""
        }</dd></div>
        <div><dt>Named after</dt><dd>${escapeHtml(el.namedAfter || "—")}</dd></div>
      </dl>
      <h4 class="pt-facts-title">Significant facts</h4>
      <ul class="pt-facts">
        ${(el.facts || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
      </ul>
      ${
        pt.canSpeak
          ? `<div class="pt-detail-actions">
              <button type="button" class="speech-btn speech-btn-primary" id="pt-read-one">Read this element</button>
            </div>`
          : ""
      }
    </div>`;
  applyListenFocusClass();
}

function bindDetailSpeech() {
  pt.root?.querySelector("#pt-read-one")?.addEventListener("click", () => {
    unlockAudioForTap();
    const el = byZ(pt.selectedZ);
    if (el) void speakElement(el);
  });
  pt.root?.querySelector("#pt-prev")?.addEventListener("click", () => {
    stepElement(-1);
  });
  pt.root?.querySelector("#pt-next")?.addEventListener("click", () => {
    stepElement(1);
  });
}

function speechPanelHtml() {
  if (!pt.canSpeak) {
    return `
      <section class="speech-panel pt-speech" aria-label="Read aloud">
        <p class="speech-status">Read-aloud needs a browser with speech synthesis and sound allowed.</p>
      </section>`;
  }
  const savedRate = getSavedRate();
  const savedUri = getSavedVoiceUri();
  const savedUnitLoops = getSavedUnitLoops();
  const savedPlaylistLoops = getSavedPlaylistLoops();
  const savedItemDelay = getSavedItemDelay();
  const savedFocus = getSavedListenFocus();
  const ptSummary = `${shortVoiceName(savedUri, pt.voices)} · ${savedUnitLoops}× each · ${savedPlaylistLoops}× tour`;
  return `
    <section class="speech-panel pt-speech" aria-label="Read aloud">
      <input type="checkbox" class="speech-fold" id="speech-fold-pt" aria-label="Show read-aloud options" />
      <div class="speech-panel-head">
        <label class="speech-fold-label" for="speech-fold-pt">
          <span class="speech-fold-title">Read aloud</span>
          <span class="speech-fold-summary" id="pt-fold-summary">${escapeHtml(ptSummary)}</span>
        </label>
        <div class="speech-copy">
          <p class="speech-kicker speech-kicker-wide">Read aloud</p>
          <p class="speech-lede speech-lede-wide">Hear each element’s number, name, discovery, and facts — tours follow the family filter below. Repeat each family or element X times and the full tour Y times.</p>
        </div>
        <div class="speech-actions" role="group" aria-label="Playback">
          <button type="button" class="speech-btn speech-btn-primary" id="pt-listen">Listen</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pt-prev-unit" aria-label="Previous" title="Previous" disabled>${MEDIA_ICONS.prev}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pt-pause" aria-label="Pause" title="Pause" disabled>${MEDIA_ICONS.pause}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pt-skip" aria-label="Next" title="Next" disabled>${MEDIA_ICONS.next}</button>
          <button type="button" class="speech-btn speech-btn-quiet speech-btn-icon" id="pt-stop" aria-label="Stop" title="Stop">${MEDIA_ICONS.stop}</button>
        </div>
      </div>
      <div class="speech-panel-body">
        <p class="speech-lede speech-lede-mobile">Hear each element’s number, name, discovery, and facts — repeat each family or element X times and the full tour Y times.</p>
        <div class="speech-settings">
        <label class="voice-field">
          <span>Repeat by</span>
          <select id="pt-repeat-by">
            <option value="family">Each family</option>
            <option value="element">Each element</option>
          </select>
        </label>
        <label class="voice-field">
          <span id="pt-unit-loop-label">Each family</span>
          <select id="pt-unit-loop-select">${loopOptionsHtml(savedUnitLoops)}</select>
        </label>
        <label class="voice-field">
          <span>Full tour</span>
          <select id="pt-playlist-loop-select">${loopOptionsHtml(savedPlaylistLoops)}</select>
        </label>
        <label class="voice-field">
          <span>Voice</span>
          <select id="pt-voice-select" ${pt.canSpeak ? "" : "disabled"}>
            ${
              pt.canSpeak
                ? voiceSelectOptionsHtml(pt.voices, savedUri)
                : `<option>No voices found</option>`
            }
          </select>
        </label>
        <label class="voice-field">
          <span>Speed</span>
          <select id="pt-rate-select">
            <option value="0.8" ${savedRate === 0.8 ? "selected" : ""}>Slower</option>
            <option value="0.9" ${savedRate === 0.9 ? "selected" : ""}>Natural</option>
            <option value="1" ${savedRate === 1 ? "selected" : ""}>Faster</option>
          </select>
        </label>
        <label class="voice-field">
          <span>Between items</span>
          <select id="pt-item-delay-select">${itemDelayOptionsHtml(savedItemDelay)}</select>
        </label>
        <label class="voice-field">
          <span>Focus</span>
          <select id="pt-focus-select">
            <option value="table" ${savedFocus === "table" ? "selected" : ""}>Periodic table</option>
            <option value="panel" ${savedFocus === "panel" ? "selected" : ""}>Information panel</option>
          </select>
        </label>
      </div>
      <p class="speech-status" id="pt-speech-status">${escapeHtml(
        voiceQualityTip(pt.voices)
      )}</p>
      </div>
    </section>`;
}

function quizPanelHtml() {
  const n = elementsForScope().length;
  const label = scopeLabel();
  return `
    <section class="pt-quiz-panel" aria-label="Quiz">
      <div class="pt-quiz-copy">
        <p class="speech-kicker">Quiz</p>
        <p class="speech-lede">Quiz the current filter: <strong>${escapeHtml(
          label
        )}</strong> (${n} elements). Tap <strong>All</strong>, or one or more families above.
          <strong>Easy</strong> shows a full clue sheet. <strong>Hard</strong> mixes symbols, numbers, families, and facts.</p>
      </div>
      <div class="pt-quiz-actions">
        <button type="button" class="speech-btn quiz-cta" id="pt-quiz-easy"
          ${n < 1 ? "disabled" : ""}>Easy · ${escapeHtml(label)}</button>
        <button type="button" class="speech-btn" id="pt-quiz-hard"
          ${n < 1 ? "disabled" : ""}>Hard · ${escapeHtml(label)}</button>
      </div>
    </section>`;
}

function legendHtml() {
  const cats = pt.focusCategories || [];
  const allOn = isAllSelected(cats);
  return `
    <div class="pt-legend-wrap">
      <p class="pt-legend-hint">Filter: tap families to combine (or All for the whole table).</p>
      <div class="pt-legend" role="group" aria-label="Element categories">
        <button type="button" class="pt-legend-btn ${allOn ? "is-on" : ""}" data-cat="all"
          aria-pressed="${allOn}">All</button>
        ${CATEGORY_ORDER.map((c) => {
          const on = cats.includes(c);
          return `<button type="button" class="pt-legend-btn pt-cat-${escapeHtml(
            c
          )} ${on ? "is-on" : ""}" data-cat="${escapeHtml(c)}"
            aria-pressed="${on}">${escapeHtml(labelFor(c))}</button>`;
        }).join("")}
      </div>
    </div>`;
}

function render() {
  if (!pt.root || !pt.data) return;
  pt.root.innerHTML = `
    <div class="pt-shell">
      ${crumbsHtml(
        [{ label: "Periodic Table", href: href(["periodic-table"]) }],
        escapeHtml
      )}
      <div class="pt-head">
        <div>
          <h2 class="section-title">Periodic Table</h2>
          <p class="lede">Click an element for discovery, naming, and trivia facts.
            Filter one or more families, then listen or quiz on that selection.</p>
        </div>
      </div>
      ${speechPanelHtml()}
      ${legendHtml()}
      ${quizPanelHtml()}
      <div class="pt-stage">
        <p class="pt-swipe-hint">Swipe sideways to see the full table — cells stay large enough to tap.</p>
        <div class="pt-grid" role="grid" aria-label="Periodic table">${buildMainGrid()}</div>
        <p class="pt-series-label">Lanthanides</p>
        <div class="pt-fblock" aria-label="Lanthanides">${buildFBlock("lanthanide")}</div>
        <p class="pt-series-label">Actinides</p>
        <div class="pt-fblock" aria-label="Actinides">${buildFBlock("actinide")}</div>
      </div>
      <div id="pt-detail" class="pt-detail"></div>
    </div>`;

  renderDetail();
  applyCategoryFilter();
  highlight(pt.selectedZ);
  bind();
}

function bind() {
  pt.root.querySelectorAll(".pt-cell[data-z]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (pt.playing) stopTour();
      selectElement(Number(btn.dataset.z));
    });
  });

  pt.root.querySelectorAll(".pt-legend-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleFocusCategory(btn.dataset.cat || "all");
      applyCategoryFilter();
    });
  });

  const updatePtSummary = () => {
    const el = pt.root?.querySelector("#pt-fold-summary");
    if (!el) return;
    const v = pt.root?.querySelector("#pt-voice-select")?.value || getSavedVoiceUri();
    const u = Number(pt.root?.querySelector("#pt-unit-loop-select")?.value || getSavedUnitLoops()) || 1;
    const p = Number(pt.root?.querySelector("#pt-playlist-loop-select")?.value || getSavedPlaylistLoops()) || 1;
    el.textContent = `${shortVoiceName(v, pt.voices)} · ${u}× each · ${p}× tour`;
  };

  pt.root.querySelector("#pt-repeat-by")?.addEventListener("change", (e) => {
    const lbl = pt.root?.querySelector("#pt-unit-loop-label");
    if (lbl) lbl.textContent = e.target.value === "element" ? "Each element" : "Each family";
    updatePtSummary();
  });
  pt.root.querySelector("#pt-voice-select")?.addEventListener("change", (e) => {
    saveVoiceUri(e.target.value);
    setStatus(voiceQualityTip(pt.voices));
    updatePtSummary();
  });
  pt.root.querySelector("#pt-rate-select")?.addEventListener("change", (e) => {
    saveRate(Number(e.target.value));
  });
  pt.root.querySelector("#pt-unit-loop-select")?.addEventListener("change", (e) => {
    saveUnitLoops(Number(e.target.value));
    updatePtSummary();
  });
  pt.root.querySelector("#pt-playlist-loop-select")?.addEventListener("change", (e) => {
    savePlaylistLoops(Number(e.target.value));
    updatePtSummary();
  });
  pt.root.querySelector("#pt-prev-unit")?.addEventListener("click", () => {
    prevSpeechItem();
  });
  pt.root.querySelector("#pt-pause")?.addEventListener("click", () => {
    toggleSpeechPause();
  });
  if (pt.unsubPlayback) pt.unsubPlayback();
  pt.unsubPlayback = subscribeSpeechPlayback((st) => {
    const btn = pt.root?.querySelector("#pt-pause");
    if (!btn) return;
    const on = pt.playing && Boolean(st.active);
    const paused = on && Boolean(st.paused);
    btn.disabled = !on;
    btn.innerHTML = paused ? MEDIA_ICONS.play : MEDIA_ICONS.pause;
    btn.setAttribute("aria-label", paused ? "Resume" : "Pause");
    btn.title = paused ? "Resume" : "Pause";
    btn.classList.toggle("is-paused", paused);
  });
  pt.root.querySelector("#pt-skip")?.addEventListener("click", () => {
    nextSpeechItem();
  });
  pt.root.querySelector("#pt-item-delay-select")?.addEventListener("change", (e) => {
    saveItemDelay(Number(e.target.value));
  });
  pt.root.querySelector("#pt-focus-select")?.addEventListener("change", (e) => {
    saveListenFocus(e.target.value);
    if (pt.playing) scrollListenFocus(pt.selectedZ);
  });

  pt.root.querySelector("#pt-listen")?.addEventListener("click", () => {
    unlockAudioForTap();
    void speakTour();
  });

  pt.root.querySelector("#pt-stop")?.addEventListener("click", () => {
    stopTour();
    setStatus("Stopped.");
  });

  const startQuiz = (difficulty) => {
    stopTour();
    applyCategoryFilter();
    const cats = [...(pt.focusCategories || [])];
    const focus = elementsForScope(cats);
    const all = pt.data?.elements || [];
    pt.onStartQuiz?.({
      focus,
      all,
      categoryLabels: pt.data?.categoryLabels || {},
      scopeLabel: scopeLabel(cats),
      scopeId: scopeId(cats),
      difficulty,
    });
  };

  pt.root.querySelector("#pt-quiz-easy")?.addEventListener("click", () => {
    startQuiz("easy");
  });
  pt.root.querySelector("#pt-quiz-hard")?.addEventListener("click", () => {
    startQuiz("hard");
  });

  bindDetailSpeech();
  bindDetailSwipe();
}

export async function renderPeriodicTable({ els, onStartQuiz = null }) {
  pt.root = els.periodicTable;
  pt.onStartQuiz = onStartQuiz;
  pt.canSpeak = speechSupported();
  if (pt.canSpeak) {
    try {
      pt.voices = await listEnglishVoices();
    } catch {
      pt.voices = [];
    }
  }
  try {
    const res = await fetch(DATA_PATH);
    if (!res.ok) throw new Error(`Failed to load ${DATA_PATH}`);
    pt.data = await res.json();
    if (!pt.selectedZ) pt.selectedZ = 1;
    render();
  } catch (err) {
    pt.root.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }
}

export function cleanupPeriodicTable() {
  unbindDetailSwipe();
  pt.unsubPlayback?.();
  pt.unsubPlayback = null;
  stopTour();
}
