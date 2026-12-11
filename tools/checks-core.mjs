// The Checks the library gate runs (tools/gate.mjs steps b and i) and `npm run check` (tools/check-lib.mjs): one definition so the two cannot drift.
// Checks = js/validate.js over a loaded library, no frequency list, as the batch scripts run them.
// root is the repository (or a checked-out tree) whose js/ files are used; default: this repository.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = fileURLToPath(new URL('..', import.meta.url));
export const LIB = 'data/wordlist-en.project.json', BASELINE = 'tools/checks-baseline.json';

// Loads a library file and validates it. Returns { P, version, issues, unused } (issues: { sev, kind, msg, themeId?, entryId? }).
// unused: the keys of the allow lists (ALLOW_LISTS below) that no check found in this run, and the keys of the baseline's accept list that are
// no issue of it, each { file, name, key }: a key that keeps nothing off the list any more (ISSUES I45); not a key of something switched off. A check asks its list last, after
// everything else that would let the pair or the entry pass, so a key that was found is a key that did something. While the Checks run each
// list's `has` is watched; it is put back before this returns.
export async function loadAndCheck(file, root = HERE) {
  const imp = f => import(pathToFileURL(path.join(root, f)).href);
  const [{ parseProject }, { reindex }, { validate }] = await Promise.all([imp('js/store.js'), imp('js/model.js'), imp('js/validate.js')]);
  const P = parseProject(fs.readFileSync(file, 'utf8')); reindex(P);
  const lists = [];
  for (const [f, names] of Object.entries(ALLOW_LISTS)) { if (!fs.existsSync(path.join(root, f))) continue; const m = await imp(f); for (const name of names) if (m[name] instanceof Set) lists.push({ file: f, name, set: m[name], hit: new Set() }); }
  const has = Set.prototype.has; let issues;
  for (const l of lists) l.set.has = function (k) { const r = has.call(this, k); if (r) l.hit.add(k); return r; };
  try { issues = validate(P); } finally { for (const l of lists) delete l.set.has; }
  // A key that names a theme or an entry that is switched off is asleep, not dead: the checks pass over what is off, and the key counts again
  // when it is switched on (the decision it records still stands).
  const asleep = key => String(key).split('|').some(p => P.ix.entry.get(+p)?.enabled === false || P.ix.theme.get(p)?.enabled === false);
  const unused = lists.flatMap(l => [...l.set].filter(k => !l.hit.has(k) && !asleep(k)).map(key => ({ file: l.file, name: l.name, key })));
  let accept = []; try { accept = [...readAccept(root)]; } catch {}   // a tree with no baseline file has no accept list
  const have = new Set(issues.map(issueKey)); for (const key of accept) if (!have.has(key)) unused.push({ file: BASELINE, name: 'accept', key });
  return { P, version: P.lib.version, issues, unused };
}
// A key's identity, and its line in a report.
export const unusedId = u => u.name + '|' + u.key;
export const unusedLine = u => `${u.file} ${u.name}: ${typeof u.key === 'string' ? "'" + u.key + "'" : u.key}`;
// The keys that match nothing in the library now and are new as such: not among the keys that matched nothing in the base library (the change
// took away what the key was for: an entry deleted or merged, a theme renamed, the issue fixed), or not in the base's list at all (wasKey says
// whether the base had the key; a key added that matches nothing). Without wasKey only the first is asked (npm run check --diff: one set of lists).
export function deadKeys(nextUnused, baseUnused, wasKey = null) {
  const was = new Set((baseUnused || []).map(unusedId));
  return nextUnused.filter(u => !was.has(unusedId(u)) || (wasKey && !wasKey(u)));
}

// Files only npm test depends on (the tests, the other app and tool code they load or start, how files are checked out): for a change to these alone
// the gate runs step a, so a change that breaks the tests cannot pass as "nothing to check" (ISSUES T42).
export const TEST_FILE = f => f.startsWith('tests/') || f.startsWith('js/') || /^tools\/[^/]+\.mjs$/.test(f) || ['serve.mjs', 'package.json', 'package-lock.json', '.gitattributes'].includes(f);
// A baseline section maps kinds to counts. A count must be a whole number: a string ("50", "Infinity") would pass every `n > max` test by coercion
// and would not show as a raise (ISSUES T43). Returns the problems as text lines.
export const countProblems = (m, sec) => !m || typeof m !== 'object' || Array.isArray(m) ? [`${BASELINE} ${sec}: not a map of kinds to counts`]
  : Object.entries(m).filter(([, n]) => !Number.isInteger(n) || n < 0).map(([k, n]) => `${BASELINE} ${sec}.${k}: ${JSON.stringify(n)} is not a count (a whole number, 0 or more)`);
