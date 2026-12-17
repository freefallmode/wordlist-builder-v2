// Export contract check: the rules of GAME-CONTRACT.md (what the Word Safari game reads from the export, and which values break it), checked
// on an export file. Each rule below names the GAME-CONTRACT.md table or section it comes from.
//   error: the game crashes or silently drops something (a theme, an alias, a link). Always fails.
//   warn:  play is skewed. Gated per kind against the "contract" section of tools/checks-baseline.json (a kind not listed counts as 0).
//   info:  how the game reads something, often right by design (contract-root-region). Counted and reported, not gated.
//
// Run: node tools/export-contract.mjs [export.json] [--baseline <file>] [--diff <other export.json>] [--kind <k>] [--json]
//   export.json  default data/export/wordlist-game-family.json
//   --baseline   default tools/checks-baseline.json of this repository (its "contract" counts and its "accept" list)
//   --diff f     also list the warnings new by identity compared with another export (contractKey: kind and what it is about, not the row number),
//                so one warning fixed and another added do not cancel in the count; a key in the baseline's accept list is left out (ISSUES T46)
//   --kind k     list every issue of one kind
// Exit 0: no errors, no warning kind over its baseline, and with --diff no new warning; 1 otherwise; 2 usage.
// Used by tools/gate.mjs (step h, on the freshly made export) and by npm run check -- <file> --export.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIND_NAMES = ['category', 'place', 'property', 'wordplay', 'compound', 'people', 'name'];   // Top level: kindNames, exactly these (people and name from library v523, game g30)
export const TOP_KEYS = ['lib', 'regions', 'regionBits', 'kindNames', 'themeFields', 'themes', 'entries', 'linkFields', 'shown', 'shownUK', 'nameWordLinks', 'nameThemeLinks'];
export const THEME_COLUMNS = ['id', 'name', 'parent', 'flags', 'popularity', 'kind', 'rule', 'difficulty', 'breaks', 'firstLevel', 'mustLevels'];   // Themes table: the fields the game reads (a missing one throws); firstLevel since generator g28, mustLevels since g29
export const ENTRY_COLUMNS = ['text', 'pos', 'type', 'flags', 'familiarity', 'regions', 'regionsHi', 'root', 'clash', 'linkCount', 'links', 'breaks', 'firstLevel'];   // Entries table (zipf is optional: not written since library v520, generator g29 does not read it; checked when present)
export const LINK_FIELDS = ['theme', 'difficulty', 'typicality', 'shown'];   // Links table: the full-JSON reader assumes stride 4 in this order
export const MAX_DEPTH = 40, NAME_MAX = 30, MIN_WORDS = 4;
const T_ADULT = 1, T_GROUP = 32;                                     // theme flags the game hard-codes (Themes: flags)
const T_ALL = 1023;   // every theme bit GAME-CONTRACT.md names: 1 adult ... 128 foreign, 256 offensive, 512 starter (2026-12-17) (the range stopped at 255, so an export with an offensive theme was 'not a bit mask': ISSUES T59)
const E_DROP = 1 | 8, E_SPELLING = 16, E_REGIONAL = 64, E_SYNONYM = 512;              // entry flags: adult and offensive (8, called vulgar until 2026-11-22) are dropped (game g25 holds sensitive, 2, back to the plan's sensitive start level instead); spelling / regional pick the dialect text

// Themes: rule. The game's wordplay grammar lives in js/model.js (parseRule), shared with js/validate.js; see wordplayRuleIssues below.
import { parseRule } from '../js/model.js';
import { offensivePiece } from '../js/offensive.js';
export { parseRule };

