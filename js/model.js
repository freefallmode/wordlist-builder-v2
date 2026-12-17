// Data model. Pure functions over a plain project object, so they can be tested in Node.
//
// Theme   { id, name, parent, group, enabled, pop, complete, adult, tm, offensive, lang, foreign, starter?, region[], note, firstLevel?, mustLevels? }   (offensive, starter: written only when true)
//         firstLevel: [easy, medium, hard], each the first level the theme may appear at in that game mode, or null (anywhere); mustLevels: [easy[], medium[], hard[]],
//         levels in which the game must show the theme (sorted, no duplicates). Both are left out of the file when empty (store.js). Themes have no sensitive flag
//         since 2026-11-27: a theme kept for later levels has firstLevel 31 (SENSITIVE_START); an old file's theme `sensitive: true` loads as firstLevel [31, 31, 31].
// Entry   one meaning of one written form: { id, text, gloss, pos, type, enabled, fam, adult, tm, offensive, region[], firstLevel,
//         aliasOf, aliasKind, typ{ themeId: typicality }, status, note, kin[] }
//         kin: ids of other root entries of the same word family linked in other themes (joy / joyful); stored on both entries (symmetric), never on an alias. The export keeps kin apart in a level (clash).
//         Two meanings of "bat" are two entries. Every flag that depends on meaning lives on the entry; the only thing that differs
//         between themes is the typicality in `typ` (1 the first words anyone thinks of for the theme ... 5 real but peripheral). An alias (aliasOf = id of its root) takes its themes from the root.
// `fam` (familiarity) is 1 to 5 (1 every child knows it ... 5 few people), 0 = not rated. A theme's `pop` is how good a pick the theme is (1 most popular ... 5 least), 0 = not rated.
// A theme's `ident` is how easily the theme can be worked out from its members (1 obvious ... 5 obscure), 0 = not rated. A word's difficulty is the harder of `fam` and its link rating, and a theme's difficulty is worked out from `ident` and `pop`: both are computed at export and never stored. themeProfile() counts the words of a theme at each difficulty.
import { childrenOf } from './outline.js';
import { setBreaks } from './breaks.js';

export const POS = ['noun', 'verb', 'adjective', 'adverb', 'other'];
export const flagKey = e => (e.adult ? 'a' : 'z') + (hasFirstLevel(e) ? 's' : 'z') + (e.tm ? 't' : 'z') + (e.offensive ? 'o' : 'z') + (e.region.length ? 'r' : 'z');   // flagged words sort first: adult, sensitive, trademark, offensive, region
export const TYPES = ['common', 'person', 'place', 'org', 'title', 'proper', 'acronym', 'phrase'];
export const TYPE_HELP = { common: 'ordinary word (lowercase)', person: 'a named person or character', place: 'a named place', org: 'company, brand, team, group',
  title: 'book, film, song, game, artwork', proper: 'other proper name (event, era, deity)', acronym: 'letters said as letters or a word (NASA, UFO)', phrase: 'idiom or set phrase' };
export const REGIONS = ['US', 'CA', 'UK', 'IE', 'AU', 'NZ', 'ZA', 'IN', 'TR'];
// Regions after a dialog save: the ticked tick-box codes plus the codes that have no tick-box (BR, JP), kept as they were.
export const mergeRegions = (old, ticked) => [...ticked, ...old.filter(c => !REGIONS.includes(c))];
export const FAMILIARITY_HELP = ['not rated', '1 every child knows it', '2 nearly every adult', '3 many adults, not all', '4 interest, job or region', '5 few people'];
export const TYPICALITY_HELP = ['not rated', '1 the first words anyone thinks of', '2 typical', '3 ordinary member', '4 less typical', '5 real but peripheral'];
export const IDENT_HELP = ['not rated', '1 obvious: four members and the theme is clear', '2 clear', '3 needs a moment', '4 hard: broad, or the link is a trick', '5 obscure: hard to guess even with all four'];
export const ALIAS_KINDS = ['', 'synonym', 'spelling', 'form', 'regional', 'abbreviation', 'translation'];   // spelling and form (skis for ski, rainy for rain) are the same word, so they take the root's popularity; a synonym is rated on its own. regional (bonnet for hood), abbreviation (PC for personal computer) and translation (Danmark for Denmark: the same thing named in another language) are the same thing under another name: they follow the root's themes and are rated on their own. Synonyms are to become theme-level groups (DESIGN-entries.md)
export const STATUS = ['new', 'gen', 'rev'];
export const STATUS_HELP = { new: 'added by hand, unchecked', gen: 'generated, not reviewed', rev: 'reviewed by hand or by an approved batch' };

export const nowStamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

export function newProject() {
  return { schema: 1, lang: 'en', lib: { version: 1, modified: nowStamp() }, nextId: 1, themes: [], entries: [], breaks: {}, settings: { minWords: 4, maxWords: 4, maxLen: 20 } };   // breaks: word -> hyphenated form (js/breaks.js; since v537)
}

export function entryDefaults() {
  return { id: 0, text: '', gloss: '', pos: 'noun', type: 'common', enabled: true, fam: 0, adult: false, tm: false, offensive: false, starter: false, firstLevel: null,
    region: [], aliasOf: 0, aliasKind: '', typ: {}, status: 'new', note: '', nameOkIn: [], use: {}, show: {}, kin: [] };   // nameOkIn: themes where the full text is the real name and may contain the theme's words (dried apple in dried fruits); use: { themeId: id of a form alias to show instead of the root in that theme }; show: { themeId: text } the theme shows this shorter text for the entry (rock for rock garden)
}

// ---------- one written form per text (ISSUES B47) ----------
// The identity checks (duplicate, needs-gloss, same-display, the by-text index) compare texts as they are written, so "café" with a composed é and
// with e + a separate accent, or "don't" with a straight and with a curly apostrophe, were two different texts to them. The library keeps one form:
// composed letters (NFC), the straight apostrophe and quote, the plain hyphen, ordinary spaces. oddChars says what a text has outside that form
// (Checks kind text-chars); cleanText puts a text into it (the app does so wherever a text is typed, pasted or generated).
const ODD_CHARS = [
  [/[­​-‏⁠﻿]/g, '', 'an invisible character', 'error'],
  [/[  -   \t\r\n]/g, ' ', 'a space that is not the ordinary one', 'error'],
  [/[‘’‛]/g, "'", "a curly apostrophe (use the straight ')", 'warn'],
  [/[“”]/g, '"', 'a curly quote (use the straight ")', 'warn'],
  [/[‐-―−]/g, '-', 'a dash that is not the plain hyphen "-"', 'warn'],
];
const PLAIN_ASCII = /^[\x20-\x7E]*$/;   // nearly every text: nothing to look for
export function oddChars(s) {
  if (typeof s !== 'string' || PLAIN_ASCII.test(s)) return [];
  const out = [];
  if (s !== s.normalize('NFC')) out.push({ what: 'a letter written as a base letter plus a separate accent mark (not the composed form, NFC)', sev: 'error' });
  for (const [re, , what, sev] of ODD_CHARS) { re.lastIndex = 0; if (re.test(s)) out.push({ what, sev }); }
  return out;
}
export function cleanText(s) {
  s = String(s ?? ''); if (PLAIN_ASCII.test(s)) return s;
  s = s.normalize('NFC'); for (const [re, to] of ODD_CHARS) s = s.replace(re, to);
  return s;
}

