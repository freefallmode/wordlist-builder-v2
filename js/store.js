// Saving and loading. Two places: an autosave in the browser (IndexedDB) and a project file you keep in git.
// The project file is JSON with one theme or entry per line, so diffs and merges stay readable.
import { newProject, entryDefaults, nowStamp, normThemeLevels, normEntryLevels } from './model.js';

const DB = 'wordlist-builder-v2';

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
// One connection per transaction, closed when it settles. An aborted transaction (quota exceeded) fires onabort, not always onerror, so both reject.
async function kv(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const fail = e => { db.close(); rej(e || Error('Browser storage transaction failed.')); };
    let tx, rq;
    try { tx = db.transaction('kv', mode); rq = fn(tx.objectStore('kv')); } catch (e) { try { tx && tx.abort(); } catch {} return fail(e); }
    const val = r => Array.isArray(r) ? r.map(val) : r && r.result;
    tx.oncomplete = () => { db.close(); res(val(rq)); };
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error || Error('Browser storage write was aborted.'));
  });
}
// The project text and the dirty flag (differs from the last project file) are written in one transaction so they cannot disagree.
// loadLocal: null when nothing is stored; { P, dirty } when it reads; throws when something is stored but cannot be read,
// with err.raw = the stored text when it was read but would not parse. A record from before the flag existed counts as dirty.
export async function loadLocal() {
  const [s, d, m] = await kv('readonly', st => [st.get('project'), st.get('dirty'), st.get('mark')]);
  seenMark = m;
  if (s === undefined || s === null) return null;
  try { return { P: parseProject(s), dirty: d === undefined ? true : !!d }; }
  catch (e) { throw Object.assign(Error('The library stored in this browser could not be read: ' + e.message), { raw: typeof s === 'string' ? s : undefined }); }
}
// Two tabs on one address share the one stored copy, and each used to write its own library over the other's with every edit, so the work of
// one tab was lost without a word (ISSUES B52). Every save now leaves a mark, and a tab writes only while the stored mark is the one it last
// read or wrote: when another tab has saved since, nothing is written and the error has otherTab = true (the app turns autosave off and asks).
// force: write whatever the mark (the user chose this tab's library, or the stored copy could not be read).
const TAB = Math.random().toString(36).slice(2, 10);
// still: given by the app's autosave, so the text is made a slice at a time (serializeProjectSliced); when the library changes meanwhile nothing
// is written and the error has changed = true (the edit has asked for a save of its own). Without it the text is made at once (the last save
// as the page goes away, and the tests). One save runs at a time: a second one waits for the first, so two never read and write the mark at once.
let seenMark, saves = 0, queue = Promise.resolve();
export function saveLocal(P, dirty, opt = {}) { const run = queue.then(() => writeLocal(P, dirty, opt)); queue = run.catch(() => {}); return run; }
async function writeLocal(P, dirty, { force = false, still = null } = {}) {
  const gone = () => Object.assign(Error('The library changed while it was being saved: the next save takes it.'), { changed: true });
  if (still && !still()) throw gone();   // it changed while this save waited for the one before
  const s = still ? await serializeProjectSliced(P, still) : serializeProject(P);
  if (s === null || (still && !still())) throw gone();
  const mark = `${TAB}.${++saves}.${Date.now()}`, db = await idb();
  await new Promise((res, rej) => {
    let other = false, tx;
    const fail = e => { db.close(); rej(other ? Object.assign(Error('Another tab saved the library stored in this browser after this tab read it.'), { otherTab: true }) : e || Error('Browser storage transaction failed.')); };
    try {
      tx = db.transaction('kv', 'readwrite'); const st = tx.objectStore('kv'), g = st.get('mark');
      g.onsuccess = () => { if (!force && g.result !== seenMark) { other = true; return tx.abort(); } st.put(s, 'project'); st.put(!!dirty, 'dirty'); st.put(mark, 'mark'); };
    } catch (e) { try { tx && tx.abort(); } catch {} return fail(e); }
    tx.oncomplete = () => { db.close(); res(); };
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error || Error('Browser storage write was aborted.'));
  });
  seenMark = mark;
}
// The text of a project file. It leaves out settings.basedOn, which says what starter version the copy in this browser came from: a fact about
// that copy, not about the library, and it went into every saved file (ISSUES B53). The browser copy (saveLocal) keeps it.
export function projectFileText(P) { const { basedOn, ...settings } = P.settings || {}; return serializeProject({ ...P, settings }); }

