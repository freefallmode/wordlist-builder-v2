// Theme tree as an indented outline: two spaces per level, one theme per line.
//
//   Food & Drink:                       a group (folder): name ends with ':' and is never played
//     fruits [complete]                 a theme; its children are indented below it
//       citrus fruits -- note text      everything after " -- " is a note for people and for the generator; a line break in a note is
//                                       written as \n and a backslash as \\, so a theme stays one line
//
// Tags in square brackets after the name:
//   [complete]                      a finite, fixed set (months, planets)
//   [adult] [trademark] [lang] [foreign]   theme flags; [lang] = depends on English (spelling, sound, slang); [foreign] = the words are mostly not English
//   [sensitive]                     old tag (themes have no sensitive flag since 2026-11-27): read as [from:31] unless a [from:] tag is also given; never written
//   [off]                           disabled
//   [pop:3]                         theme popularity 1 (most popular) to 5 (unrated when absent); [d:n] is an old difficulty tag and is ignored
//   [ident:3]                       identifiability 1 (obvious) to 5 (obscure), unrated when absent
//   [region:US,UK]                 only widely known in those regions (audience)
//   [from:40] [from:40/30/-]        first level the theme may appear at: one number for all three game modes, or easy/medium/hard ('-' = anywhere)
//   [at:e5,12;m8;h3]                levels the game must show the theme in, per mode (e easy, m medium, h hard)
//   [id:dairy_and_eggs]             the theme's id, written only when it is not the slug of the name (ids stay when a theme is renamed)


import { cleanText, SENSITIVE_START, isLevel, firstLevelText, mustLevelsText, MODE_LETTERS } from './model.js';

export function slug(s) {
  // "___ball" (words before ball) and "fire___" (words after fire) must not collide with the plain themes "ball" and "fire".
  s = s.replace(/^_{2,}\s*/, 'blank ').replace(/\s*_{2,}$/, ' blank');
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'theme';
}

export function newTheme(name, parent = null) {
  return { id: slug(name), name, parent, group: false, enabled: true, pop: 0, ident: 0, complete: false, adult: false,
    tm: false, lang: false, foreign: false, region: [], note: '', firstLevel: null, mustLevels: null };   // the level fields: null = none (the file leaves them out)
}

// A note is one line of the outline: a line break is written as \n and a backslash as \\ (a note with a line break was cut at the break, and
// the rest became a new top-level theme: ISSUES B35). A lone backslash before any other character is read as itself.
const escNote = s => String(s).replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n');
const unescNote = s => s.replace(/\\([\\n])/g, (_, c) => c === 'n' ? '\n' : '\\');
// A rating tag ([pop:3], [ident:3]): a whole number from 0 to 5, else null ([pop:2.5] was stored as 2.5 and [pop:9] as 5: ISSUES B36).
const rating = s => /^[0-5]$/.test(s.trim()) ? +s : null;

// Returns { themes, errors, bad }. Themes are in outline order (parents before children). bad: theme -> the fields whose tag could not be read
// (they hold the default; mergeOutline leaves the library's value alone).
export function parseOutline(text) {
  const themes = [], errors = [], ids = new Set(), stack = [], badOf = new Map();
  text.split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim() || raw.trim().startsWith('#')) return;
    const m = raw.match(/^( *)(.*)$/);
    const indent = m[1].length;
    if (indent % 2) errors.push(`line ${i + 1}: odd indent`);
    const depth = indent >> 1;
    let body = cleanText(m[2]), note = '';   // the name and the note in the library's one written form (ISSUES B47)
    const k = body.indexOf(' -- ');
    if (k >= 0) { note = unescNote(body.slice(k + 4).trim()); body = body.slice(0, k); }
    const tags = [];
    body = body.replace(/\s*\[([^\]]*)\]/g, (_, t) => { tags.push(t.trim()); return ''; }).trim();
    // The group colon may sit before or after the tags.
    let group = false;
    if (body.endsWith(':')) { group = true; body = body.slice(0, -1).trim(); }
    if (!body) { errors.push(`line ${i + 1}: empty name`); return; }
    if (depth > stack.length) { errors.push(`line ${i + 1}: indent jumps a level`); }
    stack.length = Math.min(depth, stack.length);
    const t = newTheme(body, stack.length ? stack[stack.length - 1].id : null);
    t.group = group; t.note = note;
    let sens = false;
    const bad = (g, key) => { errors.push(`line ${i + 1}: bad tag [${g}]`); if (!badOf.has(t)) badOf.set(t, new Set()); badOf.get(t).add(key); };
    for (const g of tags) {
      if (g === 'place' || g === 'property') continue; // retired tags, ignored
      if (g === 'wordplay') { t.lang = true; continue; } // retired tag: wordplay is language-specific
      else if (g === 'complete') t.complete = true;
      else if (g === 'adult') t.adult = true;
      else if (g === 'sensitive') sens = true;   // old theme flag: firstLevel 31 (below)
      else if (g === 'trademark') t.tm = true;
      else if (g === 'lang') t.lang = true;
      else if (g === 'foreign') t.foreign = true;
      else if (g === 'starter') t.starter = true;
      else if (g === 'off') t.enabled = false;
      else if (g.startsWith('pop:')) { const v = rating(g.slice(4)); if (v === null) bad(g, 'pop'); else t.pop = v; }
      else if (g.startsWith('ident:')) { const v = rating(g.slice(6)); if (v === null) bad(g, 'ident'); else t.ident = v; }
      else if (g.startsWith('d:')) continue;   // retired difficulty tag, ignored
      else if (g.startsWith('region:')) t.region = g.slice(7).split(',').map(s => s.trim()).filter(Boolean);
      else if (g.startsWith('geo:')) continue; // retired tag, ignored
      else if (g.startsWith('id:') && g.slice(3).trim()) t.id = g.slice(3).trim();
      else if (g.startsWith('from:')) {
        const p = g.slice(5).split('/').map(s => s.trim()), v = p.map(s => s === '-' ? null : /^\d+$/.test(s) ? +s : NaN);
        if ((p.length !== 1 && p.length !== 3) || v.some(x => x !== null && !isLevel(x)) || (p.length === 1 && v[0] === null)) bad(g, 'firstLevel');
        else t.firstLevel = p.length === 1 ? [v[0], v[0], v[0]] : v;
      }
      else if (g.startsWith('at:')) {
        const ml = [[], [], []]; let ok = true;
        for (const part of g.slice(3).split(';').map(s => s.trim()).filter(Boolean)) {
          const k = MODE_LETTERS.indexOf(part[0]), ns = part.slice(1).split(',').map(s => s.trim());
          if (k < 0 || ns.some(s => !/^\d+$/.test(s) || !isLevel(+s))) { ok = false; break; }
          ml[k].push(...ns.map(Number));
        }
        if (!ok || !ml.some(l => l.length)) bad(g, 'mustLevels');
        else t.mustLevels = ml.map(l => [...new Set(l)].sort((a, b) => a - b));
      }
      else errors.push(`line ${i + 1}: unknown tag [${g}]`);
    }
    if (sens && !t.firstLevel && !badOf.get(t)?.has('firstLevel')) t.firstLevel = [SENSITIVE_START, SENSITIVE_START, SENSITIVE_START];
    // After the tags, so an [id:] tag is the id children link to.
    let id = t.id, n = 2;
    while (ids.has(id)) id = t.id + '_' + n++;
    if (id !== t.id) errors.push(`line ${i + 1}: duplicate ${t.id === slug(body) ? 'name' : 'id'} "${t.id === slug(body) ? body : t.id}", id ${id}`);
    t.id = id; ids.add(id);
    themes.push(t);
    stack.push(t);
  });
  return { themes, errors, bad: badOf };
}