export function addEntry(P, text, over = {}) {
  const e = Object.assign(entryDefaults(), over, { id: P.nextId++, text: cleanText(text) });
  P.entries.push(e);
  return e;
}

// ---------- indexes ----------
// reindex builds them all. An edit can instead re-file only what it touched (updateIndex); every list stays in P.entries order, so the result equals a full reindex (tested).
// ix.at remembers where each entry was filed (o its place in P.entries, k its text key, a its root, t its themes) so it can be taken out again; ix.n is the next place.

export function reindex(P) {
  const ix = { theme: null, kids: null, entry: new Map(), aliases: new Map(), byTheme: new Map(), byText: new Map(), eff: null, at: new Map(), n: P.entries.length };
  P.ix = ix; reindexThemes(P);
  useBreaks(P);   // the break table in use is this library's
  const rs = P.entries.map((e, o) => { const r = { e, o, k: '', a: 0, t: null }; if (ix.at.has(e.id)) ix.dup = true; ix.entry.set(e.id, e); ix.at.set(e.id, r); fileText(ix, e, r, true); return r; });
  for (const r of rs) fileThemes(P, r.e, r, true);
  if (ix.dup) ix.at = null;   // two entries share an id (validate reports it): no record can be trusted, so every update rebuilds everything
  return ix;
}
export function reindexThemes(P) { const ix = P.ix; ix.theme = new Map(P.themes.map(t => [t.id, t])); ix.kids = childrenOf(P.themes); ix.eff = new Map(); return ix; }
const rec = (ix, e) => { const r = ix.at.get(e.id); return r && r.e === e ? r : null; };   // by id (a Map keyed by the entry objects is several times slower), checked against the entry
const put = (ix, m, k, e, last) => {   // into its place by P.entries order; last: it comes after everything filed so far (a full reindex, a new entry)
  const l = m.get(k); if (!l) return m.set(k, [e]);
  if (last) return l.push(e);
  const o = rec(ix, e).o, ord = x => rec(ix, x).o; let lo = 0, hi = l.length;
  if (ord(l[hi - 1]) < o) return l.push(e);
  while (lo < hi) { const mid = (lo + hi) >> 1; if (ord(l[mid]) < o) lo = mid + 1; else hi = mid; }
  l.splice(lo, 0, e);
};
const take = (m, k, e) => { const l = m.get(k), i = l ? l.indexOf(e) : -1; if (i < 0) return; l.splice(i, 1); if (!l.length) m.delete(k); };
function fileText(ix, e, r, last) { r.k = e.text.toLowerCase(); r.a = e.aliasOf; put(ix, ix.byText, r.k, e, last); if (r.a) put(ix, ix.aliases, r.a, e, last); }
function fileThemes(P, e, r, last) { r.t = linkIds(P, e); for (const tid of r.t) put(P.ix, P.ix.byTheme, tid, e, last); }
function unfile(ix, e) { const r = rec(ix, e); if (!r || r.t === null) return; take(ix.byText, r.k, e); if (r.a) take(ix.aliases, r.a, e); for (const tid of r.t) take(ix.byTheme, tid, e); r.k = ''; r.a = 0; r.t = null; }

// Re-files the entries whose text, root or links may have changed (new ones too: they must be the last of P.entries), with the aliases of each, and drops the deleted ones (gone).
// An entry is new when it has no record yet, and a record is matched by id and entry, so a deleted id handed out again cannot be confused with the old entry.
export function reindexEntries(P, es, gone = []) {
  const ix = P.ix; if (!ix?.at) return reindex(P);
  const all = new Set(es), out = new Set(gone);
  for (const e of [...es, ...gone]) for (const a of ix.aliases.get(e.id) || []) all.add(a);   // an alias takes its root's links
  for (const e of gone) all.delete(e);
  const fresh = [...all].filter(e => !rec(ix, e)), N = P.entries.length;
  if (fresh.length) {
    const pos = new Map(fresh.map(e => [e, P.entries.lastIndexOf(e)]));
    if (fresh.some(e => pos.get(e) < N - fresh.length) || fresh.some(e => ix.at.has(e.id))) return reindex(P);   // not appended, or an id in use: rebuild everything
    fresh.sort((a, b) => pos.get(a) - pos.get(b)); for (const e of fresh) ix.at.set(e.id, { e, o: ix.n++, k: '', a: 0, t: null });
  }
  for (const e of [...out, ...all]) unfile(ix, e);
  for (const e of out) if (rec(ix, e)) { ix.at.delete(e.id); if (ix.entry.get(e.id) === e) ix.entry.delete(e.id); }
  for (const e of all) { ix.entry.set(e.id, e); fileText(ix, e, rec(ix, e)); }
  for (const e of all) fileThemes(P, e, rec(ix, e));
  return ix;
}
// After an edit. touch names what changed: { entries (text, root or links may have changed, or new), gone (deleted entries), themes (added, removed, moved, renamed or flags) }.
// Without touch (or without indexes yet) everything is rebuilt: the safe choice for any edit that does not say.
export function updateIndex(P, touch) {
  if (!touch || !P.ix?.at) return reindex(P);
  if (touch.themes) reindexThemes(P);
  return reindexEntries(P, touch.entries || [], touch.gone || []);
}
export const indexEntry = (P, e) => reindexEntries(P, [e]);

// Theme ids an entry belongs to: its own links, plus its root's when it is an alias.
export function linkIds(P, e) {
  if (!e.aliasOf) return Object.keys(e.typ);
  const r = P.ix.entry.get(e.aliasOf);
  return r ? [...new Set([...Object.keys(r.typ), ...Object.keys(e.typ)])] : Object.keys(e.typ);
}