// ---------- file format ----------

const DEFAULTS = entryDefaults(), DEF_JSON = Object.fromEntries(Object.entries(DEFAULTS).map(([k, v]) => [k, JSON.stringify(v)]));
// Is v the default for k, as JSON? Plain values compare directly and empty arrays and objects by length, without writing them out (most fields are defaults: this was most of an 8 MB autosave).
const isDefault = (k, v) => {
  if (v === null || typeof v !== 'object') return v === DEFAULTS[k];
  const d = DEFAULTS[k];
  if (Array.isArray(v) && Array.isArray(d) && !v.length && !d.length) return true;
  if (d && typeof d === 'object' && !Array.isArray(d) && !Array.isArray(v) && !d.toJSON && !v.toJSON && !Object.keys(d).length) { for (const x in v) if (Object.hasOwn(v, x) && v[x] !== undefined && typeof v[x] !== 'function') return false; return true; }
  return JSON.stringify(v) === DEF_JSON[k];
};
export const entryLine = e => packEntry(e);   // an entry as its line of the project file (js/review.js compares an entry before and after an edit by it)
function packEntry(e) {
  if ('sensitive' in e || (Array.isArray(e.firstLevel) && !e.firstLevel.some(v => v != null))) e = normEntryLevels({ ...e });   // a script that still sets sensitive, or an all-blank firstLevel (model.js)
  const o = {};
  for (const k in e) {
    if (!Object.hasOwn(e, k) || k === 'id' || k === 'text') continue;
    const v = e[k];
    if (isDefault(k, v)) continue;
    o[k] = v;
  }
  return JSON.stringify({ id: e.id, text: e.text, ...o });
}
// A theme is written as it is, except: no empty firstLevel or mustLevels, and a theme `sensitive` set by a script is written as firstLevel 31 (model.js normThemeLevels).
const packTheme = t => JSON.stringify(normThemeLevels({ ...t }));

// entryLines: the line of each entry (packEntry), made by the caller: all at once (serializeProject) or a slice at a time (serializeProjectSliced).
function assemble(P, entryLines) {
  const head = { schema: P.schema, lang: P.lang, lib: P.lib, nextId: P.nextId, settings: P.settings, ...(P.extra?.head || {}) };   // extra: keys this version does not know, kept from the file (parseProject)
  const more = Object.entries(P.extra?.top || {}).map(([k, v]) => ',\n' + JSON.stringify(k) + ':' + JSON.stringify(v)).join('');
  // breaks (since v537): one word per line, sorted, so a diff shows exactly the words added or changed
  const bk = Object.keys(P.breaks || {}).sort();
  return '{"project":' + JSON.stringify(head) + ',\n"themes":[\n' + P.themes.map(packTheme).join(',\n') + '\n],\n"entries":[\n' + entryLines.join(',\n') + '\n],\n"breaks":{' + (bk.length ? '\n' + bk.map(w => JSON.stringify(w) + ':' + JSON.stringify(P.breaks[w])).join(',\n') + '\n' : '') + '}' + more + '}\n';
}
export function serializeProject(P) { return assemble(P, P.entries.map(packEntry)); }
// The same text, made a slice at a time with the page free in between: writing the 64,000 entry lines in one go held the page for about half a
// second after every edit (ISSUES E12). still() is asked after every pause: when it says no (the library was edited meanwhile, or another one
// was opened) the work is given up and null comes back, since half the lines would be from before the edit and half from after.
// ms: how long one slice may take.
const pause = () => new Promise(r => setTimeout(r, 0));
export async function serializeProjectSliced(P, still = () => true, ms = 10) {
  const es = P.entries, n = es.length, lines = new Array(n); let t = performance.now();
  for (let i = 0; i < n; i++) {
    lines[i] = packEntry(es[i]);
    if ((i & 127) === 127 && performance.now() - t >= ms) { await pause(); if (!still() || P.entries !== es || es.length !== n) return null; t = performance.now(); }
  }
  return assemble(P, lines);
}

