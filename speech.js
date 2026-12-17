/** Browser text-to-speech helpers for conversational study readouts. */

import {
  NATURAL_VOICE_URI,
  pauseNaturalAudio,
  resumeNaturalAudio,
  stopNaturalAudio,
  unlockNaturalAudio,
  speakNaturalText,
  playRecordedClip,
} from "./natural-tts.js";
import {
  KOKORO_VOICES,
  KOKORO_VOICE_URI,
  KOKORO_VOICE_LABEL,
  isKokoroVoiceUri,
  kokoroVoiceByUri,
  kokoroClipBlob,
  kokoroHasAllClips,
  kokoroHasAllClipsNow,
  loadKokoroManifest,
  prefetchKokoroClip,
} from "./kokoro-clips.js";

const VOICE_KEY = "trivia-helper-voice-uri";
const RATE_KEY = "trivia-helper-voice-rate";
const LOOP_KEY = "trivia-helper-fact-loops";
const UNIT_LOOP_KEY = "trivia-helper-unit-loops";
const PLAYLIST_LOOP_KEY = "trivia-helper-playlist-loops";
const ITEM_DELAY_KEY = "trivia-helper-item-delay-sec";
const DANIEL_DEFAULT_FLAG = "trivia-helper-default-daniel-v1";
// Set once we move a device off the auto-picked Daniel to a premium voice.
const PREMIUM_DEFAULT_FLAG = "trivia-helper-default-premium-v1";
export const ON_DEVICE_VOICE_URI = "on-device";
export { NATURAL_VOICE_URI, KOKORO_VOICES, KOKORO_VOICE_URI, isKokoroVoiceUri };
// Set once we make the recorded Heart voice this device's default.
const KOKORO_DEFAULT_FLAG = "trivia-helper-default-kokoro-v1";

/** Half-second steps from 0–5s; default pause between list items. */
export const ITEM_DELAY_STEPS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
export const DEFAULT_ITEM_DELAY_SEC = 1.5;

let voicesReady = null;
let cachedVoices = [];

function snapshotVoices() {
  const live = window.speechSynthesis?.getVoices?.() ?? [];
  if (live.length) cachedVoices = live;
  return live.length ? live : cachedVoices;
}

function loadVoices() {
  const grab = () => snapshotVoices();
  const existing = grab();
  if (existing.length) {
    voicesReady = Promise.resolve(existing);
    return voicesReady;
  }
  if (voicesReady) return voicesReady;
  voicesReady = new Promise((resolve) => {
    const onVoices = () => {
      const list = grab();
      if (!list.length) return;
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      resolve(list);
    };
    window.speechSynthesis?.addEventListener?.("voiceschanged", onVoices);
    setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", onVoices);
      resolve(grab());
    }, 1500);
  }).then((list) => {
    if (!list.length) voicesReady = null;
    return list;
  });
  return voicesReady;
}

function isEnglish(voice) {
  return /^en(-|_)/i.test(voice.lang) || /english/i.test(voice.name);
}

const NOVELTY_VOICE =
  /zarvox|trinoids|bad news|boing|bubbles|cellos|organ|whisper|princess|junior|albert|bruce|fred|ralph|kathy|victoria|superstar|jester|wobble|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i;

/** Downloaded high-quality voices (free, but each device installs them). */
function isPremiumVoice(voice) {
  const name = String(voice?.name || "");
  if (NOVELTY_VOICE.test(name)) return false;
  return /premium|enhanced|neural|\bnatural\b|siri/i.test(name);
}

/** Higher score = more natural-sounding for study narration. */
function scoreVoice(voice) {
  const name = voice.name || "";
  let score = 0;

  // Premium-quality voices beat everything when a device has them installed:
  // Apple Premium/Enhanced/Siri voices, Edge "Online (Natural)", neural packs.
  if (isPremiumVoice(voice)) score += 600;
  if (/premium/i.test(name)) score += 50;

  // Otherwise Daniel is the default.
  if (/\bdaniel\b/i.test(name)) score += 500;

  // Strong modern system voices on macOS / Windows / Chrome.
  if (/\b(ava|zoe|allison|nora|evan|nathan|susan|tom|aaron|nicky|samantha|karen|moira|tessa|fiona|martha|gordon)\b/i.test(name)) {
    score += 70;
  }
  if (/google us english|google uk english|microsoft aria|microsoft jenny|microsoft guy|microsoft davis/i.test(name)) {
    score += 80;
  }

  if (/en-US/i.test(voice.lang)) score += 15;
  else if (/en-GB|en-AU|en-IE|en-ZA/i.test(voice.lang)) score += 8;

  // Local voices usually sound better / more reliable than remote.
  if (voice.localService) score += 10;

  // Avoid novelty / classic robotic Mac voices.
  if (/zarvox|trinoids|bad news|boing|bubbles|cellos|organ|whisper|princess|junior|albert|bruce|fred|junior|ralph|kathy|victoria|pipe organ/i.test(name)) {
    score -= 200;
  }
  if (/compact/i.test(name)) score -= 40;

  return score;
}