// Typicality of an entry in a theme (how readily it comes to mind for the theme): its own `typ` value, else its root's (spellings and forms never have their own).
export function typicality(P, e, tid) {
  if (e.typ[tid]) return e.typ[tid];
  const r = e.aliasOf && P.ix.entry.get(e.aliasOf);
  return r ? r.typ[tid] || 0 : 0;
}

// How hard an entry is in a theme: the harder of its familiarity (how well known the word is) and its typicality (how peripheral it is to the theme)
// (a word few people know is hard however typical it is; a famous word that is a stretch for the theme is hard too).
export function difficultyBand(P, e, tid) { return Math.max(typicality(P, e, tid), e.fam || 0); }

// The difficulty the game receives, as a decimal from 1.0 to 5.0 (0 = unrated): 0.7 of the harder of the two ratings plus 0.3 of the easier, rounded to one decimal.
// A word hard on both ratings scores higher than one hard on only one. If only one rating is set, that one is the value. difficultyBand above is the whole-number band used for counting and filtering.
const round1 = x => Math.round(x * 10) / 10;
export const DIFF_WEIGHT = 0.7;
export const blendRatings = (a, b) => {
  const hi = Math.max(a || 0, b || 0), lo = Math.min(a || 0, b || 0);
  return !hi ? 0 : !lo ? hi : round1(DIFF_WEIGHT * hi + (1 - DIFF_WEIGHT) * lo);
};
// A theme's difficulty: its identifiability, moved up or down by popularity (1 most popular ... 5 least): ident + 0.5 x (pop - 3), never more than
// half a step below ident (the floor, Simon 2026-12-17: "Approve with floor": a theme rated 2 never plays as level-1 difficulty however popular it is),
// kept between 1 and 5, one decimal. 0 when identifiability is unrated; identifiability alone when popularity is.
export const themeDifficulty = t => !t.ident ? 0 : !t.pop ? t.ident : round1(Math.min(5, Math.max(1, t.ident - 0.5, t.ident + 0.5 * (t.pop - 3))));

// js/breaks.js holds one table of split points for the whole process. This makes it the given library's (English only; another language has
// none). reindex calls it, and so does the export at its start: with two libraries loaded at once (a comparison of two files) the export of one
// used the split points of whichever was indexed last (ISSUES B57).
export const useBreaks = P => setBreaks(P.lang === 'en' ? (P.breaks || null) : null);

// ---------- level fields (Simon, 2026-11-27) ----------
// The game has three difficulty modes (easy, medium, hard), each with its own run of levels. A theme's firstLevel and mustLevels hold one value per mode.
export const MODES = ['easy', 'medium', 'hard'], MODE_LETTERS = ['e', 'm', 'h'];
export const SENSITIVE_START = 31;   // the game's sensitive start level (every plan): a theme or word that had the sensitive flag (removed 2026-11-27) gets firstLevel 31
export const isLevel = v => Number.isInteger(v) && v >= 1;
export const hasFirstLevel = t => Array.isArray(t.firstLevel) && t.firstLevel.some(v => v != null);
export const hasMustLevels = t => Array.isArray(t.mustLevels) && t.mustLevels.some(l => Array.isArray(l) && l.length > 0);
// What is wrong with a theme's level fields (shape, whole numbers of 1 or more, sorted without duplicates): a list of reasons, empty when fine. Absent or null fields are fine.
export function levelProblems(t) {
  const out = [], fl = t.firstLevel, ml = t.mustLevels;
  if (fl != null) {
    if (!Array.isArray(fl) || fl.length !== 3) out.push('firstLevel is not a list of 3 (easy, medium, hard)');
    else fl.forEach((v, i) => { if (v != null && !isLevel(v)) out.push(`firstLevel ${MODES[i]} ${JSON.stringify(v)} is not a whole number of 1 or more`); });
  }
  if (ml != null) {
    if (!Array.isArray(ml) || ml.length !== 3 || !ml.every(Array.isArray)) out.push('mustLevels is not 3 lists (easy, medium, hard)');
    else ml.forEach((l, i) => {
      const bad = l.filter(v => !isLevel(v));
      if (bad.length) out.push(`mustLevels ${MODES[i]} has ${bad.map(v => JSON.stringify(v)).join(', ')}, not whole numbers of 1 or more`);
      else if (l.some((v, j) => j && v <= l[j - 1])) out.push(`mustLevels ${MODES[i]} [${l.join(', ')}] is not sorted or has duplicates`);
    });
  }
  return out;
}
// In place: a legacy theme `sensitive` flag becomes firstLevel [31, 31, 31] (when the theme has no firstLevel) and is removed; empty level fields are removed.
// Empty means null or the well-formed empty value (three nulls; three empty lists). A malformed value stays, for the level-bad check: [] or a list
// of two nulls used to be removed without a word, which hid a fault of whatever wrote it (ISSUES B56).
// parseProject runs it on every theme, and the file writer on a copy of each, so the model and the file never carry a theme's sensitive or an empty level field.
export function normThemeLevels(t) {
  if ('sensitive' in t) { if (t.sensitive === true && !hasFirstLevel(t)) t.firstLevel = [SENSITIVE_START, SENSITIVE_START, SENSITIVE_START]; delete t.sensitive; }
  const three = (v, empty) => Array.isArray(v) && v.length === 3 && v.every(empty);
  if (t.firstLevel === null || three(t.firstLevel, x => x == null)) delete t.firstLevel;
  if (t.mustLevels === null || three(t.mustLevels, l => Array.isArray(l) && !l.length)) delete t.mustLevels;
  return t;
}
// Entries (second step, Simon, 2026-11-27): the word's `sensitive` flag is replaced by the same firstLevel, kept on roots only (an alias follows its root; null = none).
// In place: a ROOT's legacy `sensitive: true` becomes firstLevel [31, 31, 31] when it has no firstLevel; on an alias the legacy flag is just dropped; `sensitive` is removed from every entry,
// and an all-null firstLevel becomes null. parseProject runs it on every entry, and the file writer on a copy of an entry that needs it.
export function normEntryLevels(e) {
  if ('sensitive' in e) { if (e.sensitive === true && !e.aliasOf && !hasFirstLevel(e)) e.firstLevel = [SENSITIVE_START, SENSITIVE_START, SENSITIVE_START]; delete e.sensitive; }
  if (Array.isArray(e.firstLevel) && !hasFirstLevel(e)) e.firstLevel = null;
  return e;
}
// True when the levels keep the theme or word out of every mode until the sensitive start level: the export's `sensitive` filter option.
export const lateLevels = fl => Array.isArray(fl) && fl.length === 3 && fl.every(v => v != null && v >= SENSITIVE_START);
// The firstLevel of a word: its root's (an alias follows its root).
export const entryFirstLevel = (P, e) => (e.aliasOf ? P.ix.entry.get(e.aliasOf) || e : e).firstLevel ?? null;
// The firstLevel as written in the outline and shown in the tree: "40" when the same for all three modes, else "40/30/-" ('-' = anywhere); '' when none.
export const firstLevelText = fl => !Array.isArray(fl) || !fl.some(v => v != null) ? '' : fl.every(v => v === fl[0]) ? String(fl[0]) : fl.map(v => v == null ? '-' : v).join('/');
// The mustLevels as written in the outline: "e5,12;m8;h3" (modes with no level left out); '' when none.
export const mustLevelsText = ml => !Array.isArray(ml) ? '' : ml.map((l, i) => Array.isArray(l) && l.length ? MODE_LETTERS[i] + l.join(',') : '').filter(Boolean).join(';');