// ---------- the shape of a project file (ISSUES B48) ----------
// The rest of the code takes the kinds of the values for granted (a text is a string, typ an object, groups a list of lists): a file with a number
// for a meaning or null for a text loaded and then crashed Checks, the index and the export with a raw TypeError. parseProject now settles it at the
// door: a missing or null field gets its default (Checks then reports an empty text or name), and a value of the wrong kind refuses the file with a
// message that names the entry or theme and the field.
const kindOf = v => v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'an object' : typeof v === 'string' ? 'text' : typeof v === 'number' ? 'a number' : `a ${typeof v}`;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const ENTRY_KIND = (() => { const d = entryDefaults(), m = {};   // field -> the kind it must be, from the defaults (booleans, ratings and levels are read loosely or checked by Checks)
  for (const k in d) if (typeof d[k] === 'string') m[k] = 'text'; else if (Array.isArray(d[k])) m[k] = 'a list'; else if (isObj(d[k])) m[k] = 'an object';
  return m; })();
const THEME_TEXT = ['name', 'note', 'parent', 'rule', 'tkind'];
// A null text, list or object gets the default: the code reads these without a guard (text, typ and region crashed the index, Checks and the export).
// Any other null stays as the file has it and is written back so (the code reads those with a guard; the library had "aliasOf": null on 3 entries until v657), so
// opening and saving a file does not change it.
const NULL_IS_DEFAULT = ['text', ...Object.keys(ENTRY_KIND).filter(k => ENTRY_KIND[k] !== 'text')];
function shapeEntry(e, i, bad) {
  if (!isObj(e)) { bad.push(`entry ${i + 1} in the file is ${kindOf(e)}, not an entry`); return entryDefaults(); }
  const o = entryDefaults(), who = `entry ${Number.isInteger(e.id) ? e.id : `number ${i + 1} in the file`}${typeof e.text === 'string' ? ` ("${e.text}")` : ''}`;
  for (const k in e) if (e[k] != null || !NULL_IS_DEFAULT.includes(k)) o[k] = e[k];
  if (!Number.isInteger(o.id) || o.id < 1) bad.push(`${who}: the id is ${typeof e.id === 'number' ? e.id : kindOf(e.id)}, not a whole number from 1`);
  for (const k in ENTRY_KIND) if (o[k] != null && kindOf(o[k]) !== ENTRY_KIND[k]) bad.push(`${who}: ${k} is ${kindOf(o[k])}, not ${ENTRY_KIND[k]}`);
  if (isObj(o.show)) for (const [tid, s] of Object.entries(o.show)) if (typeof s !== 'string') bad.push(`${who}: the shown text in ${tid} is ${kindOf(s)}, not text`);
  return o;
}
function shapeTheme(t, i, bad) {
  if (!isObj(t)) { bad.push(`theme ${i + 1} in the file is ${kindOf(t)}, not a theme`); return { id: '', name: '' }; }
  const o = { ...t }, who = `theme ${typeof t.id === 'string' && t.id ? t.id : `number ${i + 1} in the file`}`;
  if (typeof o.id !== 'string' || !o.id) bad.push(`${who}: the id is ${typeof o.id === 'string' ? 'empty' : kindOf(o.id)}, not text`);
  if (o.name == null) o.name = '';   // Checks: theme-no-name
  for (const k of THEME_TEXT) if (o[k] != null && typeof o[k] !== 'string') bad.push(`${who}: ${k} is ${kindOf(o[k])}, not text`);
  if (o.groups != null && !(Array.isArray(o.groups) && o.groups.every(Array.isArray))) bad.push(`${who}: groups is ${Array.isArray(o.groups) ? 'a list with something that is not a list in it' : kindOf(o.groups)}, not a list of lists of entry ids`);
  return o;
}
const HEAD_KEYS = ['schema', 'lang', 'lib', 'nextId', 'settings'], TOP_KEYS = ['project', 'themes', 'entries', 'breaks'];