// ----- Themes: rule (wordplay rule grammar and the tested rules' data; batch v414, game g24) -----
// rule: a wordplay or compound theme whose rule is not in the game's grammar never plays: an error (`contract-rule-unknown`; it was a warning
// until v414). reversible: the game's test is "the reversed text is a different library word; palindromes don't count", so a member whose
// reverse is no word of the export (any row, root or alias) is a member the game would not accept (`contract-reversible-missing`, warning).
export function wordplayRuleIssues(X, { add, err, tName, cKind, cRule, ownerOf, shownRoot }) {
  const themes = X.themes, ent = X.entries, links = ent.links, shown = Array.isArray(X.shown) ? X.shown : [];
  const rev = new Set();
  for (let i = 0; i < themes.length; i++) {
    const r = themes[i]; if (!Array.isArray(r) || !(r[cKind] === 3 || r[cKind] === 4)) continue;
    const pr = parseRule(r[cRule]);
    if (pr.state === 'unknown' && r[cRule]) err('contract-rule-unknown', `the ${KIND_NAMES[r[cKind]]} rule "${r[cRule]}" is not in the game's grammar: the theme is silently never used`, tName(i));
    else if (pr.state !== 'ok') err('contract-rule', `the ${KIND_NAMES[r[cKind]]} rule ${JSON.stringify(r[cRule])} ${r[cRule] ? 'has a bad argument' : 'is empty'}: the theme is silently never used`, tName(i));
    else if (r[cRule] === 'reversible') rev.add(i);
  }
  if (!rev.size) return;
  // known (slimAliases): the texts of the alias rows left out are still words of the library, so a reverse found there counts (ISSUES T46)
  const words = new Set([...ent.text, ...(Array.isArray(X.known) ? X.known : [])].map(t => String(t).toLowerCase()));
  for (let l = 0; l < ownerOf.length; l++) {
    const t = links[4 * l], i = ownerOf[l]; if (!rev.has(t) || !shownRoot[i]) continue;
    const sh = links[4 * l + 3], text = String(sh ? shown[sh - 1]?.[0] : ent.text[i]).toLowerCase(), back = [...text].reverse().join('');
    if (back === text || !words.has(back)) add('warn', 'contract-reversible-missing', `"${text}" reversed is "${back}", ${back === text ? 'the same word (a palindrome)' : 'which is no word of the export'}: the game's reversible test fails`, `link ${l} (entry ${i} ${ent.text[i]}) in ${tName(t)}`);
  }
}

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isNum = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
// firstLevel (Themes, Entries): null, or 3 values [easy, medium, hard], each null or a whole number of 1 or more
const firstLevelOk = v => v === null || (Array.isArray(v) && v.length === 3 && v.every(x => x === null || isInt(x, 1, 1e6)));
// mustLevels (Themes): null, or 3 sorted lists of whole numbers of 1 or more
const mustLevelsOk = v => v === null || (Array.isArray(v) && v.length === 3 && v.every(l => Array.isArray(l) && l.every((x, k) => isInt(x, 1, 1e6) && (!k || l[k - 1] <= x))));