// A theme's flags: adult, trademark, offensive, language-specific, foreign-language, enabled and regions (no sensitive since 2026-11-27: see firstLevel). Each theme has its own;
// nothing passes down the tree (Simon, 2026-11-27; until library v515 they were inherited, and v516 wrote the inherited flags onto each theme).
export function eff(P, tid) {
  const ix = P.ix;
  if (ix.eff.has(tid)) return ix.eff.get(tid);
  const t = ix.theme.get(tid);
  if (!t) return { adult: false, tm: false, offensive: false, lang: false, foreign: false, starter: false, enabled: false, region: [] };
  const r = { adult: !!t.adult, tm: !!t.tm, offensive: !!t.offensive, lang: !!t.lang, foreign: !!t.foreign, starter: !!t.starter,
    enabled: t.enabled !== false, region: [...new Set(t.region || [])] };
  ix.eff.set(tid, r);
  return r;
}

export function pathOf(P, tid) {
  const t = P.ix.theme.get(tid);
  return t ? [...ancestors(P, tid).map(x => x.name).reverse(), t.name] : [];   // a parent loop gave the same names 50 times over
}

// The parent of theme t in a sound tree: null when it has none, when the parent does not exist, or when its parent chain comes back to t (a loop).
// Checks reports the last two as theme-parent errors; the tree walks and the export read the tree through this, so neither hangs nor writes a
// parent that is not there (ISSUES B37, B39).
export function parentOf(P, t) {
  const p = t?.parent ? P.ix.theme.get(t.parent) : null; if (!p) return null;
  for (let x = p, seen = new Set(); x && !seen.has(x); x = x.parent && P.ix.theme.get(x.parent)) { if (x === t) return null; seen.add(x); }
  return p;
}
// The themes above a theme, nearest first. Ends at the top level, at a missing parent or at a theme of a loop.
export function ancestors(P, tid) {
  const out = []; for (let t = parentOf(P, P.ix.theme.get(tid)); t; t = parentOf(P, t)) out.push(t);
  return out;
}

export function descendants(P, tid) {
  const out = [], seen = new Set([tid]); const walk = id => { for (const k of P.ix.kids.get(id) || []) { if (seen.has(k.id)) continue; seen.add(k.id); out.push(k); walk(k.id); } };   // seen: a parent loop ends the walk
  walk(tid);
  return out;
}

const usable = e => e.enabled;