function rankedEnglishNow() {
  return snapshotVoices()
    .filter(isEnglish)
    .map((v) => ({
      voice: v,
      uri: v.voiceURI,
      name: v.name,
      lang: v.lang,
      score: scoreVoice(v),
      local: Boolean(v.localService),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export async function listEnglishVoices() {
  for (const v of KOKORO_VOICES) void loadKokoroManifest(v.id);
  await loadVoices();
  return rankedEnglishNow();
}

export function getSavedVoiceUri() {
  try {
    return localStorage.getItem(VOICE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveVoiceUri(uri) {
  try {
    if (uri) localStorage.setItem(VOICE_KEY, uri);
    else localStorage.removeItem(VOICE_KEY);
  } catch {
    /* ignore */
  }
}

export function getSavedRate() {
  try {
    const n = Number(localStorage.getItem(RATE_KEY));
    if (Number.isFinite(n) && n >= 0.7 && n <= 1.15) return n;
  } catch {
    /* ignore */
  }
  return 0.9;
}

export function saveRate(rate) {
  try {
    localStorage.setItem(RATE_KEY, String(rate));
  } catch {
    /* ignore */
  }
}

export function getSavedLoops() {
  try {
    const n = Number(localStorage.getItem(LOOP_KEY));
    if (Number.isInteger(n) && n >= 1 && n <= 20) return n;
  } catch {
    /* ignore */
  }
  return 1;
}

export function saveLoops(loops) {
  try {
    localStorage.setItem(LOOP_KEY, String(loops));
  } catch {
    /* ignore */
  }
}

export function getSavedUnitLoops() {
  try {
    const n = Number(localStorage.getItem(UNIT_LOOP_KEY));
    if (Number.isInteger(n) && n >= 1 && n <= 20) return n;
  } catch {
    /* ignore */
  }
  return 1;
}

export function saveUnitLoops(loops) {
  try {
    localStorage.setItem(UNIT_LOOP_KEY, String(loops));
  } catch {
    /* ignore */
  }
}

export function getSavedPlaylistLoops() {
  try {
    const n = Number(localStorage.getItem(PLAYLIST_LOOP_KEY));
    if (Number.isInteger(n) && n >= 1 && n <= 20) return n;
  } catch {
    /* ignore */
  }
  return 1;
}

export function savePlaylistLoops(loops) {
  try {
    localStorage.setItem(PLAYLIST_LOOP_KEY, String(loops));
  } catch {
    /* ignore */
  }
}

export function loopOptionsHtml(selected = 1, max = 10) {
  return Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    return `<option value="${n}" ${selected === n ? "selected" : ""}>${n}×${
      n === 1 ? " (default)" : ""
    }</option>`;
  }).join("");
}

function snapItemDelaySec(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n)) return DEFAULT_ITEM_DELAY_SEC;
  const clamped = Math.max(0, Math.min(5, n));
  let best = ITEM_DELAY_STEPS[0];
  let bestDist = Math.abs(clamped - best);
  for (const step of ITEM_DELAY_STEPS) {
    const dist = Math.abs(clamped - step);
    if (dist < bestDist) {
      best = step;
      bestDist = dist;
    }
  }
  return best;
}

/** Pause in seconds before the next list item (0–5, default 1.5). */
export function getSavedItemDelay() {
  try {
    const raw = localStorage.getItem(ITEM_DELAY_KEY);
    if (raw == null || raw === "") return DEFAULT_ITEM_DELAY_SEC;
    return snapItemDelaySec(raw);
  } catch {
    /* ignore */
  }
  return DEFAULT_ITEM_DELAY_SEC;
}

export function saveItemDelay(sec) {
  try {
    localStorage.setItem(ITEM_DELAY_KEY, String(snapItemDelaySec(sec)));
  } catch {
    /* ignore */
  }
}

export function itemDelayOptionsHtml(selectedSec = getSavedItemDelay()) {
  const selected = snapItemDelaySec(selectedSec);
  return ITEM_DELAY_STEPS.map((sec) => {
    const label =
      sec === DEFAULT_ITEM_DELAY_SEC ? `${sec} s (default)` : `${sec} s`;
    return `<option value="${sec}" ${sec === selected ? "selected" : ""}>${label}</option>`;
  }).join("");
}

function findDaniel(ranked) {
  return ranked.find((v) => /\bdaniel\b/i.test(v.name)) || null;
}

/** Best installed premium voice, else Daniel, else the top-ranked voice. */
function bestDefaultVoice(ranked) {
  return ranked.find((v) => isPremiumVoice(v.voice)) || findDaniel(ranked) || ranked[0] || null;
}

function voiceLabel(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function matchRankedVoice(ranked, preferredUri) {
  if (!preferredUri || !ranked.length) return null;
  const exact = ranked.find((v) => v.uri === preferredUri);
  if (exact) return exact;
  if (/\bdaniel\b/i.test(preferredUri)) return findDaniel(ranked);
  const want = voiceLabel(preferredUri);
  return ranked.find((v) => voiceLabel(v.name) === want) || null;
}

function systemDefaultVoice() {
  const all = snapshotVoices().filter(isEnglish);
  // Keep On-device distinct from the app’s Daniel default.
  const pool = all.filter((v) => !/\bdaniel\b/i.test(v.name));
  const candidates = pool.length ? pool : all;
  if (!candidates.length) return null;
  const flagged = candidates.filter((v) => v.default);
  const navLang = String(navigator.language || "en-US").replace("_", "-").toLowerCase();
  const navBase = navLang.slice(0, 2);
  return (
    flagged.find((v) => String(v.lang || "").replace("_", "-").toLowerCase().startsWith(navLang)) ||
    flagged.find((v) => String(v.lang || "").toLowerCase().startsWith(navBase)) ||
    flagged[0] ||
    candidates.find((v) => v.localService) ||
    candidates[0]
  );
}

function listedVoiceOrDefault(ranked, preferredUri) {
  if (preferredUri === NATURAL_VOICE_URI) return null;
  if (isKokoroVoiceUri(preferredUri)) return bestDefaultVoice(ranked)?.voice || null;
  if (preferredUri === ON_DEVICE_VOICE_URI) return systemDefaultVoice();
  if (!ranked.length) return null;
  return (matchRankedVoice(ranked, preferredUri) || bestDefaultVoice(ranked)).voice;
}

function pickVoiceNow(preferredUri) {
  return listedVoiceOrDefault(rankedEnglishNow(), preferredUri);
}

async function resolveVoice(preferredUri) {
  return listedVoiceOrDefault(await listEnglishVoices(), preferredUri);
}

function pickListedFallbackVoice(failedVoice) {
  const ranked = rankedEnglishNow();
  const failedUri = failedVoice?.voiceURI;
  const usable = ranked.filter((v) => {
    if (v.uri === failedUri) return false;
    if (/premium|enhanced|neural|superstar|siri/i.test(v.name)) return false;
    return true;
  });
  return (usable.find((v) => v.local) || usable[0])?.voice || null;
}

/** Default system voice URI — a premium voice if installed, else Daniel. */
export async function getDefaultBrowserVoiceUri() {
  const ranked = await listEnglishVoices();
  const best = bestDefaultVoice(ranked);
  const daniel = findDaniel(ranked);
  try {
    if (!isIOSWebKit() && daniel && !localStorage.getItem(DANIEL_DEFAULT_FLAG)) {
      localStorage.setItem(VOICE_KEY, (best || daniel).uri);
      localStorage.setItem(DANIEL_DEFAULT_FLAG, "1");
    }
    // Once per device: if we auto-picked Daniel (or nothing) and a premium
    // voice is now installed, switch to it. A voice the user chose stays.
    if (best && isPremiumVoice(best.voice) && !localStorage.getItem(PREMIUM_DEFAULT_FLAG)) {
      const saved = localStorage.getItem(VOICE_KEY) || "";
      const autoDaniel = daniel && saved === daniel.uri && localStorage.getItem(DANIEL_DEFAULT_FLAG);
      if (!saved || autoDaniel) localStorage.setItem(VOICE_KEY, best.uri);
      localStorage.setItem(PREMIUM_DEFAULT_FLAG, "1");
    }
    // Once per device: make the recorded Heart voice the default unless the
    // user picked a voice themselves. Unrecorded sections use `best`.
    if (!localStorage.getItem(KOKORO_DEFAULT_FLAG)) {
      const saved = localStorage.getItem(VOICE_KEY) || "";
      const autoPicked =
        !saved ||
        (best && saved === best.uri) ||
        (daniel && saved === daniel.uri && localStorage.getItem(DANIEL_DEFAULT_FLAG));
      if (autoPicked) localStorage.setItem(VOICE_KEY, KOKORO_VOICE_URI);
      localStorage.setItem(KOKORO_DEFAULT_FLAG, "1");
    }
  } catch {
    /* ignore */
  }
  return KOKORO_VOICE_URI;
}

export function isUsableVoiceUri(ranked, uri) {
  if (!uri) return false;
  if (uri === ON_DEVICE_VOICE_URI || uri === NATURAL_VOICE_URI || isKokoroVoiceUri(uri))
    return true;
  return ranked.some((v) => v.uri === uri);
}

function escapeOption(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

/** Best voice first (default), then Natural, then the device’s system voice, then the rest. */
export function voiceSelectOptionsHtml(ranked, selectedUri) {
  const best = bestDefaultVoice(ranked);
  const others = ranked.filter((v) => v !== best);
  const choices = KOKORO_VOICES.map((v, idx) => ({
    uri: v.uri,
    label: idx === 0 ? `${v.label} (default)` : v.label,
  }));
  if (best) {
    choices.push({ uri: best.uri, label: best.name });
  }
  choices.push({
    uri: NATURAL_VOICE_URI,
    label: "Natural voice (requires brief load time on first use)",
  });
  choices.push({
    uri: ON_DEVICE_VOICE_URI,
    label: "On-device voice",
  });
  for (const v of others) {
    choices.push({ uri: v.uri, label: v.name });
  }
  if (!choices.length) return `<option>No voices found</option>`;
  return choices
    .map((c) => {
      const selected = c.uri === selectedUri ? " selected" : "";
      return `<option value="${escapeOption(c.uri)}"${selected}>${escapeOption(c.label)}</option>`;
    })
    .join("");
}

const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function twoDigitWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

/** Speak calendar years conversationally: 1789 → "seventeen eighty-nine". */
export function yearToWords(year) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1000 || y > 2999) return String(year);

  if (y % 1000 === 0) {
    return `${ONES[Math.floor(y / 1000)]} thousand`;
  }

  // 2001–2009: "two thousand one"
  if (y > 2000 && y < 2010) {
    return `two thousand ${ONES[y % 10]}`;
  }

  // 2010–2099: "twenty ten", "twenty twenty-five"
  if (y >= 2010 && y <= 2099) {
    return `twenty ${twoDigitWords(y % 100)}`;
  }

  // 1900, 1800, etc.: "nineteen hundred"
  if (y % 100 === 0) {
    return `${twoDigitWords(Math.floor(y / 100))} hundred`;
  }

  // 1905 → "nineteen oh five"; 1789 → "seventeen eighty-nine"
  const century = Math.floor(y / 100);
  const rest = y % 100;
  if (rest < 10) {
    return `${twoDigitWords(century)} oh ${ONES[rest]}`;
  }
  return `${twoDigitWords(century)} ${twoDigitWords(rest)}`;
}

function isLikelyYear(num, fullText, index, matched) {
  const n = Number(num);
  if (n < 1492 || n > 2099) return false;

  // Don't rewrite money, big counts, or already-marked tokens.
  const before = fullText.slice(Math.max(0, index - 12), index);
  const after = fullText.slice(index + matched.length, index + matched.length + 12);
  if (/\$\s*$/.test(before)) return false;
  if (/^\s*(million|billion|thousand|dollars|people|votes|electors|troops)/i.test(after)) {
    return false;
  }
  // Ordinals are ranks/dates-of-month style, not years: 16th, 22nd
  if (/^(st|nd|rd|th)\b/i.test(after)) return false;
  return true;
}

function replaceYearsForSpeech(text) {
  // Date ranges first: 1861-1865 / 1861–1865 / 1861 to 1865
  let out = text.replace(
    /\b(1[4-9]\d{2}|20[0-9]\d)\s*(?:–|-|to)\s*(1[4-9]\d{2}|20[0-9]\d|present)\b/gi,
    (_, a, b) => {
      const end = /present/i.test(b) ? "present" : yearToWords(b);
      return `${yearToWords(a)} to ${end}`;
    }
  );

  out = out.replace(/\b(1[4-9]\d{2}|20[0-9]\d)\b/g, (match, _y, offset, whole) => {
    if (!isLikelyYear(match, whole, offset, match)) return match;
    return yearToWords(match);
  });

  return out;
}

function smallNumberToWords(n) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 0 || num > 99) return String(n);
  return twoDigitWords(num);
}

const SIMPLE_ORDINALS = {
  1: "first",
  2: "second",
  3: "third",
  4: "fourth",
  5: "fifth",
  6: "sixth",
  7: "seventh",
  8: "eighth",
  9: "ninth",
  10: "tenth",
  11: "eleventh",
  12: "twelfth",
  13: "thirteenth",
  14: "fourteenth",
  15: "fifteenth",
  16: "sixteenth",
  17: "seventeenth",
  18: "eighteenth",
  19: "nineteenth",
  20: "twentieth",
  21: "twenty-first",
  22: "twenty-second",
  23: "twenty-third",
  24: "twenty-fourth",
  25: "twenty-fifth",
  26: "twenty-sixth",
  27: "twenty-seventh",
  28: "twenty-eighth",
  29: "twenty-ninth",
  30: "thirtieth",
  31: "thirty-first",
  32: "thirty-second",
  33: "thirty-third",
  34: "thirty-fourth",
  35: "thirty-fifth",
  36: "thirty-sixth",
  37: "thirty-seventh",
  38: "thirty-eighth",
  39: "thirty-ninth",
  40: "fortieth",
  41: "forty-first",
  42: "forty-second",
  43: "forty-third",
  44: "forty-fourth",
  45: "forty-fifth",
  46: "forty-sixth",
  47: "forty-seventh",
};

function ordinalToWords(n) {
  const num = Number(n);
  return SIMPLE_ORDINALS[num] || `${smallNumberToWords(num)}th`;
}

function expandForSpeech(text) {
  let out = text
    .replace(/\bU\.S\./g, "United States")
    .replace(/\bUS\b/g, "United States")
    .replace(/\bVP\b/g, "vice president")
    .replace(/\bVPs\b/g, "vice presidents")
    .replace(/\bWWI\b/g, "World War One")
    .replace(/\bWWII\b/g, "World War Two")
    .replace(/\bMLB\b/g, "Major League Baseball")
    .replace(/\bEPA\b/g, "E P A")
    .replace(/\bCIA\b/g, "C I A")
    .replace(/\bFDR\b/g, "F D R")
    .replace(/\bJFK\b/g, "J F K")
    .replace(/\bLBJ\b/g, "L B J")
    .replace(/\bMCU\b/g, "Marvel Cinematic Universe")
    .replace(/\bIMF\b/g, "I M F")
    .replace(/\bA24\b/g, "A twenty-four")
    .replace(/\bTR\b/g, "T R")
    .replace(/\bD\.C\./g, "D C")
    .replace(/\$([\d,]+)/g, (_, n) => `${n.replace(/,/g, "")} dollars`)
    // Ranks / amendments: "16th", "22nd Amendment"
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, (_, n) => ordinalToWords(n))
    // President numbers: "#16" / "number 16"
    .replace(/#(\d{1,2})\b/g, (_, n) => `number ${smallNumberToWords(n)}`)
    .replace(/\bnumber\s+(\d{1,2})\b/gi, (_, n) => `number ${smallNumberToWords(n)}`);

  // Years last so ranges and 4-digit dates become "seventeen eighty-nine"
  out = replaceYearsForSpeech(out);
  return out;
}

/** Expand years/abbreviations for either browser or neural TTS. */
export function prepareSpokenLine(line) {
  return expandForSpeech(line).replace(/\s+/g, " ").trim();
}

/** Every chunk speakLines will say for these raw lines, in order. */
export function spokenChunksForLines(lines) {
  return lines.map((line) => prepareSpokenLine(line)).flatMap((line) => chunkForSpeech(line));
}

/** Break a line into short spoken chunks so pacing feels less robotic. */
export function chunkForSpeech(line) {
  const cleaned = prepareSpokenLine(line)
    .replace(/—/g, ". ")
    .replace(/–/g, " to ")
    .replace(/\(([^)]+)\)/g, ", $1,")
    .replace(/;\s*/g, ". ")
    .replace(/:\s*/g, ". ")
    .replace(/\s+/g, " ")
    .trim();

  const parts = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((sentence) => {
      // Further split long sentences on commas if needed.
      if (sentence.length < 140) return [sentence];
      return sentence.split(/,\s+/).reduce((acc, piece, idx, arr) => {
        const bit = idx < arr.length - 1 ? `${piece},` : piece;
        if (!acc.length) return [bit];
        const last = acc[acc.length - 1];
        if (last.length + bit.length < 120) {
          acc[acc.length - 1] = `${last} ${bit}`;
        } else {
          acc.push(bit);
        }
        return acc;
      }, []);
    })
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((p) => (/[.!?]$/.test(p) ? p : `${p}.`));

  return parts.length ? parts : [cleaned];
}

