/** Client-side bookmarks for specific trivia questions and facts (localStorage). */

const STORAGE_KEY = "trivia-helper-bookmarks-v1";

function readAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore storage quota errors */
  }
}

export function movieBookmarkId(categoryId, questionId) {
  return `${categoryId}:movie:${questionId}`;
}

export function factBookmarkId(categoryId, presidentNumber, factIndex) {
  return `${categoryId}:fact:${presidentNumber}:${factIndex}`;
}

export function listBookmarks(categoryId = null) {
  const all = readAll();
  if (!categoryId) return all;
  return all.filter((b) => b.categoryId === categoryId);
}

export function bookmarkCount(categoryId = null) {
  return listBookmarks(categoryId).length;
}

export function isBookmarked(id) {
  if (!id) return false;
  return readAll().some((b) => b.id === id);
}

export function toggleBookmark(entry) {
  if (!entry?.id) return false;
  const items = readAll();
  const idx = items.findIndex((b) => b.id === entry.id);
  if (idx >= 0) {
    items.splice(idx, 1);
    writeAll(items);
    return false;
  }
  items.unshift({ ...entry, savedAt: new Date().toISOString() });
  writeAll(items);
  return true;
}

export function removeBookmark(id) {
  writeAll(readAll().filter((b) => b.id !== id));
}

export function clearBookmarks(categoryId = null) {
  if (!categoryId) {
    writeAll([]);
    return;
  }
  writeAll(readAll().filter((b) => b.categoryId !== categoryId));
}