export const COUNT_SECTIONS = ['warn', 'contract'];
export const readBaseline = (root = HERE) => { const m = JSON.parse(fs.readFileSync(path.join(root, BASELINE), 'utf8')).warn, bad = countProblems(m, 'warn'); if (bad.length) throw new Error(bad.join('; ')); return m; };
// Issue keys (issueKey) Simon approved to appear new against the base: the gate does not fail on them. Adding one shows as "needs Simon's approval".
export const readAccept = (root = HERE) => new Set(JSON.parse(fs.readFileSync(path.join(root, BASELINE), 'utf8')).accept || []);

// Identity of an issue: severity + kind + location (theme / entry id) + `sub` where the check sets one (what the issue is about when the location
// alone does not say: the missing item of a complete set, the member of a group, words or letters of `long`, the other root of region-root-equiv;
// without it one fixed and another added at the same place cancelled out: ISSUES T48). The message is part of it only for an issue with no
// location, so a warning whose wording changes (an entry renamed, a clash group grown) stays the same issue. A key without sub reads as before,
// so the keys in the baseline's accept list stand. Still by position only: clash-big, located on the first member of its group.
export const issueKey = i => `${i.sev}|${i.kind}|${i.themeId ?? ''}|${i.entryId ?? ''}` + (i.sub != null && i.sub !== '' ? '|' + i.sub : '') + (i.themeId == null && i.entryId == null ? '|' + i.msg : '');

// Issues of `next` that `base` does not have, matched by identity as a multiset (info excluded unless withInfo; keys in `accept` left out).
export function newIssues(next, base, withInfo = false, accept = null) {
  const have = new Map();
  for (const i of base) have.set(issueKey(i), (have.get(issueKey(i)) || 0) + 1);
  const out = [];
  for (const i of next) {
    if (!withInfo && i.sev === 'info') continue;
    const k = issueKey(i), n = have.get(k) || 0;
    if (accept?.has(k)) continue;
    if (n) have.set(k, n - 1); else out.push(i);
  }
  return out;
}

// Counts per kind against the baseline: { errors, warn: [{ kind, n, max, status: 'OK' | 'OVER' | 'below', over }], info, over, below }.
export function summarize(issues, baseline) {
  const errors = issues.filter(i => i.sev === 'error'), cnt = {}, info = {};
  for (const i of issues) { if (i.sev === 'warn') cnt[i.kind] = (cnt[i.kind] || 0) + 1; else if (i.sev === 'info') info[i.kind] = (info[i.kind] || 0) + 1; }
  const kinds = [...new Set([...Object.keys(baseline), ...Object.keys(cnt)])].sort();
  const warn = kinds.map(kind => { const n = cnt[kind] || 0, max = baseline[kind] ?? 0; return { kind, n, max, status: n > max ? 'OVER' : n < max ? 'below' : 'OK', over: Math.max(0, n - max) }; });
  return { errors, warn, info, over: warn.filter(w => w.status === 'OVER'), below: warn.filter(w => w.status === 'below') };
}

export const where = i => [i.themeId != null ? 'theme ' + i.themeId : '', i.entryId != null ? 'entry ' + i.entryId : ''].filter(Boolean).join(', ');