// Checks an export object. Returns issues { sev, kind, msg, at }; at is a short location ("theme 12 fruits", "entry 345 apple", "link 99").
export function checkContract(X) {
  const out = [], add = (sev, kind, msg, at = '') => out.push({ sev, kind, msg, at });
  const err = (kind, msg, at) => add('error', kind, msg, at);

  // ----- Top level -----
  if (!X || typeof X !== 'object') { err('contract-top', 'the export is not a JSON object'); return out; }
  for (const k of TOP_KEYS) if (X[k] === undefined) err('contract-top', `the top-level key "${k}" is missing`);
  if (!X.lib || typeof X.lib !== 'object' || !Number.isInteger(X.lib.version)) err('contract-top', 'lib must be an object with an integer version (a missing lib throws)');
  if (!Array.isArray(X.regions) || !X.regions.includes('UK') || !X.regions.includes('US')) err('contract-top', 'regions must contain "UK" and "US", or no variants appear');
  if (!isInt(X.regionBits, 1, 31)) err('contract-top', `regionBits is ${JSON.stringify(X.regionBits)}; it must be at most 31`);
  if (JSON.stringify(X.kindNames) !== JSON.stringify(KIND_NAMES)) err('contract-top', `kindNames must be exactly ${KIND_NAMES.join(', ')}`);
  const tf = Array.isArray(X.themeFields) ? X.themeFields : [], ent = X.entries && typeof X.entries === 'object' ? X.entries : {};
  for (const c of THEME_COLUMNS) if (!tf.includes(c)) err('contract-columns', `themeFields has no "${c}" column (the game throws)`);
  for (const c of ENTRY_COLUMNS) if (!Array.isArray(ent[c])) err('contract-columns', `entries has no "${c}" column`);
  if (JSON.stringify(X.linkFields) !== JSON.stringify(LINK_FIELDS)) err('contract-columns', `linkFields must be exactly ${LINK_FIELDS.join(', ')} (the full-JSON reader assumes this order)`);
  if (out.length) return out;   // the rest needs the structure

  const themes = Array.isArray(X.themes) ? X.themes : [], nT = themes.length, col = c => tf.indexOf(c);
  const [cId, cName, cParent, cFlags, cPop, cKind, cRule, cDiff, cBreaks, cFirst, cMust] = THEME_COLUMNS.map(col);
  const n = ent.text.length, links = ent.links, nL = Math.floor(links.length / 4), shown = Array.isArray(X.shown) ? X.shown : [];
  for (const c of ENTRY_COLUMNS) if (c !== 'links' && ent[c].length !== n) err('contract-columns', `entries.${c} has ${ent[c].length} values for ${n} entries`);
  if (out.length) return out;

  // ----- Entries: linkCount (sum equals links/4), and which themes have links -----
  let sum = 0; for (let i = 0; i < n; i++) { const c = ent.linkCount[i]; if (!isInt(c, 0, 1e9)) err('contract-entry', `linkCount ${JSON.stringify(c)} is not a whole number`, `entry ${i}`); else sum += c; }
  if (links.length % 4 || sum !== links.length / 4) { err('contract-links', `the linkCount values add up to ${sum}, but links holds ${links.length / 4} links: every later entry's links would shift`); return out; }
  const linked = new Uint8Array(nT), ownerOf = new Int32Array(nL);
  for (let i = 0, l = 0; i < n; i++) for (let k = 0; k < ent.linkCount[i]; k++, l++) { ownerOf[l] = i; const t = links[4 * l]; if (isInt(t, 0, nT - 1)) linked[t] = 1; }
  for (let i = 0; i < n; i++) if (ent.root[i] && ent.linkCount[i] !== 0) err('contract-alias-links', `an alias row has linkCount ${ent.linkCount[i]}; aliases carry no links (the game never reads them)`, `entry ${i} ${ent.text[i]}`);

  // ----- Themes -----
  const ids = new Map(), tName = i => `theme ${i} ${themes[i]?.[cId]}`;
  for (let i = 0; i < nT; i++) {
    const r = themes[i];
    if (!Array.isArray(r) || r.length < tf.length) { err('contract-theme', `the row has ${Array.isArray(r) ? r.length : 'no'} values for ${tf.length} fields`, `theme ${i}`); continue; }
    const id = r[cId];
    if (typeof id !== 'string' || !id.trim()) err('contract-theme-id', 'the id is empty (wordplay @id rules find nothing)', tName(i));
    else { const k = id.toLowerCase(); if (ids.has(k)) err('contract-theme-id', `the id is also theme ${ids.get(k)}'s (rules match ids case-insensitively, first match)`, tName(i)); else ids.set(k, i); }
    if (typeof r[cName] !== 'string' || !r[cName].trim()) err('contract-theme-name', 'the name is empty (a blank name is shown)', tName(i));
    else if ([...r[cName]].length > NAME_MAX) err('contract-theme-name', `the name "${r[cName]}" has ${[...r[cName]].length} characters; at most ${NAME_MAX}`, tName(i));
    const p = r[cParent];
    if (!(p === -1 || isInt(p, 0, nT - 1)) || p === i) err('contract-parent', `parent ${JSON.stringify(p)} is not -1 or another theme's index (an index past the end crashes at load)`, tName(i));
    if (!isInt(r[cFlags], 0, T_ALL)) err('contract-theme', `flags ${JSON.stringify(r[cFlags])} is not a theme bit mask`, tName(i));
    if (!isInt(r[cKind], 0, KIND_NAMES.length - 1)) err('contract-kind', `kind ${JSON.stringify(r[cKind])} is not an index into kindNames`, tName(i));
    const playable = !(r[cFlags] & (T_ADULT | T_GROUP)) && linked[i];   // Cross-field rules: playable = not a group, not adult (and it has words)
    if (playable) {
      if (!isInt(r[cPop], 1, 5)) err('contract-popularity', `popularity ${JSON.stringify(r[cPop])} on a playable theme; 1-5 (0: the theme never plays)`, tName(i));
      if (!isNum(r[cDiff], 1, 5)) err('contract-difficulty', `difficulty ${JSON.stringify(r[cDiff])} on a playable theme; 1.0-5.0`, tName(i));
    }
    // Themes: firstLevel (null on group rows) and mustLevels (only on playable themes: not a group, not adult, popularity at least 1; none below that mode's firstLevel)
    const fl = r[cFirst], ml = r[cMust];
    if (!firstLevelOk(fl)) err('contract-first-level', `firstLevel ${JSON.stringify(fl)} is not null or 3 values [easy, medium, hard], each null or a whole number of 1 or more`, tName(i));
    else if (fl !== null && (r[cFlags] & T_GROUP)) err('contract-first-level', `firstLevel ${JSON.stringify(fl)} on a group row; a group has none (null)`, tName(i));
    if (!mustLevelsOk(ml)) err('contract-must-levels', `mustLevels ${JSON.stringify(ml)} is not null or 3 sorted lists [easy, medium, hard] of whole numbers of 1 or more`, tName(i));
    else if (ml !== null) {
      if ((r[cFlags] & (T_ADULT | T_GROUP)) || !isInt(r[cPop], 1, 5)) err('contract-must-levels', `mustLevels ${JSON.stringify(ml)} on a theme that cannot play (a group, adult, or popularity below 1): the game cannot place it`, tName(i));
      else if (firstLevelOk(fl) && fl !== null) ml.forEach((l, m) => { const low = l.filter(x => fl[m] !== null && x < fl[m]); if (low.length) err('contract-must-levels', `must level ${low.join(', ')} in ${['easy', 'medium', 'hard'][m]} is below the theme's first level there, ${fl[m]}`, tName(i)); });
    }
    // wordplay, compound: exact, and need a rule in the game's grammar (wordplayRuleIssues, after the links)
    breaksOk(r[cBreaks], r[cName], `theme name breaks`, tName(i));
  }
  // @id targets (after every id is known), parent cycles and depth
  for (let i = 0; i < nT; i++) {
    const r = themes[i]; if (!Array.isArray(r)) continue;
    if (r[cKind] === 3 || r[cKind] === 4) { const { ref } = parseRule(r[cRule]); if (ref && !ids.has(ref.toLowerCase())) err('contract-rule', `the rule "${r[cRule]}" names @${ref}, which is no theme's id`, tName(i)); }
    let d = 0, p = r[cParent];
    while (p !== -1 && isInt(p, 0, nT - 1) && d <= MAX_DEPTH + 1 && p !== i) { d++; p = themes[p]?.[cParent]; }
    if (p === i) err('contract-parent', 'the parent chain comes back to the theme itself (a cycle corrupts the ancestors)', tName(i));
    else if (d > MAX_DEPTH) err('contract-parent', `more than ${MAX_DEPTH} ancestors (the game reads at most ${MAX_DEPTH})`, tName(i));
  }

  // ----- Entries -----
  const eName = i => `entry ${i} ${ent.text[i]}`;
  function breaksOk(b, text, what, at) {   // Entries: breaks, integer offsets inside the word
    const len = typeof text === 'string' ? text.length : 0;
    if (!Array.isArray(b) || b.some(x => !isInt(x, 1, len - 1))) err('contract-breaks', `${what} ${JSON.stringify(b)} are not whole-number offsets inside "${text}"`, at);
  }
  const isRoot = new Uint8Array(n), shownRoot = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const text = ent.text[i];
    if (typeof text !== 'string' || !text.trim()) err('contract-text', 'the text is empty (a blank balloon)', `entry ${i}`);
    if (!isInt(ent.pos[i], 0, 4)) err('contract-pos', `pos ${JSON.stringify(ent.pos[i])}; 0-4`, eName(i));
    // slimColumns (Simon, 2026-11-29): familiarity is 0 on an alias row the game cannot show. One it can show (spelling, regional or synonym, not adult
    // or offensive) keeps 1-5: the game takes it into the word's band, and 0 there would read as 1 (GAME-CONTRACT.md Size cuts; ISSUES T46)
    const showable = (ent.flags[i] & (E_SPELLING | E_REGIONAL | E_SYNONYM)) && !(ent.flags[i] & E_DROP), zeroOk = X.options?.slimColumns && ent.root[i] !== 0 && !showable;
    if (!isInt(ent.familiarity[i], zeroOk ? 0 : 1, 5)) err('contract-familiarity', `familiarity ${JSON.stringify(ent.familiarity[i])}; 1-5 on every root${X.options?.slimColumns ? ' and on an alias the game can show (0 only on an alias it cannot: slimColumns)' : ' and alias'}`, eName(i));
    // Entries: type, an index into typeNames (0 means common)
    if (!isInt(ent.type[i], 0, Array.isArray(X.typeNames) && X.typeNames.length ? X.typeNames.length - 1 : 1e6)) err('contract-type', `type ${JSON.stringify(ent.type[i])} is not a type number${Array.isArray(X.typeNames) ? ' (0 to ' + (X.typeNames.length - 1) + ')' : ''}; only 0 counts as a common word`, eName(i));
    // Entries: firstLevel, the shape here; an alias carries its root's (below, after every root is known)
    if (!firstLevelOk(ent.firstLevel[i])) err('contract-first-level', `firstLevel ${JSON.stringify(ent.firstLevel[i])} is not null or 3 values [easy, medium, hard], each null or a whole number of 1 or more`, eName(i));
    const ro = ent.root[i];
    if (ro === 0) isRoot[i] = 1;
    else if (!isInt(ro, 1, n) || ro - 1 === i) err('contract-root', `root ${JSON.stringify(ro)} is not 0 or another entry's 1-based row (the alias is silently dropped)`, eName(i));
    else if (ent.root[ro - 1] !== 0) err('contract-root', `root ${ro} points at an alias, not a root (chains aren't followed: the alias is silently dropped)`, eName(i));
    if (!isInt(ent.clash[i], 0, 1e9)) err('contract-clash', `clash ${JSON.stringify(ent.clash[i])}; 0 or more`, eName(i));
    if (ent.zipf && !isInt(ent.zipf[i], 0, 74)) err('contract-zipf', `zipf ${JSON.stringify(ent.zipf[i])}; 0-74 (zipf x10)`, eName(i));
    breaksOk(ent.breaks[i], text, 'breaks', eName(i));
  }
  // Entries: firstLevel, an alias carries its root's (the game compares the two; a difference holds the alias text back to other levels than its word)
  for (let i = 0; i < n; i++) { const ro = ent.root[i]; if (isInt(ro, 1, n) && ent.root[ro - 1] === 0 && JSON.stringify(ent.firstLevel[i]) !== JSON.stringify(ent.firstLevel[ro - 1]))
    add('warn', 'contract-alias-first-level', `firstLevel ${JSON.stringify(ent.firstLevel[i])} differs from its root's (${ent.text[ro - 1]}: ${JSON.stringify(ent.firstLevel[ro - 1])}); an alias carries its root's`, eName(i)); }
  // ----- Links -----
  for (let l = 0; l < nL; l++) {
    const [t, d, ty, sh] = links.slice(4 * l, 4 * l + 4), at = `link ${l} (${eName(ownerOf[l])})`;
    if (!isInt(t, 0, nT - 1)) { err('contract-link', `theme ${JSON.stringify(t)} is not a theme index`, at); continue; }
    if (!isNum(d, 1, 5)) err('contract-link', `difficulty ${JSON.stringify(d)}; 1.0-5.0`, at);
    if (!isInt(ty, 1, 5)) err('contract-link', `typicality ${JSON.stringify(ty)}; 1-5`, at);
    if (!isInt(sh, 0, shown.length)) err('contract-link', `shown ${JSON.stringify(sh)}; 0 to ${shown.length}`, at);
    const i = ownerOf[l], playable = !(themes[t][cFlags] & (T_ADULT | T_GROUP));
    if (isRoot[i] && playable && !(ent.flags[i] & E_DROP)) shownRoot[i] = 1;   // Cross-field rules: shown words
  }
  // ----- Top level: shown, shownUK, nameWordLinks, nameThemeLinks -----
  shown.forEach((s, k) => { if (!Array.isArray(s) || typeof s[0] !== 'string' || !s[0].trim()) err('contract-shown', `shown[${k}] has no text (a blank balloon)`, `shown ${k}`); else { if (!isInt(s[1], 0, 4)) err('contract-shown', `shown[${k}] "${s[0]}" has pos ${JSON.stringify(s[1])}; 0-4`, `shown ${k}`); breaksOk(s[2], s[0], 'shown text breaks', `shown text ${k + 1} "${s[0]}"`); } });
  // Top level: known (slimAliases), the texts of the alias rows left out; the game's theme-name and clash lookups read them
  if (X.known !== undefined && (!Array.isArray(X.known) || X.known.some(t => typeof t !== 'string' || !t.trim()))) err('contract-known', 'known must be a list of non-empty texts');
  else if (X.options?.slimAliases && X.known === undefined) err('contract-known', 'the export leaves alias rows out (options.slimAliases) but has no known list: the theme-name and clash lookups lose their texts');
  (X.shownUK || []).forEach((p, k) => { if (!Array.isArray(p) || !isInt(p[0], 0, nL - 1) || !isInt(p[1], 1, shown.length)) err('contract-shown', `shownUK[${k}] ${JSON.stringify(p)} needs a link number and an index+1 into shown`, `shownUK ${k}`); });
  (X.nameWordLinks || []).forEach((l, k) => { if (!isInt(l, 0, nL - 1)) err('contract-shown', `nameWordLinks[${k}] ${JSON.stringify(l)} is not a link number`, `nameWordLinks ${k}`); });
  (X.nameThemeLinks || []).forEach((p, k) => { if (!Array.isArray(p) || !isInt(p[0], 0, nL - 1) || !isInt(p[1], 0, nT - 1)) err('contract-shown', `nameThemeLinks[${k}] ${JSON.stringify(p)} needs a link number and a theme index`, `nameThemeLinks ${k}`); });

  wordplayRuleIssues(X, { add, err, tName, cKind, cRule, ownerOf, shownRoot });   // Themes: rule

  // ----- Warnings: what skews play -----
  const ukI = X.regions.indexOf('UK'), usI = X.regions.indexOf('US'), bits = X.regionBits;
  const has = (i, r) => r < bits ? !!(ent.regions[i] & (1 << r)) : !!(ent.regionsHi[i] & (1 << (r - bits)));
  const dial = new Map();   // root row -> { uk: [], us: [] } display aliases
  for (let i = 0; i < n; i++) {
    // Entries: regions on a root raise its band (game g24, DynWord.RegionRaise): right for a regional word with no same-sense equivalent, so info;
    // a regional root that has one is the Checks' warning region-root-equiv (js/validate.js).
    if (isRoot[i]) { if (ent.regions[i] || ent.regionsHi[i]) add('info', 'contract-root-region', 'a root with regions: the game counts it as harder (+1 UK- or US-only, +2 other regions only) and shows it to everyone; fine for a regional word with no same-sense equivalent', eName(i)); continue; }
    if (ent.flags[i] & E_DROP || !isInt(ent.root[i], 1, n)) continue;
    const uk = has(i, ukI), us = has(i, usI), sp = ent.flags[i] & E_SPELLING, rg = ent.flags[i] & E_REGIONAL;
    if ((sp || rg) && uk && us) add('warn', 'contract-alias-dialect', 'an alias tagged both UK and US (the game makes it British only)', eName(i));
    const d = dial.get(ent.root[i] - 1) || { uk: [], us: [] }; dial.set(ent.root[i] - 1, d);
    if ((sp || rg) && uk) d.uk.push(ent.text[i]); if (sp && us) d.us.push(ent.text[i]);   // Entries: flags (16 or 64 with UK: British text; 16 with US: American text)
  }
  for (const [r, d] of dial) for (const k of ['uk', 'us']) if (d[k].length > 1) add('warn', 'contract-alias-dialect', `${d[k].length} ${k.toUpperCase()} display aliases (${d[k].join(', ')}): the first in row order wins`, eName(r));
  const seen = new Map();
  for (let i = 0; i < n; i++) if (shownRoot[i]) {
    const k = ent.text[i].toLowerCase();
    // Two senses of one text are normal (4,383 rows at v411); the lookup by text keeps the first, which changes a result only when the first
    // row is not common (type 0) and this one is: the everyday word is then never a split half. Only those are reported.
    if (!seen.has(k)) seen.set(k, i);
    else if (ent.type[seen.get(k)] !== 0 && ent.type[i] === 0 && /^[a-z]{3,}$/.test(k)) add('warn', 'contract-dup-root', `the same lower-case text as ${eName(seen.get(k))}, typed ${X.typeNames?.[ent.type[seen.get(k)]] ?? ent.type[seen.get(k)]}: lookup by text keeps that first row, so this common word never counts as an everyday split half`, eName(i));
    if (ent.type[i] !== 0 && /^[a-z]{3,}$/.test(ent.text[i])) add('warn', 'contract-type-common', `a lower-case single word typed ${X.typeNames?.[ent.type[i]] ?? ent.type[i]}: only type 0 (common) counts as an everyday split half`, eName(i));
  }
  const usable = new Map();   // Cross-field rules: theme size, counted on shown roots (the game's band, gap and shape filters can only lower it)
  for (let l = 0; l < nL; l++) { const i = ownerOf[l]; if (!shownRoot[i]) continue; const t = links[4 * l]; if (!usable.has(t)) usable.set(t, new Set()); usable.get(t).add(i); }
  for (let t = 0; t < nT; t++) if (linked[t] && !(themes[t][cFlags] & (T_ADULT | T_GROUP))) {
    const k = usable.get(t)?.size || 0;
    if (k < MIN_WORDS) add('warn', 'contract-thin', `${k} usable word${k === 1 ? '' : 's'} (shown roots: not adult or offensive); a theme needs at least ${MIN_WORDS}`, tName(t));
  }
  // Distinct words (_WS_ report, Simon 2026-12-09): the game shows one member of a clash group per level, never two words whose shown texts share a word
  // (lead singer / backup singer), no shown text with a word of the theme name, and no link in nameWordLinks (the game never picks those). A greedy count of the members
  // left that are pairwise compatible; under MIN_WORDS the theme cannot fill a level. Fix with short shown texts, more members, or a flag.
  const STOP = new Set(['and', 'the', 'of', 'in', 'on', 'for', 'with', 'to', 'de', 'la', 'le', 'el']);
  // A plural the stem gets wrong also gives its singular (ISSUES B42, as nameAlts in js/validate.js): cookies -> cooky and cookie, gases -> gase and ga (the stem of gas), scarves -> scarf, potatoes -> potato.
  const stem = w => w.replace(/ies$/, 'y').replace(/(?<=[^s])s$/, '');
  const alts = w => /ies$/.test(w) ? [w.slice(0, -1)] : /zzes$/.test(w) ? [w.slice(0, -2), w.slice(0, -3)] : /[sz]es$/.test(w) ? [stem(w.slice(0, -2))] : /ves$/.test(w) ? [w.slice(0, -3) + 'f', w.slice(0, -3) + 'fe'] : /oes$/.test(w) ? [w.slice(0, -2)] : [];
  const toks = str => String(str).toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/).filter(w => w.length >= 3 && !STOP.has(w)).flatMap(w => [stem(w), ...alts(w)]);
  const never = new Set(X.nameWordLinks || []), perTheme = new Map();   // nameWordLinks: links the game never picks (GAME-CONTRACT.md); they counted as usable members here (ISSUES T60)
  for (let l = 0; l < nL; l++) { const i = ownerOf[l]; if (!shownRoot[i]) continue; const t = links[4 * l], sh = links[4 * l + 3];
    if (!perTheme.has(t)) perTheme.set(t, []); perTheme.get(t).push({ i, l, text: sh ? shown[sh - 1]?.[0] : ent.text[i] }); }
  for (const [t, mem0] of perTheme) {
    if (!linked[t] || (themes[t][cFlags] & (T_ADULT | T_GROUP)) || (usable.get(t)?.size || 0) < MIN_WORDS) continue;   // thin themes are contract-thin already
    const nameT = new Set(toks(themes[t][cName]));
    const mem = mem0.map(m => ({ ...m, tk: new Set(toks(m.text)) })).filter(m => !never.has(m.l) && ![...m.tk].some(w => nameT.has(w)));
    const clashes = (a, b) => (ent.clash[a.i] && ent.clash[a.i] === ent.clash[b.i]) || [...a.tk].some(w => b.tk.has(w));
    const deg = mem.map(a => mem.filter(b => b !== a && clashes(a, b)).length);
    const order = mem.map((_, k) => k).sort((x, y) => deg[x] - deg[y]), taken = [];
    for (const k of order) if (taken.every(j => !clashes(mem[j], mem[k]))) taken.push(k);
    if (taken.length < MIN_WORDS) add('warn', 'contract-distinct', `${taken.length} distinct word${taken.length === 1 ? '' : 's'} of ${mem0.length} usable (one per clash group, no two shown texts sharing a word, none with a theme-name word); a level needs ${MIN_WORDS}`, tName(t));
  }
  // Line breaks (DESIGN-entries.md 3.8): no break may leave an offensive piece on either side (cock|tail, Hitch|cock). Entry texts, shown texts and theme names
  // that are not offensive themselves; fix one by changing the word's split points in the library (breaks).
  const pieces = (text, brk, at) => { for (const b of Array.isArray(brk) ? brk : []) { const l = text.slice(0, b).match(/[\p{L}']+$/u)?.[0], r = text.slice(b).match(/^[\p{L}']+/u)?.[0], w = (l && offensivePiece(l)) || (r && offensivePiece(r)); if (w) { add('warn', 'contract-offensive-break', `the break ${text.slice(0, b)}-${text.slice(b)} leaves the offensive piece "${w}"`, at); return; } } };
  for (let i = 0; i < n; i++) if (!(ent.flags[i] & 8)) pieces(String(ent.text[i]), ent.breaks[i], eName(i));
  shown.forEach((x, j) => { if (Array.isArray(x)) pieces(String(x[0]), x[2], `shown text ${j + 1} "${x[0]}"`); });
  for (let t = 0; t < nT; t++) if (!(themes[t][cFlags] & 256)) pieces(String(themes[t][cName]), themes[t][cBreaks], tName(t));
  return out;
}