/** Turn a study fact into something that sounds natural spoken aloud. */
export function toConversationalSpeech(president, fact, factNumber) {
  const isShorthand = /^Pub-trivia shorthand:\s*/i.test(fact.trim());
  let text = fact.trim().replace(/^Pub-trivia shorthand:\s*/i, "");

  text = text
    .replace(/—/g, ", ")
    .replace(/–/g, " to ")
    .replace(/\(([^)]+)\)/g, ", $1,")
    .replace(/\s+/g, " ")
    .replace(/\s,/g, ",")
    .replace(/,\s*,/g, ",")
    .trim();

  if (!/[.!?]$/.test(text)) text += ".";

  const name = president.name;
  const number = president.number;
  const served = president.served.replaceAll("–", " to ").replaceAll("-", " to ");
  const factLabel = `Fact ${factNumber}.`;

  if (isShorthand) {
    return `${factLabel} Quick way to remember ${name}. ${text}`;
  }

  if (factNumber === 1) {
    return `President number ${number}. ${name}. ${served}. ${factLabel} ${text}`;
  }

  if (new RegExp(`^(${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|He|She|His|Her|This)`, "i").test(text)) {
    return `${factLabel} ${text}`;
  }

  if (/^Only |^First |^Last |^Youngest |^Oldest /i.test(text)) {
    return `${factLabel} ${name} was the ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  }

  if (
    /^(Won |Lost |Signed |Created |Issued |Led |Ordered |Appointed |Defeated |Survived |Passed |Asked |Authorized |Became |Took |Had |Ran |Grew |Suspended |Turned |Married |Appears |Nicknamed |Before |After |During |In )/i.test(
      text
    )
  ) {
    return `${factLabel} ${name}. ${text}`;
  }

  return `${factLabel} ${text}`;
}

/** Read a section roster line: number, name, years served. */
export function toPresidentRosterSpeech(president) {
  const number = president.number;
  const name = String(president.name || "").trim();
  const served = String(president.served || "")
    .replaceAll("–", " to ")
    .replaceAll("-", " to ")
    .trim();
  if (!name) return `President number ${number}.`;
  if (!served) return `President number ${number}. ${name}.`;
  return `President number ${number}. ${name}. ${served}.`;
}

/** Read a film pub-quiz item as question, then answer. */
export function toMovieQuestionSpeech(item, questionNumber) {
  const n = Number(questionNumber) || 1;
  let question = String(item.question || "")
    .trim()
    .replace(/—/g, ", ")
    .replace(/–/g, " to ")
    .replace(/\s+/g, " ");
  if (question && !/[?!.]$/.test(question)) question += "?";

  const answer = String(item.answer || "")
    .trim()
    .replace(/—/g, ", ")
    .replace(/\bMjolnir\b/g, "Meeol-neer");

  let line = `Question ${n}. ${question} The answer is ${answer}.`;
  const note = String(item.note || "")
    .trim()
    .replace(/—/g, ", ")
    .replace(/–/g, " to ");
  if (note) {
    const extra = /[.!?]$/.test(note) ? note : `${note}.`;
    line += ` ${extra}`;
  }
  return line;
}

let browserSpeakSession = 0;
let wakeLockSentinel = null;
let speechKeepaliveActive = false;
let speechKeepaliveOwner = 0;
let naturalPlaybackActive = false;
let lastSynthCancelAt = 0;

function isIOSWebKit() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS desktop UA
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}

function wakeLockSupported() {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}

function synthIsBusy() {
  try {
    return Boolean(window.speechSynthesis?.speaking || window.speechSynthesis?.pending);
  } catch {
    return false;
  }
}

/**
 * WebKit (Safari / Brave / Chrome on iOS) only starts TTS inside a user
 * gesture. Call this synchronously from Listen taps before any await.
 * Do not queue a dummy utterance — a space-only speak can stall iOS forever.
 */
export function unlockSpeech() {
  if (getSavedVoiceUri() === NATURAL_VOICE_URI) {
    unlockNaturalAudio();
    return;
  }
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.resume();
  } catch {
    /* ignore */
  }
  // Do not queue a dummy utterance. Chromium often cancels the real Listen
  // that follows, and a leftover pause() from Stop can stay muted until reload.
}

function setMediaSessionPlaying(state) {
  if (!navigator.mediaSession) return;
  const mode = state === true ? "playing" : state === "paused" ? "paused" : "none";
  try {
    navigator.mediaSession.playbackState = mode;
    if (mode === "playing") {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "General Trivia",
        artist: "Reading aloud",
        album: "Study",
      });
      navigator.mediaSession.setActionHandler?.("pause", () => pauseSpeech());
      navigator.mediaSession.setActionHandler?.("play", () => resumeSpeech());
      navigator.mediaSession.setActionHandler?.("previoustrack", () => prevSpeechItem());
      navigator.mediaSession.setActionHandler?.("nexttrack", () => nextSpeechItem());
    } else if (mode === "none") {
      navigator.mediaSession.setActionHandler?.("pause", null);
      navigator.mediaSession.setActionHandler?.("play", null);
      navigator.mediaSession.setActionHandler?.("previoustrack", null);
      navigator.mediaSession.setActionHandler?.("nexttrack", null);
    }
  } catch {
    /* ignore */
  }
}

function stopPlaybackKeepalive() {
  setMediaSessionPlaying(false);
}

async function ensureKeepalivePlaying() {
  if (!speechKeepaliveActive || playbackPaused) return;
  if (naturalPlaybackActive) {
    setMediaSessionPlaying(true);
    return;
  }
  try {
    if (window.speechSynthesis?.paused) window.speechSynthesis.resume();
  } catch {
    /* ignore */
  }
  setMediaSessionPlaying(true);
}

/** Keep the screen awake while facts are spoken (phones especially). */
async function acquireWakeLock(owner) {
  if (!wakeLockSupported()) return;
  speechKeepaliveOwner = owner;
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) return;
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => {
      if (wakeLockSentinel?.released) wakeLockSentinel = null;
    });
  } catch {
    /* Denied, low power, or unsupported context — speech still works. */
  }
}

async function releaseWakeLock(owner = null) {
  if (owner != null && owner !== speechKeepaliveOwner) return;
  const lock = wakeLockSentinel;
  wakeLockSentinel = null;
  if (!lock || lock.released) return;
  try {
    await lock.release();
  } catch {
    /* ignore */
  }
}

async function endSpeechKeepalive(owner = null) {
  if (owner != null && owner !== speechKeepaliveOwner) return;
  speechKeepaliveActive = false;
  speechKeepaliveOwner = 0;
  stopPlaybackKeepalive();
  await releaseWakeLock();
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!speechKeepaliveActive) return;
    if (document.visibilityState === "visible") {
      void acquireWakeLock(speechKeepaliveOwner || browserSpeakSession);
      void ensureKeepalivePlaying();
    } else {
      // Manual lock / app switch: try to keep TTS + media session alive.
      void ensureKeepalivePlaying();
    }
  });
  document.addEventListener("freeze", () => {
    if (speechKeepaliveActive) void ensureKeepalivePlaying();
  });
  document.addEventListener("resume", () => {
    if (speechKeepaliveActive) void ensureKeepalivePlaying();
  });
}

export function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

const playbackListeners = new Set();
let playbackPaused = false;
let pauseWaiters = [];
let playbackState = {
  active: false,
  paused: false,
  status: "",
  voiceLabel: "",
  canSkip: false,
  caption: null,
  hideCaption: false,
};

function wakePauseWaiters() {
  const list = pauseWaiters;
  pauseWaiters = [];
  for (const fn of list) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }
}

function waitWhilePaused(session, unitToken = null) {
  if (!playbackPaused) {
    return Promise.resolve(
      session === browserSpeakSession &&
        (unitToken === null || unitToken === playlistSkipToken)
    );
  }
  return new Promise((resolve) => {
    const done = () =>
      resolve(
        session === browserSpeakSession &&
          (unitToken === null || unitToken === playlistSkipToken)
      );
    pauseWaiters.push(done);
  });
}

export function isSpeechPaused() {
  return playbackPaused;
}

export function pauseSpeech() {
  if (!playbackState.active || playbackPaused) return;
  playbackPaused = true;
  if (naturalPlaybackActive) {
    pauseNaturalAudio();
  } else if (speechSupported()) {
    try {
      window.speechSynthesis.pause();
    } catch {
      /* ignore */
    }
  }
  setMediaSessionPlaying("paused");
  emitPlayback({ paused: true });
}

export function resumeSpeech() {
  if (!playbackState.active || !playbackPaused) return;
  playbackPaused = false;
  if (naturalPlaybackActive) {
    resumeNaturalAudio();
  } else if (speechSupported()) {
    try {
      window.speechSynthesis.resume();
    } catch {
      /* ignore */
    }
  }
  setMediaSessionPlaying(true);
  emitPlayback({ paused: false });
  wakePauseWaiters();
}

export function toggleSpeechPause() {
  if (playbackPaused) resumeSpeech();
  else pauseSpeech();
  return playbackPaused;
}

function emitPlayback(patch) {
  playbackState = { ...playbackState, ...patch };
  for (const fn of playbackListeners) {
    try {
      fn(playbackState);
    } catch {
      /* ignore */
    }
  }
}

export function subscribeSpeechPlayback(fn) {
  playbackListeners.add(fn);
  try {
    fn(playbackState);
  } catch {
    /* ignore */
  }
  return () => playbackListeners.delete(fn);
}

export function shortVoiceName(uri, ranked = []) {
  const k = kokoroVoiceByUri(uri);
  if (k) return k.id === "bm_george" ? "George" : "Heart";
  if (uri === NATURAL_VOICE_URI) return "Natural";
  if (uri === ON_DEVICE_VOICE_URI) return "On-device";
  const found = (ranked || []).find((v) => v.uri === uri);
  if (found?.name) return found.name.replace(/\s*\(.*?\)\s*/g, "").trim();
  return "Voice";
}

export function unlockAudioForTap() {
  unlockNaturalAudio();
  unlockSpeech();
}

export function stopSpeech() {
  browserSpeakSession += 1;
  naturalPlaybackActive = false;
  playbackPaused = false;
  wakePauseWaiters();
  emitPlayback({
    active: false,
    paused: false,
    status: "",
    canSkip: false,
    caption: null,
    hideCaption: false,
  });
  stopNaturalAudio();
  void endSpeechKeepalive();
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  // pause() or cancel() while idle can leave Chromium and WebKit muted until reload.
  try {
    if (synthIsBusy()) {
      synth.cancel();
      synth.cancel();
      lastSynthCancelAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    }
  } catch {
    /* ignore */
  }
  try {
    synth.resume();
  } catch {
    /* ignore */
  }
}

/** Chromium drops speak() if it runs in the same turn as cancel(). */
function waitAfterSynthCancel(session) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const remain = 120 - (now - lastSynthCancelAt);
  if (remain <= 0) return Promise.resolve(session === browserSpeakSession);
  return wait(remain, session);
}

function wait(ms, session) {
  return new Promise((resolve) => {
    let remaining = Math.max(0, ms);
    let last = Date.now();
    const check = setInterval(() => {
      if (session !== browserSpeakSession) {
        clearInterval(check);
        resolve(false);
        return;
      }
      const now = Date.now();
      if (!playbackPaused) {
        remaining -= now - last;
        if (remaining <= 0) {
          clearInterval(check);
          resolve(true);
        }
      }
      last = now;
    }, 40);
  });
}

function configureUtterance(utter, voice, rate) {
  const resolvedFromSystem = Boolean(!voice);
  let voiceToUse = voice;
  if (resolvedFromSystem) voiceToUse = systemDefaultVoice();
  if (voiceToUse) {
    utter.voice = voiceToUse;
    const followDevice = resolvedFromSystem || Boolean(voiceToUse.default);
    if (voiceToUse.lang && (!isIOSWebKit() || followDevice)) {
      utter.lang = voiceToUse.lang;
    }
  } else if (isIOSWebKit()) {
    // Unset voice on iOS reuses the last spoken voice (often Daniel).
    utter.lang = String(navigator.language || "en-US").replace("_", "-");
  }
  utter.rate = rate;
  utter.pitch = 1;
  utter.volume = 1;
  return utter;
}

/**
 * Near-silent filler for pre-queued gaps (lock-screen flush path only).
 * Screen-on iOS playback uses real wait() instead.
 */
function pauseUtterance(ms, voice, rate) {
  const pauseMs = Math.max(0, Math.round(Number(ms) || 0));
  if (pauseMs <= 0) return null;
  const r = 0.5;
  // Invert ms ≈ chars * 90 / rate, with headroom so gaps don’t run short.
  const chars = Math.max(3, Math.round((pauseMs * r) / 70));
  const utter = new SpeechSynthesisUtterance("m ".repeat(chars).trim());
  configureUtterance(utter, voice, r);
  utter.volume = 0.01;
  return utter;
}

/**
 * iOS: real between-item waits while the screen is on; if the user locks, flush
 * the rest of the playlist into speechSynthesis so playback can continue.
 */
async function speakIOSLines(lines, opts) {
  const {
    session,
    voice,
    rate,
    loops,
    loopPadMs,
    itemDelayMs,
    onStartLine,
    onLoopStart,
    onStatus,
  } = opts;
  const stillThis = () => session === browserSpeakSession;
  const synth = window.speechSynthesis;

  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return speakBrowserPlaylist(lines, opts);
  }

  let flushed = false;
  let flushWait = null;
  let cursor = { loop: 0, line: 0, chunkIndex: -1 };

  const flushRemaining = () => {
    if (flushed || !stillThis()) return;
    flushed = true;

    const fromLoop = cursor.loop;
    const fromLine = cursor.line;
    const fromChunk = cursor.chunkIndex + 1;

    flushWait = new Promise((resolve) => {
      /** @type {SpeechSynthesisUtterance[]} */
      const pending = [];

      const queueSpeech = (text, lineIndex) => {
        const utter = new SpeechSynthesisUtterance(text);
        configureUtterance(utter, voice, rate);
        utter.onstart = () => {
          if (stillThis()) onStartLine?.(lineIndex);
        };
        pending.push(utter);
      };

      const queuePause = (ms) => {
        const utter = pauseUtterance(ms, voice, rate);
        if (utter) pending.push(utter);
      };

      for (let loop = fromLoop; loop < loops; loop += 1) {
        if (loop > fromLoop && loopPadMs > 0) queuePause(loopPadMs);
        const lineStart = loop === fromLoop ? fromLine : 0;
        for (let i = lineStart; i < lines.length; i += 1) {
          const chunks = chunkForSpeech(lines[i]);
          const chunkStart =
            loop === fromLoop && i === fromLine ? Math.max(0, fromChunk) : 0;
          for (let c = chunkStart; c < chunks.length; c += 1) {
            queueSpeech(chunks[c], i);
          }
          if (i < lines.length - 1 && itemDelayMs > 0) queuePause(itemDelayMs);
        }
      }

      if (!pending.length) {
        resolve(true);
        return;
      }

      let left = pending.length;
      const doneOne = () => {
        left -= 1;
        if (left <= 0) resolve(stillThis());
      };

      try {
        if (synth.paused) synth.resume();
      } catch {
        /* ignore */
      }

      for (const utter of pending) {
        utter.onend = doneOne;
        utter.onerror = doneOne;
        try {
          synth.speak(utter);
        } catch {
          doneOne();
        }
      }
    });
  };

  const onHide = () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      flushRemaining();
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("freeze", onHide);
  }

  try {
    for (let loop = 0; loop < loops; loop += 1) {
      if (!stillThis() || flushed) break;
      cursor = { loop, line: 0, chunkIndex: -1 };

      if (loop > 0) {
        onStatus?.(
          `Loop ${loop} finished. Waiting 7 seconds before loop ${loop + 1} of ${loops}…`
        );
        const ok = await wait(loopPadMs, session);
        if (!ok || flushed || !stillThis()) break;
      }

      onLoopStart?.(loop, loops);
      if (loops > 1) {
        onStatus?.(`Playing loop ${loop + 1} of ${loops}…`);
      }

      for (let i = 0; i < lines.length; i += 1) {
        if (!stillThis() || flushed) break;
        onStartLine?.(i);
        const chunks = chunkForSpeech(lines[i]);
        for (let c = 0; c < chunks.length; c += 1) {
          if (!stillThis() || flushed) break;
          cursor = { loop, line: i, chunkIndex: c };
          const keep = await speakUtterance(chunks[c], voice, rate, session);
          if (!keep || !stillThis()) return false;
          if (flushed) break;
        }
        if (flushed) break;
        cursor = { loop, line: i + 1, chunkIndex: -1 };
        if (i < lines.length - 1 && itemDelayMs > 0) {
          const ok = await wait(itemDelayMs, session);
          if (!ok || flushed || !stillThis()) break;
        }
      }
    }

    if (flushed && flushWait) await flushWait;
    return stillThis();
  } finally {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("freeze", onHide);
    }
  }
}

/**
 * Queue every chunk up front so iOS can keep reading after the screen locks.
 * Sequential speak()-after-await only finishes the in-flight utterance when locked.
 */
function speakBrowserPlaylist(lines, opts) {
  const {
    session,
    voice,
    rate,
    loops,
    loopPadMs,
    itemDelayMs,
    onStartLine,
    onLoopStart,
    onStatus,
  } = opts;
  const synth = window.speechSynthesis;
  const stillThis = () => session === browserSpeakSession;

  /** @type {{ kind: "speech"|"pause"|"loop", text?: string, lineIndex?: number, ms?: number, loop?: number, total?: number }[]} */
  const playlist = [];
  for (let loop = 0; loop < loops; loop += 1) {
    if (loop > 0 && loopPadMs > 0) {
      playlist.push({ kind: "pause", ms: loopPadMs });
    }
    playlist.push({ kind: "loop", loop, total: loops });
    for (let i = 0; i < lines.length; i += 1) {
      const chunks = chunkForSpeech(lines[i]);
      for (const text of chunks) {
        playlist.push({ kind: "speech", text, lineIndex: i });
      }
      if (i < lines.length - 1 && itemDelayMs > 0) {
        playlist.push({ kind: "pause", ms: itemDelayMs });
      }
    }
  }

  const speakEntries = playlist.filter(
    (e) => e.kind === "speech" || e.kind === "pause"
  );
  if (!playlist.some((e) => e.kind === "speech")) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    if (!stillThis()) {
      resolve(false);
      return;
    }

    let settled = false;
    let ended = 0;
    const endTotal = speakEntries.length;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearInterval(watchdog);
      clearTimeout(safety);
      resolve(Boolean(ok) && stillThis());
    };

    const totalChars = playlist.reduce((n, e) => {
      if (e.kind === "speech") return n + String(e.text || "").length;
      if (e.kind === "pause") {
        return n + Math.max(3, Math.round((e.ms * 0.5) / 70));
      }
      return n;
    }, 0);
    const pauseBudget =
      Math.max(0, loops - 1) * loopPadMs +
      Math.max(0, lines.length - 1) * itemDelayMs * loops;
    const safetyMs = Math.min(
      45 * 60 * 1000,
      Math.max(
        8000,
        totalChars * (90 / Math.max(0.5, rate)) + pauseBudget + 5000
      )
    );
    const safety = setTimeout(() => finish(stillThis()), safetyMs);
    const watchdog = setInterval(() => {
      if (!stillThis()) {
        finish(false);
        return;
      }
      try {
        if (synth.paused) synth.resume();
      } catch {
        /* ignore */
      }
      void ensureKeepalivePlaying();
    }, 4000);

    try {
      if (synth.paused) synth.resume();
    } catch {
      /* ignore */
    }

    let pendingLoop = null;

    const markEnded = () => {
      ended += 1;
      if (ended >= endTotal) finish(true);
    };

    for (const entry of playlist) {
      if (!stillThis()) {
        finish(false);
        return;
      }

      if (entry.kind === "loop") {
        pendingLoop = entry;
        continue;
      }

      if (entry.kind === "pause") {
        const utter = pauseUtterance(entry.ms, voice, rate);
        if (!utter) {
          markEnded();
          continue;
        }
        utter.onend = markEnded;
        utter.onerror = markEnded;
        try {
          synth.speak(utter);
        } catch {
          markEnded();
        }
        continue;
      }

      const utter = new SpeechSynthesisUtterance(entry.text);
      configureUtterance(utter, voice, rate);
      const lineIndex = entry.lineIndex;
      utter.onstart = () => {
        if (!stillThis()) return;
        if (pendingLoop) {
          const mark = pendingLoop;
          pendingLoop = null;
          onLoopStart?.(mark.loop, mark.total);
          if (mark.total > 1) {
            onStatus?.(`Playing loop ${mark.loop + 1} of ${mark.total}…`);
          }
        }
        onStartLine?.(lineIndex);
      };
      utter.onend = markEnded;
      utter.onerror = (event) => {
        const err = event.error || "";
        if (
          err === "interrupted" ||
          err === "canceled" ||
          err === "not-allowed" ||
          !stillThis()
        ) {
          finish(false);
          return;
        }
        markEnded();
      };
      try {
        synth.speak(utter);
      } catch {
        markEnded();
      }
    }

    try {
      if (synth.paused) synth.resume();
    } catch {
      /* ignore */
    }
  });
}

function speakUtterance(text, voice, rate, session, { allowVoice = true, triedFallback = false } = {}) {
  return new Promise((resolve, reject) => {
    if (session !== browserSpeakSession) {
      resolve(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    const resolvedFromSystem = Boolean(allowVoice && !voice);
    let voiceToUse = allowVoice ? voice : null;
    if (resolvedFromSystem) voiceToUse = systemDefaultVoice();
    if (allowVoice && voiceToUse) {
      configureUtterance(utter, voiceToUse, rate);
    } else if (isIOSWebKit()) {
      utter.lang = String(navigator.language || "en-US").replace("_", "-");
      utter.rate = rate;
      utter.pitch = 1;
      utter.volume = 1;
    } else {
      utter.rate = rate;
      utter.pitch = 1;
      utter.volume = 1;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearInterval(watchdog);
      clearTimeout(safety);
      resolve(ok);
    };
    utter.onend = () => finish(session === browserSpeakSession);
    utter.onerror = (event) => {
      const err = event.error || "";
      if (
        allowVoice &&
        voice &&
        isIOSWebKit() &&
        session === browserSpeakSession &&
        err !== "interrupted" &&
        err !== "canceled"
      ) {
        settled = true;
        clearInterval(watchdog);
        clearTimeout(safety);
        const fallback = triedFallback ? null : pickListedFallbackVoice(voice);
        speakUtterance(text, fallback || voice, rate, session, {
          allowVoice: Boolean(fallback),
          triedFallback: true,
        }).then(resolve, reject);
        return;
      }
      if (
        err === "interrupted" ||
        err === "canceled" ||
        err === "not-allowed" ||
        session !== browserSpeakSession
      ) {
        finish(false);
      } else {
        settled = true;
        clearInterval(watchdog);
        clearTimeout(safety);
        reject(new Error(err || "Speech failed"));
      }
    };
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(utter);
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    } catch (err) {
      finish(false);
      return;
    }
    // iOS pauses speechSynthesis after ~15s; only resume when actually paused (not user-paused).
    const watchdog = setInterval(() => {
      if (session !== browserSpeakSession) {
        finish(false);
        return;
      }
      if (playbackPaused) return;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      } catch {
        /* ignore */
      }
    }, 4000);
    // onend sometimes never fires on WebKit.
    const ms = Math.min(60000, Math.max(2500, String(text).length * (90 / Math.max(0.5, rate))));
    const safety = setTimeout(() => finish(session === browserSpeakSession), ms);
  });
}

/**
 * Speak one or more lines with natural chunking/pauses.
 * @param {string[]} lines
 * @param {{ rate?: number, voiceUri?: string, loops?: number, loopPadMs?: number, itemDelayMs?: number, itemDelaySec?: number, onStartLine?: (i:number)=>void, onLoopStart?: (loop:number, total:number)=>void, onStatus?: (msg:string)=>void, onEnd?: ()=>void }} [opts]
 */
export async function speakLines(lines, opts = {}) {
  if (!speechSupported()) {
    throw new Error("Speech is not supported in this browser.");
  }
  stopSpeech();
  const session = browserSpeakSession;
  let preferred = opts.voiceUri || getSavedVoiceUri();
  const kokoroVoice = kokoroVoiceByUri(preferred);
  // Recorded Kokoro clips play only when this whole section is recorded;
  // otherwise use the device's best voice for the section.
  let usingKokoro = false;
  if (kokoroVoice) {
    const allChunks = spokenChunksForLines(lines);
    let covered = kokoroHasAllClipsNow(allChunks, kokoroVoice.id);
    if (covered === null && !isIOSWebKit()) {
      covered = await kokoroHasAllClips(allChunks, kokoroVoice.id);
    }
    usingKokoro = covered === true;
    if (!usingKokoro) {
      const best = bestDefaultVoice(rankedEnglishNow());
      preferred = best?.uri || ON_DEVICE_VOICE_URI;
      opts.onStatus?.(
        `${kokoroVoice.label} isn’t recorded for this section yet. Using ${best?.name || "this device’s voice"}.`
      );
    }
  }
  const usingNatural = preferred === NATURAL_VOICE_URI;
  // Clips and Natural both play through the audio element.
  const usingAudio = usingNatural || usingKokoro;
  // Must run in the same tap as Listen — Brave/Safari iOS drop audio after await.
  if (usingAudio) unlockNaturalAudio();
  else unlockSpeech();

  naturalPlaybackActive = usingAudio;
  speechKeepaliveActive = true;
  speechKeepaliveOwner = session;
  void acquireWakeLock(session);
  setMediaSessionPlaying(true);

  const rate = opts.rate ?? getSavedRate();
  const loops = Math.max(1, Math.min(20, Number(opts.loops) || 1));
  const loopPadMs = opts.loopPadMs ?? 7000;
  const itemDelayMs =
    opts.itemDelayMs ??
    Math.round(
      snapItemDelaySec(
        opts.itemDelaySec ?? getSavedItemDelay()
      ) * 1000
    );
  const stillThis = () => session === browserSpeakSession;

  if (!usingAudio && window.speechSynthesis.paused) window.speechSynthesis.resume();

  let voice = null;
  if (!usingAudio) {
    // Queue the full playlist synchronously on iOS — awaiting first breaks lock-screen play.
    voice = pickVoiceNow(preferred);
    if (!isIOSWebKit() && !voice) {
      voice = await resolveVoice(preferred);
    }
    if (!stillThis()) {
      opts.onEnd?.();
      return;
    }
  }

  if (!usingAudio && !isIOSWebKit()) {
    const ok = await waitAfterSynthCancel(session);
    if (!ok) {
      opts.onEnd?.();
      return;
    }
  }

  const hideCaption = Boolean(opts.hideCaption);
  const captionForLine = (idx) => {
    if (hideCaption) return null;
    if (typeof opts.getCaption === "function") return opts.getCaption(idx);
    if (Array.isArray(opts.captions) && opts.captions[idx]) return opts.captions[idx];
    const raw = String(lines[idx] || "").trim();
    return raw ? { text: raw } : null;
  };
  const voiceLabel = shortVoiceName(preferred, rankedEnglishNow());
  const canSkip = lines.length > 1 && !(!usingAudio && isIOSWebKit());
  const reportStatus = (msg) => {
    if (stillThis()) emitPlayback({ active: true, voiceLabel, canSkip, hideCaption, status: msg });
    opts.onStatus?.(msg);
  };

  try {
    emitPlayback({
      active: true,
      voiceLabel,
      canSkip,
      hideCaption,
      caption: captionForLine(0),
      status: lines.length > 1 ? `1 / ${lines.length}` : "Reading aloud…",
    });

    if (!usingAudio && isIOSWebKit()) {
      setMediaSessionPlaying(true);
      if (loops > 1) {
        reportStatus(`Starting… (${loops} loops)`);
      }
      await speakIOSLines(lines, {
        session,
        voice,
        rate,
        loops,
        loopPadMs,
        itemDelayMs,
        onStartLine: (idx) => {
          if (stillThis()) {
            emitPlayback({
              active: true,
              voiceLabel,
              canSkip: false,
              hideCaption,
              caption: captionForLine(idx),
              status: lines.length > 1 ? `Item ${idx + 1} of ${lines.length}` : "Reading aloud…",
            });
          }
          opts.onStartLine?.(idx);
        },
        onLoopStart: opts.onLoopStart,
        onStatus: reportStatus,
      });
      return;
    }

    for (let loop = 0; loop < loops; loop += 1) {
      if (!stillThis()) break;

      if (loop > 0) {
        const padTok = playlistSkipToken;
        reportStatus(
          `Loop ${loop} finished. Waiting 7 seconds before loop ${loop + 1} of ${loops}…`
        );
        await waitSkippable(loopPadMs, session, padTok);
        if (!stillThis()) break;
        if (padTok !== playlistSkipToken) navDirection = null;
      }

      opts.onLoopStart?.(loop, loops);
      if (loops > 1) {
        reportStatus(`Playing loop ${loop + 1} of ${loops}…`);
      }

      let i = 0;
      while (i < lines.length) {
        if (!stillThis()) break;
        const lineToken = playlistSkipToken;
        const stillLine = () => stillThis() && lineToken === playlistSkipToken;
        const speakChunk = usingKokoro
          ? async (text) =>
              playRecordedClip(await kokoroClipBlob(text, kokoroVoice.id), {
                rate,
                shouldContinue: stillLine,
              })
          : usingNatural
          ? (text) =>
              speakNaturalText(text, {
                rate,
                shouldContinue: stillLine,
                onStatus: reportStatus,
              })
          : (text, voiceArg) => speakUtterance(text, voiceArg, rate, session);

        if (!(await waitWhilePaused(session, lineToken))) {
          if (!stillThis()) break;
          const dir = navDirection;
          navDirection = null;
          i = dir === "prev" ? Math.max(0, i - 1) : i + 1;
          continue;
        }
        const lineTag =
          loops > 1
            ? `Loop ${loop + 1}/${loops} · ${i + 1}/${lines.length}`
            : lines.length > 1
              ? `Item ${i + 1} of ${lines.length}`
              : "Reading aloud…";
        emitPlayback({
          active: true,
          paused: false,
          voiceLabel,
          canSkip,
          hideCaption,
          caption: captionForLine(i),
          status: lineTag,
        });
        opts.onStartLine?.(i);
        const chunks = chunkForSpeech(lines[i]);
        for (let c = 0; c < chunks.length; c += 1) {
          if (!stillLine()) break;
          if (!(await waitWhilePaused(session, lineToken))) break;
          if (usingKokoro) {
            const next = chunks[c + 1] ?? (lines[i + 1] != null ? chunkForSpeech(lines[i + 1])[0] : null);
            if (next) void prefetchKokoroClip(next, kokoroVoice.id);
          }
          const backgrounded =
            typeof document !== "undefined" && document.visibilityState === "hidden";
          if (backgrounded) {
            void ensureKeepalivePlaying();
          }
          const keepGoing = await speakChunk(chunks[c], voice);
          if (!keepGoing || !stillLine()) break;
          if (!(await waitWhilePaused(session, lineToken))) break;
          if (c < chunks.length - 1) {
            const gap = backgrounded ? 40 : 140;
            const ok = await waitSkippable(gap, session, lineToken);
            if (!ok) break;
          }
        }
        if (!stillThis()) break;
        if (lineToken !== playlistSkipToken) {
          const dir = navDirection;
          navDirection = null;
          i = dir === "prev" ? Math.max(0, i - 1) : i + 1;
          continue;
        }
        if (i < lines.length - 1 && itemDelayMs > 0) {
          const ok = await waitSkippable(itemDelayMs, session, lineToken);
          if (!stillThis()) break;
          if (!ok && lineToken !== playlistSkipToken) {
            const dir = navDirection;
            navDirection = null;
            i = dir === "prev" ? Math.max(0, i - 1) : i + 1;
            continue;
          }
        }
        i += 1;
      }
    }
  } finally {
    if (usingAudio) naturalPlaybackActive = false;
    if (stillThis()) {
      playbackPaused = false;
      wakePauseWaiters();
      emitPlayback({
        active: false,
        paused: false,
        status: "",
        canSkip: false,
        caption: null,
        hideCaption: false,
      });
    }
    opts.onEnd?.();
    await endSpeechKeepalive(session);
    if (usingAudio) stopNaturalAudio();
  }
}

let playlistSkipToken = 0;
let navDirection = null;

function stepSpeech(direction) {
  navDirection = direction;
  playlistSkipToken += 1;
  if (playbackPaused) {
    playbackPaused = false;
    setMediaSessionPlaying(true);
    emitPlayback({ paused: false });
    wakePauseWaiters();
  }
  if (naturalPlaybackActive) {
    stopNaturalAudio();
  } else if (speechSupported() && synthIsBusy()) {
    try {
      window.speechSynthesis.cancel();
      lastSynthCancelAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    } catch {
      /* ignore */
    }
  }
}

/** Crisp inline SVG transport icons shared by Now Playing & Read Aloud panels. */
export const MEDIA_ICONS = {
  prev: `<svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 6h2v12H6V6Zm3.8 6 8.2 6V6l-8.2 6Z"/></svg>`,
  pause: `<svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 5h3.5v14H7V5Zm6.5 0H17v14h-3.5V5Z"/></svg>`,
  play: `<svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5.5v13l10.5-6.5L8 5.5Z"/></svg>`,
  next: `<svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16 6h2v12h-2V6ZM6 18l8.2-6L6 6v12Z"/></svg>`,
  stop: `<svg class="media-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>`,
};

