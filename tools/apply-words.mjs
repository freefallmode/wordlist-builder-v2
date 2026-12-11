// Legacy (ISSUES T53): adds generated words and theme ratings to a library file, at once and with status "gen". It built the library up to 2026-11;
// today every change of the working library goes through a tools/gen/batchNNN.mjs script (CLAUDE.md), so this tool refuses that file and takes
// a scratch copy only. Kept because the old data modules in tools/gen are written for it and a test runs its merge.
// Run: node tools/apply-words.mjs tools/gen/food-drink.mjs <a scratch copy of the library>
//
// A data module exports:
//   DATA   { themeId: [row, ...] }  row = [text, familiarity, typicality, opts]
//            familiarity  how well known the word itself is (1 every child ... 5 few people)
//            typicality  how typical the word is of THIS theme (1 the first words anyone names for it ... 5 real but peripheral)
//            opts   g gloss, pos, type, tm, adult, sens, offensive (old name: vulgar), reg [regions], note,
//                   al [[text, kind, familiarity, typicality, regions, { g, type, adult, sens, tm, offensive }], ...]
//   ALIASES [[themeId, rootText, rootGloss, [alias row, ...]], ...]  adds aliases to a root that already exists (e.g. from an earlier batch)
//   FIXES  [{ gloss: [text, themeId, newGloss] } | { merge: [text, [themeId, ...], gloss] } | { split: [text, themeId, newGloss, {type, pos, fam}] } | { del: [text, themeId] }, ...]  edits existing entries first (the entry is found by its text and a theme it is in):
//          gloss sets a meaning label; merge joins the entries of that text that sit in the listed themes into one (the lowest id survives, links and aliases move to it); split moves one theme link of an entry that was linked for a different meaning onto a new entry with its own meaning label; del removes one
//   GROUPS [[themeId, 'text', 'text|gloss', ...], ...]  synonym groups for that theme: words of the theme that stand for one another (a level never shows two); each member is the text of a root linked to the theme (add '|gloss' when the text has several meanings there); joins an existing group when a member is already in one
//   SETTINGS { maxWords: 4, ... }  library settings to set
//   THEMES { themeId: { pop: 1-5 (theme popularity, 1 most popular), ident: 1-5 (identifiability, 1 obvious ... 5 obscure), ...flag overrides (complete, adult, sensitive (read as firstLevel 31), firstLevel, mustLevels, tm, lang, foreign (the words are mostly not English), region, note) } }
// An entry that already exists (same text and gloss) is only linked to the theme (its own ratings and flags stay); a link already there is left alone.
// Aliases inherit part of speech, type, adult and trademark from the root unless the alias row says otherwise. A row's `sens: true` (old name) or `firstLevel` sets the root's firstLevel (31 in every mode for sens); an alias has none (it follows its root).
import { readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { addEntry, reindex, indexEntry, sameText, linkIds, deleteEntry, setKin, normThemeLevels, hasFirstLevel, SENSITIVE_START } from '../js/model.js';
import { parseProject, serializeProject, stampSave } from '../js/store.js';
import { validate } from '../js/validate.js';
import { parseFreq, setFreq } from '../js/freq.js';
import { parseBreaks, MIN_BREAK_LETTERS } from '../js/breaks.js';

const here = p => new URL(p, import.meta.url);
const file = process.argv[2];
const USAGE = 'usage: node tools/apply-words.mjs <data module> <a scratch copy of the library>';
if (!file || !process.argv[3]) { console.error(USAGE + '\nThe working library is not written by this tool: its changes go through a tools/gen/batchNNN.mjs script (CLAUDE.md "Changing the library").'); process.exit(2); }
const LIB = pathToFileURL(resolve(process.argv[3]));
{ const real = p => { try { return realpathSync.native(p); } catch { return resolve(p); } }, same = (a, b) => real(a).toLowerCase() === real(b).toLowerCase();   // as the file system has it: a link or a short name is the same file
  if (same(fileURLToPath(LIB), fileURLToPath(here('../data/wordlist-en.project.json')))) { console.error('tools/apply-words.mjs does not write the working library (it adds entries at once, with status "gen", which the gate refuses). Use a tools/gen/batchNNN.mjs script (CLAUDE.md "Changing the library"), or give a scratch copy.'); process.exit(2); } }
if (!existsSync(LIB)) throw Error('library file not found: ' + fileURLToPath(LIB));
const { DATA = {}, THEMES, ALIASES, FIXES, SETTINGS, GROUPS } = await import(pathToFileURL(resolve(file)).href);

const P = parseProject(readFileSync(LIB, 'utf8'));
reindex(P);
setFreq(parseFreq(readFileSync(here('../data/freq-en.txt'), 'utf8')));

const find = (text, tid) => sameText(P, text).filter(e => linkIds(P, e).includes(tid));
for (const f of FIXES || []) {
  if (f.gloss) {
    // labels an entry that has none; when another batch already labelled it (or the label is already there) this is a no-op
    const [text, tid, gloss] = f.gloss, m = find(text, tid).filter(e => !e.gloss);
    if (m.length > 1) throw Error(`gloss: ${m.length} unlabelled entries for "${text}" in ${tid}`);
    if (m.length === 1) m[0].gloss = gloss;
  } else if (f.merge) {
    const [text, tids, gloss] = f.merge;
    const all = [...new Set(tids.flatMap(t => find(text, t)))].sort((a, b) => a.id - b.id);
    if (all.length < 2) throw Error(`merge: only ${all.length} entries for "${text}"`);
    const [keep, ...rest] = all;
    for (const d of rest) {
      for (const [t, v] of Object.entries(d.typ)) if (keep.typ[t] === undefined) keep.typ[t] = v;
      for (const a of P.entries) if (a.aliasOf === d.id) a.aliasOf = keep.id;
      keep.adult ||= d.adult; keep.tm ||= d.tm; if (!hasFirstLevel(keep) && hasFirstLevel(d)) keep.firstLevel = [...d.firstLevel];
      for (const [t, s] of Object.entries(d.show || {})) { keep.show ||= {}; if (!keep.show[t]) keep.show[t] = s; }
      for (const [t, id] of Object.entries(d.use || {})) { keep.use ||= {}; if (!keep.use[t] && id !== keep.id) keep.use[t] = id; }
      if (d.nameOkIn?.length) keep.nameOkIn = [...new Set([...(keep.nameOkIn || []), ...d.nameOkIn])];
      for (const t of P.themes) if (t.groups?.some(g => g.includes(d.id))) {   // the kept word takes the duplicate's place in each synonym group (one group per theme)
        t.groups = t.groups.map(g => g.includes(d.id) ? [...new Set(g.map(id => id === d.id ? keep.id : id))] : g);
        const hit = t.groups.filter(g => g.includes(keep.id));
        if (hit.length > 1) t.groups = [...t.groups.filter(g => !hit.includes(g)), [...new Set(hit.flat())]];
      }
      for (const id of d.kin || []) { const k = P.entries.find(x => x.id === id); if (k && k !== keep) setKin(P, keep, k, true); }
      deleteEntry(P, d);   // the duplicate's id leaves synonym groups, other entries' use and kin (its own aliases were moved to keep above)
    }
    keep.gloss = gloss;
  } else if (f.split) {
    // an entry was linked to a theme for a different meaning: move that theme link to a new entry with its own meaning label
    const [text, tid, gloss, o = {}] = f.split, m = find(text, tid).filter(e => e.typ[tid] !== undefined);
    if (m.some(e => e.gloss === gloss)) continue;   // another batch already split it
    if (m.length !== 1) throw Error(`split: ${m.length} entries of "${text}" with their own link to ${tid}`);
    const old = m[0], r = old.typ[tid];
    delete old.typ[tid];
    addEntry(P, text, { gloss, pos: o.pos || old.pos, type: o.type || 'common', fam: (o.fam ?? o.rec) ?? old.fam, typ: { [tid]: r }, status: 'gen' });
  } else if (f.del) {
    const [text, tid] = f.del, m = find(text, tid);
    if (m.length !== 1) throw Error(`del: ${m.length} entries for "${text}" in ${tid}`);
    deleteEntry(P, m[0]);
  }
  reindex(P);
}
const clampRating = n => Math.max(0, Math.min(5, n));
const stats = { made: 0, aliases: 0, linked: 0, kept: 0 };
for (const [tid, rows] of Object.entries(DATA)) {
  if (!P.ix.theme.has(tid)) throw Error('no such theme: ' + tid);
  if (P.ix.theme.get(tid).group) throw Error('theme is a group: ' + tid);
  for (const [text, r, typ, o = {}] of rows) {
    if (!(r >= 1 && r <= 5 && typ >= 1 && typ <= 5)) throw Error(`bad rating on "${text}" in ${tid}`);
    let e = sameText(P, text).find(x => (x.gloss || '') === (o.g || ''));
    if (e) { if (e.typ[tid] === undefined) { e.typ[tid] = typ; stats.linked++; } else stats.kept++; continue; }
    e = addEntry(P, text, { gloss: o.g || '', pos: o.pos || 'noun', type: o.type || 'common', fam: clampRating(r), typ: { [tid]: typ }, tm: !!o.tm, adult: !!o.adult,
      offensive: !!(o.offensive ?? o.vulgar), firstLevel: o.firstLevel ?? (o.sens ? [SENSITIVE_START, SENSITIVE_START, SENSITIVE_START] : null), region: o.reg || [], note: o.note || '', status: 'gen' });
    indexEntry(P, e); stats.made++;
    for (const [at, kind, ar, ai, areg = [], ao = {}] of o.al || []) {
      if (!(ar >= 1 && ar <= 5 && ai >= 1 && ai <= 5)) throw Error(`bad alias rating on "${at}"`);
      const a = addEntry(P, at, { gloss: ao.g || '', pos: e.pos, type: ao.type || e.type, fam: clampRating(ar), aliasOf: e.id, aliasKind: kind, region: areg,
        tm: ao.tm ?? e.tm, adult: ao.adult ?? e.adult, offensive: !!(ao.offensive ?? ao.vulgar), status: 'gen' });
      if (ai !== Math.max(typ, ar)) a.typ[tid] = ai;
      indexEntry(P, a); stats.aliases++;
    }
  }
}
for (const [tid, rootText, rootGloss, rows] of ALIASES || []) {
  const root = sameText(P, rootText).find(x => (x.gloss || '') === (rootGloss || '') && !x.aliasOf);
  if (!root) throw Error('no root for alias: ' + rootText);
  const typ = root.typ[tid] ?? 0;
  for (const [at, kind, ar, ai, areg = [], ao = {}] of rows) {
    if (sameText(P, at).some(x => (x.gloss || '') === (ao.g || '') && x.aliasOf === root.id)) continue;
    const a = addEntry(P, at, { gloss: ao.g || '', pos: root.pos, type: ao.type || root.type, fam: clampRating(ar), aliasOf: root.id, aliasKind: kind, region: areg,
      tm: ao.tm ?? root.tm, adult: ao.adult ?? root.adult, offensive: !!(ao.offensive ?? ao.vulgar), status: 'gen' });
    if (ai !== Math.max(typ, ar)) a.typ[tid] = ai;
    indexEntry(P, a); stats.aliases++;
  }
}
for (const [tid, t] of Object.entries(THEMES || {})) {
  const th = P.ix.theme.get(tid);
  if (!th) throw Error('no such theme: ' + tid);
  Object.assign(th, t); normThemeLevels(th);   // themes have no sensitive flag since 2026-11-27: sensitive: true becomes firstLevel [31, 31, 31] (model.js)
}
for (const [tid, ...members] of GROUPS || []) {
  const t = P.ix.theme.get(tid); if (!t) throw Error('GROUPS: no such theme ' + tid);
  const ids = members.map(m => {
    const [text, gloss] = m.split('|'), hit = sameText(P, text).filter(e => !e.aliasOf && e.typ[tid] !== undefined && (gloss === undefined || (e.gloss || '') === gloss));
    if (hit.length !== 1) throw Error(`GROUPS ${tid}: ${hit.length} words match "${m}"`);
    return hit[0].id;
  });
  t.groups = t.groups || [];
  const hits = [...new Set(ids.map(id => t.groups.find(g => g.includes(id))).filter(Boolean))], first = hits[0] || [];
  for (const id of ids) if (!first.includes(id)) first.push(id);
  for (const g of hits.slice(1)) { for (const id of g) if (!first.includes(id)) first.push(id); t.groups.splice(t.groups.indexOf(g), 1); }
  if (!hits.length) t.groups.push(first);
}
Object.assign(P.settings, SETTINGS || {});
for (const tid of Object.keys(DATA)) if (!P.ix.theme.get(tid).pop) console.log('UNRATED THEME', tid);
for (const tid of Object.keys(DATA)) if (!P.ix.theme.get(tid).ident) console.log('THEME WITHOUT IDENTIFIABILITY', tid);
reindex(P);
stampSave(P);
writeFileSync(LIB, serializeProject(P));
console.log(`${stats.made} words and ${stats.aliases} aliases added, ${stats.linked} existing words linked, ${stats.kept} links kept -> ${LIB.pathname.split("/").slice(-2).join("/")} (library v${P.lib.version})`);
{ const have = new Map(Object.entries(P.breaks || {})), need = new Set();
  for (const t of [...P.entries.filter(e => e.enabled).map(e => e.text), ...P.themes.map(t => t.name)]) for (const m of String(t).matchAll(/\p{L}[\p{L}']*\p{L}/gu)) { const w = m[0].toLowerCase(); if (w.replace(/'/g, '').length >= MIN_BREAK_LETTERS && !have.has(w)) need.add(w); }
  if (need.size) console.log(`${need.size} long words (8+ letters) have no line-break points yet: regenerate the export, then node tools/brk-tokens.mjs, agents under tools/gen/brk/BRIEF-brk.md, node tools/brk-merge.mjs todo`); }
const issues = validate(P).filter(i => i.sev !== 'info' || ['rating-vs-zipf'].includes(i.kind)).filter(i => !['thin', 'empty'].includes(i.kind));
const ids = new Set(Object.keys(DATA));
{ const done = new URL('./gen/rec/done.json', import.meta.url), seen = new Set(existsSync(done) ? JSON.parse(readFileSync(done, 'utf8')) : []);
  const fresh = P.entries.filter(e => !e.aliasOf && e.fam && (e.type || 'common') !== 'common' && !seen.has(e.id)).length;
  if (fresh) console.log(`${fresh} names (people, places, organisations, titles, acronyms) have no recognisability review yet: node tools/gen/rec-make.mjs, then agents under tools/gen/BRIEF-rec.md, then node tools/gen/rec-apply.mjs --apply`); }
for (const i of issues) {
  const e = i.entryId && P.ix.entry.get(i.entryId);
  const touched = !e || Object.keys(e.typ).some(t => ids.has(t)) || (e.aliasOf && Object.keys(P.ix.entry.get(e.aliasOf)?.typ || {}).some(t => ids.has(t)));
  if (touched || i.sev === 'error') console.log(i.sev, i.kind, i.msg);
}
