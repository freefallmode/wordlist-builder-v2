// Line-break points for display. The library holds them (P.breaks, since library v537; before that data/breaks-en.txt): a long word (lowercase)
// maps to its hyphenated form, e.g. "playground": "play-ground"; a form with no hyphen keeps the word whole ("deadline": "deadline").
// breakPoints(text) returns the character indexes in `text` where a hyphen may go (the index of the first letter of the next piece), or [] when there are none.
// Only words of 8 or more letters are looked up; spaces and existing hyphens are the game's own natural breaks and are never listed.
// The table in use is the library's: reindex (model.js) points it at P.breaks, so every reader sees the library that was loaded last.
let table = null;

export const MIN_BREAK_LETTERS = 8;
// A word: letters (any script) with inner apostrophes, ended by a letter. Mirrors the extraction in tools/brk-tokens.mjs.
const WORD = /\p{L}[\p{L}']*\p{L}|\p{L}/gu;

// The old text format (word=hy-phen per line): used once by the v537 batch that moved the table into the library, and by tools reading line files.
export function parseBreaks(text) {
  const m = new Map();
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf('=');
    if (i < 1) continue;
    m.set(line.slice(0, i), line.slice(i + 1).trim());
  }
  return m;
}
// The table: a plain object (the library's P.breaks) or a Map (tests, line files).
export function setBreaks(t) { table = t instanceof Map ? Object.fromEntries(t) : (t || null); }
export const breaksLoaded = () => { if (!table) return false; for (const k in table) return true; return false; };
export const breakOf = w => (table && Object.hasOwn(table, w) ? table[w] : undefined);
// A hyphenated form is valid for a word when removing the hyphens gives the word back (lowercase letters and apostrophes; no hyphen at either end or twice).
export const validBreak = (w, h) => typeof h === 'string' && h.replace(/-/g, '') === w && !/^-|-$|--/.test(h);
// The long words of a text, lowercase, in order, each once.
export const longWords = text => [...new Set([...String(text).matchAll(WORD)].map(m => m[0].toLowerCase()).filter(w => w.replace(/'/g, '').length >= MIN_BREAK_LETTERS))];

// The letter offsets inside a word where its hyphenated form has a hyphen (apostrophes count as characters).
export function offsetsOf(word, hyphenated) {
  if (!hyphenated || hyphenated.indexOf('-') < 0 || hyphenated.replace(/-/g, '') !== word) return [];
  const out = []; let n = 0;
  for (const part of hyphenated.split('-').slice(0, -1)) { n += part.length; out.push(n); }
  return out;
}

export function breakPoints(text) {
  const out = [];
  for (const m of String(text).matchAll(WORD)) {
    const w = m[0].toLowerCase();
    if (w.replace(/'/g, '').length < MIN_BREAK_LETTERS) continue;
    const h = breakOf(w);
    if (!h) continue;
    // the lowercase form can differ in length from the original for rare letters; skip rather than misplace a hyphen
    if (w.length !== m[0].length) continue;
    for (const o of offsetsOf(w, h)) out.push(m.index + o);
  }
  return out;
}