// What an issue is about, without the row numbers, which shift when a row is added before it: "entry 345 apple" is "entry apple", "link 99 (entry 345
// apple) in theme 12 fruits" is "link (entry apple) in theme fruits". With the severity and kind this is the issue's identity (ISSUES T46).
export const contractKey = i => `${i.sev}|${i.kind}|${String(i.at || '').replace(/\b(theme|entry|link|shown text|shownUK|shown|nameWordLinks|nameThemeLinks) \d+/g, '$1')}`;
// Warnings of `next` that `base` does not have, matched by identity as a multiset (two roots may share a text); keys in `accept` are left out.
// As newIssues in tools/checks-core.mjs does for the Checks.
export function newContractIssues(next, base, accept = null) {
  const have = new Map(); for (const i of base) if (i.sev === 'warn') { const k = contractKey(i); have.set(k, (have.get(k) || 0) + 1); }
  const out = [];
  for (const i of next) { if (i.sev !== 'warn') continue; const k = contractKey(i), c = have.get(k) || 0; if (c) have.set(k, c - 1); else if (!accept?.has(k)) out.push(i); }
  return out;
}
// Can the two be compared? Not when the other export is too old for this checker to read (it stops at the structure): every warning would look new.
export const contractReadable = issues => !issues.some(i => i.kind === 'contract-top' || i.kind === 'contract-columns' || i.kind === 'contract-links');

