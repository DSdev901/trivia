/**
 * Pre-recorded Kokoro voice clips ("Heart" and "George"). Clips are generated
 * offline by scripts/kokoro/generate-clips.mjs, one MP3 per spoken chunk,
 * named by a hash of the voice and the exact chunk text. The browser only
 * plays files; it never runs the model.
 */

export const KOKORO_VOICES = [
  {
    id: "af_heart",
    uri: "kokoro:af_heart",
    label: "Heart (natural female voice)",
  },
  {
    id: "bm_george",
    uri: "kokoro:bm_george",
    label: "George (natural male voice)",
  },
];

export const KOKORO_VOICE_URI = KOKORO_VOICES[0].uri;
export const KOKORO_VOICE_LABEL = KOKORO_VOICES[0].label;
const DEFAULT_VOICE_ID = KOKORO_VOICES[0].id;

export function kokoroVoiceByUri(uri) {
  return KOKORO_VOICES.find((v) => v.uri === uri) || null;
}

export function isKokoroVoiceUri(uri) {
  return Boolean(kokoroVoiceByUri(uri));
}

export function kokoroVoiceIdFromUri(uri) {
  return kokoroVoiceByUri(uri)?.id || DEFAULT_VOICE_ID;
}

function clipDir(voiceId = DEFAULT_VOICE_ID) {
  return `data/audio/kokoro/${voiceId}`;
}

/** cyrb53: small, fast, deterministic string hash (same in Node and browser). */
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (2097152 * (h2 >>> 0) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

/** File key for one spoken chunk. */
export function kokoroClipKey(text, voiceId = DEFAULT_VOICE_ID) {
  return cyrb53(`${voiceId}\n${String(text)}`);
}

export function kokoroClipUrl(text, voiceId = DEFAULT_VOICE_ID) {
  return `${clipDir(voiceId)}/${kokoroClipKey(text, voiceId)}.mp3`;
}

const manifests = new Map(); // voiceId -> Set<string>
const manifestLoading = new Map(); // voiceId -> Promise<Set<string>>

/** Load the list of recorded clips for a voice (cheap; safe to call often). */
export function loadKokoroManifest(voiceId = DEFAULT_VOICE_ID) {
  if (manifests.has(voiceId)) return Promise.resolve(manifests.get(voiceId));
  if (manifestLoading.has(voiceId)) return manifestLoading.get(voiceId);
  const p = fetch(`${clipDir(voiceId)}/manifest.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : { keys: [] }))
    .catch(() => ({ keys: [] }))
    .then((data) => {
      const set = new Set(Array.isArray(data?.keys) ? data.keys : []);
      manifests.set(voiceId, set);
      return set;
    })
    .finally(() => {
      manifestLoading.delete(voiceId);
    });
  manifestLoading.set(voiceId, p);
  return p;
}

/** true/false once the manifest is loaded; null if it has not loaded yet. */
export function kokoroHasAllClipsNow(chunks, voiceId = DEFAULT_VOICE_ID) {
  const set = manifests.get(voiceId);
  if (!set) return null;
  return chunks.length > 0 && chunks.every((c) => set.has(kokoroClipKey(c, voiceId)));
}

export async function kokoroHasAllClips(chunks, voiceId = DEFAULT_VOICE_ID) {
  await loadKokoroManifest(voiceId);
  return kokoroHasAllClipsNow(chunks, voiceId);
}

/* Fetch-ahead so the next clip is ready the moment the current one ends. */
const prefetched = new Map(); // url -> Promise<Blob|null>

export function prefetchKokoroClip(text, voiceId = DEFAULT_VOICE_ID) {
  const url = kokoroClipUrl(text, voiceId);
  if (!prefetched.has(url)) {
    prefetched.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.blob() : null))
        .catch(() => null)
    );
    if (prefetched.size > 16) prefetched.delete(prefetched.keys().next().value);
  }
  return prefetched.get(url);
}

export async function kokoroClipBlob(text, voiceId = DEFAULT_VOICE_ID) {
  const url = kokoroClipUrl(text, voiceId);
  const blob = await prefetchKokoroClip(text, voiceId);
  prefetched.delete(url);
  return blob;
}