/** Step back to the previous unit (in a playlist) or previous item (in a list). */
export function prevSpeechItem() {
  stepSpeech("prev");
}

/** Advance to the next unit (in a playlist) or next item (in a list). */
export function nextSpeechItem() {
  stepSpeech("next");
}

/** Advance an active speakPlaylist() run to the next unit without stopping playback. */
export function skipPlaylistUnit() {
  stepSpeech("next");
}

function waitSkippable(ms, session, unitToken) {
  return new Promise((resolve) => {
    let remaining = Math.max(0, ms);
    let last = Date.now();
    const check = setInterval(() => {
      if (session !== browserSpeakSession || unitToken !== playlistSkipToken) {
        clearInterval(check);
        resolve(false);
        return;
      }
      const now = Date.now();
      if (!playbackPaused) {
        remaining -= now - last;
        if (remaining <= 0) {
          clearInterval(check);
          resolve(true);
        }
      }
      last = now;
    }, 40);
  });
}

/**
 * Speak a playlist of units with nested loops:
 *   playlistLoops passes over all units, repeating each unit `unitLoops` times.
 * Reuses a single continuous audio session (wake lock + MediaSession + Kokoro
 * clip prefetching) across units and supports live `skipPlaylistUnit()`.
 */
export async function speakPlaylist(units, opts = {}) {
  if (!speechSupported()) {
    throw new Error("Speech is not supported in this browser.");
  }
  const cleanUnits = (units || [])
    .map((u) => ({
      ...u,
      lines: (u.lines || []).map((l) => prepareSpokenLine(l)).filter(Boolean),
    }))
    .filter((u) => u.lines.length > 0);
  if (!cleanUnits.length) {
    opts.onEnd?.();
    return;
  }

  stopSpeech();
  const session = browserSpeakSession;
  let preferred = opts.voiceUri || getSavedVoiceUri();
  const kokoroVoice = kokoroVoiceByUri(preferred);
  const allLines = cleanUnits.flatMap((u) => u.lines);

  let usingKokoro = false;
  if (kokoroVoice) {
    const allChunks = spokenChunksForLines(allLines);
    let covered = kokoroHasAllClipsNow(allChunks, kokoroVoice.id);
    if (covered === null && !isIOSWebKit()) {
      covered = await kokoroHasAllClips(allChunks, kokoroVoice.id);
    }
    usingKokoro = covered === true;
    if (!usingKokoro) {
      const best = bestDefaultVoice(rankedEnglishNow());
      preferred = best?.uri || ON_DEVICE_VOICE_URI;
      opts.onStatus?.(
        `${kokoroVoice.label} isn’t recorded for all selected items. Using ${best?.name || "this device’s voice"}.`
      );
    }
  }

  const usingNatural = preferred === NATURAL_VOICE_URI;
  const usingAudio = usingNatural || usingKokoro;
  if (usingAudio) unlockNaturalAudio();
  else unlockSpeech();

  naturalPlaybackActive = usingAudio;
  speechKeepaliveActive = true;
  speechKeepaliveOwner = session;
  void acquireWakeLock(session);
  setMediaSessionPlaying(true);

  const rate = opts.rate ?? getSavedRate();
  const unitLoops = Math.max(1, Math.min(20, Number(opts.unitLoops) || 1));
  const playlistLoops = Math.max(1, Math.min(20, Number(opts.playlistLoops) || 1));
  const unitPadMs = opts.unitPadMs ?? 2500;
  const playlistPadMs = opts.playlistPadMs ?? 5000;
  const itemDelayMs = Math.round(
    snapItemDelaySec(opts.itemDelaySec ?? getSavedItemDelay()) * 1000
  );
  const stillThis = () => session === browserSpeakSession;

  if (!usingAudio && window.speechSynthesis.paused) window.speechSynthesis.resume();

  let voice = null;
  if (!usingAudio) {
    voice = pickVoiceNow(preferred);
    if (!isIOSWebKit() && !voice) {
      voice = await resolveVoice(preferred);
    }
    if (!stillThis()) {
      opts.onEnd?.();
      return;
    }
    if (!isIOSWebKit()) {
      const ok = await waitAfterSynthCancel(session);
      if (!ok) {
        opts.onEnd?.();
        return;
      }
    }
  }

  const formatProgress = (pLoop, uIdx, uLoop, lineIdx, unit) => {
    const bits = [];
    if (playlistLoops > 1) bits.push(`Pass ${pLoop + 1}/${playlistLoops}`);
    const uTag = unitLoops > 1 ? `${unit.label} (${uLoop + 1}/${unitLoops})` : unit.label;
    bits.push(uTag);
    if (unit.lines.length > 1) bits.push(`${lineIdx + 1}/${unit.lines.length}`);
    return bits.join(" · ");
  };

  const voiceLabel = shortVoiceName(preferred, rankedEnglishNow());
  const totalLines = cleanUnits.reduce((sum, u) => sum + u.lines.length, 0);
  const canSkip = totalLines > 1 || unitLoops > 1 || playlistLoops > 1;
  const hideCaption = Boolean(opts.hideCaption);
  const captionFor = (unit, lineIndex) => {
    if (hideCaption) return null;
    if (Array.isArray(unit.captions) && unit.captions[lineIndex]) {
      return unit.captions[lineIndex];
    }
    const raw = String(unit.lines?.[lineIndex] || "").trim();
    return raw ? { kicker: unit.label || "", text: raw } : null;
  };
  const reportStatus = (msg, caption = undefined) => {
    if (stillThis()) {
      const patch = { active: true, voiceLabel, canSkip, hideCaption, status: msg };
      if (caption !== undefined) patch.caption = caption;
      emitPlayback(patch);
    }
    opts.onStatus?.(msg);
  };
  emitPlayback({
    active: true,
    voiceLabel,
    canSkip,
    hideCaption,
    caption: captionFor(cleanUnits[0], 0),
    status: "Starting playlist…",
  });

  const stepForward = (c) => {
    const unit = cleanUnits[c.uIdx];
    if (c.i + 1 < unit.lines.length) {
      return { pLoop: c.pLoop, uIdx: c.uIdx, uLoop: c.uLoop, i: c.i + 1, boundary: "item" };
    }
    if (c.uLoop + 1 < unitLoops) {
      return { pLoop: c.pLoop, uIdx: c.uIdx, uLoop: c.uLoop + 1, i: 0, boundary: "unitLoop" };
    }
    if (c.uIdx + 1 < cleanUnits.length) {
      return { pLoop: c.pLoop, uIdx: c.uIdx + 1, uLoop: 0, i: 0, boundary: "unit" };
    }
    if (c.pLoop + 1 < playlistLoops) {
      return { pLoop: c.pLoop + 1, uIdx: 0, uLoop: 0, i: 0, boundary: "playlist" };
    }
    return null;
  };

  const stepBackward = (c) => {
    if (c.i > 0) {
      return { pLoop: c.pLoop, uIdx: c.uIdx, uLoop: c.uLoop, i: c.i - 1, boundary: "item" };
    }
    if (c.uLoop > 0) {
      return {
        pLoop: c.pLoop,
        uIdx: c.uIdx,
        uLoop: c.uLoop - 1,
        i: cleanUnits[c.uIdx].lines.length - 1,
        boundary: "unitLoop",
      };
    }
    if (c.uIdx > 0) {
      const prevUnit = cleanUnits[c.uIdx - 1];
      return {
        pLoop: c.pLoop,
        uIdx: c.uIdx - 1,
        uLoop: unitLoops - 1,
        i: prevUnit.lines.length - 1,
        boundary: "unit",
      };
    }
    if (c.pLoop > 0) {
      const lastU = cleanUnits.length - 1;
      return {
        pLoop: c.pLoop - 1,
        uIdx: lastU,
        uLoop: unitLoops - 1,
        i: cleanUnits[lastU].lines.length - 1,
        boundary: "playlist",
      };
    }
    return { pLoop: 0, uIdx: 0, uLoop: 0, i: 0, boundary: "restart" };
  };

  try {
    let cur = { pLoop: 0, uIdx: 0, uLoop: 0, i: 0 };
    let lastUnitKey = "";

    while (cur && stillThis()) {
      const { pLoop, uIdx, uLoop, i } = cur;
      const unit = cleanUnits[uIdx];
      const stepToken = playlistSkipToken;
      const stillStep = () => stillThis() && stepToken === playlistSkipToken;

      if (!(await waitWhilePaused(session, stepToken))) {
        if (!stillThis()) break;
        const dir = navDirection;
        navDirection = null;
        cur = dir === "prev" ? stepBackward(cur) : stepForward(cur);
        continue;
      }

      const unitKey = `${pLoop}:${uIdx}:${uLoop}`;
      if (unitKey !== lastUnitKey) {
        lastUnitKey = unitKey;
        opts.onStartUnit?.({
          playlistLoop: pLoop,
          playlistLoops,
          unitIndex: uIdx,
          unitCount: cleanUnits.length,
          unitLoop: uLoop,
          unitLoops,
          unit,
        });
      }

      const speakChunk = usingKokoro
        ? async (text) =>
            playRecordedClip(await kokoroClipBlob(text, kokoroVoice.id), {
              rate,
              shouldContinue: stillStep,
            })
        : usingNatural
        ? (text) =>
            speakNaturalText(text, {
              rate,
              shouldContinue: stillStep,
              onStatus: reportStatus,
            })
        : (text) => speakUtterance(text, voice, rate, session);

      const info = {
        playlistLoop: pLoop,
        playlistLoops,
        unitIndex: uIdx,
        unitCount: cleanUnits.length,
        unitLoop: uLoop,
        unitLoops,
        lineIndex: i,
        lineCount: unit.lines.length,
        unit,
      };
      opts.onStartLine?.(info);
      reportStatus(
        formatProgress(pLoop, uIdx, uLoop, i, unit),
        captionFor(unit, i)
      );

      const chunks = chunkForSpeech(unit.lines[i]);
      const nextCur = stepForward(cur);
      const nextChunk =
        nextCur != null
          ? chunkForSpeech(cleanUnits[nextCur.uIdx].lines[nextCur.i])[0]
          : null;

      for (let c = 0; c < chunks.length; c += 1) {
        if (!stillStep()) break;
        if (!(await waitWhilePaused(session, stepToken))) break;
        if (usingKokoro) {
          const prefetch = chunks[c + 1] ?? nextChunk;
          if (prefetch) void prefetchKokoroClip(prefetch, kokoroVoice.id);
        }
        const backgrounded =
          typeof document !== "undefined" &&
          document.visibilityState === "hidden";
        if (backgrounded) void ensureKeepalivePlaying();

        const keepGoing = await speakChunk(chunks[c]);
        if (!keepGoing || !stillStep()) break;
        if (!(await waitWhilePaused(session, stepToken))) break;
        if (c < chunks.length - 1) {
          const gap = backgrounded ? 40 : 140;
          const ok = await waitSkippable(gap, session, stepToken);
          if (!ok) break;
        }
      }

      if (!stillThis()) break;
      if (stepToken !== playlistSkipToken) {
        const dir = navDirection;
        navDirection = null;
        cur = dir === "prev" ? stepBackward(cur) : stepForward(cur);
        continue;
      }

      // Natural completion of the last line of a unit
      if (i === unit.lines.length - 1) {
        opts.onFinishUnit?.({
          playlistLoop: pLoop,
          playlistLoops,
          unitIndex: uIdx,
          unitCount: cleanUnits.length,
          unitLoop: uLoop,
          unitLoops,
          unit,
        });
      }

      if (!nextCur) break;

      let padMs = 0;
      if (nextCur.boundary === "item") {
        padMs = itemDelayMs;
      } else if (nextCur.boundary === "unitLoop") {
        padMs = unitPadMs;
        if (padMs > 0) {
          reportStatus(`${unit.label}: repeating (${nextCur.uLoop + 1}/${unitLoops})…`);
        }
      } else if (nextCur.boundary === "unit") {
        padMs = unitPadMs;
      } else if (nextCur.boundary === "playlist") {
        padMs = playlistPadMs;
        if (padMs > 0) {
          reportStatus(
            `Pass ${pLoop + 1} of ${playlistLoops} complete. Starting pass ${nextCur.pLoop + 1}…`
          );
        }
      }

      if (padMs > 0) {
        const ok = await waitSkippable(padMs, session, stepToken);
        if (!stillThis()) break;
        if (!ok && stepToken !== playlistSkipToken) {
          const dir = navDirection;
          navDirection = null;
          cur = dir === "prev" ? stepBackward(cur) : stepForward(cur);
          continue;
        }
      }

      cur = nextCur;
    }
  } finally {
    if (usingAudio) naturalPlaybackActive = false;
    if (stillThis()) {
      playbackPaused = false;
      wakePauseWaiters();
      emitPlayback({
        active: false,
        paused: false,
        status: "",
        canSkip: false,
        caption: null,
        hideCaption: false,
      });
    }
    opts.onEnd?.();
    await endSpeechKeepalive(session);
    if (usingAudio) stopNaturalAudio();
  }
}