// Usable entries of a theme. `roots` counts distinct concepts (an alias group is one); `bands[0]` is unrated, bands[1..5] by rating.
export function themeStats(P, tid) {
  const list = (P.ix.byTheme.get(tid) || []).filter(usable);
  const roots = new Set(list.map(e => e.aliasOf || e.id));
  const bands = [0, 0, 0, 0, 0, 0], rootBands = [0, 0, 0, 0, 0, 0], seen = new Set();
  for (const e of list) {
    const b = difficultyBand(P, e, tid);
    bands[b]++;
    const r = e.aliasOf || e.id;
    if (!seen.has(r + ':' + b)) { seen.add(r + ':' + b); rootBands[b]++; }
  }
  return { entries: list.length, roots: roots.size, bands, rootBands };
}
// Sorts list in place by key(e) (ascending, or descending with dir -1), each key worked out once: the same order as comparing key() at every step (both sorts are stable).
// With a memo (an object kept between calls) the last call's order is reused when the list and every key are the same as then (an edit that changed nothing the sort looks at): the result is the same, without sorting again.
export function sortByKey(list, key, dir = 1, memo = null) {
  const ks = list.map(key);
  if (memo && memo.dir === dir && memo.list?.length === list.length && memo.list.every((e, i) => e === list[i]) && memo.keys.every((k, i) => k === ks[i])) { memo.out.forEach((e, i) => { list[i] = e; }); return list; }
  const pre = memo && [...list], d = list.map((e, i) => [ks[i], e]);
  d.sort((a, b) => dir * (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  d.forEach((x, i) => { list[i] = x[1]; });
  if (memo) Object.assign(memo, { dir, list: pre, keys: ks, out: [...list] });
  return list;
}
// themeStats(P, tid).roots alone, about ten times faster: the tree counts every theme after each edit.
export function themeRoots(P, tid) {
  const s = new Set();
  for (const e of P.ix.byTheme.get(tid) || []) if (usable(e)) s.add(e.aliasOf || e.id);
  return s.size;
}

// The themes whose word counts an edit can change: the links of the touched entries and of their aliases, as filed now. Called before updateIndex and after it (union), so removed links count too.
export function touchedThemes(P, touch, into = new Set()) {
  const ix = P.ix; if (!ix?.at) return null;
  for (const e of [...(touch.entries || []), ...(touch.gone || [])]) for (const x of [e, ...(ix.aliases.get(e.id) || [])]) for (const id of ix.at.get(x.id)?.t || []) into.add(id);
  return into;
}
// Distinct enabled roots per theme (own), summed up the tree (tot), with how many themes have min+ words (ready) and how many play (play). With prev (an earlier result of the same indexes) and dirty (touchedThemes) only those themes are recounted.
export function themeCounts(P, prev = null, dirty = null) {
  const own = prev ? prev.own : new Map(), tot = new Map(), ready = new Map(), play = new Map(), min = P.settings.minWords || 4;
  if (prev) for (const id of dirty) { const t = P.ix.theme.get(id); if (t && !t.group) own.set(id, themeRoots(P, id)); }
  else for (const t of P.themes) if (!t.group) own.set(t.id, themeRoots(P, t.id));
  const seen = new Set();
  const sum = id => {
    const t = P.ix.theme.get(id); seen.add(id);
    let n = t.group ? 0 : own.get(id), r = !t.group && own.get(id) >= min ? 1 : 0, p = t.group ? 0 : 1;
    for (const k of P.ix.kids.get(id) || []) { if (seen.has(k.id)) continue; const c = sum(k.id); n += c[0]; r += c[1]; p += c[2]; }
    tot.set(id, n); ready.set(id, r); play.set(id, p);
    return [n, r, p];
  };
  for (const t of P.ix.kids.get('') || []) sum(t.id);
  // A theme under a parent that does not exist, or in a parent loop (Checks: theme-parent), is reached from no top-level theme: it is counted
  // from itself, so the tree shows its numbers too (they were undefined; ISSUES B56).
  for (const t of P.themes) if (!seen.has(t.id)) sum(t.id);
  return { own, tot, ready, play };
}

// What a theme can serve a level: its distinct roots by difficulty. `counts[1..5]` roots at each difficulty (an alias group counts at every difficulty one of its words has),
// `median` the middle root's difficulty, `lo` and `hi` the difficulty of the 4th easiest and 4th hardest root (the range in which it can fill a 4-word set), `reach` the root count.
export function themeProfile(P, tid) {
  const list = (P.ix.byTheme.get(tid) || []).filter(usable), counts = [0, 0, 0, 0, 0, 0], seen = new Set(), roots = new Map();
  for (const e of list) {
    const b = difficultyBand(P, e, tid) || 5, r = e.aliasOf || e.id;
    if (!seen.has(r + ':' + b)) { seen.add(r + ':' + b); counts[b]++; }
    const rr = P.ix.entry.get(r);
    if (!e.aliasOf || !roots.has(r)) roots.set(r, difficultyBand(P, e.aliasOf && rr && usable(rr) ? rr : e, tid) || 5);   // a disabled root is not played: its enabled alias stands for it with its own band (ISSUES B56)
  }
  const sorted = [...roots.values()].sort((a, b) => a - b), n = sorted.length, median = n ? sorted[n >> 1] : 0;
  return { counts, reach: n, median, lo: n >= 4 ? sorted[3] : 0, hi: n >= 4 ? sorted[n - 4] : 0 };
}

// The library's default dialect (a setting of the library, so each language can have its own): which regional or spelling variant the app shows for a word that has one.
// It never moves data: the root stays the root. English defaults to US; other languages have none until it is set.
export const dialectOf = P => P.settings?.dialect ?? (P.lang === 'en' ? 'US' : '');
// A locked theme shows exactly the word linked, never a regional, spelling or family substitute: the spelling or sound of the word is the point (wordplay, compound, language-specific themes).
// Derived from the theme's kind and language flag unless the theme says so itself (t.locked true or false).
export const themeLocked = (P, t) => t.locked !== undefined ? !!t.locked : t.tkind === 'wordplay' || t.tkind === 'compound' || !!eff(P, t.id).lang;
// The plain (unaccented) spelling of a text, as rule 8 needs it kept as an alias (jalapeño -> jalapeno); case is kept. As tools/gen/plaincheck.mjs.
export const plainText = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe');
// What a link shows in a theme instead of the entry's own text: its `show` text, else its enabled `use` form; null when it shows its own text,
// or when the entry is an alias that only inherits the theme (the export ignores such a show). Returns { text, pos, fam? }. Shared by the export
// and the same-display check, so the two cannot drift.
export function shownFor(P, e, tid) {
  if (e.aliasOf && e.typ[tid] === undefined) return null;
  if (e.show?.[tid]) return { text: e.show[tid], pos: e.pos };
  const u = P.ix.entry.get(e.use?.[tid]);
  return u?.enabled ? u : null;
}
// The British form of a short text (the export's shownUK, the Checks' linkDisplay): swap the words that differ between the root and its UK
// spelling alias (gray -> grey), keeping a capital first letter; null when nothing changes or the two differ in word count.
// A chunk is a run of letters, digits, apostrophes and inner hyphens (gray-blue, e-mail), a word a run without the hyphens. Where a chunk of the
// root and of the alias have the same number of words, the words that differ are swapped one by one, so gray -> grey also turns gray-blue and
// "gray," British; otherwise the whole chunk is swapped (e-mail -> email). The case of the text is kept: Gray -> Grey, GRAY -> GREY (ISSUES B55:
// the text was cut at spaces only, so gray-blue and "gray," stayed American, and GRAY came out as Grey).
const UK_CHUNK = /[\p{L}\p{M}\d']+(?:-[\p{L}\p{M}\d']+)*/gu, UK_WORD = /[\p{L}\p{M}\d']+/gu;
export function ukText(root, uk, text) {
  const a = root.text.match(UK_CHUNK) || [], b = uk.text.match(UK_CHUNK) || []; if (a.length !== b.length) return null;
  const chunks = new Map(), words = new Map();
  a.forEach((c, i) => { if (c === b[i]) return; const wa = c.match(UK_WORD), wb = b[i].match(UK_WORD); if (wa.length === wb.length) wa.forEach((w, j) => { if (w !== wb[j]) words.set(w.toLowerCase(), wb[j]); }); else chunks.set(c.toLowerCase(), b[i]); });
  let changed = false;
  const cased = (w, r) => { changed = true; return w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase() ? r.toUpperCase() : w[0] !== w[0].toLowerCase() ? r[0].toUpperCase() + r.slice(1) : r; };
  const out = text.replace(UK_CHUNK, c => chunks.has(c.toLowerCase()) ? cased(c, chunks.get(c.toLowerCase())) : c.replace(UK_WORD, w => words.has(w.toLowerCase()) ? cased(w, words.get(w.toLowerCase())) : w));
  return changed ? out : null;
}
// The key two links compare on when they would read the same in one theme (the export keeps one): the shown text, trimmed and lower-cased.
// The aliases of a root that the game can show (the game, _WS_, 2026-11-30; the rules are set out in js/validate.js, "what the game shows for a link").
// shownAlias: the family export drops disabled, adult and offensive alias rows, so the game never has them.
// rootAliases: uk the first UK alias (spelling or regional tagged UK), us the first US SPELLING alias (a US regional alias is never shown: the root is
// the US default), syn the first strict synonym, ukSpell the UK-only spelling the export swaps into a shown text (shownUK).
export const shownAlias = a => a.enabled && !a.adult && !a.offensive;
export function rootAliases(P, e) {
  const al = (P.ix.aliases.get(e.id) || []).filter(shownAlias), sp = a => a.aliasKind === 'spelling', reg = a => a.aliasKind === 'regional';
  return { uk: al.find(a => (sp(a) || reg(a)) && a.region.includes('UK')), us: al.find(a => sp(a) && a.region.includes('US')),
    syn: al.find(a => a.aliasKind === 'synonym'), ukSpell: al.find(a => sp(a) && a.region.includes('UK') && !a.region.includes('US')) };
}
export const displayKey = (P, e, tid) => (shownFor(P, e, tid)?.text ?? e.text).trim().toLowerCase();
export function dialectMember(P, e) {
  const d = dialectOf(P);
  if (!d || e.aliasOf || e.region.includes(d)) return e;
  return (P.ix.aliases.get(e.id) || []).find(a => (a.aliasKind === 'regional' || a.aliasKind === 'spelling') && a.region.includes(d)) || e;
}

// ---------- edits ----------

// Rewrites the synonym groups of theme t through fix (which returns the group itself when it has nothing to change); a changed group left with fewer than two members goes.
function editGroups(t, fix) {
  if (!t?.groups) return;
  const gs = [];
  for (const g of t.groups) { const n = fix(g); if (n === g || n.length > 1) gs.push(n); }
  t.groups = gs; if (!gs.length) delete t.groups;
}
const dropIds = ids => g => g.some(id => ids.has(id)) ? g.filter(id => !ids.has(id)) : g;
// Unlinking also drops what the entry held for that theme: its shown text, and (once it is no longer in the theme at all) the form it used, its name allowance and its place in the theme's synonym groups (with its aliases that leave with it).
// The entry a theme link goes on: an alias holds no links of its own (alias-links), so a link aimed at an alias goes on its root.
export function linkTarget(P, e) { return (e.aliasOf && P.ix.entry.get(e.aliasOf)) || e; }
export function unlinkEntry(P, e, tid) {
  delete e.typ[tid]; if (e.show) delete e.show[tid];
  const r = e.aliasOf && (P.ix?.entry.get(e.aliasOf) || P.entries.find(x => x.id === e.aliasOf));   // from the index when there is one: the two passes over every entry and theme were per unlinked theme (ISSUES E15)
  if (r && tid in r.typ) {   // an alias still in the theme through its root keeps its name allowance (its text may be the one shown there)
    // An alias is no member of a synonym group and uses no form (group-member, alias-links): its root takes its place in the groups, as in a batch merge.
    // This is the entry editor's case of a word made an alias of a root of the same theme (ISSUES B29).
    if (e.use) delete e.use[tid];
    const t = P.ix?.theme?.get(tid) || P.themes.find(x => x.id === tid);
    if (t?.groups?.some(g => g.includes(e.id))) {
      const gs = t.groups.map(g => g.includes(e.id) ? [...new Set(g.map(id => id === e.id ? r.id : id))] : g), hit = gs.filter(g => g.includes(r.id));   // a word is in one group per theme: the root's groups become one
      t.groups = [...gs.filter(g => !hit.includes(g)), [...new Set(hit.flat())]].filter(g => g.length > 1);
      if (!t.groups.length) delete t.groups;
    }
    return;
  }
  if (e.use) delete e.use[tid];
  if (e.nameOkIn?.includes(tid)) e.nameOkIn = e.nameOkIn.filter(x => x !== tid);
  editGroups(P.themes.find(t => t.id === tid), dropIds(new Set([e.id, ...(e.aliasOf ? [] : P.entries.filter(a => a.aliasOf === e.id && !(tid in a.typ)).map(a => a.id))])));
}

const SAME_WORD = ['spelling', 'form'];   // alias kinds that are the root's own word written another way: the root's word-level data fits them
// Deleting a root promotes an alias: the first spelling, else the first that is not a form, else the first. It takes the root's place everywhere:
// its links (with the root's rating where it had none of its own), its synonym groups, its kin, adult and firstLevel (they follow the meaning), its region when it has none of its own (the export judged it on the root's),
// and the shown text of a theme when it is the same word or its text contains that text. When it is the same word (spelling, form) it also takes trademark, offensive, the name allowances and the forms the themes used.
// When it is another word, the root's spellings and abbreviations become its synonyms (a spelling of the old root is not a spelling of the new one); forms keep their kind.
// The deleted id leaves every synonym group and every `use`. Returns what updateIndex needs.
export function deleteEntry(P, e) {
  const als = P.entries.filter(a => a.aliasOf === e.id);
  let first = null;
  if (als.length) {
    first = als.find(a => a.aliasKind === 'spelling') || als.find(a => a.aliasKind !== 'form') || als[0];
    const same = SAME_WORD.includes(first.aliasKind);
    for (const [tid, v] of Object.entries(e.typ)) if (!(tid in first.typ)) first.typ[tid] = v;
    first.adult ||= e.adult; first.firstLevel = e.firstLevel ? [...e.firstLevel] : null;   // firstLevel lives on the root: the new root takes the old one's
    if (!first.region.length) first.region = [...e.region];
    first.show ||= {};
    for (const [tid, s] of Object.entries(e.show || {})) if (!first.show[tid] && (same || first.text.toLowerCase().includes(s.toLowerCase()))) first.show[tid] = s;
    if (same) {
      first.tm ||= e.tm; first.offensive ||= e.offensive;
      first.nameOkIn = [...new Set([...(first.nameOkIn || []), ...(e.nameOkIn || [])])];
      first.use ||= {};
      for (const [tid, id] of Object.entries(e.use || {})) if (id !== first.id && !first.use[tid] && als.some(a => a.id === id)) first.use[tid] = id;
    }
    first.aliasOf = 0; first.aliasKind = '';
    for (const a of als) if (a !== first) { a.aliasOf = first.id; if (!same && (a.aliasKind === 'spelling' || a.aliasKind === 'abbreviation')) a.aliasKind = 'synonym'; }
  }
  for (const t of P.themes) {
    editGroups(t, first ? g => g.includes(e.id) ? [...new Set(g.map(id => id === e.id ? first.id : id))] : g : dropIds(new Set([e.id])));
    const hit = first && (t.groups || []).filter(g => g.includes(first.id));
    if (hit?.length > 1) t.groups = [...t.groups.filter(g => !hit.includes(g)), [...new Set(hit.flat())]];   // a word is in one group per theme
  }
  for (const x of P.entries) if (x.use) for (const [tid, id] of Object.entries(x.use)) if (id === e.id) delete x.use[tid];
  // kin: the promoted alias takes the root's kin; otherwise the deleted id leaves every kin list
  const kin = new Set(e.kin || []);
  for (const x of P.entries) if (x.kin?.includes(e.id)) { kin.add(x.id); x.kin = x.kin.filter(id => id !== e.id); }
  if (first) {
    kin.delete(first.id); const ks = P.entries.filter(x => kin.has(x.id));
    first.kin = (first.kin || []).filter(id => id !== e.id);
    for (const x of ks) setKin(P, first, x, true);
  }
  P.entries = P.entries.filter(x => x !== e);
  return { entries: als, gone: [e] };
}

// Kin (word family across themes, DESIGN-entries.md 3.7): symmetric, stored on both root entries, sorted by id. An alias has no kin of its own: its root's apply.
export function setKin(P, a, b, on = true) {
  if (!a || !b || a === b) return;
  for (const [x, y] of [[a, b], [b, a]]) {
    const l = (x.kin || []).filter(id => id !== y.id);
    if (on) l.push(y.id);
    x.kin = l.sort((p, q) => p - q);
  }
}
// A list being edited in a window (local), which started from `base`, when the stored list has become `now` meanwhile: what was added to or taken
// from the stored list is taken over, and the window's own edits stay. The entry editor uses it for kin, which another entry's window can change
// while this one is open: saving the stale copy brought a removed kin back (ISSUES B31).
export const rebaseList = (local, base, now) => [...local.filter(id => now.includes(id) || !base.includes(id)), ...now.filter(id => !base.includes(id) && !local.includes(id))];

// The lines of "+ Add words…": word | meaning | familiarity | typicality, the last three optional. Returns { rows: [{ text, gloss, fam, typ }], errors };
// fam and typ are 0 when not given (the caller's default applies). A rating is a whole number from 1 to 5: anything else is an error, and so is a
// line with no word (9 was stored as familiarity 9, and "| donkey" made an entry with no text: ISSUES B32).
export function parseWordLines(text) {
  const rows = [], errors = [];
  String(text).split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = cleanText(line).split('|').map(s => s.trim()), [word, gloss = '', fam = '', typ = ''] = parts, at = `line ${i + 1}`;   // cleanText: one written form (a pasted curly apostrophe)
    const bad = [];
    if (!word) bad.push('no word before the first |');
    if (parts.length > 4) bad.push('more than four parts (word | meaning | familiarity | typicality)');
    for (const [name, v] of [['familiarity', fam], ['typicality', typ]]) if (v && !/^[1-5]$/.test(v)) bad.push(`${name} "${v}" is not a whole number from 1 to 5`);
    if (bad.length) errors.push(`${at}${word ? ` (${word})` : ''}: ${bad.join('; ')}`);
    else rows.push({ text: word, gloss, fam: +fam || 0, typ: +typ || 0 });
  });
  return { rows, errors };
}