// ----- rules of record on the diff between two libraries (gate step i; npm run check -- <file> --diff <base>) -----
// rev:   every entry added or changed against the base has status "rev" (CLAUDE.md "Changing the library" 3; ISSUES I11).
// plain: rule 8 (LIBRARY-RULES.md): a root with diacritics keeps its plain spelling as an alias. Checked on the roots the change touched (new,
//        text changed, or that had the plain alias in the base), so the known older gaps (tools/gen/plaincheck.mjs) do not block.
// kin:   (Simon, 2026-11-29) a root the change adds or retexts that the family-kin check pairs with another root is judged: kin set, or the pair
//        on js/family-allow.js (LIBRARY-RULES section 3, step 13). Needs next's issues (opt.issues).
// break: (Simon, 2026-11-29) every word of 8 or more letters in a root the change adds or retexts has a split line in the library (P.breaks)
//        (LIBRARY-RULES section 3, step 15); a word kept whole has a line with no hyphen (deadline=deadline). Needs the table (opt.breaks).
//        Since ISSUES T47 also on the aliases and shown texts the change adds or retexts (the game hyphenates those too; not on theme names: the
//        game's file has no break points for them), and a root that gets its first link counts as new for kin and break (it was never checked:
//        a root is checked only once it has links). An English library with no split points at all is reported, not skipped.
// Returns { notRev: [{ id, text, status, how }], lostPlain: [{ id, text, plain }], kinOpen: [{ id, text, other }], noBreak: [{ id, text, word, what }], lostBreaks }.
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const WORD = /\p{L}[\p{L}']*\p{L}|\p{L}/gu;   // as js/breaks.js
export function diffRules(base, next, plainText, opt = {}) {
  const old = new Map(base.entries.map(e => [e.id, e])), notRev = [], lostPlain = [], kinOpen = [], noBreak = [];
  const linked = e => Object.keys(e.typ || {}).length > 0;
  const fresh = new Set(next.entries.filter(e => { const o = old.get(e.id); return !e.aliasOf && linked(e) && (!o || o.text !== e.text || o.aliasOf || !linked(o)); }).map(e => e.id));
  const byId = new Map(next.entries.map(e => [e.id, e]));
  for (const i of opt.issues || []) if (i.kind === 'family-kin' && (fresh.has(i.entryId) || fresh.has(i.otherId))) {
    const [a, b] = fresh.has(i.entryId) ? [i.entryId, i.otherId] : [i.otherId, i.entryId];
    kinOpen.push({ id: a, text: byId.get(a)?.text, other: `${byId.get(b)?.text} ${b}` });
  }
  const english = (next.lang || 'en') === 'en';   // the break table is English only
  const brk = opt.breaks || (english ? new Set(Object.keys(next.breaks || {})) : null);
  const lostBreaks = !opt.breaks && english && !Object.keys(next.breaks || {}).length ? Object.keys(base.breaks || {}).length : 0;   // the base had split points, the change has none
  const needBreak = (id, text, what) => { for (const m of String(text).matchAll(WORD)) { const w = m[0].toLowerCase(); if (w.replace(/'/g, '').length >= 8 && !brk.has(w)) noBreak.push({ id, text, word: w, what }); } };
  if (brk && !lostBreaks) for (const e of next.entries) {
    const o = old.get(e.id);
    if (fresh.has(e.id)) needBreak(e.id, e.text, 'new root');
    else if (e.aliasOf && e.enabled !== false && (!o || o.text !== e.text || !o.aliasOf)) needBreak(e.id, e.text, 'new alias');
    if (!e.aliasOf) for (const [tid, s] of Object.entries(e.show || {})) if (typeof s === 'string' && o?.show?.[tid] !== s) needBreak(e.id, s, `new shown text of root`);
  }
  const aliasTexts = P => { const m = new Map(); for (const e of P.entries) if (e.aliasOf) { if (!m.has(e.aliasOf)) m.set(e.aliasOf, new Set()); m.get(e.aliasOf).add(e.text.toLowerCase()); } return m; };
  const hasPlain = (m, e) => m.get(e.id)?.has(plainText(e.text).toLowerCase());
  const am = aliasTexts(next), ao = aliasTexts(base);
  for (const e of next.entries) {
    const o = old.get(e.id), changed = !o || canon(o) !== canon(e);
    if (changed && e.status !== 'rev') notRev.push({ id: e.id, text: e.text, status: e.status, how: o ? 'changed' : 'added' });
    if (e.aliasOf || plainText(e.text) === e.text || hasPlain(am, e)) continue;
    if (!o || o.text !== e.text || o.aliasOf || hasPlain(ao, o)) lostPlain.push({ id: e.id, text: e.text, plain: plainText(e.text) });
  }
  return { notRev, lostPlain, kinOpen, noBreak, lostBreaks };
}
export const diffRuleLines = d => [
  ...d.notRev.map(x => `entry ${x.id} "${x.text}" was ${x.how} but has status "${x.status}": every entry a batch adds or changes gets "rev"`),
  ...d.lostPlain.map(x => `root ${x.id} "${x.text}" has diacritics but no plain spelling alias "${x.plain}" (rule 8)`),
  ...(d.kinOpen || []).map(x => `new root ${x.id} "${x.text}" and ${x.other} look like one word family (family-kin): set kin, or add the pair to js/family-allow.js (LIBRARY-RULES 3, step 13)`),
  ...(d.noBreak || []).map(x => `${x.what || 'new root'} ${x.id} "${x.text}": the word "${x.word}" (8+ letters) has no split points in the library (LIBRARY-RULES 3, step 15; set the word itself to keep it whole)`),
  ...(d.lostBreaks ? [`the library has no split points at all (the base has ${d.lostBreaks}): the export would write no break points`] : [])];

// ----- approvals: a baseline count raised or an allow-list key added needs Simon's approval (gate step j) -----
// Baselines: every section of tools/checks-baseline.json that maps kinds to counts (warn, contract). Allow lists: the Sets below.
export const ALLOW_LISTS = { 'js/family-allow.js': ['FAMILY_OK'], 'js/caselint-allow.js': ['CASE_OK'], 'js/caselint-words.js': ['LOWER_OK'], 'js/sense-allow.js': ['SENSE_OK'], 'js/theme-twin-allow.js': ['THEME_TWIN_OK'], 'js/offensive-allow.js': ['OFFENSIVE_OK'], 'js/offensive-words.js': ['OFFENSIVE_WORDS'] };
export function baselineRaises(oldB, newB) {
  const out = [];
  for (const [sec, m] of Object.entries(newB || {})) {
    if (Array.isArray(m)) { const was = new Set(oldB?.[sec] || []), add = m.filter(k => !was.has(k)); if (add.length) out.push(`${BASELINE} ${sec}: ${add.length} key${add.length === 1 ? '' : 's'} added (${add.slice(0, 3).join(', ')}${add.length > 3 ? ', ..' : ''})`); continue; }
    if (!m || typeof m !== 'object') continue;
    if (COUNT_SECTIONS.includes(sec)) out.push(...countProblems(m, sec));   // a count that is not a number is never a quiet raise (ISSUES T43)
    for (const [k, n] of Object.entries(m)) { const was = oldB?.[sec]?.[k] ?? 0; if (typeof n === 'number' && n > was) out.push(`${BASELINE} ${sec}.${k}: ${was} -> ${n}`); }
  }
  return out;
}
// Lists that feed a check from the other side (ISSUES T45). WORD_LISTS: the words a check looks for, so a word REMOVED makes the check weaker.
// STOP_LISTS: the words a check passes over, so a word ADDED makes it weaker (reported with allowAdds). A list that is new in a file, or a file that is
// new, is not reported: there is nothing to compare with.
export const WORD_LISTS = { 'js/offensive-words.js': ['OFFENSIVE_WORDS'], 'js/caselint-words.js': ['PROPER_WORDS', 'STYLE_WORDS'] };
export const STOP_LISTS = { 'js/family.js': ['FAMILY_STOP'], 'js/validate.js': ['NAME_STOP', 'SENSE_STOP', 'GLOSS_STOP'] };
export function listRemoves(file, name, oldSet, newSet) {
  if (!oldSet || !newSet) return [];
  const now = new Set(newSet), gone = [...oldSet].filter(k => !now.has(k));
  return gone.length ? [`${file} ${name}: ${gone.length} word${gone.length === 1 ? '' : 's'} removed, so its check finds less (${gone.slice(0, 5).join(', ')}${gone.length > 5 ? ', ..' : ''})`] : [];
}
export function allowAdds(file, name, oldSet, newSet) {
  const was = new Set(oldSet || []), added = [...(newSet || [])].filter(k => !was.has(k));   // a Set or an array (OFFENSIVE_WORDS)
  return added.length ? [`${file} ${name}: ${added.length} key${added.length === 1 ? '' : 's'} added (${added.slice(0, 5).join(', ')}${added.length > 5 ? ', ..' : ''})`] : [];
}