export function voiceQualityTip(rankedVoices) {
  const savedKokoro = kokoroVoiceByUri(getSavedVoiceUri());
  if (savedKokoro) {
    if (savedKokoro.id === "bm_george") {
      return `${savedKokoro.label} plays recorded clips for Hunger Games Movies, Presidential Knowledge, and the Periodic Table; other sections use this device’s best voice.`;
    }
    return `${savedKokoro.label} plays recorded clips for Hunger Games, Lord of the Rings, Presidential Knowledge, and the Periodic Table; other sections use this device’s best voice.`;
  }
  if (getSavedVoiceUri() === NATURAL_VOICE_URI) {
    return isIOSWebKit()
      ? "Natural voice requires a brief load time the first time you Listen. Turn the silent switch off and use the volume buttons."
      : "Natural voice requires a brief load time the first time you Listen, then it stays in this browser.";
  }
  if (isIOSWebKit()) {
    const premiumTip = rankedVoices.some((v) => isPremiumVoice(v.voice))
      ? ""
      : " For a much better voice, download a free one: Settings → Accessibility → Spoken Content → Voices → English → Ava (Premium) or Zoe (Premium).";
    return `On iPhone, turn the silent switch off and use the media volume buttons. Between-items pauses use a real timer while the screen is on; if you lock mid-listen, the rest of the list is queued so it can keep going. If Brave stays quiet, try Safari.${premiumTip}`;
  }
  const best = rankedVoices[0];
  if (!best) {
    return "No English voices found. Download voices in macOS System Settings → Accessibility → Spoken Content.";
  }
  const top = bestDefaultVoice(rankedVoices);
  const loopsTip = "Extra loops replay the section with a 7-second pause between passes.";
  if (top && !isPremiumVoice(top.voice)) {
    return `Default voice is ${top.name}. For a much better one, download a free Premium voice (macOS: System Settings → Accessibility → Spoken Content → System voice → Manage Voices; pick Ava or Zoe Premium). ${loopsTip}`;
  }
  return `Using “${(top || best).name}”. ${loopsTip}`;
}