// An entry that becomes an alias hands its kin to its root (the entry editor calls this when it saves the alias).
export function moveKin(P, from, to) {
  for (const id of from.kin || []) { const k = P.ix.entry.get(id); if (k) { setKin(P, from, k, false); if (k !== to) setKin(P, to, k, true); } }
  from.kin = [];
}

// The theme a wordplay rule names (starts:@colors), or ''.
export const ruleTheme = t => /^(?:starts|ends|hidden):@(.+)$/.exec(t.rule || '')?.[1] || '';
// The game's wordplay rule grammar (GAME-CONTRACT.md, Themes: rule), the one copy shared by js/validate.js (`rule-unknown`) and
// tools/export-contract.mjs (`contract-rule`, `contract-rule-unknown`). X is at least 2 letters, or @id where allowed; contains:X takes letters
// only: the game cannot test a description such as silent-b (it skipped silent b words; reported 2026-11-28), which needs curated instead. Game g24 added the tested rules no-vowels, roman, reversible and `curated` (links only, no property test).
// Any other rule name keeps the theme out of play.
const RULE_FORMS = [
  [/^(palindrome|double-letters|onomatopoeia|anagram)$/, null],
  [/^(no-vowels|roman|reversible|curated)$/, null],
  [/^homophone(:[a-z-]+)?$/, null],
  [/^rhyme:([a-z]{2,})$/, null],
  [/^contains:([a-z]+)$/, null],
  [/^compound-(start|end):([a-z]{2,})$/, null],
  [/^(starts|ends):(?:[a-z]{2,}|@(.+))$/, 2],
  [/^hidden:@(.+)$/, 1],
];
const RULE_NAMES = /^(palindrome|double-letters|homophone|onomatopoeia|anagram|no-vowels|roman|reversible|curated|rhyme|contains|compound-start|compound-end|starts|ends|hidden)(:|$)/;
// 'ok', 'unknown' (a rule name the game does not have: the theme never plays), or 'bad' (a known name with a bad argument); ref: the @id, if any
export function parseRule(rule) {
  const r = String(rule ?? '');
  for (const [re, g] of RULE_FORMS) { const m = re.exec(r); if (m) return { state: 'ok', ref: g ? m[g] || null : null }; }
  return { state: RULE_NAMES.test(r) ? 'bad' : 'unknown', ref: null };
}
// The rule field of the theme dialog, in step with the game's grammar (parseRule above; ISSUES B34: the placeholder hidden:tree and the
// hint "or other" were both rules the game does not have, and Save never asked).
export const RULE_PLACEHOLDER = 'hidden:@trees, rhyme:ake, palindrome, curated, compound-end:bag, compound-start:snow';
export const RULE_HELP = 'Wordplay and compound themes only: how the game tests a word. No argument: palindrome, double-letters, onomatopoeia, anagram, no-vowels, roman, reversible, homophone (or homophone:<tag>), and curated for a hand-picked list the game cannot test. With letters (lowercase, 2 or more): rhyme:<ending>, starts:<letters>, ends:<letters>; contains:<letters>. Naming a theme by its id: starts:@colors, ends:@colors, hidden:@birds. Compound: compound-end:<word> for ___ word, compound-start:<word> for word ___. Any other rule keeps the theme out of the game.';
// What is wrong with a rule, or '' (hasTheme: is there a theme with this id, whatever its case).
export function ruleProblem(rule, hasTheme) {
  if (!rule) return 'A wordplay theme needs a rule; use curated for a hand-picked list the game cannot test.';
  const pr = parseRule(rule);
  if (pr.state === 'unknown') return `"${rule}" is not a rule the game has, so the theme would never be played. Use curated for a hand-picked list. The rules are listed under the field.`;
  if (pr.state === 'bad') return `The rule "${rule}" has a bad argument: lowercase letters only (2 or more, except contains), or @ and a theme id where the rule takes one.`;
  if (pr.ref && !hasTheme(pr.ref)) return `The rule "${rule}" names the theme id ${pr.ref}, which no theme has.`;
  return '';
}