export function formatOutline(themes) {
  const byId = new Map(themes.map(t => [t.id, t]));
  const depth = t => { let d = 0; for (const seen = new Set([t.id]); t.parent && byId.has(t.parent) && !seen.has(t.parent); d++) { seen.add(t.parent); t = byId.get(t.parent); } return d; };   // seen: a parent loop ends the count (it never ended, ISSUES B37)
  return themes.map(t => {
    const tags = [];
    if (t.region.length) tags.push('region:' + t.region.join(','));
    if (t.pop) tags.push('pop:' + t.pop);
    if (t.ident) tags.push('ident:' + t.ident);
    for (const [k, v] of [['complete', t.complete], ['adult', t.adult], ['trademark', t.tm], ['lang', t.lang], ['foreign', t.foreign], ['starter', t.starter], ['off', !t.enabled]]) if (v) tags.push(k);
    { const f = firstLevelText(t.firstLevel), m = mustLevelsText(t.mustLevels); if (f) tags.push('from:' + f); if (m) tags.push('at:' + m); }
    if (t.id !== slug(t.name)) tags.push('id:' + t.id);
    return '  '.repeat(depth(t)) + t.name + (t.group ? ':' : '') + tags.map(g => ' [' + g + ']').join('') + (t.note ? ' -- ' + escNote(t.note) : '');
  }).join('\n') + '\n';
}

// Import theme outline: themes are matched by id; a new id is added. On an existing theme only the fields the outline carries are written,
// and only where they differ (a missing field counts as its default), so tkind, rule, locked, nameOk, groups and absent keys are left alone.
// A line sets every field it carries: one with no tags resets enabled, pop, ident, the flags, region, firstLevel and mustLevels; no " -- " clears the note.
// A field whose tag could not be read (bad tag) is left as the library has it.
// The place in the tree: an indented line puts the theme under the line above it. A line with no indent puts an existing theme at the top level only
// when the outline also lists the theme's present parent (the outline then speaks for that part of the tree); otherwise the outline is a part of the
// tree and the theme keeps its place (a part of an outline moved every theme it listed to the top level: ISSUES B36).
// The caller re-sorts (sortDepthFirst) and reindexes. Returns { added, changed, kept, errors }; changed counts themes that really changed,
// kept the themes listed with no indent that kept their place.
const THEME_DEFAULTS = newTheme('');
export function mergeOutline(P, text) {
  const { themes, errors, bad } = parseOutline(text), byId = new Map(P.themes.map(t => [t.id, t])), listed = new Set(themes.map(t => t.id));
  let added = 0, changed = 0, kept = 0;
  for (const n of themes) {
    const o = byId.get(n.id);
    if (!o) { P.themes.push(n); byId.set(n.id, n); added++; continue; }
    let diff = false;
    for (const [k, v] of Object.entries(n)) {
      if (k === 'id' || bad.get(n)?.has(k) || JSON.stringify(o[k] ?? THEME_DEFAULTS[k]) === JSON.stringify(v)) continue;
      if (k === 'parent' && v === null && !listed.has(o.parent)) { kept++; continue; }
      o[k] = v; diff = true;
    }
    if (diff) changed++;
  }
  return { added, changed, kept, errors };
}

export function childrenOf(themes) {
  const m = new Map();
  for (const t of themes) { const k = t.parent || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
  return m;
}