export function parseProject(text) {
  const j = JSON.parse(text);
  if (!isObj(j) || !isObj(j.project) || !j.themes) throw Error('Not a wordlist-builder project file.');
  for (const k of ['themes', 'entries']) if (!Array.isArray(j[k])) throw Error(`Not a wordlist-builder project file: ${j[k] === undefined ? `it has no "${k}" list` : `"${k}" is ${kindOf(j[k])}, not a list`}.`);
  const P = Object.assign(newProject(), Object.fromEntries(HEAD_KEYS.filter(k => j.project[k] != null).map(k => [k, j.project[k]])));
  P.settings = Object.assign(newProject().settings, isObj(j.project.settings) ? j.project.settings : null);
  // Keys this version does not know (a file written by a newer version) are kept and written back by serializeProject, not dropped on the next save.
  { const head = Object.fromEntries(Object.entries(j.project).filter(([k]) => !HEAD_KEYS.includes(k))), top = Object.fromEntries(Object.entries(j).filter(([k]) => !TOP_KEYS.includes(k)));
    if (Object.keys(head).length || Object.keys(top).length) P.extra = { head, top }; }
  const bad = [];
  if (!isObj(P.lib)) bad.push(`project.lib is ${kindOf(P.lib)}, not an object`);
  P.themes = j.themes.map((t, i) => normThemeLevels(shapeTheme(t, i, bad)));   // a theme's legacy sensitive: true becomes firstLevel [31, 31, 31] (unless it has a firstLevel) and the field goes; empty level fields go (model.js)
  P.entries = j.entries.map((e, i) => normEntryLevels(shapeEntry(e, i, bad)));   // a root's legacy sensitive: true becomes firstLevel [31, 31, 31] (unless it has one); sensitive goes from every entry, aliases included (model.js)
  if (bad.length) throw Error(`This project file has ${bad.length === 1 ? 'a value' : `${bad.length} values`} of the wrong kind, so it was not opened: ${bad.slice(0, 5).join('; ')}${bad.length > 5 ? `; and ${bad.length - 5} more` : ''}. Fix the file (a script wrote it wrongly, or it was edited by hand).`);
  P.breaks = isObj(j.breaks) ? j.breaks : {};   // split points (since v537); a file from before has none: the export then writes no break points
  for (const e of P.entries) if ('vulgar' in e) { e.offensive ||= !!e.vulgar; delete e.vulgar; }   // the flag was called vulgar until 2026-11-22 (DESIGN-entries.md 3.8): an older file still loads, and saving writes the new name
  let n = Math.max(P.nextId || 1, 1);
  for (const e of P.entries) if (e.id + 1 > n) n = e.id + 1;   // a loop, not Math.max(...entries): spreading overflows the stack above ~120,000 entries
  P.nextId = n;
  return P;
}

// ---------- browser helpers ----------

export function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function pickFile(accept) {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.onchange = async () => res(i.files[0] ? { name: i.files[0].name, text: await i.files[0].text() } : null);
    i.oncancel = () => res(null);   // otherwise a dialog button that picks a file stays disabled after Cancel
    i.click();
  });
}

// Version bump when a project file is written: lib.version +1 and modified = now (the library's own change counter).
// Word and theme difficulty are never stored: the export and the editor work them out from the ratings (see model.js).
export function stampSave(P) { P.lib.version++; P.lib.modified = nowStamp(); }