// Deleting a theme also drops what entries held for it (shown text, form used, name allowance). It is refused while another theme's rule names it. Returns what updateIndex needs.
export function deleteTheme(P, tid) {
  const t = P.ix.theme.get(tid);
  if (!t) return { themes: true };
  const by = P.themes.filter(x => x !== t && ruleTheme(x).toLowerCase() === tid.toLowerCase());   // the game matches @id without regard to case (GAME-CONTRACT.md), so starts:@Colors names colors too (ISSUES B55)
  if (by.length) throw Error(`"${t.name}" cannot be deleted: the rule of ${by.map(x => `"${x.name}"`).join(', ')} names it. Change that rule first.`);
  for (const k of P.themes) if (k.parent === tid) k.parent = t.parent;
  const es = [];
  for (const e of P.entries) { if (tid in e.typ) es.push(e); delete e.typ[tid]; if (e.show) delete e.show[tid]; if (e.use) delete e.use[tid]; if (e.nameOkIn?.includes(tid)) e.nameOkIn = e.nameOkIn.filter(x => x !== tid); }
  P.themes = P.themes.filter(x => x !== t);
  return { themes: true, entries: es };
}

// Is `a` an ancestor of `b`? (A theme can't move under its own descendant.)
export function isAncestor(P, a, b) {
  for (let t = P.ix.theme.get(b), seen = new Set(); t && !seen.has(t); t = t.parent && P.ix.theme.get(t.parent)) { if (t.id === a) return true; seen.add(t); }   // seen: a parent loop ends the walk; no depth limit (it stopped at 60 levels and then let a theme move into its own sub-tree, ISSUES B56)
  return false;
}