// Counts per kind against the baseline section: { errors, warn: [{ kind, n, max, status }], info: { kind: n }, over, below, byKind: Map(kind -> issues) }.
// Info is counted, never gated (as the Checks' info in tools/checks-core.mjs summarize).
export function contractSummary(issues, baseline = {}) {
  const byKind = new Map(); for (const i of issues) { if (!byKind.has(i.kind)) byKind.set(i.kind, []); byKind.get(i.kind).push(i); }
  const errors = issues.filter(i => i.sev === 'error'), cnt = {}, info = {};
  for (const i of issues) { if (i.sev === 'warn') cnt[i.kind] = (cnt[i.kind] || 0) + 1; else if (i.sev === 'info') info[i.kind] = (info[i.kind] || 0) + 1; }
  const warn = [...new Set([...Object.keys(baseline), ...Object.keys(cnt)])].sort().map(kind => { const n = cnt[kind] || 0, max = baseline[kind] ?? 0; return { kind, n, max, status: n > max ? 'OVER' : n < max ? 'below' : 'OK' }; });
  return { errors, warn, info, over: warn.filter(w => w.status === 'OVER'), below: warn.filter(w => w.status === 'below'), byKind };
}

// Text report: counts per kind with up to `ex` examples each.
export function contractReport(sum, ex = 3) {
  const L = [], line = i => `${i.at ? i.at + ': ' : ''}${i.msg}`;
  const errKinds = [...sum.byKind].filter(([, l]) => l[0].sev === 'error');
  L.push(`errors: ${sum.errors.length}${errKinds.length ? ' (' + errKinds.map(([k, l]) => `${k} ${l.length}`).join(', ') + ')' : ''}`);
  for (const [k, l] of errKinds) for (const i of l.slice(0, ex)) L.push(`  [error] ${k}: ${line(i)}`);
  L.push('warnings (count / baseline): ' + (sum.warn.map(w => `${w.kind} ${w.n}/${w.max}${w.status === 'OVER' ? ' OVER' : w.status === 'below' ? ' (below: lower it)' : ''}`).join(', ') || 'none'));
  L.push('info (not gated): ' + (Object.entries(sum.info || {}).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'));
  for (const w of sum.warn) for (const i of (sum.byKind.get(w.kind) || []).filter(i => i.sev === 'warn').slice(0, ex)) L.push(`  [warn] ${w.kind}: ${line(i)}`);
  return L;
}

// A count must be a whole number: a string would pass `n > max` by coercion (ISSUES T43; the same rule as countProblems in tools/checks-core.mjs).
export const readContractBaseline = file => {
  const m = JSON.parse(fs.readFileSync(file, 'utf8')).contract || {};
  const bad = typeof m !== 'object' || Array.isArray(m) ? ['contract: not a map of kinds to counts'] : Object.entries(m).filter(([, n]) => !Number.isInteger(n) || n < 0).map(([k, n]) => `contract.${k}: ${JSON.stringify(n)} is not a count (a whole number, 0 or more)`);
  if (bad.length) throw new Error(`${file}: ${bad.join('; ')}`);
  return m;
};

// ---------- CLI ----------
// Run as a script, not imported. Both paths are resolved through links first: Node gives the main module its real path but leaves argv[1] as typed, so behind a
// symlink or junction (the gate's temp copy on macOS) a plain comparison never matched and the script printed nothing and exited 0 (ISSUES T36).
const isMain = () => { try { return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  const HERE = fileURLToPath(new URL('..', import.meta.url)), argv = process.argv.slice(2);
  const usage = m => { console.error((m ? m + '\n' : '') + 'Usage: node tools/export-contract.mjs [export.json] [--baseline <file>] [--diff <other export.json>] [--kind <k>] [--json]'); process.exit(2); };
  let file = null, base = path.join(HERE, 'tools/checks-baseline.json'), kind = null, json = false, diff = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--baseline') { base = argv[++i]; if (!base) usage('--baseline needs a file'); }
    else if (a === '--kind') { kind = argv[++i]; if (!kind) usage('--kind needs a kind'); }
    else if (a === '--diff') { diff = argv[++i]; if (!diff) usage('--diff needs a file'); }
    else if (a === '--json') json = true;
    else if (a.startsWith('--')) usage('Unknown option ' + a);
    else if (file === null) file = a; else usage('One file only');
  }
  file = path.resolve(file || path.join(HERE, 'data/export/wordlist-game-family.json'));
  let X; try { X = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { usage(`Cannot read ${file}: ${e.message}`); }
  let bl; try { bl = readContractBaseline(base); } catch (e) { usage('Baseline: ' + e.message); }
  const issues = checkContract(X), sum = contractSummary(issues, bl);
  // --diff: the warnings new by identity against another export (the gate gives the base's committed export)
  let fresh = null, note = '';
  if (diff) {
    let Y; try { Y = JSON.parse(fs.readFileSync(path.resolve(diff), 'utf8')); } catch (e) { usage(`Cannot read ${diff}: ${e.message}`); }
    let accept = new Set(); try { accept = new Set(JSON.parse(fs.readFileSync(base, 'utf8')).accept || []); } catch {}
    const other = checkContract(Y);
    if (contractReadable(other)) fresh = newContractIssues(issues, other, accept); else note = `not compared by identity: this checker cannot read the other export (lib v${Y?.lib?.version}; ${other[0].msg})`;
  }
  const ok = !sum.errors.length && !sum.over.length && !(fresh && fresh.length);
  if (json) console.log(JSON.stringify({ file, version: X?.lib?.version, ok, errors: sum.errors.length, warnings: sum.warn, info: sum.info, new: fresh || undefined, note: note || undefined, issues: kind ? issues.filter(i => i.kind === kind) : issues.slice(0, 200) }, null, 1));
  else {
    console.log(`export contract (GAME-CONTRACT.md): ${file}, lib v${X?.lib?.version}`);
    if (kind) for (const i of issues.filter(i => i.kind === kind)) console.log(`  [${i.sev}] ${i.at ? i.at + ': ' : ''}${i.msg}`);
    else for (const l of contractReport(sum)) console.log('  ' + l);
    if (fresh) { console.log(`  new by identity against the other export: ${fresh.length}`); for (const i of fresh.slice(0, 40)) console.log(`  [new warn] ${i.kind}: ${i.at ? i.at + ': ' : ''}${i.msg}  (key: ${contractKey(i)})`); }
    if (note) console.log('  ' + note);
    console.log(ok ? 'export contract: OK' : `export contract: FAIL (${[sum.errors.length && sum.errors.length + ' errors', sum.over.length && 'over baseline: ' + sum.over.map(w => w.kind).join(', '), fresh && fresh.length && fresh.length + ' new by identity (fix them, or with Simon\'s OK add each key to "accept" in the baseline file)'].filter(Boolean).join('; ')})`);
  }
  // leave only when the output has been written: on Linux process.exit() at once cuts a long output to a pipe short (ISSUES T63)
  await new Promise(() => { let n = 2; const go = () => { if (!--n) process.exit(ok ? 0 : 1); }; process.stdout.write('', go); process.stderr.write('', go); });
}