// Moves a theme (and its sub-tree) to be the last child of `parent` (null = top level), keeping outline order depth-first.
export function moveTheme(P, tid, parent) {
  const t = P.ix.theme.get(tid);
  if (!t) throw Error(`There is no theme ${tid} to move.`);
  if (parent && !P.ix.theme.get(parent)) throw Error(`There is no theme ${parent} to move "${t.name}" into.`);   // it was put at the very top of the list (ISSUES B56)
  if (parent && isAncestor(P, tid, parent)) throw Error('A theme cannot move into itself.');
  const block = [t, ...descendants(P, tid)];
  P.themes = P.themes.filter(x => !block.includes(x));
  t.parent = parent || null;
  let at = P.themes.length;
  if (parent) { const p = P.themes.find(x => x.id === parent); const last = [p, ...descendantsIn(P.themes, parent)].pop(); at = P.themes.indexOf(last) + 1; }
  P.themes.splice(at, 0, ...block);
}
function descendantsIn(list, id) { const out = [], seen = new Set([id]); const walk = i => { for (const k of list) if (k.parent === i && !seen.has(k.id)) { seen.add(k.id); out.push(k); walk(k.id); } }; walk(id); return out; }

export function uniqueThemeId(P, base) {
  let id = base, n = 2;
  while (P.ix.theme.has(id)) id = base + '_' + n++;
  return id;
}

// Entries with the same text. Used for the "needs a meaning" rule and the duplicate check.
export const sameText = (P, text) => P.ix.byText.get(text.toLowerCase()) || [];

// Puts P.themes back into depth-first outline order (after merging or importing), keeping each parent's children in their current order.
export function sortDepthFirst(P) {
  const kids = childrenOf(P.themes), out = [], seen = new Set();
  const walk = id => { for (const t of kids.get(id) || []) { if (seen.has(t.id)) continue; seen.add(t.id); out.push(t); walk(t.id); } };
  walk('');
  for (const t of P.themes) if (!seen.has(t.id)) { t.parent = null; seen.add(t.id); out.push(t); walk(t.id); }   // orphans (missing parent) go to the top level
  P.themes = out;
}

// Drag and drop in the tree. where: 'in' (last child of target), 'before' / 'after' (sibling of target), 'root' (top level, last).
export function placeTheme(P, id, targetId, where) {
  const t = P.ix.theme.get(id), target = targetId && P.ix.theme.get(targetId);
  if (!t) return false;
  const parent = where === 'root' ? null : where === 'in' ? targetId : target.parent;
  if (id === targetId || (parent && isAncestor(P, id, parent))) return false;
  const block = [t, ...descendantsIn(P.themes, id)];
  const rest = P.themes.filter(x => !block.includes(x));
  t.parent = parent || null;
  let at = rest.length;
  if (where === 'before') at = rest.indexOf(target);
  else if (where === 'after' || where === 'in') at = rest.indexOf(target) + 1 + descendantsIn(rest, targetId).length;
  rest.splice(at, 0, ...block);
  P.themes = rest;
  return true;
}

// What the content flags mean. Used in the generation prompt and as hints in the editors, so the wording stays the same everywhere.
export const FLAG_HELP = {
  starter: 'Starter (age 5): a child of about 5 knows the word, or names the theme at a glance from four of its starter words. Only the easiest mode\'s first levels read it (Simon, 2026-12-17); rating 1 stays the age-8 line. On a theme rated identifiability 1 with 4 or more starter words (familiarity 1, typicality 1); on root words rated familiarity 1.',
  tm: 'Trademarks or copyrighted names: brands, titles, characters, and so on.',
  adult: 'Adult: drugs, sexual content, violence, and so on.',
  late: 'First level 31 (was the sensitive flag until 2026-11-27): religion, politics, death, alcohol, and so on. The game keeps these out of levels before 31.',
  offensive: 'Offensive: some players object to this word, in any of its meanings: swear words, slurs, sexual and body words, mild insults, and the harmless meaning of a word whose rude meaning comes to mind first (ass [donkey]). Independent of adult and sensitive. Left out of the export unless included (DESIGN-entries.md 3.8).',
  lang: 'Language-specific: depends on the spelling, sound or slang of the library language, so it will not translate: rhymes, puns, slang, acronyms, anagrams, spoonerisms, wordplay, and so on.',
  foreign: 'Foreign language: the words are mostly NOT English (numbers, days, colors or greetings in another language, Swahili or Maori words). English words of foreign origin (loanwords, french phrases used in English) do not count. The game can hold these back until later levels.',
};
