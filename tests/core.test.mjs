// Run: node --test tests/core.test.mjs
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { parseOutline, formatOutline } from '../js/outline.js';
import { newProject, addEntry, reindex, themeStats, themeRoots, themeCounts, touchedThemes, difficultyBand, eff, deleteEntry, deleteTheme, unlinkEntry, linkTarget, moveTheme, descendants, blendRatings, themeDifficulty, mergeRegions, updateIndex, indexEntry, placeTheme, entryDefaults, sortByKey, flagKey } from '../js/model.js';
import { sig } from '../js/dom.js';
import { serializeProject, parseProject } from '../js/store.js';
import { validate as validate0, NAME_STOP, GLOSS_STOP, SENSE_STOP, nameLeak, themeNameChars, kindsTheme, dropsThemeWord, fullShows, textTokens, linkDisplay } from '../js/validate.js';
import { offensiveMatch, offensivePiece } from '../js/offensive.js';
import { buildExport, capLines, reportLists, ENTRY_BITS, GAME_PRESET } from '../js/export.js';
import { checkContract as checkContract0 } from '../tools/export-contract.mjs';
import { parseFreq, setFreq, zipf, loadFreq, freqLoaded } from '../js/freq.js';
import { setBreaks, breaksLoaded, validBreak } from '../js/breaks.js';
import { isFamily, familyPairs, clashGroups, FAMILY_STOP } from '../js/family.js';
import { setKin } from '../js/model.js';
import { FAMILY_OK } from '../js/family-allow.js';
import { issueKey } from '../tools/checks-core.mjs';
import { caseLint as caseLint0 } from '../js/caselint.js';
import { CASE_OK } from '../js/caselint-allow.js';
import { LOWER_OK, PROPER_WORDS, STYLE_WORDS } from '../js/caselint-words.js';
import { OFFENSIVE_OK } from '../js/offensive-allow.js';
import { SENSE_OK } from '../js/sense-allow.js';
import { THEME_TWIN_OK } from '../js/theme-twin-allow.js';

// Shared state (ISSUES T55). The checks read module-level lists (the allow lists, the word lists, the stop lists), a frequency list and a table of
// split points. A test that adds to one, or loads one, used to leave it changed for every test after it, and three tests emptied the real SENSE_OK
// and THEME_TWIN_OK. Each list is put back as it was at the start, and the frequency list and the split points are unloaded, before and after every test.
const SHARED = [FAMILY_OK, CASE_OK, LOWER_OK, PROPER_WORDS, STYLE_WORDS, OFFENSIVE_OK, SENSE_OK, THEME_TWIN_OK, FAMILY_STOP, NAME_STOP, GLOSS_STOP, SENSE_STOP].map(set => [set, [...set]]);
const restoreShared = () => { for (const [set, was] of SHARED) if (set.size !== was.length || was.some(k => !set.has(k))) { set.clear(); for (const k of was) set.add(k); } setFreq(null); setBreaks(null); };
beforeEach(restoreShared); afterEach(restoreShared);

// Every kind of issue a test gets from the Checks, the case lint or the export contract is noted here; the last test of the file compares the
// notes with the kinds the code can give, so a check no test can make fire is found (ISSUES T56, T57).
const SEEN = new Set(), see = list => { for (const i of list) SEEN.add(i.kind); return list; };
// And two errors or warnings of one library must never have one identity (issueKey): the gate compares issues with the base by identity, so of two
// that share one, a new one hides behind an old one (ISSUES T48, T56). Every library a test validates is looked at; the last test reports.
const SAME_KEY = [];
const oneEach = list => { const by = new Map(); if (list.some(i => i.kind === 'entry-dup-id')) return list;   // a library with two entries of one id: its issues cannot be told apart, and that is the error
  for (const i of list) if (i.sev !== 'info') { const k = issueKey(i); if (by.has(k)) SAME_KEY.push(`${k}: "${by.get(k).msg}" and "${i.msg}"`); else by.set(k, i); } return list; };
const validate = (...a) => oneEach(see(validate0(...a))), caseLint = (...a) => see(caseLint0(...a)), checkContract = (...a) => see(checkContract0(...a));

const tree = `Things:
  fruits
    citrus
  colors [adult]
    shades of blue [complete] -- navy, sky
    wild [region:US,UK] [from:31]
`;
function project() {
  const P = newProject();
  P.themes = parseOutline(tree).themes;
  return P;
}
// A library made the same way every time: 190 themes (10 of them groups) and 6,000 entries (roots with one to three links, aliases of every kind,
// shown texts, wordplay themes whose rule names another theme). The random-edit tests (E1, E9) and the sort test (E7) ran on the real library, so
// every new version of it gave them another sequence of edits: a failure could come and go with a batch that had nothing to do with it (ISSUES T57).
function bigLibrary(nEntries = 6000) {
  let seed = 3; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const lines = [];
  for (let g = 0; g < 10; g++) { lines.push(`Group ${g}:`); for (let t = 0; t < 15; t++) { lines.push(`  theme ${g} ${t}` + (t === 3 ? ' [adult]' : t === 6 ? ' [region:US,UK]' : t === 9 ? ' [complete] -- a note' : '')); if (t % 7 === 0) lines.push(`    part ${g} ${t}`); } }
  const parsed = parseOutline(lines.join('\n') + '\n'); assert.deepEqual(parsed.errors, []);
  const P = newProject(); P.themes = parsed.themes;
  const ids = P.themes.filter(t => !t.group).map(t => t.id), roots = [];
  for (const t of P.themes) { t.pop = 1 + rnd(5); t.ident = 1 + rnd(5); }
  for (let k = 0; k < 6; k++) { const t = P.themes.find(x => x.id === ids[20 * k + 4]); t.tkind = 'wordplay'; t.rule = (k % 2 ? 'starts:@' : 'hidden:@') + ids[20 * k + 11]; }
  const POS = ['noun', 'verb', 'adjective', 'adverb', 'other'], STATUS = ['new', 'gen', 'rev'], KINDS = ['spelling', 'form', 'synonym', 'regional', 'abbreviation'];
  for (let i = 0; i < nEntries; i++) {
    if (i > 50 && rnd(4) === 0) addEntry(P, 'alias ' + i, { fam: rnd(6), aliasOf: roots[rnd(roots.length)].id, aliasKind: KINDS[rnd(5)], region: rnd(3) ? [] : [rnd(2) ? 'UK' : 'US'], status: STATUS[rnd(3)], enabled: rnd(15) !== 0 });
    else {
      const typ = {}; for (let k = 1 + rnd(3); k > 0; k--) typ[ids[rnd(ids.length)]] = 1 + rnd(5);
      const e = addEntry(P, (rnd(9) ? 'word ' : 'Word ') + i, { fam: rnd(6), typ, pos: POS[rnd(5)], status: STATUS[rnd(3)], gloss: rnd(3) ? '' : 'meaning '.repeat(1 + rnd(3)).trim(), enabled: rnd(12) !== 0, adult: rnd(40) === 0, offensive: rnd(60) === 0 });
      if (rnd(25) === 0) e.show = { [Object.keys(typ)[0]]: 'shown ' + i };
      if (rnd(30) === 0) e.nameOkIn = [Object.keys(typ)[0]];
      roots.push(e);
    }
  }
  return P;
}

// The contract checker stops after its first block when the export has no UK and US regions, as a tiny test library's has none: these two words give
// it both, so the rules further down are really run. ranContract proves it.
const withDialects = (P, tid) => { addEntry(P, 'zzuk', { fam: 1, typ: { [tid]: 1 }, region: ['UK'] }); addEntry(P, 'zzus', { fam: 1, typ: { [tid]: 1 }, region: ['US'] }); reindex(P); return P; };
const ranContract = file => assert.deepEqual(checkContract(file).filter(i => i.kind === 'contract-top' || i.kind === 'contract-columns'), [], 'the checker got past its first block');

test('outline round-trips', () => {
  const { themes, errors } = parseOutline(tree);
  assert.deepEqual(errors, []);
  assert.equal(themes.length, 6);
  assert.equal(themes[0].group, true);
  assert.equal(themes[3].adult, true);
  assert.deepEqual(themes[5].region, ['US', 'UK']);
  assert.equal(formatOutline(themes), tree);
});

test('data/themes.txt, the tree the app starts from when it finds no library (js/app.js), parses cleanly and its ids are unique', () => {
  const { themes, errors } = parseOutline(readFileSync(new URL('../data/themes.txt', import.meta.url), 'utf8'));
  assert.deepEqual(errors, []);
  assert.equal(new Set(themes.map(t => t.id)).size, themes.length);
  assert.ok(themes.filter(t => !t.group).length > 2000);
  for (const t of themes) if (t.parent) assert.ok(themes.find(x => x.id === t.parent), t.name);
});

test('flags belong to each theme: nothing passes down the tree (Simon, 2026-11-27)', () => {
  const P = project();
  P.themes.find(t => t.id === 'colors').enabled = false;
  P.themes.find(t => t.id === 'colors').region = ['AU'];
  reindex(P);
  assert.equal(eff(P, 'colors').adult, true);
  assert.equal(eff(P, 'shades_of_blue').adult, false);   // under the adult group colors, not adult itself
  assert.equal(eff(P, 'shades_of_blue').enabled, true);  // under a disabled group, still enabled
  assert.deepEqual(P.ix.theme.get('wild').firstLevel, [31, 31, 31]);   // its own level field
  assert.equal('sensitive' in eff(P, 'wild'), false);   // themes have no sensitive flag since 2026-11-27
  assert.deepEqual(eff(P, 'wild').region, ['US', 'UK']); // its own regions only, not the group's AU
  assert.equal(eff(P, 'citrus').adult, false);
});

test('aliases take the root themes and the harder rating', () => {
  const P = project();
  const couch = addEntry(P, 'sofa', { fam: 1, typ: { fruits: 1 } });
  const settee = addEntry(P, 'settee', { fam: 3, aliasOf: couch.id, aliasKind: 'synonym' });
  reindex(P);
  assert.equal(themeStats(P, 'fruits').roots, 1);
  assert.equal(themeStats(P, 'fruits').entries, 2);
  assert.equal(themeRoots(P, 'fruits'), 1);   // the tree's fast count agrees
  settee.enabled = false; assert.equal(themeRoots(P, 'fruits'), themeStats(P, 'fruits').roots); settee.enabled = true;
  assert.equal(difficultyBand(P, settee, 'fruits'), 3);
  settee.typ.fruits = 2;
  assert.equal(difficultyBand(P, settee, 'fruits'), 3);   // its own popularity (2) is easier than how well known it is (3)
  deleteEntry(P, couch); reindex(P);
  assert.equal(settee.aliasOf, 0);
  assert.equal(difficultyBand(P, settee, 'fruits'), 3);   // now a root: the harder of its theme rating (2) and its own rating (3)
});

test('same text needs a gloss; duplicates are errors', () => {
  const P = project();
  addEntry(P, 'bat', { typ: { fruits: 1 }, gloss: 'animal' });
  addEntry(P, 'bat', { typ: { citrus: 1 } });
  addEntry(P, 'bat', { typ: { citrus: 1 } });
  reindex(P);
  const kinds = validate(P).map(i => i.kind);
  assert.ok(kinds.includes('needs-gloss'));
  assert.ok(kinds.includes('duplicate'));
});

test('two entries with one id are an error: the export would keep only one (ISSUES B41)', () => {
  const P = project();
  const a = addEntry(P, 'pear', { typ: { fruits: 1 } }), b = addEntry(P, 'lime', { typ: { citrus: 1 } });
  reindex(P);
  assert.ok(!validate(P).some(i => i.kind === 'entry-dup-id'));
  b.id = a.id; reindex(P);
  const hit = validate(P).filter(i => i.kind === 'entry-dup-id');
  assert.equal(hit.length, 1); assert.equal(hit[0].sev, 'error'); assert.equal(hit[0].entryId, a.id);
  assert.match(hit[0].msg, /"pear" and "lime"/);
});

test('the export-contract CLI runs when it is reached through a link (ISSUES T36: it printed nothing and exited 0)', async () => {
  const { tmpdir } = await import('node:os'), { join } = await import('node:path'), { spawnSync } = await import('node:child_process'), { mkdtempSync, symlinkSync, unlinkSync, rmdirSync } = await import('node:fs');
  const d = mkdtempSync(join(tmpdir(), 'wlb-link-')), link = join(d, 'repo');
  symlinkSync(fileURLToPath(new URL('..', import.meta.url)), link, 'junction');   // a junction on Windows, a symlink elsewhere
  try {
    const r = spawnSync(process.execPath, [join(link, 'tools', 'export-contract.mjs')], { encoding: 'utf8' });
    assert.match(r.stdout, /^export contract \(GAME-CONTRACT\.md\)/);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { try { unlinkSync(link); } catch { rmdirSync(link); } rmdirSync(d); }   // the link only, never what it points to
});

test('project file round-trips and keeps defaults out', () => {
  const P = project();
  addEntry(P, 'lemon', { fam: 1, typ: { citrus: 1, fruits: 2 } });
  const text = serializeProject(P);
  assert.ok(!text.includes('"adult":false'.replace('adult', 'offensive')));
  const Q = parseProject(text);
  assert.equal(Q.entries.length, 1);
  assert.deepEqual(Q.entries[0].typ, { citrus: 1, fruits: 2 });
  assert.equal(Q.entries[0].offensive, false);
  assert.equal(Q.themes.length, P.themes.length);
});

test('moving a theme keeps outline order', () => {
  const P = project(); reindex(P);
  moveTheme(P, 'citrus', 'colors'); reindex(P);
  assert.equal(P.ix.theme.get('citrus').parent, 'colors');
  assert.deepEqual(descendants(P, 'colors').map(t => t.id), ['shades_of_blue', 'wild', 'citrus']);
  assert.throws(() => moveTheme(P, 'colors', 'shades_of_blue'));
});

test('export size cuts (slimBreaks, slimAliases, slimColumns): unshown aliases go to known, other regions become one code, alias columns 0', () => {
  const P = newProject();
  P.themes.push({ id: 'fruits', name: 'fruits', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  const melon = addEntry(P, 'cantaloupe', { fam: 2, typ: { fruits: 1 }, tm: true });
  addEntry(P, 'rockmelon', { fam: 3, aliasOf: melon.id, aliasKind: 'regional', region: ['AU'] });
  addEntry(P, 'muskmelon', { fam: 3, aliasOf: melon.id, aliasKind: 'synonym', firstLevel: null });
  addEntry(P, 'canta', { fam: 4, aliasOf: melon.id, aliasKind: 'abbreviation' });
  const kiwi = addEntry(P, 'feijoa', { fam: 3, typ: { fruits: 3 }, region: ['NZ'] });
  for (const w of ['apple', 'pear', 'plum']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  reindex(P);
  const plain = buildExport(P).file, slim = buildExport(P, { slimBreaks: true, slimAliases: true, slimColumns: true }).file;
  assert.ok(plain.entries.text.includes('rockmelon'));
  assert.ok(!slim.entries.text.includes('rockmelon') && slim.known.includes('rockmelon'), 'the AU alias leaves the rows, its text stays known');
  assert.ok(slim.entries.text.includes('muskmelon'), 'a synonym stays');
  assert.deepEqual(slim.regions, ['other']);
  const i = slim.entries.text.indexOf('feijoa'); assert.equal(slim.entries.regions[i], 1);
  const a = slim.entries.text.indexOf('muskmelon'); assert.deepEqual([slim.entries.familiarity[a], slim.entries.clash[a], slim.entries.pos[a]], [3, 0, 0], 'a showable alias keeps its familiarity (it sets the band of the word)');
  const ab = slim.entries.text.indexOf('canta'); assert.equal(slim.entries.familiarity[ab], 0, 'an abbreviation is never shown: 0');
  assert.equal(slim.entries.flags[slim.entries.text.indexOf('cantaloupe')] & ENTRY_BITS.trademark, 0, 'trademark bit not written');
  // the contract is checked on the same library with a UK and a US word added: without them the checker stops at its first block
  const slim2 = buildExport(withDialects(P, 'fruits'), { slimBreaks: true, slimAliases: true, slimColumns: true }).file;
  ranContract(slim2);
  assert.equal(slim2.entries.familiarity[slim2.entries.text.indexOf('canta')], 0);
  assert.deepEqual(checkContract(slim2).filter(x => x.sev === 'error'), [], 'alias familiarity 0 is allowed under slimColumns');
});

test('export filters by flag, drops thin themes, promotes aliases', () => {
  const P = project();
  P.themes.find(t => t.id === 'shades_of_blue').adult = true;   // flags do not pass down from the adult group colors: set on the theme itself
  // 5 clean words in fruits, one adult-theme word set, aliases of a offensive root.
  for (const w of ['apple', 'pear', 'plum', 'fig', 'grape']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  for (const w of ['navy', 'sky', 'teal', 'cyan']) addEntry(P, w, { fam: 2, typ: { shades_of_blue: 2 } });
  const rude = addEntry(P, 'rude', { fam: 2, offensive: true, typ: { fruits: 3 } });
  addEntry(P, 'cheeky', { fam: 2, aliasOf: rude.id, aliasKind: 'synonym' });
  reindex(P);
  const all = buildExport(P, { offensive: 'include' });
  assert.equal(all.file.entries.text.length, 11);
  assert.equal(buildExport(P).file.entries.text.length, 10);   // offensive words are left out by default (the alias stands in)
  assert.equal(all.file.themes.filter(r => !(r[3] & 32)).length, 2);

  const family = buildExport(P, { adult: 'exclude', offensive: 'exclude' });
  // the adult theme shades_of_blue disappears; offensive root goes, its alias stays as a root
  assert.equal(family.file.entries.text.length, 6);
  assert.ok(family.file.entries.text.includes('cheeky'));
  assert.equal(family.file.entries.root[family.file.entries.text.indexOf('cheeky')], 0);
  assert.equal(family.file.themes.filter(r => !(r[3] & 32)).length, 1);

  const only = buildExport(P, { adult: 'only' });
  assert.equal(only.file.entries.text.length, 4);

  const noVariants = buildExport(P, { synonyms: false });
  assert.ok(!noVariants.file.entries.text.includes('cheeky'));
  const z = (setFreq(parseFreq('60 apple pear\n45 plum')), buildExport(P, { zipf: true }));
  assert.equal(z.file.entries.zipf[0], 60);
});

test('difficulty is a one-decimal blend of the ratings', () => {
  assert.equal(blendRatings(4, 4), 4);
  assert.equal(blendRatings(1, 5), 3.8);    // 0.7 x 5 + 0.3 x 1
  assert.equal(blendRatings(5, 1), 3.8);    // order does not matter
  assert.equal(blendRatings(3, 0), 3);      // one rating alone is the value
  assert.equal(blendRatings(0, 0), 0);      // unrated
  assert.equal(themeDifficulty({ ident: 3, pop: 3 }), 3);
  assert.equal(themeDifficulty({ ident: 3, pop: 1 }), 2);     // a popular theme is a step easier
  assert.equal(themeDifficulty({ ident: 4, pop: 5 }), 5);
  assert.equal(themeDifficulty({ ident: 5, pop: 5 }), 5);     // kept within 1 to 5
  assert.equal(themeDifficulty({ ident: 1, pop: 1 }), 1);
  assert.equal(themeDifficulty({ ident: 2, pop: 0 }), 2);     // popularity unrated: identifiability alone
  assert.equal(themeDifficulty({ ident: 0, pop: 2 }), 0);     // identifiability unrated: no value
});

test('zipf combines phrases', () => {
  setFreq(parseFreq('50 ice\n50 cream'));
  assert.equal(zipf('ice'), 5);
  assert.equal(zipf('ice cream'), 4.7);
  assert.equal(zipf('ice zzz'), null);
  setFreq(parseFreq('50 ice cream\r\n40 cone\r\n'));   // a Windows checkout of data/freq-en.txt: the last word of a line still counts
  assert.equal(zipf('cream'), 5);
  assert.equal(zipf('cone'), 4);
});

test('export format 4: shown text, display form and clash ids travel with the link', () => {
  const P = project();
  const rain = addEntry(P, 'rain', { fam: 1, typ: { fruits: 1 } }), rainy = addEntry(P, 'rainy', { pos: 'adjective', fam: 2, aliasOf: rain.id, aliasKind: 'form' });
  const fall = addEntry(P, 'rainfall', { fam: 2, typ: { fruits: 2 } });
  const garden = addEntry(P, 'rock garden', { fam: 3, typ: { fruits: 3 } });
  for (const w of ['fig', 'plum']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  P.themes.find(t => t.id === 'fruits').groups = [[rain.id, fall.id]];
  rain.use = { fruits: rainy.id }; garden.show = { fruits: 'rock' };
  reindex(P);
  const { file } = buildExport(P), c = file.entries, at = text => c.text.indexOf(text);
  const link = text => { let o = 0; for (let k = 0; k < at(text); k++) o += c.linkCount[k] * 4; return c.links.slice(o, o + 4); };
  assert.equal(file.v, 4);
  assert.deepEqual(file.shown[link('rock garden')[3] - 1], ['rock', 0, []]);
  assert.deepEqual(file.shown[link('rain')[3] - 1], ['rainy', 2, []]);
  assert.equal(link('rain')[1], 1.7);                                 // the form's own familiarity (2) counts: 0.7 x 2 + 0.3 x 1 (typicality)
  assert.equal(link('fig')[3], 0);
  assert.ok(c.clash[at('rain')] > 0 && c.clash[at('rain')] === c.clash[at('rainfall')] && c.clash[at('fig')] === 0);
  assert.ok(validate(P).every(x => !/not one of its forms|display text/.test(x.msg)));
});

test('theme-name-long: warns above 30 characters (code points), not at 30', () => {
  const P = newProject();
  const T = (id, name) => ({ id, name, parent: null, group: false, enabled: true, region: [] });
  P.themes.push(T('ok30', 'a'.repeat(30)), T('long31', 'b'.repeat(31)), T('maori', 'Māori ' + 'c'.repeat(24)));
  reindex(P);
  const w = validate(P).filter(i => i.kind === 'theme-name-long');
  assert.deepEqual(w.map(i => i.themeId), ['long31']);
});

test('theme-name-chars: an error for a name the outline format cannot carry ([, " -- ", a final colon)', () => {
  const P = newProject();
  const T = (id, name) => ({ id, name, parent: null, group: false, enabled: true, region: [] });
  P.themes.push(T('ok', 'Rock-paper-scissors: the game'), T('br', 'Things [odd]'), T('dash', 'Cats -- and dogs'), T('colon', 'Colours:'), T('hy', 'Well-known -people'));
  reindex(P);
  const w = validate(P).filter(i => i.kind === 'theme-name-chars');
  assert.deepEqual(w.map(i => i.themeId), ['br', 'dash', 'colon']);
  assert.ok(w.every(i => i.sev === 'error'));
  assert.equal(themeNameChars('Plain name'), '');
  assert.notEqual(themeNameChars('Ends with: '), '');
});

test('settings.basedOn survives a save and load (the starter version the browser copy came from)', () => {
  const P = newProject(); P.settings.basedOn = 454;
  assert.equal(parseProject(serializeProject(P)).settings.basedOn, 454);
  assert.equal(parseProject(serializeProject(newProject())).settings.basedOn, undefined);
});

test('theme-name check: the collected thing alone is fine, longer text and other name words are not', () => {
  const T = name => ({ id: 'x', name }), E = text => ({ text, nameOkIn: [] });
  assert.equal(nameLeak(T('pants and shorts'), E('pants')), null);
  assert.equal(nameLeak(T('garden bugs'), E('bug')), null);
  assert.equal(nameLeak(T('garden bugs'), E('pill bug')), 'bug');
  assert.equal(nameLeak(T('soups'), E('tomato soup')), 'soup');
  assert.equal(nameLeak(T('police words'), E('police')), 'police');
  assert.equal(nameLeak(T('water park'), E('water')), 'water');
  // I37: a "things …" theme collects things, so its last word alone is a leak; other verb forms of a name word count
  assert.equal(nameLeak(T('things underground'), E('underground')), 'underground');
  assert.equal(nameLeak(T('things you climb'), E('climbing frame')), 'climb');
  assert.equal(nameLeak(T('skiing words'), E('ski lift')), 'skiing');
  assert.equal(nameLeak(T('things that cut'), E('pizza cutter')), 'cut');
  assert.equal(nameLeak(T('baking'), E('bake sale')), 'baking');
  assert.equal(nameLeak(T('things that cut'), E('scissors')), null);
  // plurals whose stem is not the singular's (ISSUES B42): -ies/-ie, -ses, -ves/-f(e), -oes, either side plural
  assert.equal(nameLeak(T('cookies'), E('sugar cookie')), 'cookie');
  assert.equal(nameLeak(T('gases'), E('tear gas')), 'gas');
  assert.equal(nameLeak(T('viruses'), E('West Nile virus')), 'virus');
  assert.equal(nameLeak(T('scarves and gloves'), E('silk scarf')), 'scarf');
  assert.equal(nameLeak(T('knives'), E('bread knife')), 'knife');
  assert.equal(nameLeak(T('potato dishes'), E('mashed potatoes')), 'potato');
  assert.equal(nameLeak(T('quizzes'), E('pub quiz')), 'quiz');
  assert.equal(nameLeak(T('scarves and gloves'), E('scarf')), null);   // the thing collected, as a single word
  assert.equal(nameLeak(T('houses'), E('town house')), 'house');       // the plain stem still matches first
  assert.equal(nameLeak(T('gases'), E('gasket')), null);
  assert.equal(nameLeak(T('shoes'), E('horseshoe')), null);            // letters inside a word never count
});

test('validate warns when a US-tagged spelling alias sits under a non-US root', () => {
  const P = newProject();
  const r = addEntry(P, 'theatre'), a = addEntry(P, 'theater', { aliasOf: r.id, aliasKind: 'spelling', region: ['US'] });
  reindex(P);
  assert.ok(validate(P).some(x => /alias-us-root/.test(x.kind || x.code || '') || /US spelling/.test(x.msg)));
  r.region = ['US']; a.region = ['UK']; reindex(P);
  assert.ok(!validate(P).some(x => /US spelling/.test(x.msg)));
});

test('validate checks that a rule naming a category theme points at an existing theme', () => {
  const P = newProject();
  P.themes.push({ id: 'colors', name: 'colors', parent: null, group: false, enabled: true, region: [] });
  P.themes.push({ id: 'starts_with_a_color', name: 'starts with a color', parent: null, group: false, enabled: true, tkind: 'wordplay', rule: 'starts:@colors', region: [] });
  reindex(P);
  assert.ok(!validate(P).some(x => /no theme with the id/.test(x.msg)));
  P.themes.find(t => t.id === 'starts_with_a_color').rule = 'starts:@nosuch'; reindex(P);
  assert.ok(validate(P).some(x => /no theme with the id nosuch/.test(x.msg)));
});

test('export: longest entry in words counts words split on whitespace', () => {
  const P = project();
  for (const w of ['apple', 'pear', 'plum', 'grapes', 'star fruit']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  reindex(P);
  const t = buildExport(P, { maxEntryWords: 1 }).file.entries.text;
  assert.ok(t.includes('grapes'));
  assert.ok(!t.includes('star fruit'));
});

test('dialog save keeps region codes that have no tick-box', () => {
  assert.deepEqual(mergeRegions(['US', 'BR', 'JP'], ['UK']), ['UK', 'BR', 'JP']);
  assert.deepEqual(mergeRegions(['US', 'UK'], []), []);
  assert.deepEqual(mergeRegions([], ['US']), ['US']);
});

test('deleting a root gives the promoted alias the root rating in each theme', () => {
  const P = project();
  const root = addEntry(P, 'couch', { fam: 1, typ: { fruits: 1 } });
  const al = addEntry(P, 'divan', { fam: 4, aliasOf: root.id, aliasKind: 'synonym' });
  reindex(P);
  deleteEntry(P, root); reindex(P);
  assert.equal(al.aliasOf, 0);
  assert.equal(al.typ.fruits, 1);
});

test('B12: deleting a theme or an entry, or unlinking, leaves no stale reference', () => {
  const P = project();
  const fr = P.themes.find(t => t.id === 'fruits'), ci = P.themes.find(t => t.id === 'citrus');
  const rain = addEntry(P, 'rain', { typ: { fruits: 1, citrus: 2 }, show: { citrus: 'r' }, nameOkIn: ['fruits', 'citrus'] });
  const rainy = addEntry(P, 'rainy', { aliasOf: rain.id, aliasKind: 'form' });
  const fall = addEntry(P, 'rainfall', { typ: { fruits: 2, citrus: 2 } }), fig = addEntry(P, 'fig', { typ: { fruits: 1, citrus: 1 } });
  rain.use = { fruits: rainy.id, citrus: rainy.id };
  fr.groups = [[rain.id, fall.id, fig.id], [7, 8]]; ci.groups = [[rain.id, fall.id]];
  P.themes.push({ id: 'starts_fruit', name: 'starts with a fruit', parent: null, group: false, enabled: true, tkind: 'wordplay', rule: 'starts:@fruits', region: [] });
  reindex(P);
  // a theme named in another theme's rule cannot go, and nothing changes
  const before = structuredClone(P.entries);
  assert.throws(() => deleteTheme(P, 'fruits'), /starts with a fruit/);
  assert.deepEqual(P.entries, before);
  // deleting citrus drops its shown text, form used and name allowance
  deleteTheme(P, 'citrus'); reindex(P);
  assert.deepEqual([rain.typ, rain.show, rain.use, rain.nameOkIn], [{ fruits: 1 }, {}, { fruits: rainy.id }, ['fruits']]);
  // unlinking drops the form used, the name allowance and the synonym group place; an untouched group stays as it was
  unlinkEntry(P, rain, 'fruits'); reindex(P);
  assert.deepEqual([rain.use, rain.nameOkIn, fr.groups], [{}, [], [[fall.id, fig.id], [7, 8]]]);
  // a word made an alias of a root of the same theme (the entry editor: aliasOf set, then unlinked): the root takes its place in the groups, a pair with
  // the root itself goes, the form used goes, the name allowance stays (ISSUES B29)
  { const sofa = addEntry(P, 'sofa', { typ: { fruits: 1 } }), couch = addEntry(P, 'couch', { typ: { fruits: 2 }, nameOkIn: ['fruits'], use: { fruits: 99 } }), settee = addEntry(P, 'settee', { typ: { fruits: 3 } }), divan = addEntry(P, 'divan', { typ: { fruits: 3 } });
    fr.groups = [[couch.id, settee.id], [sofa.id, divan.id], [7, 8]]; reindex(P);
    couch.aliasOf = sofa.id; couch.aliasKind = 'synonym'; unlinkEntry(P, couch, 'fruits'); reindex(P);
    assert.deepEqual([couch.typ, couch.use, couch.nameOkIn, fr.groups], [{}, {}, ['fruits'], [[7, 8], [sofa.id, settee.id, divan.id]]]);
    assert.deepEqual(validate(P).filter(i => i.kind === 'group-member' && i.msg.includes(String(couch.id))), []);
    fr.groups = [[sofa.id, settee.id]]; settee.aliasOf = sofa.id; settee.aliasKind = 'synonym'; unlinkEntry(P, settee, 'fruits');
    assert.equal(fr.groups, undefined);
    for (const x of [couch, settee, divan, sofa]) deleteEntry(P, x); fr.groups = [[7, 8]]; reindex(P); }
  // deleting an entry takes it out of the groups (a group left with one member goes) and out of other entries' use
  rain.typ.fruits = 1; rain.use = { fruits: rainy.id }; fr.groups = [[rain.id, fall.id], [7, 8]]; reindex(P);
  deleteEntry(P, rainy); deleteEntry(P, fall); reindex(P);
  assert.deepEqual([rain.use, fr.groups], [{}, [[7, 8]]]);
  assert.ok(!validate(P).some(i => /^(group-small|rule-theme)$/.test(i.kind)));
});

test('B19: the promoted alias takes the root place: links, groups, meaning flags, region, shown text; a spelling is preferred', () => {
  const P = project();
  const fr = P.themes.find(t => t.id === 'fruits');
  const root = addEntry(P, 'color', { fam: 1, typ: { fruits: 2 }, adult: true, firstLevel: [31, 31, 31], tm: true, offensive: true, region: ['US'], show: { fruits: 'col' }, nameOkIn: ['fruits'] });
  const syn = addEntry(P, 'hue', { fam: 3, aliasOf: root.id, aliasKind: 'synonym' });
  const sp = addEntry(P, 'colour', { fam: 1, aliasOf: root.id, aliasKind: 'spelling', region: ['UK'] });
  const form = addEntry(P, 'colors', { aliasOf: root.id, aliasKind: 'form' });
  const other = addEntry(P, 'tint', { typ: { fruits: 3 } });
  root.use = { fruits: form.id }; fr.groups = [[root.id, other.id]];
  reindex(P);
  deleteEntry(P, root); reindex(P);
  assert.equal(sp.aliasOf, 0);   // the spelling, not the first alias, takes the root place
  assert.deepEqual([syn.aliasOf, syn.aliasKind, form.aliasOf, form.aliasKind], [sp.id, 'synonym', sp.id, 'form']);
  assert.deepEqual([sp.typ, sp.show, sp.use, sp.nameOkIn, sp.region], [{ fruits: 2 }, { fruits: 'col' }, { fruits: form.id }, ['fruits'], ['UK']]);
  assert.deepEqual([sp.adult, sp.firstLevel, sp.tm, sp.offensive], [true, [31, 31, 31], true, true]);
  assert.deepEqual(fr.groups, [[sp.id, other.id]]);

  // another word promoted: meaning flags and region only; the root's spellings and abbreviations become its synonyms
  const Q = project(), qf = Q.themes.find(t => t.id === 'fruits');
  const r = addEntry(Q, 'personal computer', { typ: { fruits: 1 }, firstLevel: [31, 31, 31], tm: true, region: ['US'], show: { fruits: 'computer' }, nameOkIn: ['fruits'] });
  const home = addEntry(Q, 'home computer', { aliasOf: r.id, aliasKind: 'synonym' });
  const pc = addEntry(Q, 'PC', { aliasOf: r.id, aliasKind: 'abbreviation' });
  const x = addEntry(Q, 'laptop', { typ: { fruits: 1 } });
  qf.groups = [[r.id, x.id], [home.id, 99]];   // the promoted word already in a group: the two groups become one
  reindex(Q);
  deleteEntry(Q, r); reindex(Q);
  assert.deepEqual([home.aliasOf, home.firstLevel, home.tm, home.region, home.show, home.nameOkIn], [0, [31, 31, 31], false, ['US'], { fruits: 'computer' }, []]);
  assert.deepEqual([pc.aliasOf, pc.aliasKind], [home.id, 'synonym']);
  assert.deepEqual(qf.groups.map(g => [...g].sort((a, b) => a - b)), [[x.id, home.id, 99].sort((a, b) => a - b)]);
});

test('loadFreq fails on an HTTP error or an empty list and leaves the list unloaded', async () => {
  const realFetch = globalThis.fetch, reply = (status, body) => async () => new Response(body, { status });
  try {
    setFreq(null);
    globalThis.fetch = reply(404, 'not found');
    await assert.rejects(loadFreq('x'));
    assert.equal(freqLoaded(), false);
    globalThis.fetch = reply(200, '');
    await assert.rejects(loadFreq('x'));
    assert.equal(freqLoaded(), false);
    globalThis.fetch = reply(200, '50 ice\n');
    await loadFreq('x');
    assert.equal(zipf('ice'), 5);
  } finally { globalThis.fetch = realFetch; setFreq(null); }
});

test('split points live in the library (P.breaks, v537): saved and loaded with it, put in the export, the word itself keeps it whole', () => {
  const P = newProject(); P.themes = parseOutline('fruits\n').themes;
  for (const w of ['apple', 'pear', 'plum', 'fig', 'grapefruit', 'pineapple']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  reindex(P);
  const brk = (f, w) => f.entries.breaks[f.entries.text.indexOf(w)];
  assert.equal(breaksLoaded(), false);
  assert.deepEqual(brk(buildExport(P).file, 'grapefruit'), []);
  P.breaks = { grapefruit: 'grape-fruit', pineapple: 'pineapple' };
  const Q = parseProject(serializeProject(P)); reindex(Q);
  assert.deepEqual(Q.breaks, { grapefruit: 'grape-fruit', pineapple: 'pineapple' }, 'round trip through the file');
  assert.equal(breaksLoaded(), true);
  const { file } = buildExport(Q);
  assert.deepEqual(brk(file, 'grapefruit'), [5]);
  assert.deepEqual(brk(file, 'pineapple'), [], 'kept whole');
  assert.equal(file.entries.breaks.length, file.entries.text.length);
  assert.deepEqual(file.themeFields.slice(-3), ['breaks', 'firstLevel', 'mustLevels']);
  assert.ok(validBreak('grapefruit', 'grape-fruit') && !validBreak('grapefruit', 'grape-fru-it-s') && !validBreak('grapefruit', '-grapefruit'));
  setBreaks(null);
});

test('the break table is applied to English libraries only', () => {
  const P = newProject(); P.themes = parseOutline('fruits\n').themes;
  for (const w of ['apple', 'pear', 'plum', 'fig', 'grapefruit']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  P.breaks = { grapefruit: 'grape-fruit' };
  reindex(P);
  const brk = f => f.entries.breaks[f.entries.text.indexOf('grapefruit')];
  assert.deepEqual(brk(buildExport(P).file), [5]);
  P.lang = 'fr'; reindex(P);
  const { file } = buildExport(P);
  assert.deepEqual(brk(file), []);
  assert.equal(file.entries.breaks.length, file.entries.text.length);
  assert.deepEqual(file.themeFields.slice(-3), ['breaks', 'firstLevel', 'mustLevels']);
  setBreaks(null);
});

test('parseProject works out nextId for 200,000 entries without overflowing the stack', () => {
  const P = newProject();
  P.themes = parseOutline('fruits\n').themes;
  P.entries = Array.from({ length: 200000 }, (_, i) => ({ id: i + 1, text: 'w' + i }));
  P.nextId = 1;
  const Q = parseProject(serializeProject(P));
  assert.equal(Q.entries.length, 200000);
  assert.equal(Q.nextId, 200001);
});

test('outline [id:] tag: written when the id is not the slug of the name, read back, and used by the children', async () => {
  const { mergeOutline } = await import('../js/outline.js');
  const P = project();
  const dairy = P.themes.find(t => t.id === 'fruits');
  dairy.name = 'dairy';
  const text = formatOutline(P.themes);
  assert.match(text, /^ {2}dairy \[id:fruits\]$/m);
  assert.ok(!/citrus \[id:/.test(text));
  const { themes, errors } = parseOutline(text);
  assert.deepEqual(errors, []);
  assert.equal(themes.find(t => t.name === 'dairy').id, 'fruits');
  assert.equal(themes.find(t => t.name === 'citrus').parent, 'fruits');
  assert.deepEqual(mergeOutline(P, text), { added: 0, changed: 0, kept: 0, errors: [] });
  assert.equal(P.themes.length, 6);
  // A line without the tag behaves as before: matched by the slug of its name.
  assert.equal(parseOutline('dairy\n  milk\n').themes[1].parent, 'dairy');
});

test('outline merge writes only what differs, counts real changes and leaves fields the outline cannot carry alone', async () => {
  const { mergeOutline } = await import('../js/outline.js');
  const P = project(), c = P.themes.find(t => t.id === 'citrus');
  Object.assign(c, { tkind: 'list', rule: 'r', locked: true, nameOk: ['x'], groups: [['a', 'b']] });
  delete c.foreign; delete c.ident;
  const before = structuredClone(c);
  let r = mergeOutline(P, formatOutline(P.themes));
  assert.deepEqual([r.added, r.changed], [0, 0]);
  assert.deepEqual(c, before);   // absent keys stay absent
  r = mergeOutline(P, formatOutline(P.themes).replace(/^( +)citrus$/m, '$1citrus [pop:2] -- sour'));
  assert.deepEqual([r.added, r.changed], [0, 1]);
  assert.deepEqual(c, { ...before, pop: 2, note: 'sour' });
});

test('outline round trip changes nothing (format, parse, merge as the app does): on a made library, and on the real one as a check of its theme names and tags', async () => {
  const { mergeOutline } = await import('../js/outline.js');
  const { sortDepthFirst } = await import('../js/model.js');
  for (const P of [bigLibrary(200), parseProject(readFileSync(new URL('../data/wordlist-en.project.json', import.meta.url), 'utf8'))]) {
  const before = structuredClone(P.themes);
  const text = formatOutline(P.themes);
  const r = mergeOutline(P, text);
  sortDepthFirst(P); reindex(P);
  assert.deepEqual(r.errors, []);
  assert.deepEqual([r.added, r.changed], [0, 0]);
  assert.equal(P.themes.length, before.length);
  assert.deepEqual(P.themes.map(t => [t.id, t.parent]), before.map(t => [t.id, t.parent]));
  assert.deepEqual(P.themes, before);
  }
});

test('case lint runs in validate: a capital shown on an entry typed common is a case-cap-common warning', async () => {
  const P = project();
  addEntry(P, 'zembla onion', { fam: 3, typ: { fruits: 3 }, show: { fruits: 'Zembla' } });
  addEntry(P, 'Zembla onion', { type: 'proper', fam: 3, typ: { citrus: 3 }, show: { citrus: 'Zembla' } });
  addEntry(P, 'X-ray', { fam: 1, typ: { fruits: 1 } });   // letter-shaped: fine in the lint and in the entry check
  reindex(P);
  assert.deepEqual(caseLint(P).map(i => [i.kind, i.themeId]), [['cap-common', 'fruits']]);
  const v = validate(P).filter(i => /^case/.test(i.kind));
  assert.deepEqual(v.map(i => [i.sev, i.kind, i.themeId]), [['warn', 'case-cap-common', 'fruits']]);
});

test('case lint bare-stub: one issue per link, and the full term is found through a plural theme word', async () => {
  const P = newProject();
  P.themes = parseOutline('Things:\n  apple pies\n  cakes and cake pops\n').themes;
  addEntry(P, 'Cherry', { fam: 1, typ: { apple_pies: 1 } }); addEntry(P, 'cherry pie', { fam: 1 });
  addEntry(P, 'Carrot', { fam: 1, typ: { cakes_and_cake_pops: 1 } }); addEntry(P, 'carrot cake', { fam: 1 });
  reindex(P);
  const stubs = caseLint(P).filter(i => i.kind === 'bare-stub').map(i => i.themeId).sort();
  assert.deepEqual(stubs, ['apple_pies', 'cakes_and_cake_pops']);
});

test('case lint lower-proper-word: a lowercase phrase with a nationality word is flagged, the capitalised proper entry is not', async () => {
  const { LOWER_OK } = await import('../js/caselint-words.js');
  const P = project();
  const a = addEntry(P, 'french fries', { fam: 1, typ: { fruits: 1 } });
  addEntry(P, 'French toast', { type: 'proper', fam: 1, typ: { fruits: 1 } });
  addEntry(P, 'french', { fam: 1, typ: { fruits: 1 } });   // one word alone is not judged by this rule
  const b = addEntry(P, 'venetian blind', { fam: 2, typ: { fruits: 2 } });
  // The real list holds library ids, and a test entry's small id may be one of them: the list is emptied here and put back after the test
  // (restoreShared), so the expected result no longer bends to it (ISSUES T57).
  LOWER_OK.clear(); LOWER_OK.add(b.id);   // b is judged right in lowercase
  reindex(P);
  assert.deepEqual(caseLint(P).filter(i => i.kind === 'lower-proper-word').map(i => i.entryId), [a.id]);
  LOWER_OK.delete(b.id);
  assert.deepEqual(caseLint(P).filter(i => i.kind === 'lower-proper-word').map(i => i.entryId).sort(), [a.id, b.id].sort(), 'without its key the second one is flagged too');
});

test('case lint style-capital: a style word shown with a capital in a theme of styles is flagged, a name is not', async () => {
  const P = newProject();
  P.themes = parseOutline('Things:\n  building styles\n  historical periods\n').themes;
  addEntry(P, 'Gothic', { type: 'proper', fam: 2, typ: { building_styles: 2 } });
  addEntry(P, 'Art Deco', { type: 'proper', fam: 2, typ: { building_styles: 2 } });
  addEntry(P, 'baroque', { fam: 3, typ: { building_styles: 3 } });
  addEntry(P, 'Victorian', { type: 'proper', fam: 2, typ: { building_styles: 2 } });
  addEntry(P, 'Renaissance', { type: 'proper', fam: 2, typ: { historical_periods: 1 } });   // the period, in a theme of periods
  reindex(P);
  assert.deepEqual(caseLint(P).filter(i => i.kind === 'style-capital').map(i => P.ix.entry.get(i.entryId).text).sort(), ['Art Deco', 'Gothic']);
});

test('case lint checks a link an alias holds itself (B22), not the links it only inherits from its root', async () => {
  const P = project();
  const r = addEntry(P, 'ladybug', { fam: 1, typ: { fruits: 1 } });
  addEntry(P, 'ladybird', { fam: 1, aliasOf: r.id, aliasKind: 'regional', region: ['UK'], typ: { citrus: 2 }, show: { citrus: 'Lady', fruits: 'Lady' } });
  reindex(P);
  assert.deepEqual(caseLint(P).map(i => [i.kind, i.themeId, P.ix.entry.get(i.entryId).text]), [['cap-common', 'citrus', 'ladybird']]);
});

test('validate reports a type or part of speech that is not in the lists (B14, B23)', () => {
  const P = newProject();
  const a = addEntry(P, 'South Beach diet', { type: 'name' }), b = addEntry(P, 'single room', { pos: 'noun phrase' }); addEntry(P, 'fine');
  reindex(P);
  const v = validate(P);
  assert.deepEqual(v.filter(x => x.kind === 'bad-type').map(x => x.entryId), [a.id]);
  assert.deepEqual(v.filter(x => x.kind === 'bad-pos').map(x => x.entryId), [b.id]);
});

test('debounce flush runs a pending call at once and only once', async () => {
  const { debounce } = await import('../js/dom.js'); let n = 0;
  const d = debounce(() => n++, 20);
  d.flush(); assert.equal(n, 0);
  d(); d.flush(); assert.equal(n, 1);
  await new Promise(r => setTimeout(r, 50)); assert.equal(n, 1);
});

test('ai: every model has a price, and cost counts cache writes at 1.25x and cache reads at the read price', async () => {
  const { MODELS, cost } = await import('../js/ai.js');
  for (const [id] of MODELS) assert.ok(cost(id, { input_tokens: 1e6 }) > 0, id);
  assert.ok(Math.abs(cost('claude-opus-5-5', { input_tokens: 1e6, output_tokens: 1e6, cache_creation_input_tokens: 1e6, cache_read_input_tokens: 1e6 }) - (4 + 20 + 5 + 0.2)) < 1e-9);
  assert.ok(Math.abs(cost('claude-haiku-5-5', { cache_read_input_tokens: 1e5 }) - 0.001) < 1e-9);   // up to 100K tokens: listed rates
  assert.ok(Math.abs(cost('claude-haiku-5-5', { input_tokens: 2e5, output_tokens: 1e5 }) - (2e5 * 0.5 + 1e5 * 2.5) / 1e6) < 1e-9);   // over 100K: 5x
  assert.ok(Math.abs(cost('claude-fable-5-2', { input_tokens: 1e6 }, 'claude-opus-5-5') - 8) < 1e-9);   // priced by the model that served it
  assert.ok(Math.abs(cost('claude-opus-4-8', { input_tokens: 1e6 }, 'claude-sonnet-5-5') - 2) < 1e-9);   // unlisted served model: the one asked for, not the Opus default
});

// E1: the indexes an edit updates in place (updateIndex) must equal a full reindex, list order included. A fresh reindex on a copy of the project is the reference.
// Compared as ids, key by key (a failed deepStrictEqual of the real library's maps takes minutes to print); the entry map must hold the very objects.
const ixOf = P => Object.fromEntries(['theme', 'kids', 'entry', 'aliases', 'byTheme', 'byText'].map(n => [n, new Map([...P.ix[n]].map(([k, v]) => [k, Array.isArray(v) ? v.map(x => x.id).join() : v]))]));
const sameAsFull = (P, step) => {
  const Q = { ...P }; reindex(Q); const a = ixOf(P), b = ixOf(Q);
  for (const n of Object.keys(a)) { assert.equal(a[n].size, b[n].size, `ix.${n} has ${a[n].size} keys, a full reindex ${b[n].size}, after ${step}`); for (const [k, v] of b[n]) assert.ok(a[n].get(k) === v, `ix.${n} "${k}" differs from a full reindex after ${step}`); }
};

test('E1: indexes updated by each edit equal a full reindex (add, text, alias, link, unlink, delete, themes)', () => {
  const P = project(); reindex(P);
  const step = (name, touch) => { updateIndex(P, touch); sameAsFull(P, name); };
  const sofa = addEntry(P, 'sofa', { typ: { fruits: 1, citrus: 2 } }); step('add', { entries: [sofa] });
  const couch = addEntry(P, 'couch', { aliasOf: sofa.id, aliasKind: 'synonym' }), lime = addEntry(P, 'lime', { typ: { citrus: 1 } });
  step('add two, one an alias', { entries: [couch, lime] });
  const settee = addEntry(P, 'Settee', { aliasOf: sofa.id, aliasKind: 'regional', typ: { colors: 3 } }); indexEntry(P, settee); sameAsFull(P, 'indexEntry');
  lime.text = 'Lime'; step('same text, other case', { entries: [lime] });
  lime.text = 'key lime'; step('text', { entries: [lime] });
  sofa.typ.colors = 2; step('link a root (its aliases follow)', { entries: [sofa] });
  unlinkEntry(P, sofa, 'fruits'); step('unlink', { entries: [sofa] });
  couch.aliasOf = lime.id; step('alias moves to another root', { entries: [couch] });
  couch.aliasOf = 0; couch.aliasKind = ''; couch.typ = { fruits: 4 }; step('alias becomes a root', { entries: [couch] });
  lime.aliasOf = sofa.id; lime.aliasKind = 'synonym'; step('root becomes an alias', { entries: [lime] });
  const navy = addEntry(P, 'navy', { typ: { shades_of_blue: 1 } }); step('add', { entries: [navy] });
  step('delete a root with aliases', deleteEntry(P, sofa));
  assert.equal(lime.aliasOf, 0); assert.equal(settee.aliasOf, lime.id);   // lime promoted, settee moved to it
  const sky = addEntry(P, 'sky', { typ: { shades_of_blue: 2 } }); step('add after a delete', { entries: [sky] });
  step('delete the promoted root', deleteEntry(P, lime));
  step('delete a theme', deleteTheme(P, 'shades_of_blue'));
  moveTheme(P, 'citrus', 'colors'); step('move a theme', { themes: true });
  assert.ok(placeTheme(P, 'citrus', 'fruits', 'before')); step('drag a theme', { themes: true });
  P.entries.splice(0, 0, Object.assign(addEntry(P, 'early', { typ: { fruits: 1 } }), {})); P.entries.pop();
  step('an entry put first (not appended): rebuilt in full', { entries: [P.entries[0]] });
  step('no touch: rebuilt in full', undefined);
});

test('E1: a seeded run of random edits on a made library of 6,000 entries keeps the indexes equal to a full reindex', () => {
  const P = bigLibrary(); reindex(P);
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const themes = P.themes.filter(t => !t.group).map(t => t.id), pick = () => P.entries[rnd(P.entries.length)];
  for (let i = 1; i <= 300; i++) {
    const e = pick(), k = rnd(8);
    if (k === 0) { const n = addEntry(P, 'zz' + i, { typ: { [themes[rnd(themes.length)]]: 3 } }); updateIndex(P, { entries: [n] }); }
    else if (k === 1) { e.text = e.text + ' x'; updateIndex(P, { entries: [e] }); }
    else if (k === 2) { e.typ[themes[rnd(themes.length)]] = 2; updateIndex(P, { entries: [e] }); }
    else if (k === 3) { const tid = Object.keys(e.typ)[0]; if (tid) unlinkEntry(P, e, tid); updateIndex(P, { entries: [e] }); }
    else if (k === 4) updateIndex(P, deleteEntry(P, P.ix.aliases.has(e.id) ? e : pick()));
    else if (k === 5) { const r = pick(); if (!r.aliasOf && r !== e && !P.ix.aliases.has(e.id)) { e.aliasOf = r.id; e.aliasKind = 'synonym'; } updateIndex(P, { entries: [e] }); }
    else if (k === 6 && i % 50 === 6) { const tid = themes[rnd(themes.length)]; try { updateIndex(P, deleteTheme(P, tid)); } catch { /* a rule names it */ } }
    else { const n = addEntry(P, 'yy' + i, { aliasOf: e.aliasOf || e.id, aliasKind: 'spelling' }); updateIndex(P, { entries: [n] }); }
    if (i % 75 === 0) sameAsFull(P, 'edit ' + i);
  }
});

test('B24: an alias made in the entry dialog (entryDefaults, id given at save, then filed with updateIndex) is linked to its root and indexed like a full reindex', () => {
  const P = project(); reindex(P);
  const root = addEntry(P, 'sofa', { typ: { fruits: 1 } }); updateIndex(P, { entries: [root] });
  const a = Object.assign(entryDefaults(), { aliasOf: root.id, aliasKind: 'synonym', pos: root.pos, type: root.type, text: 'couch' });
  assert.equal(a.id, 0);   // while the dialog is open the new alias has no id, so "has aliases of its own" must not look at it (a root has aliasOf 0)
  assert.ok(P.entries.some(x => x.aliasOf === a.id), 'the id-0 hazard: every root matches');
  a.id = P.nextId++; P.entries.push(a); updateIndex(P, { entries: [a] });
  sameAsFull(P, 'dialog alias');
  assert.deepEqual(P.ix.aliases.get(root.id), [a]); assert.ok(P.ix.byTheme.get('fruits').includes(a));
});

test('export-game --strict exits 1 before writing; without it (or with a clean library) the file is written', async () => {
  const { mkdtempSync, mkdirSync, cpSync, writeFileSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'wb-exp-')), out = join(d, 'o', 'x.json');
  try {
    cpSync(new URL('../js', import.meta.url), join(d, 'js'), { recursive: true }); mkdirSync(join(d, 'tools')); mkdirSync(join(d, 'data'));
    cpSync(new URL('../tools/export-game.mjs', import.meta.url), join(d, 'tools', 'export-game.mjs')); writeFileSync(join(d, 'data', 'freq-en.txt'), '77 the\n');
    const P = project(); addEntry(P, 'zembla onion', { fam: 3, typ: { fruits: 3 }, show: { fruits: 'Zembla' } }); reindex(P);
    writeFileSync(join(d, 'data', 'wordlist-en.project.json'), serializeProject(P));
    const run = (...a) => spawnSync(process.execPath, [join(d, 'tools', 'export-game.mjs'), 'full', out, ...a], { encoding: 'utf8' });
    let r = run('--strict'); assert.equal(r.status, 1); assert.match(r.stdout, /case lint: 1 issue/); assert.ok(!existsSync(out), 'strict failure writes nothing');
    r = run(); assert.equal(r.status, 0); assert.ok(existsSync(out)); rmSync(out);
    P.entries[0].show = {}; writeFileSync(join(d, 'data', 'wordlist-en.project.json'), serializeProject(P));
    r = run('--strict'); assert.equal(r.status, 0); assert.ok(existsSync(out));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T46: the contract checker checks first levels, must levels, type, shown breaks, known and the familiarity of an alias the game shows', async () => {
  const { contractKey, newContractIssues, contractReadable, THEME_COLUMNS, ENTRY_COLUMNS } = await import('../tools/export-contract.mjs');
  const P = project(), fruits = P.themes.find(t => t.id === 'fruits');
  for (const w of ['fig', 'plum', 'pear', 'drab']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  const aub = addEntry(P, 'aubergine', { fam: 2, typ: { fruits: 2 }, firstLevel: [5, null, null] });
  addEntry(P, 'eggplant', { fam: 2, aliasOf: aub.id, aliasKind: 'regional', region: ['US'] });   // an alias the game can show
  addEntry(P, 'aubergines', { fam: 2, aliasOf: aub.id, aliasKind: 'form' });                     // one it cannot
  addEntry(P, 'berenjena', { fam: 4, aliasOf: aub.id, aliasKind: 'translation' });               // left out by slimAliases: its text goes to known
  fruits.pop = 2; fruits.ident = 2; fruits.firstLevel = [3, null, null]; fruits.mustLevels = [[4, 9], [], []]; fruits.tkind = 'wordplay'; fruits.rule = 'reversible';
  P.entries.find(e => e.text === 'fig').show = { fruits: 'figleaves' };
  P.breaks = { figleaves: 'fig-leaves' };
  withDialects(P, 'fruits');
  const make = () => JSON.parse(JSON.stringify(buildExport(P, { slimBreaks: true, slimAliases: true, slimColumns: true }).file));
  const X = make(), tf = X.themeFields, T = X.themes.find(r => r[0] === 'fruits'), G = X.themes.find(r => r[tf.indexOf('flags')] & 32), E = X.entries, row = t => E.text.indexOf(t);
  const kinds = (file, sev = 'error') => [...new Set(checkContract(file).filter(i => i.sev === sev).map(i => i.kind))].sort();
  ranContract(X);
  for (const c of ['firstLevel', 'mustLevels']) assert.ok(THEME_COLUMNS.includes(c)); assert.ok(ENTRY_COLUMNS.includes('firstLevel'));
  assert.deepEqual(kinds(X), [], 'the export as written passes');
  assert.deepEqual([T[tf.indexOf('firstLevel')], T[tf.indexOf('mustLevels')], E.firstLevel[row('eggplant')], X.known, E.familiarity[row('eggplant')], E.familiarity[row('aubergines')]], [[3, null, null], [[4, 9], [], []], [5, null, null], ['berenjena'], 2, 0]);
  // each rule, by a fault put into a copy
  const bad = (fn, kind, sev = 'error') => { const Y = make(); fn(Y, Y.themes.find(r => r[0] === 'fruits'), Y.themes.find(r => r[tf.indexOf('flags')] & 32)); ranContract(Y); assert.ok(kinds(Y, sev).includes(kind), `${kind}: ${fn}`); };
  const cF = tf.indexOf('firstLevel'), cM = tf.indexOf('mustLevels');
  bad((Y, t) => { t[cF] = [3, 0, null]; }, 'contract-first-level');
  bad((Y, t) => { t[cF] = [3, null]; }, 'contract-first-level');
  bad((Y, t) => { t[cF] = '3'; }, 'contract-first-level');
  bad((Y, t, g) => { g[cF] = [3, null, null]; }, 'contract-first-level');                            // a group has none
  bad((Y, t) => { t[cM] = [[9, 4], [], []]; }, 'contract-must-levels');                              // not sorted
  bad((Y, t) => { t[cM] = [[4]]; }, 'contract-must-levels');
  bad((Y, t) => { t[cM] = [[2, 4], [], []]; }, 'contract-must-levels');                              // below the first level 3
  bad((Y, t, g) => { g[cM] = [[1], [], []]; }, 'contract-must-levels');                              // a theme that cannot play
  bad(Y => { Y.entries.firstLevel[row('plum')] = [1, 2]; }, 'contract-first-level');
  bad(Y => { Y.entries.firstLevel[row('eggplant')] = null; }, 'contract-alias-first-level', 'warn'); // an alias carries its root's
  bad(Y => { Y.entries.type[row('plum')] = 99; }, 'contract-type');
  bad(Y => { Y.entries.type[row('plum')] = -1; }, 'contract-type');
  bad(Y => { Y.shown[0][2] = [40]; }, 'contract-breaks');
  bad(Y => { Y.known = ['berenjena', '']; }, 'contract-known');
  bad(Y => { delete Y.known; }, 'contract-known');                                                   // slimAliases with no list
  bad(Y => { Y.entries.familiarity[row('eggplant')] = 0; }, 'contract-familiarity');                 // the game shows it: 0 would read as 1
  { const Y = make(); Y.entries.familiarity[row('aubergines')] = 0; assert.ok(!kinds(Y).includes('contract-familiarity'), '0 stays right on an alias the game cannot show'); }
  { const Y = make(); delete Y.entries.firstLevel; assert.deepEqual(kinds(Y), ['contract-columns']); }
  { const Y = make(); Y.themeFields = tf.filter(c => c !== 'mustLevels'); assert.deepEqual(kinds(Y), ['contract-columns']); }
  // reversible: "drab" backwards is "bard", a word only when the list of known texts is read
  const rev = Y => checkContract(Y).filter(i => i.kind === 'contract-reversible-missing').map(i => i.msg.split(' ')[0]).sort();
  assert.ok(rev(X).includes('"drab"')); { const Y = make(); Y.known.push('Bard'); assert.ok(!rev(Y).includes('"drab"'), 'a reverse found in known counts'); }
  // identity: the row number is not part of it, so a row added before leaves every warning the same one
  const w = (kind, at) => ({ sev: 'warn', kind, msg: 'm', at });
  assert.equal(contractKey(w('contract-dup-root', 'entry 207 mercury')), 'warn|contract-dup-root|entry mercury');
  assert.equal(contractKey(w('contract-reversible-missing', 'link 99 (entry 345 Apollo 11) in theme 12 fruits')), 'warn|contract-reversible-missing|link (entry Apollo 11) in theme fruits');
  const base = [w('contract-dup-root', 'entry 207 mercury'), w('contract-dup-root', 'entry 212 jaguar'), w('contract-thin', 'theme 4 gems')];
  assert.deepEqual(newContractIssues([w('contract-dup-root', 'entry 208 mercury'), w('contract-dup-root', 'entry 213 jaguar'), w('contract-thin', 'theme 5 gems')], base), [], 'only the rows moved');
  const next = [w('contract-dup-root', 'entry 207 mercury'), w('contract-dup-root', 'entry 300 lotus'), w('contract-thin', 'theme 4 gems')];
  assert.deepEqual(newContractIssues(next, base).map(i => i.at), ['entry 300 lotus'], 'jaguar fixed and lotus new: the count per kind is the same, the warning is not');
  assert.deepEqual(newContractIssues(next, base, new Set(['warn|contract-dup-root|entry lotus'])), [], 'a key on the accept list');
  assert.deepEqual(newContractIssues([...base, w('contract-dup-root', 'entry 9 mercury')], base).length, 1, 'a second one of the same text is new');
  assert.ok(contractReadable(checkContract(X))); assert.ok(!contractReadable(checkContract({ ...X, themeFields: tf.slice(0, 5) })), 'an export too old to read is not compared');
});

test('T46: export-contract --diff fails on a warning new by identity, with the count per kind inside the baseline', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const lib = (first, second) => { const P = project(); for (const t of P.themes) { t.pop = 2; t.ident = 2; } for (const w of ['fig', 'plum', 'pear', 'kiwi', 'lime', second]) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
    addEntry(P, first, { fam: 3, type: 'org', typ: { citrus: 2 } }); for (const w of ['lemon', 'orange', 'pomelo', 'citron']) addEntry(P, w, { fam: 1, typ: { citrus: 1 } });
    P.entries.sort((a, b) => (b.type === 'org') - (a.type === 'org')); return buildExport(withDialects(P, 'fruits')).file; };
  const d = mkdtempSync(join(tmpdir(), 'wb-con-'));
  try {
    const tool = fileURLToPath(new URL('../tools/export-contract.mjs', import.meta.url)), f = n => join(d, n);
    writeFileSync(f('base.json'), JSON.stringify(lib('Jaguar', 'jaguar'))); writeFileSync(f('next.json'), JSON.stringify(lib('Lotus', 'lotus')));
    const bl = extra => { writeFileSync(f('bl.json'), JSON.stringify({ warn: {}, contract: { 'contract-dup-root': 1 }, ...extra })); return f('bl.json'); };
    const run = (...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8' });
    let r = run(f('next.json'), '--baseline', bl({})); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /contract-dup-root 1\/1/);   // by the count alone it passes
    r = run(f('next.json'), '--baseline', bl({}), '--diff', f('base.json')); assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /new by identity against the other export: 1/); assert.match(r.stdout, /key: warn\|contract-dup-root\|entry lotus/);
    r = run(f('next.json'), '--baseline', bl({ accept: ['warn|contract-dup-root|entry lotus'] }), '--diff', f('base.json')); assert.equal(r.status, 0, r.stdout);
    r = run(f('next.json'), '--baseline', bl({}), '--diff', f('next.json')); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /new by identity against the other export: 0/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T50: the CI base is the last commit the gate passed on, else what the branch had, fetched when missing; HEAD~1 only with a warning', async () => {
  const { ciBase, EMPTY_TREE } = await import('../tools/ci-base.mjs');
  const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40), Z = '0'.repeat(40);
  const env = (o = {}) => { const here = new Set(o.here || []), fetched = []; return { fetched, f: { has: s => here.has(s), fetch: s => { fetched.push(s); if ((o.remote || []).includes(s)) here.add(s); }, ahead: s => (o.ahead || []).includes(s), parent: () => 'parent' in o ? o.parent : 'p'.repeat(40) } }; };
  const run = (inp, o) => { const e = env(o), r = ciBase(inp, e.f); return [r.base, !!r.warn, e.fetched.length]; };
  assert.deepEqual(run({ event: 'push', lastPassed: A, pushBefore: A }, { here: [A] }), [A, false, 0]);
  assert.deepEqual(run({ event: 'push', lastPassed: A, pushBefore: B }, { here: [A, B] }), [A, false, 0], 'a skipped or failed push between: the range starts at the last pass');
  assert.deepEqual(run({ event: 'push', lastPassed: '', pushBefore: B }, { here: [B] }), [B, false, 0]);
  assert.deepEqual(run({ event: 'push', lastPassed: A, pushBefore: A }, { remote: [A] }), [A, false, 1], 'after a force push the old commit is fetched by its id');
  assert.deepEqual(run({ event: 'push', lastPassed: C, pushBefore: B }, { here: [B, C], ahead: [C] }), [B, false, 0], 'a run started again later: the last pass is ahead of HEAD');
  assert.deepEqual(run({ event: 'workflow_dispatch', lastPassed: A }, { here: [A] }), [A, false, 0]);
  { const e = env({}), r = ciBase({ event: 'push', lastPassed: A, pushBefore: B }, e.f); assert.equal(r.base, 'p'.repeat(40)); assert.match(r.warn, /cannot be fetched.*cover the last commit only/); assert.equal(e.fetched.length, 2); }
  assert.deepEqual(run({ event: 'push', lastPassed: '', pushBefore: Z }, {}), ['p'.repeat(40), true, 0], 'a new branch: no "before"');
  assert.deepEqual(run({ event: 'push', pushBefore: Z }, { parent: null }), [EMPTY_TREE, false, 0], 'a first commit: the empty tree, not HEAD~1');
  assert.deepEqual(run({ event: 'pull_request', prBase: B, lastPassed: A, pushBefore: A }, { here: [A, B] }), [B, false, 0]);
  assert.deepEqual(run({ event: 'pull_request', prBase: B }, { here: [B], ahead: [B] }), [B, false, 0], 'a pull request keeps its base');
  // the workflow asks for the last pass and gives the script's answer to the gate
  const yml = readFileSync(new URL('../.github/workflows/library-gate.yml', import.meta.url), 'utf8');
  for (const s of ['gh run list', '--status success', 'actions: read', 'node tools/ci-base.mjs', 'node tools/gate.mjs --base "$BASE"', 'fetch-depth: 0']) assert.ok(yml.includes(s), s);
  assert.ok(!yml.includes('HEAD~1"'), 'no fallback written in the workflow itself');
});

test('T52, T53: the export tool writes the game file for the game preset alone; the legacy tools refuse the files kept by hand', async () => {
  const { mkdtempSync, mkdirSync, cpSync, writeFileSync, existsSync, rmSync, readdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'wb-tools-'));
  try {
    cpSync(new URL('../js', import.meta.url), join(d, 'js'), { recursive: true }); mkdirSync(join(d, 'tools')); mkdirSync(join(d, 'data'));
    for (const t of ['export-game.mjs', 'apply-words.mjs', 'convert-tree.mjs']) cpSync(new URL('../tools/' + t, import.meta.url), join(d, 'tools', t));
    cpSync(new URL('../data/old-themes.txt', import.meta.url), join(d, 'data', 'old-themes.txt'));
    writeFileSync(join(d, 'data', 'freq-en.txt'), '77 the\n'); writeFileSync(join(d, 'data', 'themes.txt'), 'kept by hand\n');
    const P = project(); for (const w of ['fig', 'plum', 'pear']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); reindex(P);
    const lib = join(d, 'data', 'wordlist-en.project.json'), text = serializeProject(P); writeFileSync(lib, text);
    const run = (tool, ...a) => spawnSync(process.execPath, [join(d, 'tools', tool), ...a], { encoding: 'utf8', cwd: d });
    // T52: "game", no argument and the preset's own name all write the game's file; another preset needs an output file
    for (const a of [['game'], [], [GAME_PRESET]]) {
      const r = run('export-game.mjs', ...a); assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(readdirSync(join(d, 'data', 'export')), ['wordlist-game-family.json'], 'preset ' + JSON.stringify(a)); rmSync(join(d, 'data', 'export'), { recursive: true });
    }
    { const r = run('export-game.mjs', 'full'); assert.equal(r.status, 2); assert.match(r.stderr, /needs an output file/); assert.ok(!existsSync(join(d, 'data', 'export'))); }
    assert.equal(run('export-game.mjs', 'full', join(d, 'o', 'full.json')).status, 0); assert.ok(existsSync(join(d, 'o', 'full.json')));
    // T53: apply-words takes a scratch copy only
    writeFileSync(join(d, 'm.mjs'), "export const DATA = { fruits: [['quince', 2, 2, {}]] };");
    { const r = run('apply-words.mjs', join(d, 'm.mjs')); assert.equal(r.status, 2); assert.match(r.stderr, /usage: /); }
    for (const name of [lib, join(d, 'tools', '..', 'data', 'wordlist-en.project.json'), ...(process.platform === 'win32' ? [join(d, 'DATA', 'Wordlist-EN.project.json')] : [])]) {
      const r = run('apply-words.mjs', join(d, 'm.mjs'), name); assert.equal(r.status, 2, name); assert.match(r.stderr, /does not write the working library/);
    }
    assert.equal(readFileSync(lib, 'utf8'), text, 'the working library is as it was');
    cpSync(lib, join(d, 'scratch.json'));
    assert.equal(run('apply-words.mjs', join(d, 'm.mjs'), join(d, 'scratch.json')).status, 0);
    assert.ok(parseProject(readFileSync(join(d, 'scratch.json'), 'utf8')).entries.some(e => e.text === 'quince'));
    // T53: convert-tree needs an output file, and not the one kept by hand
    { const r = run('convert-tree.mjs'); assert.equal(r.status, 2); assert.match(r.stderr, /usage: /); }
    { const r = run('convert-tree.mjs', join('data', 'themes.txt')); assert.equal(r.status, 2); assert.match(r.stderr, /does not write data\/themes\.txt/); }
    assert.equal(readFileSync(join(d, 'data', 'themes.txt'), 'utf8'), 'kept by hand\n');
    assert.equal(run('convert-tree.mjs', join(d, 'tree.txt')).status, 0); assert.ok(readFileSync(join(d, 'tree.txt'), 'utf8').length > 1000);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T54: the server gives no dot folder under another name, nothing outside its folder, and answers only to its own name', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const { resolveFile, allowedHost } = await import('../serve.mjs');
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'wb-serve-'))), root = join(d, 'site'), st = async p => { const r = await resolveFile(root, p); return r.status || 200; };
  try {
    mkdirSync(join(root, '.hidden-folder'), { recursive: true }); mkdirSync(join(root, 'js')); mkdirSync(join(d, 'outside'));
    writeFileSync(join(root, '.hidden-folder', 'secret.txt'), 's'); writeFileSync(join(root, 'index.html'), 'i'); writeFileSync(join(root, 'js', 'app.js'), 'a'); writeFileSync(join(d, 'outside', 'o.txt'), 'o');
    assert.deepEqual([await st('/'), await st('/index.html'), await st('/js/app.js'), await st('/none.txt')], [200, 200, 200, 404]);
    assert.deepEqual([await st('/.hidden-folder/secret.txt'), await st('/%2ehidden-folder/secret.txt'), await st('/js/../.hidden-folder/secret.txt'), await st('/..%2foutside/o.txt'), await st('/%zz')], [403, 403, 403, 403, 400]);
    // a link to the dot folder and one out of the folder: the URL has no dot, the file has
    let links = true; try { symlinkSync(join(root, '.hidden-folder'), join(root, 'pub'), 'junction'); symlinkSync(join(d, 'outside'), join(root, 'out'), 'junction'); } catch { links = false; }
    if (links) assert.deepEqual([await st('/pub/secret.txt'), await st('/out/o.txt')], [403, 403]);
    // the 8.3 short name Windows gives the dot folder (HIDDEN~1), where the volume makes them
    if (process.platform === 'win32') {
      const short = (/(\S+~\d\S*)\s+\.hidden-folder/i.exec(execFileSync('cmd', ['/d', '/c', 'dir', '/x', '/a', root], { encoding: 'utf8' })) || [])[1];
      if (short) assert.equal(await st(`/${short}/secret.txt`), 403, short);
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
  const names = ['192.168.1.20', 'fe80::1', 'deskpc', 'deskpc.local'];
  for (const h of ['localhost', 'localhost:8100', 'LOCALHOST:8141', '127.0.0.1:8100', '[::1]:8100', 'app.localhost:8100', 'localhost.:8100']) assert.ok(allowedHost(h, false, names), h);
  for (const h of [undefined, '', 'evil.example', 'evil.example:8100', '192.168.1.20:8100', 'deskpc:8100', 'localhost.evil.example', '127.0.0.1.evil.example:8100', 'a b']) assert.ok(!allowedHost(h, false, names), 'refused: ' + h);
  for (const h of ['192.168.1.20:8100', 'deskpc:8100', 'DeskPC.local:8100', '[fe80::1]:8100', 'localhost:8100']) assert.ok(allowedHost(h, true, names), 'with --lan: ' + h);
  for (const h of ['evil.example:8100', '192.168.1.21:8100']) assert.ok(!allowedHost(h, true, names), 'refused with --lan: ' + h);
});

test('E7: sortByKey (each key worked out once) gives the order of the old sort that compared key() at every step, both directions, on a made library of 6,000 entries', () => {
  const P = bigLibrary();
  const old = (list, key, dir) => { const kv = new Map(list.map(e => [e, key(e)])), kf = e => kv.get(e); return [...list].sort((a, b) => dir * (kf(a) < kf(b) ? -1 : kf(a) > kf(b) ? 1 : 0)); };
  const list = P.entries;
  for (const key of [e => e.text.toLowerCase(), e => e.fam || 9, e => e.pos, e => e.status, flagKey, e => (e.gloss || '').length % 3])
    for (const dir of [1, -1]) assert.deepEqual(sortByKey([...list], key, dir).map(e => e.id), old(list, key, dir).map(e => e.id));
  // with a memo: reused when nothing changed, sorted again when a key, the list or the direction changed; always the order of a sort from scratch
  const memo = {}, fam = e => e.fam || 9, small = list.slice(0, 3000), same = (l, dir, why) => assert.deepEqual(sortByKey([...l], fam, dir, memo).map(e => e.id), old(l, fam, dir).map(e => e.id), why);
  same(small, 1, 'first'); same(small, 1, 'unchanged'); const out = memo.out; same(small, 1, 'again'); assert.equal(memo.out, out, 'reused');
  small[10].fam = (small[10].fam % 5) + 1; same(small, 1, 'a key changed'); assert.notEqual(memo.out, out);
  same(small, -1, 'direction'); same(small.slice(1), -1, 'list shorter'); same([small[5], ...small.slice(0, 5), ...small.slice(6)], -1, 'list reordered');
});

test('E7: sig is the same for the same h() arguments whatever the handlers, and differs when an element, attribute or text differs', () => {
  const row = (x, f) => sig('tr', { class: x.on ? '' : 'off', onclick: f }, sig('td.word', {}, x.text, x.gloss && sig('span.gloss', ` (${x.gloss})`)), sig('td', [x.pos, null, false]), sig('td', { title: x.title, checked: x.on }), sig('b', 3));
  const a = { on: true, text: 'pun', gloss: '', pos: 'n', title: 't' };
  assert.equal(row(a, () => 1), row({ ...a }, () => 2));
  for (const d of [{ on: false }, { text: 'puns' }, { gloss: 'joke' }, { pos: 'v' }, { title: 'u' }]) assert.notEqual(row({ ...a, ...d }), row(a), JSON.stringify(d));
  assert.notEqual(sig('td', 'ab'), sig('td', 'a', 'b')); assert.notEqual(sig('td', sig('b', 'x')), sig('td', 'x')); assert.notEqual(sig('td.a'), sig('td.b'));
  assert.equal(sig('td', 'x'), sig('td', null, 'x', null, false)); assert.equal(sig('td', ['x', ['y']]), sig('td', {}, 'x', 'y'));
});

test('export: an alias that only inherits a theme is dropped where its root shows the same text', () => {
  const P = project();
  const cake = addEntry(P, 'sponge cake', { fam: 1, typ: { fruits: 1 } }), sp = addEntry(P, 'Sponge', { fam: 2, aliasOf: cake.id, aliasKind: 'synonym' });
  cake.show = { fruits: 'sponge' };
  const keepIt = addEntry(P, 'cob', { fam: 1, typ: { fruits: 1 } }), loaf = addEntry(P, 'bun', { fam: 2, aliasOf: keepIt.id, aliasKind: 'synonym' });
  for (const w of ['fig', 'plum']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  reindex(P);
  const r = buildExport(P);
  assert.deepEqual(r.file.entries.text.filter(x => /^sponge/i.test(x)), ['sponge cake']);   // the alias row had no other link, so it goes
  assert.ok(r.file.entries.text.includes('bun'));                                           // other text than the root's: kept
  assert.equal(r.report.inheritedSame.length, 1); assert.match(r.report.inheritedSame[0], /^Sponge in /);
  assert.equal(reportLists(r.report, 4).filter(l => /Inherited/.test(l.title)).length, 1);
});

test('reportLists: names of dropped themes and same-text drops, capped, empty ones left out', () => {
  assert.deepEqual(capLines(['a', 'b', 'c'], 2), ['a', 'b', '... and 1 more']);
  assert.deepEqual(capLines(['a', 'b'], 2), ['a', 'b']);
  const ls = reportLists({ droppedThin: ['Fruits'], sameText: [] }, 4);
  assert.equal(ls.length, 1); assert.equal(ls[0].title, 'Dropped themes (1)'); assert.deepEqual(ls[0].lines, ['Fruits']); assert.match(ls[0].why, /fewer than 4/);
  assert.equal(reportLists({ droppedThin: [], sameText: [] }, 4).length, 0);
  assert.equal(reportLists({ droppedThin: [], sameText: ['x in T (kept a, left out b)'] }, 4, 5)[0].title, 'Same-text drops (1)');
});

test('dev server listens on 127.0.0.1 only unless --lan', async t => {
  // Two ports the system gives, not fixed ones: two runs of the tests at once (two gates) no longer meet on 18141 and 18142 (ISSUES T58).
  const { createServer } = await import('node:net');
  const freePort = () => new Promise((ok, no) => { const srv = createServer(); srv.once('error', no); srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => ok(p)); }); });
  const P1 = await freePort(), P2 = await freePort();
  const up = (extra, port) => new Promise((ok, no) => { const c = spawn(process.execPath, ['serve.mjs', String(port), ...extra], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }); c.stdout.once('data', () => ok(c)); c.once('error', no); setTimeout(() => no(new Error('server did not start')), 5000).unref(); });
  const reach = (host, port) => new Promise(ok => { const s = connect(port, host); s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });
  const lanIp = Object.values(networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address;
  if (!lanIp) t.diagnostic('this machine has no external IPv4 address: the LAN half of this test did not run');
  let c = await up([], P1);
  // over HTTP: its own name gets the page, another Host (a page that pointed its domain here) gets nothing, a dot folder is refused (ISSUES T54)
  const { request } = await import('node:http');
  const get = (port, path, host) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port, path, headers: host ? { host } : {} }, res => { res.resume(); res.on('end', () => ok(res.statusCode)); }); r.on('error', no); r.end(); });
  try {
    assert.equal(await reach('127.0.0.1', P1), true); if (lanIp) assert.equal(await reach(lanIp, P1), false);
    assert.deepEqual([await get(P1, '/'), await get(P1, '/js/model.js', 'localhost:' + P1), await get(P1, '/', 'evil.example:' + P1), await get(P1, '/.githooks/pre-commit'), await get(P1, '/no-such-file')], [200, 200, 403, 403, 404]);
    if (lanIp) assert.equal(await get(P1, '/', lanIp + ':' + P1), 403, 'the LAN address is not a name of a server that listens on 127.0.0.1 only');
  } finally { c.kill(); }
  c = await up(['--lan'], P2);
  try { assert.equal(await reach('127.0.0.1', P2), true); if (lanIp) { assert.equal(await reach(lanIp, P2), true); assert.equal(await get(P2, '/', lanIp + ':' + P2), 200, 'with --lan the address is one of its names'); } } finally { c.kill(); }
});

test('E9: theme counts recounted only for the themes an edit touched equal a full count (add, text, enable, link, unlink, alias, delete)', () => {
  const P = bigLibrary(); reindex(P);
  let seed = 11; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const themes = P.themes.filter(t => !t.group).map(t => t.id), pick = () => P.entries[rnd(P.entries.length)];
  let c = themeCounts(P);
  const edit = (touch, fn) => { const ix = P.ix, d = touchedThemes(P, touch); fn(); updateIndex(P, touch); assert.equal(P.ix, ix); touchedThemes(P, touch, d); c = themeCounts(P, c, d); };
  for (let i = 1; i <= 200; i++) {
    const e = pick(), k = rnd(6);
    if (k === 0) { const t = { entries: [] }, d = new Set(); t.entries.push(addEntry(P, 'zz' + i, { typ: { [themes[rnd(themes.length)]]: 3 } })); updateIndex(P, t); touchedThemes(P, t, d); c = themeCounts(P, c, d); }
    else if (k === 1) edit({ entries: [e] }, () => { e.enabled = !e.enabled; });
    else if (k === 2) edit({ entries: [e] }, () => { e.typ[themes[rnd(themes.length)]] = 2; });
    else if (k === 3) { const tid = Object.keys(e.typ)[0]; edit({ entries: [e] }, () => { if (tid) unlinkEntry(P, e, tid); }); }
    else if (k === 4) { const x = P.ix.aliases.has(e.id) ? e : pick(), d = new Set(); touchedThemes(P, { entries: [x] }, d); updateIndex(P, deleteEntry(P, x)); touchedThemes(P, { entries: [x] }, d); for (const id of d) if (!P.ix.theme.has(id)) d.delete(id); c = themeCounts(P, c, d); }
    else if (k === 5) { const r = pick(); edit({ entries: [e] }, () => { if (!r.aliasOf && r !== e && !P.ix.aliases.has(e.id)) { e.aliasOf = r.id; e.aliasKind = 'synonym'; } }); }
    if (i % 25 === 0) { const f = themeCounts(P); for (const m of ['own', 'tot', 'ready', 'play']) assert.deepEqual([...c[m]].sort(), [...f[m]].sort(), m + ' at edit ' + i); }
  }
});

// ---------- word families (DESIGN-entries.md 3.7) ----------
test('isFamily: forms, derivations and pet forms are one family; look-alikes on the stop list, compounds and other words are not', () => {
  for (const [a, b] of [['pup', 'puppy'], ['dad', 'daddy'], ['tum', 'tummy'], ['joy', 'joyful'], ['gamer', 'gaming'], ['vote', 'voter'], ['murk', 'murky'], ['host', 'hostess'],
    ['buck', 'bucks'], ['cork', 'corked'], ['mom', 'mommy'], ['teeny', 'teensy'], ['Peg', 'Peggy'], ['onion ring', 'onion rings'], ['sorcery', 'sorcerer']]) assert.ok(isFamily(a, b), a + '/' + b);
  for (const [a, b] of [['earl', 'early'], ['tone', 'tonic'], ['organ', 'organism'], ['busy', 'business'], ['can', 'canister'], ['archer', 'archive'], ['legal', 'legion'],
    ['tension', 'tenement'], ['century', 'centurion'], ['battery', 'battalion'], ['policy', 'polity'], ['solute', 'solution'], ['ban', 'banishment'], ['pet', 'petal'], ['tea', 'teach'],
    ['fish', 'goldfish'], ['ski', 'ski'], ['onion ring', 'onion ring'], ['onion ring', 'ring'], ['cat', 'dog'], ['T-shirt', 'T-shirts']]) assert.ok(!isFamily(a, b), a + '/' + b);
  const pairs = familyPairs([{ id: 1, text: 'joy' }, { id: 2, text: 'joyful' }, { id: 3, text: 'early' }, { id: 4, text: 'earl' }, { id: 5, text: 'joyous' }]);
  assert.deepEqual(pairs.map(p => p.map(x => x.id).sort().join('/')).sort(), ['1/2', '1/5', '2/5']);
});

test('family-pair warns for two family members as separate answers; not when grouped, locked, familyOk or allowed', () => {
  const P = project();
  const pup = addEntry(P, 'pup', { fam: 1, typ: { fruits: 1, citrus: 1, wild: 1 } }), puppy = addEntry(P, 'puppy', { fam: 1, typ: { fruits: 1, citrus: 1, wild: 1 } });
  addEntry(P, 'earl', { fam: 1, typ: { fruits: 1 } }); addEntry(P, 'early', { fam: 1, typ: { fruits: 1 } });
  reindex(P);
  const pairs = () => validate(P).filter(i => i.kind === 'family-pair').map(i => i.themeId).sort();
  assert.deepEqual(pairs(), ['citrus', 'fruits', 'wild']);   // earl/early is on the stop list
  P.ix.theme.get('fruits').groups = [[pup.id, puppy.id]];
  P.ix.theme.get('citrus').familyOk = true;
  P.ix.theme.get('wild').tkind = 'wordplay';                 // locked
  assert.deepEqual(pairs(), []);
  assert.equal(parseProject(serializeProject(P)).themes.find(t => t.id === 'citrus').familyOk, true);   // familyOk round-trips
  assert.equal(buildExport(P).file.themeFields.includes('familyOk'), false);                            // and is not exported
  delete P.ix.theme.get('wild').tkind;
  assert.deepEqual(pairs(), ['wild']);
  const key = Math.min(pup.id, puppy.id) + '|' + Math.max(pup.id, puppy.id) + '|wild';
  FAMILY_OK.add(key);
  try { assert.deepEqual(pairs(), []); } finally { FAMILY_OK.delete(key); }
});

test('family-kin suggests one-family words in different themes; kin silences it; one-sided kin is kin-bad', () => {
  const P = project();
  const joy = addEntry(P, 'joy', { fam: 1, typ: { fruits: 1 } }), joyful = addEntry(P, 'joyful', { fam: 1, typ: { citrus: 1 } });
  reindex(P);
  const count = k => validate(P).filter(i => i.kind === k).length;
  assert.equal(count('family-kin'), 1);
  setKin(P, joy, joyful);
  assert.deepEqual([joy.kin, joyful.kin], [[joyful.id], [joy.id]]);
  assert.equal(count('family-kin'), 0);
  assert.equal(count('kin-bad'), 0);
  joyful.kin = [];
  assert.equal(count('kin-bad'), 1);
});

test('clash-large notes a clash group of 9-12 words, clash-big warns above 12', () => {
  const P = project();
  const a = Array.from({ length: 5 }, (_, i) => addEntry(P, 'fa' + i, { fam: 1, typ: { fruits: 1 } }));
  const b = Array.from({ length: 4 }, (_, i) => addEntry(P, 'cb' + i, { fam: 1, typ: { citrus: 1 } }));
  P.themes.find(t => t.id === 'fruits').groups = [a.map(e => e.id)];
  P.themes.find(t => t.id === 'citrus').groups = [b.map(e => e.id)];
  reindex(P);
  const of = k => validate(P).filter(i => i.kind === k);
  assert.equal(of('clash-large').length + of('clash-big').length, 0);   // 5 and 4
  setKin(P, a[0], b[0]);                                     // kin joins them: 9
  assert.equal(of('clash-large').length, 1);
  assert.equal(of('clash-large')[0].sev, 'info');
  assert.match(of('clash-large')[0].msg, /has 9 words/);
  assert.equal(of('clash-big').length, 0);
  const g = clashGroups(P, P.themes, () => true);
  assert.ok(g.id(a[4].id) > 0 && g.id(a[4].id) === g.id(b[3].id));
  const c = Array.from({ length: 4 }, (_, i) => addEntry(P, 'cc' + i, { fam: 1, typ: { citrus: 1 } }));   // 13 with a second group in citrus joined by kin
  P.themes.find(t => t.id === 'citrus').groups.push(c.map(e => e.id));
  reindex(P);
  setKin(P, b[1], c[0]);
  assert.equal(of('clash-large').length, 0);
  assert.equal(of('clash-big').length, 1);
  assert.equal(of('clash-big')[0].sev, 'warn');
  assert.match(of('clash-big')[0].msg, /has 13 words/);
});

test('case lint kinds show once in Checks (case-split, not case-case-split)', () => {
  const P = project();
  addEntry(P, 'Apple', { fam: 1, type: 'proper', typ: { fruits: 1, citrus: 1 }, show: { citrus: 'apple' } });
  reindex(P);
  const kinds = validate(P).map(i => i.kind).filter(k => k.startsWith('case-'));
  assert.ok(kinds.includes('case-split'), kinds.join());
  assert.ok(!kinds.some(k => k.startsWith('case-case-')), kinds.join());
});

test('kin round-trips through the project file, joins the export clash column, and leaves with a deleted entry', () => {
  const P = project();
  const joy = addEntry(P, 'joy', { fam: 1, typ: { fruits: 1 } }), joyful = addEntry(P, 'joyful', { fam: 1, typ: { citrus: 1 } });
  for (const w of ['fig', 'plum', 'pear']) { addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); addEntry(P, w + 'x', { fam: 1, typ: { citrus: 1 } }); }
  reindex(P);
  assert.ok(buildExport(P).file.entries.clash.every(c => c === 0));
  setKin(P, joy, joyful);
  const text = serializeProject(P);
  assert.ok(!text.includes('"kin":[]'));                     // empty kin is a default: not written
  const Q = parseProject(text); reindex(Q);
  assert.deepEqual(Q.entries.find(e => e.text === 'joy').kin, [joyful.id]);
  assert.deepEqual(Q.entries.find(e => e.text === 'joyful').kin, [joy.id]);
  assert.deepEqual(Q.entries.find(e => e.text === 'fig').kin, []);
  const c = buildExport(Q).file.entries, at = t => c.text.indexOf(t);
  assert.ok(c.clash[at('joy')] > 0 && c.clash[at('joy')] === c.clash[at('joyful')] && c.clash[at('fig')] === 0);
  deleteEntry(Q, Q.entries.find(e => e.text === 'joyful')); reindex(Q);
  assert.deepEqual(Q.entries.find(e => e.text === 'joy').kin, []);
});

test('kin: deleting a root hands its kin to the promoted alias', () => {
  const P = project();
  const joy = addEntry(P, 'joy', { fam: 1, typ: { fruits: 1 } }), joyful = addEntry(P, 'joyful', { fam: 1, typ: { citrus: 1 } });
  const delight = addEntry(P, 'delight', { fam: 1, aliasOf: joy.id, aliasKind: 'synonym' });
  reindex(P); setKin(P, joy, joyful);
  deleteEntry(P, joy); reindex(P);
  assert.deepEqual(delight.kin, [joyful.id]);
  assert.deepEqual(joyful.kin, [delight.id]);
  assert.equal(validate(P).filter(i => i.kind === 'kin-bad').length, 0);
});

test('apply-words merge goes through deleteEntry: ids leave groups, use and kin; show, use, nameOkIn carry over', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'), { join } = await import('node:path'), { execFileSync } = await import('node:child_process');
  const P = project();
  const keep = addEntry(P, 'jam', { fam: 1, typ: { fruits: 1 } }), dup = addEntry(P, 'jam', { fam: 1, typ: { citrus: 1 } });
  const other = addEntry(P, 'lime', { fam: 1, typ: { citrus: 1 } }), kinW = addEntry(P, 'jammy', { fam: 1, typ: { fruits: 1 } });
  dup.show = { citrus: 'Jam' }; dup.nameOkIn = ['citrus'];
  P.themes.find(t => t.id === 'citrus').groups = [[dup.id, other.id]];
  other.use = { citrus: dup.id };
  setKin(P, dup, kinW);
  reindex(P);
  const dir = mkdtempSync(join(tmpdir(), 'aw-'));
  try {
    writeFileSync(join(dir, 'lib.json'), serializeProject(P));
    writeFileSync(join(dir, 'm.mjs'), "export const FIXES = [{ merge: ['jam', ['fruits', 'citrus'], 'spread'] }];");
    execFileSync(process.execPath, [fileURLToPath(new URL('../tools/apply-words.mjs', import.meta.url)), join(dir, 'm.mjs'), join(dir, 'lib.json')], { stdio: 'pipe' });
    const Q = parseProject(readFileSync(join(dir, 'lib.json'), 'utf8')); reindex(Q);
    const k = Q.entries.find(e => e.id === keep.id);
    assert.ok(!Q.entries.some(e => e.id === dup.id));
    assert.deepEqual(Q.themes.find(t => t.id === 'citrus').groups, [[keep.id, other.id]]);
    assert.equal(Q.entries.find(e => e.id === other.id).use?.citrus, undefined);
    assert.equal(k.show.citrus, 'Jam');
    assert.deepEqual(k.nameOkIn, ['citrus']);
    assert.deepEqual(k.kin, [kinW.id]);
    assert.deepEqual(Q.entries.find(e => e.id === kinW.id).kin, [keep.id]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('complete themes: extras, aliases, group partners, alternatives, "and" in an item, empty note', () => {
  const P = newProject();
  P.themes.push({ id: 'c', name: 'Closed', parent: null, group: false, enabled: true, region: [], complete: true, note: 'Exactly: the Salt and Pepper, Pharos of Alexandria (Lighthouse of Alexandria), Blood, Phlegm, Gone.', groups: [] });
  P.themes.push({ id: 'n', name: 'No note', parent: null, group: false, enabled: true, region: [], complete: true, note: '' });
  const L = (text, over = {}) => addEntry(P, text, { typ: { c: 3 }, enabled: true, ...over });
  const salt = L('salt and pepper'), lh = L('Lighthouse of Alexandria'), blood = L('blood'), tmp = L('temperament');
  const ph = L('mucus'); addEntry(P, 'Phlegm', { aliasOf: ph.id, aliasKind: 'synonym' });
  const partner = L('black bile'); const gm = L('melancholy'); P.themes[0].groups.push([partner.id, gm.id]);
  P.themes[0].note += ', Black Bile';
  const t = L('Hippocrates');
  reindex(P);
  const v = validate(P);
  const extra = v.filter(i => i.kind === 'complete-extra').map(i => i.entryId).sort((a, b) => a - b);
  assert.deepEqual(extra, [tmp.id, t.id].sort((a, b) => a - b));   // alias, partner, alternative and "and" items are accepted
  assert.deepEqual(v.filter(i => i.kind === 'complete-missing').map(i => i.msg.match(/"(.*?)"/)[1]), ['Gone.']);
  assert.deepEqual(v.filter(i => i.kind === 'complete-no-note').map(i => i.themeId), ['n']);
});

test('checks-core: issues match by identity, counts by baseline', async () => {
  const { newIssues, summarize, issueKey } = await import('../tools/checks-core.mjs');
  const a = { sev: 'warn', kind: 'long', msg: 'old', entryId: 1 }, b = { sev: 'warn', kind: 'long', msg: 'new', entryId: 2 };
  assert.notEqual(issueKey(a), issueKey({ ...a, entryId: 2 }));
  // one fixed, one added: the count is equal but the swap is visible
  assert.deepEqual(newIssues([b], [a]), [b]);
  assert.deepEqual(newIssues([a, a], [a]), [a]);   // multiset
  assert.deepEqual(newIssues([{ sev: 'info', kind: 'overlap', msg: 'x' }], []), []);
  const s = summarize([a, b, { sev: 'error', kind: 'bad-type', msg: 'e' }], { long: 1, thin: 2 });
  assert.equal(s.errors.length, 1);
  assert.deepEqual(s.warn.map(w => [w.kind, w.n, w.max, w.status]), [['long', 2, 1, 'OVER'], ['thin', 0, 2, 'below']]);
});

// ---------- check improvements (v411 review: tools/gen/review-checks-correctness.md, review-checks-coverage.md) ----------
const T = (id, name, over = {}) => ({ id, name, parent: null, group: false, enabled: true, region: [], pop: 2, ident: 2, ...over });
const kinds = (P, k) => validate(P).filter(i => i.kind === k);

// A small library whose family export meets the contract: fruits (5 words, a UK spelling alias), palindromes (wordplay).
function contractProject() {
  const P = newProject();
  P.themes.push(T('food', 'Food', { group: true }), T('fruits', 'fruits', { parent: 'food' }), T('pals', 'palindromes', { tkind: 'wordplay', rule: 'palindrome', pop: 3, ident: 3, region: ['US'] }));
  for (const w of ['apple', 'pear', 'plum', 'fig', 'kiwi']) addEntry(P, w, { fam: 1, typ: { fruits: 2 }, status: 'rev' });
  const gray = addEntry(P, 'gray', { fam: 1, typ: { fruits: 4 } }); addEntry(P, 'grey', { fam: 1, aliasOf: gray.id, aliasKind: 'spelling', region: ['UK'] });
  for (const w of ['level', 'kayak', 'radar', 'civic']) addEntry(P, w, { fam: 2, typ: { pals: 2 } });
  reindex(P);
  return P;
}
const contractOf = async X => checkContract(X);
const exportOf = P => JSON.parse(JSON.stringify(buildExport(P, { adult: 'exclude', offensive: 'exclude', zipf: true }).file));

test('export contract: a clean export passes; each broken rule is an error of its kind', async () => {
  const X0 = exportOf(contractProject());
  assert.deepEqual(await contractOf(X0), []);
  const broken = async (fix, kind) => { const X = structuredClone(X0); fix(X); const is = await contractOf(X); assert.ok(is.some(i => i.sev === 'error' && i.kind === kind), `${kind}: ${JSON.stringify(is)}`); };
  const ti = (X, id) => X.themes.findIndex(r => r[0] === id), tf = (X, f) => X.themeFields.indexOf(f), row = (X, text) => X.entries.text.indexOf(text);
  await broken(X => { X.themes[ti(X, 'fruits')][tf(X, 'parent')] = 99; }, 'contract-parent');                                       // past the end
  await broken(X => { X.themes[0][tf(X, 'parent')] = ti(X, 'fruits'); }, 'contract-parent');                                        // a cycle
  await broken(X => { X.themes[ti(X, 'pals')][tf(X, 'rule')] = 'starts:a'; }, 'contract-rule');                                    // X under 2 letters
  await broken(X => { X.themes[ti(X, 'pals')][tf(X, 'rule')] = 'hidden:@nothing'; }, 'contract-rule');                             // @id not a theme
  await broken(X => { X.themes[ti(X, 'pals')][tf(X, 'rule')] = ''; }, 'contract-rule');
  await broken(X => { X.themes[ti(X, 'pals')][tf(X, 'rule')] = 'other'; }, 'contract-rule-unknown');                             // not in the game's grammar: an error since v414
  await broken(X => { X.themes[ti(X, 'fruits')][tf(X, 'popularity')] = 0; }, 'contract-popularity');
  await broken(X => { X.themes[ti(X, 'fruits')][tf(X, 'difficulty')] = 0; }, 'contract-difficulty');
  await broken(X => { X.themes[ti(X, 'fruits')][tf(X, 'name')] = 'x'.repeat(31); }, 'contract-theme-name');
  await broken(X => { X.themes[ti(X, 'pals')][0] = 'FRUITS'; }, 'contract-theme-id');                                              // ids match case-insensitively
  await broken(X => { X.themes[ti(X, 'fruits')][tf(X, 'kind')] = 7; }, 'contract-kind');
  await broken(X => { X.entries.links[2] = 0; }, 'contract-link');                                                                   // typicality 0
  await broken(X => { X.entries.links[1] = 5.5; }, 'contract-link');
  await broken(X => { X.entries.familiarity[0] = 0; }, 'contract-familiarity');
  await broken(X => { X.entries.pos[0] = 7; }, 'contract-pos');
  await broken(X => { X.entries.zipf[0] = 80; }, 'contract-zipf');
  await broken(X => { X.entries.breaks[0] = [0]; }, 'contract-breaks');
  await broken(X => { X.entries.text[0] = ' '; }, 'contract-text');
  await broken(X => { X.entries.clash[0] = -1; }, 'contract-clash');
  await broken(X => { const g = row(X, 'grey'); X.entries.root[g] = g + 1; }, 'contract-root');                                     // points at itself
  await broken(X => { const g = row(X, 'grey'); X.entries.text.push('greye'); for (const c of Object.keys(X.entries)) if (!['text', 'links'].includes(c)) X.entries[c].push(c === 'root' ? g + 1 : c === 'familiarity' ? 1 : c === 'breaks' ? [] : 0); }, 'contract-root');   // an alias of an alias
  await broken(X => { X.entries.linkCount[0]++; }, 'contract-links');
  await broken(X => { X.kindNames = ['category', 'place']; }, 'contract-top');
  await broken(X => { X.regions = ['US']; }, 'contract-top');
  await broken(X => { X.regionBits = 32; }, 'contract-top');
  await broken(X => { delete X.lib; }, 'contract-top');
  await broken(X => { X.linkFields = ['theme', 'typicality', 'difficulty', 'shown']; }, 'contract-columns');
  await broken(X => { X.shown.push(['', 0, []]); }, 'contract-shown');
  await broken(X => { X.shownUK.push([0, 99]); }, 'contract-shown');
});

test('export contract: the rule grammar; warnings for what skews play; the summary gates them against a baseline', async () => {
  const { contractSummary, parseRule } = await import('../tools/export-contract.mjs');
  for (const r of ['palindrome', 'homophone', 'homophone:animals', 'rhyme:at', 'contains:aeiou', 'compound-start:air', 'starts:@birds', 'ends:ma', 'hidden:@x', 'no-vowels', 'roman', 'reversible', 'curated']) assert.equal(parseRule(r).state, 'ok', r);
  for (const r of ['other', 'letter:animals:plus', 'alphabetical', 'plus-letter:@animals']) assert.equal(parseRule(r).state, 'unknown', r);
  for (const r of ['starts:a', 'hidden:abc', 'rhyme:', 'compound-end:@x', 'roman:x', 'curated:x', 'contains:silent-b']) assert.equal(parseRule(r).state, 'bad', r);
  const P = contractProject();
  P.entries.find(e => e.text === 'apple').region = ['AU'];                            // a root with a region
  P.entries.find(e => e.text === 'grey').region = ['UK', 'US'];                       // an alias tagged both
  const gray = P.entries.find(e => e.text === 'gray'); addEntry(P, 'graye', { fam: 1, aliasOf: gray.id, aliasKind: 'regional', region: ['UK'] });   // a second UK display alias
  addEntry(P, 'Plum', { gloss: 'company', type: 'org', fam: 2, typ: { fruits: 5 } }); P.entries.find(e => e.text === 'plum').gloss = 'fruit';
  addEntry(P, 'kiwi', { gloss: 'bird', type: 'common', fam: 1, typ: { pals: 5 } });   // after an earlier common kiwi: not reported
  addEntry(P, 'level', { gloss: 'tool', type: 'phrase', fam: 1, typ: { fruits: 5 } }); // a lower-case word typed phrase
  P.themes.push(T('few', 'few things')); for (const w of ['ant', 'bee', 'cat', 'dog']) addEntry(P, w, { fam: 1, typ: { few: 1 }, firstLevel: w === 'bee' ? [31, 31, 31] : null, offensive: w === 'cat' || w === 'dog' });   // offensive is dropped; first level 31 (the sensitive bit) is held back (g25) and counts
  reindex(P);
  const X = buildExport(P, { adult: 'exclude', offensive: 'exclude', zipf: true, minWords: 1 }).file;
  const is = await contractOf(X), n = k => is.filter(i => i.kind === k).length;
  assert.deepEqual(is.filter(i => i.sev === 'error'), []);
  assert.equal(n('contract-root-region'), 1);
  assert.equal(is.find(i => i.kind === 'contract-root-region').sev, 'info');   // the game raises a regional root's band (g24): info, not gated
  assert.equal(n('contract-alias-dialect'), 2);    // tagged both, and two UK display aliases
  assert.equal(n('contract-dup-root'), 0);         // Plum (org) comes after the common plum
  assert.equal(n('contract-type-common'), 1);      // level typed phrase
  assert.equal(n('contract-thin'), 1);             // few things: 2 usable words (ant, sensitive bee); cat and dog are offensive
  const s = contractSummary(is, { 'contract-alias-dialect': 2, 'contract-type-common': 1 });
  assert.deepEqual(s.over.map(w => w.kind), ['contract-thin']);
  assert.deepEqual(s.info, { 'contract-root-region': 1 });                      // counted as info, never over a baseline
  assert.ok(!s.warn.some(w => w.kind === 'contract-root-region'));
  // the order in the export decides contract-dup-root: a place row first hides the common word
  const Y = structuredClone(X), r = Y.entries.text.indexOf('fig'); Y.entries.type[r] = 2; Y.entries.text.push('fig'); for (const c of Object.keys(Y.entries)) if (!['text', 'links'].includes(c)) Y.entries[c].push(c === 'familiarity' ? 1 : c === 'breaks' ? [] : 0);
  Y.entries.linkCount[Y.entries.linkCount.length - 1] = 1; Y.entries.links.push(Y.themes.findIndex(t => t[0] === 'fruits'), 2, 2, 0);
  assert.equal((await contractOf(Y)).filter(i => i.kind === 'contract-dup-root').length, 1);
});

test('region-root-equiv: a regional root with a same-sense untagged root (one synonym group, or a sense twin) is a warning', () => {
  const P = contractProject(), fr = P.themes.find(t => t.id === 'fruits');
  const add = (text, o) => addEntry(P, text, { fam: 2, typ: { fruits: 3 }, ...o });
  const bil = add('bilberry', { region: ['UK'] }), wh = add('whortleberry', {});                  // (a) grouped: flagged
  const ap = P.entries.find(e => e.text === 'apple');
  const cox = add('Cox apple', { region: ['UK'] });                                                // the other's words plus more: a subtype
  const both = add('sweetie', { region: ['UK', 'US'] }), sw = add('sweet', {});                    // tagged both UK and US: excluded
  const tmr = add('Fruitella', { region: ['UK'], tm: true }), fc = add('fruit chew', {});         // a trademark: excluded
  const lol = add('lolly', { region: ['AU'], pos: 'verb' }), lp = add('lollipop', {});             // another part of speech: excluded
  fr.groups = [[bil.id, wh.id], [cox.id, ap.id], [both.id, sw.id], [tmr.id, fc.id], [lol.id, lp.id]];
  const t1 = add('jelly', { gloss: 'fruit spread', region: ['US'] }); add('jelly', { gloss: 'fruit spread jam' });   // (b) sense twin, one tagged
  const t2 = add('chips', { gloss: 'potato fries', region: ['UK'] }); add('chips', { gloss: 'potato fries thin' });
  add('pudding', { gloss: 'dessert course', region: ['UK'] }); add('pudding', { gloss: 'custard', region: ['US'] });  // both tagged: not this check
  reindex(P);
  const got = kinds(P, 'region-root-equiv');
  assert.deepEqual(got.map(i => i.entryId).sort(), [bil.id, t1.id, t2.id].sort());
  assert.ok(got.every(i => i.sev === 'warn'));
  assert.match(got.find(i => i.entryId === bil.id).msg, /whortleberry.*synonym group in "fruits"/);
  P.themes.find(t => t.id === 'fruits').enabled = false; reindex(P);                                // a disabled theme's groups do not count
  assert.deepEqual(kinds(P, 'region-root-equiv').map(i => i.entryId).sort(), [t1.id, t2.id].sort());
});

test('wordplay rules (v414): validate and the contract accept the game grammar only; a reversible member needs its reverse in the export', async () => {
  const P = contractProject(), pals = P.themes.find(t => t.id === 'pals');
  assert.deepEqual(kinds(P, 'rule-unknown'), []);
  for (const r of ['other', 'letter:animals:plus', '', 'roman:x']) { pals.rule = r; assert.equal(kinds(P, 'rule-unknown').length, 1, r); }
  for (const r of ['no-vowels', 'roman', 'reversible', 'curated']) { pals.rule = r; assert.deepEqual(kinds(P, 'rule-unknown'), [], r); }
  P.themes.push(T('rev', 'reversible words', { tkind: 'wordplay', rule: 'reversible', pop: 3, ident: 3 }));
  for (const w of ['stop', 'live', 'evil', 'trap', 'kayak']) addEntry(P, w, { fam: 1, typ: { rev: 2 } });
  addEntry(P, 'pots', { fam: 1, aliasOf: P.entries.find(e => e.text === 'plum').id, aliasKind: 'synonym' });   // an alias row counts as a word of the export
  reindex(P);
  const is = (await contractOf(exportOf(P))).filter(i => i.kind === 'contract-reversible-missing');
  assert.deepEqual(is.map(i => i.msg.split('"')[1]).sort(), ['kayak', 'trap']);                                  // part is no word; kayak is a palindrome
  assert.ok(is.every(i => i.sev === 'warn'));
});

test('rating rule: a theme with words needs popularity and identifiability; an enabled entry needs familiarity 1-5; a link typicality 1-5', () => {
  const P = contractProject();
  assert.deepEqual(validate(P).filter(i => i.sev === 'error'), []);
  P.themes.find(t => t.id === 'fruits').ident = 0;
  P.entries.find(e => e.text === 'apple').fam = 0;
  P.entries.find(e => e.text === 'grey').fam = 6;                         // an alias too
  P.entries.find(e => e.text === 'pear').typ.fruits = 0;                  // 0 is no longer allowed
  const off = addEntry(P, 'quince', { fam: 0, enabled: false });          // disabled: not required
  reindex(P);
  const v = validate(P), err = k => v.filter(i => i.sev === 'error' && i.kind === k);
  assert.deepEqual(err('theme-unrated').map(i => i.themeId), ['fruits']);
  assert.match(err('theme-unrated')[0].msg, /identifiability/);
  assert.deepEqual(err('unrated').map(i => P.ix.entry.get(i.entryId).text).sort(), ['apple', 'grey']);
  assert.ok(!err('unrated').some(i => i.entryId === off.id));
  assert.deepEqual(err('bad-rating').map(i => i.entryId), [P.entries.find(e => e.text === 'pear').id]);
  P.themes.push(T('empty', 'empty', { pop: 0, ident: 0 })); reindex(P);  // no words: info only
  assert.ok(!validate(P).some(i => i.sev === 'error' && i.themeId === 'empty'));
});

test('export: an alias promoted to a row of its own keeps its left-out root\'s clash id', () => {
  const P = contractProject();
  const rude = addEntry(P, 'rude', { fam: 1, offensive: true, typ: { fruits: 3 } }), polite = addEntry(P, 'polite', { fam: 1, aliasOf: rude.id, aliasKind: 'synonym' });
  const bread = P.entries.find(e => e.text === 'fig');
  P.themes.find(t => t.id === 'fruits').groups = [[rude.id, bread.id]];
  reindex(P);
  const X = buildExport(P, { adult: 'exclude', offensive: 'exclude' }).file, row = t => X.entries.text.indexOf(t);
  assert.equal(row('rude'), -1); assert.equal(X.entries.root[row('polite')], 0);   // promoted
  assert.ok(X.entries.clash[row('fig')] > 0);
  assert.equal(X.entries.clash[row('polite')], X.entries.clash[row('fig')]);
});

test('export: alias rows are written with linkCount 0 and no links; the contract check flags one that has links', async () => {
  const X = exportOf(contractProject()), c = X.entries;
  const aliases = c.root.map((r, i) => r ? i : -1).filter(i => i >= 0);
  assert.ok(aliases.length > 0 && aliases.every(i => c.linkCount[i] === 0));
  assert.equal(c.linkCount.reduce((a, b) => a + b, 0), c.links.length / 4);
  assert.deepEqual(await contractOf(X), []);
  const a = aliases[0], at0 = c.linkCount.slice(0, a).reduce((x, y) => x + y, 0) * 4;
  c.linkCount[a] = 1; c.links.splice(at0, 0, 0, 2, 2, 0);
  assert.ok((await contractOf(X)).some(i => i.sev === 'error' && i.kind === 'contract-alias-links'));
});
test('same-display matches the export: accents kept apart, an alias with its own link counted, disabled entries skipped', () => {
  const P = contractProject();
  addEntry(P, 'café', { fam: 1, typ: { fruits: 3 } }); addEntry(P, 'cafe', { gloss: 'x', fam: 1, typ: { fruits: 3 } });   // the export keeps both
  const truck = addEntry(P, 'truck', { fam: 1, typ: { fruits: 3 } }); addEntry(P, 'Truck', { gloss: 'regional', fam: 2, aliasOf: truck.id, aliasKind: 'regional', region: ['UK'], typ: { fruits: 4 } });
  addEntry(P, 'Kiwi', { gloss: 'off', fam: 1, typ: { fruits: 3 }, enabled: false });
  reindex(P);
  const sd = kinds(P, 'same-display');
  assert.deepEqual(sd.map(i => P.ix.entry.get(i.entryId).text), ['Truck']);
  const r = buildExport(P, { minWords: 1 }).report;
  assert.deepEqual(r.sameText.map(s => s.split(' in ')[0]), ['truck']);
});

test('noteItems: a colon is a label only after "Exactly", "the ...", a number, or before a second colon', async () => {
  const { noteItems } = await import('../js/validate.js');
  const keys = n => noteItems(n).map(i => i.keys[0]);
  assert.deepEqual(keys('Star Wars: A New Hope, Jaws'), ['star wars: a new hope', 'jaws']);
  assert.deepEqual(keys('Exactly: north, south'), ['north', 'south']);
  assert.deepEqual(keys('the four suits: hearts, spades'), ['hearts', 'spades']);
  assert.deepEqual(keys('12 signs: Aries, Leo'), ['aries', 'leo']);
  assert.deepEqual(keys('Films: Star Wars: A New Hope, Jaws'), ['star wars: a new hope', 'jaws']);
});

test('alias-same fires on its own; alias-self alone; overlap tokens are Unicode words', () => {
  const P = contractProject(), apple = P.entries.find(e => e.text === 'apple');
  addEntry(P, 'Apple', { fam: 1, aliasOf: apple.id, aliasKind: 'spelling' });
  const self = addEntry(P, 'selfie', { fam: 1, aliasKind: 'spelling' }); self.aliasOf = self.id;
  addEntry(P, 'kākā', { fam: 3, typ: { fruits: 3 } }); addEntry(P, 'kākāpō', { fam: 3, typ: { fruits: 3 } });
  addEntry(P, 'tea', { fam: 1, typ: { fruits: 3 } }); addEntry(P, 'green tea', { fam: 1, typ: { fruits: 3 } });
  reindex(P);
  const v = validate(P), at = (k, id) => v.filter(i => i.kind === k && i.entryId === id);
  const alias = P.entries.find(e => e.text === 'Apple');
  assert.equal(at('alias-same', alias.id).length, 1);
  assert.equal(at('duplicate', alias.id).length + at('needs-gloss', alias.id).length + at('needs-gloss', apple.id).length, 0);
  assert.deepEqual(v.filter(i => i.entryId === self.id && i.sev !== 'info').map(i => i.kind), ['alias-self']);
  assert.deepEqual(v.filter(i => i.kind === 'overlap').map(i => P.ix.entry.get(i.entryId).text), ['green tea']);
});

test('severities: a dangling group or kin id is an error; complete-missing and a thin complete set are warnings', () => {
  const P = contractProject(), fruits = P.themes.find(t => t.id === 'fruits'), apple = P.entries.find(e => e.text === 'apple');
  fruits.groups = [[apple.id, 99999]]; apple.kin = [88888];
  P.themes.push(T('set', 'set', { complete: true, note: 'Exactly: one, two, three' })); addEntry(P, 'one', { fam: 1, typ: { set: 1 } }); addEntry(P, 'two', { fam: 1, typ: { set: 1 } });
  reindex(P);
  const v = validate(P), one = k => v.filter(i => i.kind === k).map(i => i.sev);
  assert.deepEqual(one('group-missing'), ['error']);
  assert.deepEqual(one('kin-missing'), ['error']);
  assert.deepEqual(one('kin-bad'), []);
  assert.deepEqual(one('complete-missing'), ['warn']);
  assert.deepEqual(one('thin').filter((s, i) => v.filter(x => x.kind === 'thin')[i].themeId === 'set'), ['warn']);
});

test('spelling-fam: a UK/US spelling has its root familiarity; no spelling is easier than its root', () => {
  const P = contractProject(), apple = P.entries.find(e => e.text === 'apple');
  apple.fam = 2;
  addEntry(P, 'appel', { fam: 3, aliasOf: apple.id, aliasKind: 'spelling', region: ['UK'] });   // UK spelling rated harder: warn
  addEntry(P, 'aple', { fam: 4, aliasOf: apple.id, aliasKind: 'spelling' });                    // untagged and rarer: fine
  addEntry(P, 'appl', { fam: 1, aliasOf: apple.id, aliasKind: 'spelling' });                    // easier than the root: warn
  addEntry(P, 'appul', { fam: 2, aliasOf: apple.id, aliasKind: 'spelling', region: ['US'] });  // same as root: fine
  reindex(P);
  assert.deepEqual(kinds(P, 'spelling-fam').map(i => [i.sev, P.ix.entry.get(i.entryId).text]).sort(), [['warn', 'appel'], ['warn', 'appl']]);
});

test('new checks: alias-flags, nameOk-stale, alias-kind-suspect', () => {
  const P = contractProject(), apple = P.entries.find(e => e.text === 'apple');
  apple.tm = true;
  addEntry(P, 'apples', { fam: 1, aliasOf: apple.id, aliasKind: 'form' });                                  // tm missing: alias-flags
  addEntry(P, 'appel', { fam: 1, aliasOf: apple.id, aliasKind: 'regional' });                               // other kinds are rated on their own
  apple.nameOkIn = ['fruits', 'pals'];                                                                      // pals: not linked
  const gps = addEntry(P, 'GPS', { type: 'acronym', fam: 1, typ: { fruits: 4 } }); addEntry(P, 'satnav', { fam: 2, aliasOf: gps.id, aliasKind: 'spelling', region: ['UK'] });
  reindex(P);
  assert.deepEqual(kinds(P, 'alias-flags').map(i => [i.sev, P.ix.entry.get(i.entryId).text]), [['warn', 'apples']]);
  assert.deepEqual(kinds(P, 'nameOk-stale').map(i => [i.sev, i.entryId]), [['info', apple.id]]);
  const s = kinds(P, 'alias-kind-suspect');
  assert.deepEqual(s.map(i => P.ix.entry.get(i.entryId).text), ['satnav']);   // grey (gray) is a real spelling
  assert.match(s[0].msg, /6 of 6 letters.*typed common/);
});

test('sense-twin: same-text roots that share a meaning word, or one linked where its twin\'s meaning names the theme; the allow list silences them', async () => {
  const { SENSE_OK } = await import('../js/sense-allow.js');
  const P = contractProject();
  P.themes.push(T('dogs', 'dog breeds'));
  const lang = addEntry(P, 'Maltese', { gloss: 'language', type: 'proper', fam: 3, typ: { dogs: 3 } }), dog = addEntry(P, 'Maltese', { gloss: 'dog', type: 'proper', fam: 3 });
  const p1 = addEntry(P, 'port', { gloss: 'ship side', fam: 2 }), p2 = addEntry(P, 'port', { gloss: 'ship left', fam: 2 });
  addEntry(P, 'bat', { gloss: 'animal', fam: 1 }); addEntry(P, 'bat', { gloss: 'club', fam: 1 });          // different senses: quiet
  addEntry(P, 'kiwi', { gloss: 'bird fruit', pos: 'verb', fam: 1 });                                       // other part of speech
  reindex(P);
  let st = kinds(P, 'sense-twin');
  assert.equal(st.length, 2);
  assert.ok(st.some(i => i.entryId === p2.id && /share "ship"/.test(i.msg)));
  assert.ok(st.some(i => i.entryId === lang.id && i.themeId === 'dogs' && /wrong sense/.test(i.msg)));
  SENSE_OK.add(`${p1.id}|${p2.id}`); SENSE_OK.add(`${lang.id}|${dog.id}|dogs`);
  assert.equal(kinds(P, 'sense-twin').length, 0);   // the keys go again after the test (restoreShared)
});

test('theme-twin: two themes, neither inside the other, sharing 80% of the smaller one\'s 8+ words; the allow list silences them', async () => {
  const { THEME_TWIN_OK } = await import('../js/theme-twin-allow.js');
  const P = contractProject();
  P.themes.push(T('bike', 'bike races'), T('cyc', 'cycling races'), T('sub', 'road races', { parent: 'cyc' }));
  const ws = Array.from({ length: 10 }, (_, i) => addEntry(P, 'race' + 'abcdefghij'[i], { fam: 2, typ: {} }));
  ws.forEach((e, i) => { if (i < 8) e.typ.bike = 2; e.typ.cyc = 2; if (i < 9) e.typ.sub = 2; });
  reindex(P);
  const tt = kinds(P, 'theme-twin');
  assert.deepEqual(tt.map(i => i.themeId), ['bike', 'bike']);   // bike (8 words) in cycling races (10) and in road races (9); road races is inside cycling races: not reported
  assert.match(tt[0].msg, /8 of its 8 words/);
  THEME_TWIN_OK.add('bike|cyc'); THEME_TWIN_OK.add('bike|sub');
  assert.equal(kinds(P, 'theme-twin').length, 0);
});

test('xwords-twin: an "X words" theme sharing 30% of its words with another theme, unrelated or parent and child (not a grandparent); THEME_TWIN_OK silences it', async () => {
  const { THEME_TWIN_OK } = await import('../js/theme-twin-allow.js');
  const P = contractProject();
  P.themes.push(T('mil', 'military'), T('army', 'army words', { parent: 'mil' }), T('fleet', 'fleets', { parent: 'mil' }), T('navy', 'navy words', { parent: 'fleet' }), T('sea', 'sea'), T('few', 'camp words'));
  const w = Array.from({ length: 10 }, (_, i) => addEntry(P, 'arm' + 'abcdefghij'[i], { fam: 2, typ: { army: 2 } }));
  const n = Array.from({ length: 6 }, (_, i) => addEntry(P, 'nav' + 'abcdef'[i], { fam: 2, typ: { navy: 2 } }));
  w.slice(0, 4).forEach(e => { e.typ.mil = 2; e.typ.navy = 2; });   // military holds 4 of army words' 10 (40%); navy words holds 4 of them too
  n[0].typ.fleet = 2; n[1].typ.fleet = 2; n[2].typ.fleet = 2; n[3].typ.fleet = 2;   // fleets: navy words' parent, 4 of its 10 (40%)
  w[9].typ.sea = 2; n[5].typ.sea = 2; n[4].typ.sea = 2;                             // sea: 1 or 2 of 10, under 30%
  for (const e of w.slice(0, 2)) e.typ.few = 2;                                     // camp words: 2 of army words' 10 (20%), and too few words to be reported itself
  reindex(P);
  const xs = kinds(P, 'xwords-twin');
  assert.deepEqual(xs.map(i => [i.themeId, i.msg.match(/with "([^"]+)"/)[1]]), [['army', 'military'], ['army', 'navy words'], ['navy', 'fleets']]);   // navy words and military: grandparent, not reported; the army/navy pair once
  assert.match(xs[0].msg, /4 of its 10 words \(40%\) with "military" \(its parent\) \(4 words\)/);
  assert.match(xs[2].msg, /\(its parent\)/);
  THEME_TWIN_OK.add('army|mil'); THEME_TWIN_OK.add('army|navy'); THEME_TWIN_OK.add('fleet|navy');
  assert.equal(kinds(P, 'xwords-twin').length, 0);
});

// The four wrong senses v430 fixed: trench [ocean] in army words, pommel [sword] in horse riding words, talon [bird] and shuffle [walk] in card game words.
function senseProject() {
  const P = contractProject();
  P.themes.push(T('mil', 'military'), T('army', 'army words', { parent: 'mil' }), T('ocean', 'ocean'),
    T('tack', 'horse tack'), T('ride', 'horse riding words'), T('fence', 'fencing terms'),
    T('cards', 'card game words'), T('sol', 'solitaire'), T('prey', 'birds of prey'), T('walk', 'ways of walking'));
  const add = (text, gloss, typ, over = {}) => addEntry(P, text, { gloss, fam: 2, typ, ...over });
  for (const [t, g] of [['soldier', ''], ['military base', ''], ['drill', 'military'], ['rank', 'military']]) add(t, g, { mil: 2, army: 2 });
  add('march', '', { army: 2 });
  for (const t of ['wave', 'reef', 'tide']) add(t, '', { ocean: 2 });
  const tm = add('trench', 'military', { mil: 2 }), to = add('trench', 'ocean', { ocean: 3, army: 5 });
  for (const t of ['saddle', 'stirrup', 'reins', 'bridle', 'girth']) add(t, '', { tack: 2, ride: 2 });
  for (const t of ['side saddle', 'saddle horn', 'canter']) add(t, '', { ride: 3 });
  for (const t of ['foil', 'epee', 'parry']) add(t, '', { fence: 3 });
  const ps = add('pommel', 'saddle part', { tack: 4 }), pw = add('pommel', 'sword', { fence: 4, ride: 4 });
  for (const t of ['deal', 'trick']) add(t, 'cards', { cards: 2, sol: 2 });
  add('trump', 'cards', { cards: 2 }); add('ante', '', { cards: 3 }); add('foundation', '', { sol: 3 });
  for (const t of ['eagle', 'hawk', 'owl']) add(t, '', { prey: 1 });
  for (const t of ['stroll', 'amble', 'trudge']) add(t, '', { walk: 2 }, { pos: 'verb' });
  const tc = add('talon', 'cards', { sol: 4 }), tb = add('talon', 'bird', { prey: 2, cards: 4 });
  const sc = add('shuffle', 'cards', { sol: 1 }, { pos: 'verb' }), sw = add('shuffle', 'walk', { walk: 3, cards: 1 }, { pos: 'verb' });
  reindex(P);
  return { P, tm, to, ps, pw, tc, tb, sc, sw };
}

test('sense-link: a link on a sense whose same-text sibling fits the theme clearly better (v430: trench, pommel, talon, shuffle); the allow list and wordplay themes are quiet', async () => {
  const { SENSE_OK } = await import('../js/sense-allow.js');
  const { P, to, tm, pw, tb, tc, sw } = senseProject();
  const got = () => kinds(P, 'sense-link').map(i => [i.themeId, i.entryId]).sort();
  assert.deepEqual(got(), [['army', to.id], ['cards', sw.id], ['cards', tb.id], ['ride', pw.id]].sort());
  const msg = kinds(P, 'sense-link').find(i => i.entryId === to.id).msg;
  assert.match(msg, /"trench \(ocean\)" is in "army words", but "trench \(military\)" fits it better/);
  assert.match(msg, new RegExp(`entry ${tm.id}`));
  SENSE_OK.add(`${Math.min(tb.id, tc.id)}|${Math.max(tb.id, tc.id)}|cards`);   // one theme only
  assert.deepEqual(got(), [['army', to.id], ['cards', sw.id], ['ride', pw.id]].sort());
  // no neighbours: pommel [saddle part] in no theme, so nothing says it is the horse riding sense
  const { P: P2, ps } = senseProject(); ps.typ = {}; reindex(P2);
  assert.ok(!kinds(P2, 'sense-link').some(i => i.themeId === 'ride'));
  // a wordplay theme: the sense is not the point
  const { P: P3 } = senseProject(); P3.ix.theme.get('cards').tkind = 'wordplay'; P3.ix.theme.get('cards').rule = 'curated';
  assert.ok(!kinds(P3, 'sense-link').some(i => i.themeId === 'cards'));
});

test('theme-gap: the 4th-easiest word 2 or more bands above the theme difficulty is a warning (I30)', () => {
  const P = contractProject();
  P.themes.push(T('hard', 'hard words', { ident: 2, pop: 3 }), T('fine', 'fine words', { ident: 3, pop: 3 }), T('three', 'three words', { ident: 1, pop: 3 }));
  for (const c of 'abcde') { addEntry(P, 'hard' + c, { fam: 4, typ: { hard: 2, fine: 2 } }); }
  for (const c of 'abc') addEntry(P, 'three' + c, { fam: 5, typ: { three: 5 } });   // three words: thin, not a gap
  addEntry(P, 'easy', { fam: 1, typ: { hard: 1 } });   // one easy word does not close the gap
  reindex(P);
  const g = kinds(P, 'theme-gap');
  assert.deepEqual(g.map(i => [i.sev, i.themeId]), [['warn', 'hard']]);   // fine: difficulty 3, band 4, gap 1
  assert.match(g[0].msg, /theme difficulty 2 .*band 4 \(gap 2\)/);
});

test('diff rules: an added or changed entry needs status rev; an accented root the change touched keeps its plain alias (rule 8)', async () => {
  const { diffRules, diffRuleLines } = await import('../tools/checks-core.mjs');
  const { plainText } = await import('../js/model.js');
  const base = contractProject();
  const jal = addEntry(base, 'jalapeño', { fam: 2, typ: { fruits: 4 }, status: 'rev' }); addEntry(base, 'jalapeno', { fam: 2, aliasOf: jal.id, aliasKind: 'spelling', status: 'rev' });
  const old = addEntry(base, 'açaí', { fam: 3, typ: { fruits: 5 }, status: 'gen' });   // an older gap: not this change's
  for (const e of base.entries) e.status = 'rev'; old.status = 'gen';
  reindex(base);
  const next = parseProject(serializeProject(base)); reindex(next);
  assert.deepEqual(diffRules(base, next, plainText), { notRev: [], lostPlain: [], kinOpen: [], noBreak: [], lostBreaks: 0 });
  next.entries.find(e => e.text === 'apple').fam = 2;                                  // changed, still rev: fine
  next.entries.find(e => e.text === 'pear').fam = 3; next.entries.find(e => e.text === 'pear').status = 'gen';
  addEntry(next, 'mango', { fam: 1, typ: { fruits: 2 }, status: 'gen' });
  next.entries = next.entries.filter(e => e.text !== 'jalapeno');                      // the plain alias goes
  addEntry(next, 'piñata', { fam: 2, typ: { fruits: 5 }, status: 'rev' });            // new, accented, no plain alias
  reindex(next);
  const d = diffRules(base, next, plainText);
  assert.deepEqual(d.notRev.map(x => [x.text, x.how]), [['pear', 'changed'], ['mango', 'added']]);
  assert.deepEqual(d.lostPlain.map(x => x.text), ['jalapeño', 'piñata']);
  assert.equal(diffRuleLines(d).length, 4);
});

test('diff rules: a new root needs its family-kin pairs judged and a break line for each word of 8+ letters (Simon, 2026-11-29)', async () => {
  const { diffRules } = await import('../tools/checks-core.mjs');
  const { plainText } = await import('../js/model.js');
  const base = contractProject(); for (const e of base.entries) e.status = 'rev'; reindex(base);
  const next = parseProject(serializeProject(base)); reindex(next);
  const ne = addEntry(next, 'peachiness', { fam: 3, typ: { citrus: 3 }, status: 'rev' }); reindex(next);
  const old = next.entries.find(e => e.text === 'apple');
  const issues = [{ sev: 'info', kind: 'family-kin', msg: 'x', entryId: old.id, otherId: ne.id }, { sev: 'info', kind: 'family-kin', msg: 'y', entryId: old.id, otherId: old.id + 100000 }];
  let d = diffRules(base, next, plainText, { issues, breaks: new Set() });
  assert.deepEqual(d.kinOpen.map(x => x.id), [ne.id], 'only the pair with the new root');
  assert.deepEqual(d.noBreak.map(x => x.word), ['peachiness']);
  d = diffRules(base, next, plainText, { issues: [], breaks: new Set(['peachiness']) });
  assert.deepEqual([d.kinOpen.length, d.noBreak.length], [0, 0]);
});

test('gate identity, accept list and approvals: a swap within the count is new; raised counts and added keys are reported', async () => {
  const { newIssues, issueKey, baselineRaises, allowAdds } = await import('../tools/checks-core.mjs');
  const a = { sev: 'warn', kind: 'theme-name', msg: 'old wording', themeId: 't', entryId: 1 };
  assert.deepEqual(newIssues([{ ...a, msg: 'new wording' }], [a]), []);                // the same issue reworded
  const b = { ...a, entryId: 2 };
  assert.deepEqual(newIssues([b], [a]), [b]);                                          // one fixed, one added
  assert.deepEqual(newIssues([b], [a], false, new Set([issueKey(b)])), []);            // accepted
  assert.deepEqual(baselineRaises({ warn: { long: 5 }, contract: {} }, { note: 'x', library: 412, warn: { long: 6, x: 0 }, contract: { 'contract-thin': 1 }, accept: ['k'] }),
    ['tools/checks-baseline.json warn.long: 5 -> 6', 'tools/checks-baseline.json contract.contract-thin: 0 -> 1', 'tools/checks-baseline.json accept: 1 key added (k)']);
  assert.deepEqual(baselineRaises({ warn: { long: 5 } }, { warn: { long: 4 } }), []);
  assert.deepEqual(allowAdds('f.js', 'X', new Set(['a']), new Set(['a', 'b'])), ['f.js X: 1 key added (b)']);
  assert.deepEqual(allowAdds('f.js', 'X', undefined, new Set()), []);
});

test('a baseline count must be a whole number: a string is refused and never a quiet raise (ISSUES T43)', async () => {
  const { countProblems, baselineRaises } = await import('../tools/checks-core.mjs'), { readContractBaseline } = await import('../tools/export-contract.mjs');
  const { tmpdir } = await import('node:os'), { join } = await import('node:path'), { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  assert.deepEqual(countProblems({ long: 0, thin: 12 }, 'warn'), []);
  assert.equal(countProblems({ long: '50', thin: 'Infinity', a: -1, b: 1.5, c: null }, 'warn').length, 5);
  assert.match(countProblems({ long: '50' }, 'warn')[0], /warn\.long: "50" is not a count/);
  assert.equal(countProblems(['x'], 'warn').length, 1);
  assert.deepEqual(baselineRaises({ warn: { long: 5 } }, { warn: { long: '50' }, contract: { 'contract-thin': 'Infinity' } }).length, 2);
  const d = mkdtempSync(join(tmpdir(), 'wlb-base-')), f = join(d, 'b.json');
  try {
    writeFileSync(f, JSON.stringify({ contract: { 'contract-thin': 0 } })); assert.deepEqual(readContractBaseline(f), { 'contract-thin': 0 });
    writeFileSync(f, JSON.stringify({ contract: { 'contract-thin': '9' } })); assert.throws(() => readContractBaseline(f), /contract\.contract-thin: "9" is not a count/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('the gate runs the tests for a change to code or tests alone (ISSUES T42)', async () => {
  const { TEST_FILE } = await import('../tools/checks-core.mjs');
  for (const f of ['tests/core.test.mjs', 'js/dom.js', 'js/app.js', 'js/dialogs.js', 'serve.mjs', 'package.json', '.gitattributes', 'tools/claude-guard.mjs', 'tools/pre-push.mjs']) assert.ok(TEST_FILE(f), f);
  for (const f of ['README.md', 'ISSUES.md', 'style.css', 'index.html', 'tools/gen/find-word.mjs', 'research/x.mjs', '.githooks/pre-commit']) assert.ok(!TEST_FILE(f), f);
});

test('the commit guard reads a command line: hook skips, hooksPath changes, and no false alarms (ISSUES T37, T41)', async () => {
  const { analyse } = await import('../tools/claude-guard.mjs');
  const A = (c, alias) => analyse(c, alias);
  for (const c of [
    'git commit --no-verify -m x', 'git commit -n -m x', 'git commit -anm x', 'git -C sub commit -n',
    'git commit --no-veri -m x', 'git commit --no-v',                                       // git accepts the abbreviation
    'git commit -m x \\\n  --no-verify', 'git commit -m x `\n  --no-verify',                // a continued line (bash, PowerShell)
    'sh -c "git commit -n -m x"', "bash -lc 'cd repo && git commit --no-verify -m x'", 'cmd /c "git commit -n -m x"', 'powershell -Command "git commit -n"',
    'git -c core.hooksPath=/dev/null commit -m x', 'git -ccore.hookspath=x commit', 'git --config-env=core.hooksPath=NOPE commit -m x',
    'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath GIT_CONFIG_VALUE_0=/x git commit -m x', '$env:GIT_CONFIG_PARAMETERS = "x"; git commit -m x',
    'git -c alias.ci="commit --no-verify" ci -m x', 'git -c "alias.ci=!git commit -n" ci',
    "git commit -m @'\nSimon's fix\n'@ --no-verify",                                        // a PowerShell here-string with an apostrophe
    "git commit -F - <<'EOF'\nSimon's fix\nEOF\ngit commit -n -m second",                   // a here-document with an apostrophe, then a second commit
    'git commit -m "Simon said \\"go\\"" -n',
    "git commit -m 'never closed --no-verify",                                              // an open quote: judged on the look of it
  ]) assert.ok(A(c).skipCommit, 'skips the commit hook: ' + c);
  assert.ok(A('git ci -m x', n => n === 'ci' ? 'commit --no-verify' : null).skipCommit, 'a stored alias');
  assert.ok(A('git ci -n', n => n === 'ci' ? 'commit' : null).skipCommit, 'a stored alias with the flag after it');
  for (const c of [
    'git commit -m x', 'git commit -am x', 'git commit -uno -m x', 'git commit -S1234ABCDn -m x', 'git commit --no-edit --amend', 'git commit --no-status -m x',
    'git commit -m "-n is not a flag here"', 'git commit -m "about git commit --no-verify"', 'git commit -m x -- -n',
    'git commit -m "$(cat <<\'EOF\'\nSimon\'s note: never use -n or --no-verify\nEOF\n)"',
    'git -c core.hooksPath=.githooks commit -m x', 'git log -n 5', 'git status', 'echo "git commit -n"', 'git stash -u',
  ]) { const r = A(c); assert.ok(!r.skipCommit && !r.skipOther && !r.hooksPath, 'no skip: ' + c); }
  for (const c of ['git merge --no-verify topic', 'git pull --no-verify', 'git push --no-verify origin main', 'git push --no-v', 'git -c core.hooksPath=x push', 'sh -c "git push --no-verify"'])
    assert.ok(A(c).skipOther, 'skips the merge or push hook: ' + c);
  for (const c of ['git merge -n topic', 'git push -n', 'git merge --no-verify-signatures topic', 'git push origin main', 'git pull --rebase'])
    assert.ok(!A(c).skipOther && !A(c).skipCommit, 'no skip: ' + c);
  for (const c of ['git config core.hooksPath /tmp/x', 'git config --unset core.hooksPath', 'git config unset core.hooksPath', 'git config --global core.hooksPath ""', 'git config set core.hooksPath hooks', 'git config core.hooksPath /x; git commit -m x'])
    assert.ok(A(c).hooksPath, 'changes core.hooksPath: ' + c);
  for (const c of ['git config core.hooksPath .githooks', 'git config core.hooksPath ./.githooks/', 'git config --get core.hooksPath', 'git config core.hooksPath', 'git config get core.hooksPath', 'git config user.name x'])
    assert.ok(!A(c).hooksPath, 'leaves core.hooksPath alone: ' + c);
  assert.ok(A('git add . && git commit -m x').commits); assert.ok(!A('git status').commits);
});

test('the guard as a hook: blocks a hand edit of the library, a push that skips its hook and a hooksPath change; lets the rest through', async () => {
  const { spawnSync } = await import('node:child_process');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), cwd = fileURLToPath(new URL('..', import.meta.url));
  const run = h => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd, ...h }), encoding: 'utf8' });
  const bash = command => run({ tool_name: 'Bash', tool_input: { command } });
  assert.equal(run({ tool_name: 'Edit', tool_input: { file_path: 'data/wordlist-en.project.json' } }).status, 2);
  assert.equal(run({ tool_name: 'Write', tool_input: { file_path: 'README.md' } }).status, 0);
  { const r = bash('git push --no-verify origin main'); assert.equal(r.status, 2); assert.match(r.stderr, /skips the library gate/); }
  { const r = bash('git config core.hooksPath /tmp/none'); assert.equal(r.status, 2); assert.match(r.stderr, /core\.hooksPath/); }
  assert.equal(bash('git status').status, 0);
  assert.equal(bash('ls').status, 0);
  assert.equal(spawnSync(process.execPath, [guard], { input: 'not json', encoding: 'utf8' }).status, 0);
});

test('T38: the guard blocks a commit that skips its hook whatever has changed, and a commit in a clone with no gate installed', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), repo = fileURLToPath(new URL('..', import.meta.url));
  const bash = (command, cwd) => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' });
  // the test of "data/ has changes" is gone: no staged, untracked or later change can slip past it
  for (const c of ['git commit --no-verify -m x', 'git commit -n -m x', 'git add tools/checks-baseline.json && git commit -nm x', 'node tools/gen/batch1.mjs --apply && git commit -anm x']) {
    const r = bash(c, repo); assert.equal(r.status, 2, c); assert.match(r.stderr, /skips the pre-commit library gate/);
  }
  // a clone of this project (it has the gate and its hook) without core.hooksPath: a commit there would not be checked
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wlb-guard-'));
  try {
    const git = a => execFileSync('git', a, { cwd: tmp, stdio: ['ignore', 'pipe', 'ignore'] });
    git(['init', '-q']);
    assert.equal(bash('git commit -m x', tmp).status, 0, 'another repository has no gate to install');
    fs.mkdirSync(path.join(tmp, '.githooks')); fs.mkdirSync(path.join(tmp, 'tools'));
    fs.writeFileSync(path.join(tmp, '.githooks', 'pre-commit'), '#!/bin/sh\n'); fs.writeFileSync(path.join(tmp, 'tools', 'gate.mjs'), '');
    { const r = bash('git commit -m x', tmp); assert.equal(r.status, 2); assert.match(r.stderr, /not installed in this clone/); }
    assert.equal(bash('git status', tmp).status, 0);
    git(['config', 'core.hooksPath', '.githooks']);
    assert.equal(bash('git commit -m x', tmp).status, 0);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('T39: the guard knows the library and the export under another name, and a shell command that writes them', async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const { writes, canon, protectedFile } = await import('../tools/claude-guard.mjs');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), repo = fileURLToPath(new URL('..', import.meta.url));
  const edit = (file_path, tool_name = 'Edit') => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name, tool_input: { file_path } }), encoding: 'utf8' }).status;
  const win = process.platform === 'win32', short = 'data/WORDLI~1.JSO';
  for (const f of ['data/wordlist-en.project.json', 'DATA/Wordlist-EN.Project.json', 'data\\wordlist-en.project.json', 'tools/../data/wordlist-en.project.json', 'data/other.json',
    'data/export/wordlist-game-family.json', 'data/export/sub/deep/x.json', ...(win ? ['data/wordlist-en.project.json::$DATA', 'data/wordlist-en.project.json.'] : []),
    ...(win && fs.existsSync(new URL('../' + short, import.meta.url)) ? [short] : [])]) assert.equal(edit(f), 2, 'blocked: ' + f);
  assert.equal(edit('data/export/x.json', 'Write'), 2);
  for (const f of ['data/themes.txt', 'tools/gen/x.json', 'README.md', 'tests/data.json']) assert.equal(edit(f), 0, 'free: ' + f);
  assert.ok(protectedFile(canon('x/../data/export/a/b.json', repo)));
  const L = 'data/wordlist-en.project.json', X = 'data/export/wordlist-game-family.json';
  for (const c of [
    `sed -i 's/a/b/' ${L}`, `sed --in-place -e s/a/b/ ./${L}`, `perl -pi -e 's/a/b/' ${L}`, `echo x > ${L}`, `echo x >>${X}`, `node tools/export-game.mjs 2> ${X}`, `cat a.json | tee ${L}`,
    `cp /tmp/x.json ${L}`, 'cp x.json data/', 'cp anything data/export/', `mv ${L} /tmp/`, `rm ${X}`, 'rm -rf data', 'rm data/*.json', 'rm data/export/*', `truncate -s 0 ${L}`, `dd if=/dev/zero of=${L}`,
    'cd data && sed -i s/a/b/ wordlist-en.project.json', 'cd data; rm *.json', 'cd data/export && echo x > new.json', 'echo x > data/export/sub/deep.json', "find data -name '*.json' -delete",
    `node -e "require('fs').writeFileSync('${L}', '{}')"`, `node -e "fs.writeFileSync(path.join('data','export','x.json'),'1')"`, `python -c "open('${L}','w').write('x')"`,
    `node --input-type=module <<'EOF'\nimport fs from 'node:fs';\nfs.writeFileSync('${L}', 'x');\nEOF`,
    `bash -c "sed -i s/a/b/ ${L}"`, `sh -c 'echo x > ${X}'`, `powershell -Command "Set-Content ${L} 'x'"`, 'cmd /c del data\\wordlist-en.project.json', `env A=1 rm ${L}`,
    'Set-Content -Path data\\wordlist-en.project.json -Value $x', '$x | Out-File data\\export\\a.json', 'Get-Content a.json | Set-Content data\\wordlist-en.project.json',
    'Remove-Item data\\export -Recurse -Force', 'Copy-Item $env:TEMP\\x.json data\\wordlist-en.project.json', 'Move-Item data\\wordlist-en.project.json $env:TEMP',
    '[System.IO.File]::WriteAllText("data\\wordlist-en.project.json", $t)', "[IO.File]::Delete('data\\export\\wordlist-game-family.json')",
    `node tools/gen/batch1.mjs --out ${L}`, `node x.mjs --out=${L}`, `curl -o ${X} https://example.invalid/x`, `sed -i s/a/b/ "$S/clone/${L}"`, `cd "$S/clone" && sed -i s/a/b/ ${L}`,
    ...(win ? ['sed -i s/a/b/ DATA/Wordlist-EN.Project.JSON'] : []),
  ]) assert.ok(writes(c, repo), 'writes: ' + c);
  for (const c of [
    `grep -n rm ${L}`, `grep -c . ${L} > /dev/null`, `npm run check -- "$S/draft.json" --diff ${L}`, 'node tools/export-game.mjs', 'node tools/export-game.mjs > /dev/null 2>&1', `node tools/export-contract.mjs ${X}`,
    `cp ${L} "$S/before.json"`, `cp ${L} /tmp/before.json`, `git add ${L} ${X}`, 'git checkout -q js/export.js data/export', 'git diff --stat -- data/', `wc -c ${L}`, 'ls -la data data/export',
    'node tools/gen/batch1.mjs --out "$S/draft.json"', 'node tools/gen/batch1.mjs --apply', 'npm run gate 2>&1 | tee "$S/gate.txt"', "sed -i 's/a/b/' tests/core.test.mjs", `sed -n 1,5p ${L}`,
    'rm -rf "$S/clone"', 'rm data/themes.bak', 'echo x > data/notes.txt', 'cd data && wc -l themes.txt', `node -e "console.log(JSON.parse(require('fs').readFileSync('${L}','utf8')).lib.version)"`,
    `git commit -F - <<'EOF'\nB1: rename a theme; ${X} regenerated\nEOF`, `cat ${L} | node tools/x.mjs > "$S/out.txt"`, 'Get-Content data\\wordlist-en.project.json -TotalCount 3',
    'Copy-Item data\\wordlist-en.project.json $env:TEMP\\x.json', 'Select-String -Path data\\wordlist-en.project.json -Pattern rm', `sed -i s/a/b/ README.md && grep x ${L}`,
    `echo "sed -i x ${L}"`, `git commit -m "the guard blocks sed -i on ${L}"`, 'rm tools/gen/data.json',
  ]) assert.equal(writes(c, repo), null, 'does not write: ' + c);
  // as the hook
  const bash = command => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' });
  { const r = bash(`sed -i s/a/b/ ${L}`); assert.equal(r.status, 2); assert.match(r.stderr, /writes the library or the game export from the shell \(sed /); }
  assert.equal(spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name: 'PowerShell', tool_input: { command: 'Set-Content data\\export\\a.json x' } }), encoding: 'utf8' }).status, 2);
  assert.equal(bash(`grep -c . ${L}`).status, 0);
});

test('T40: the hook names the guard from the project folder and a guard that cannot run blocks the call', async () => {
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os');
  const S = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8')), pre = S.hooks.PreToolUse;
  for (const t of ['Edit', 'Write', 'NotebookEdit', 'Bash', 'PowerShell']) assert.ok(pre.some(x => x.matcher.split('|').includes(t)), 'guarded: ' + t);
  for (const x of pre) for (const h of x.hooks) {
    assert.equal(h.command, 'node "${CLAUDE_PROJECT_DIR}/tools/claude-guard.mjs"', 'not a path relative to the working folder');
    assert.equal(h.onFailure, 'block', 'a guard that cannot start must not let the call through');
  }
  // run from elsewhere, for a session whose working folder is a sub-folder
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), sub = fileURLToPath(new URL('../tools/gen/', import.meta.url));
  const run = input => spawnSync(process.execPath, [guard], { input, encoding: 'utf8', cwd: os.tmpdir() });
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Edit', tool_input: { file_path: '../../data/wordlist-en.project.json' } })).status, 2);
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Bash', tool_input: { command: 'sed -i s/a/b/ ../../data/wordlist-en.project.json' } })).status, 2);
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Bash', tool_input: { command: 'true || git push --no-verify' } })).status, 2);
  // an error inside the guard: the call was not judged, so it does not pass
  { const r = run('null'); assert.equal(r.status, 2); assert.match(r.stderr, /the guard itself failed/); }
});

test('pre-push: the base is what the remote has, else the remote main (ISSUES T41)', async () => {
  const { baseFor } = await import('../tools/pre-push.mjs');
  const Z = '0'.repeat(40), ref = r => r === 'refs/remotes/origin/main' ? 'mainsha' : null;
  assert.deepEqual(baseFor('abc', 'origin', () => true, ref), { base: 'abc', how: 'what origin has' });
  assert.deepEqual(baseFor(Z, 'origin', () => true, ref), { base: 'mainsha', how: 'origin/main' });          // a new branch
  assert.deepEqual(baseFor('abc', 'origin', () => false, ref), { base: 'mainsha', how: 'origin/main' });     // a remote commit not fetched
  assert.equal(baseFor(Z, 'fork', () => true, ref), null);
});

test('theme tree: a missing parent, a cycle and a duplicate id are errors; a cycle stops the other checks', () => {
  const P = contractProject();
  P.themes.find(t => t.id === 'pals').parent = 'nowhere';
  P.themes.push(T('fruits', 'fruits again'));
  reindex(P);
  assert.deepEqual(validate(P).filter(i => i.sev === 'error').map(i => i.kind).sort(), ['theme-dup-id', 'theme-parent']);
  P.themes.pop(); P.themes.find(t => t.id === 'pals').parent = null;
  P.themes.find(t => t.id === 'food').parent = 'fruits'; reindex(P);
  const v = validate(P);
  assert.ok(v.length >= 2 && v.every(i => i.kind === 'theme-parent'));
});

test('alias-links: an alias with a theme link, shown text or kin is an error; the root is the link target', () => {
  const P = project();
  const r = addEntry(P, 'sofa', { fam: 1, typ: { fruits: 1 } });
  const a = addEntry(P, 'settee', { fam: 3, aliasOf: r.id, aliasKind: 'synonym' });
  const sp = addEntry(P, 'sofah', { fam: 3, aliasOf: r.id, aliasKind: 'spelling' });
  reindex(P);
  assert.ok(!validate(P).some(x => x.kind === 'alias-links'));
  a.typ.fruits = 2; reindex(P);
  const bad = validate(P).filter(x => x.kind === 'alias-links');
  assert.equal(bad.length, 1); assert.equal(bad[0].sev, 'error');
  delete a.typ.fruits; sp.typ.citrus = 1; reindex(P);   // any kind
  assert.equal(validate(P).filter(x => x.kind === 'alias-links').length, 1);
  // the "+ Add words" and generate paths link linkTarget(entry), never an alias
  assert.equal(linkTarget(P, a), r); assert.equal(linkTarget(P, sp), r); assert.equal(linkTarget(P, r), r);
  const m = linkTarget(P, a); m.typ.citrus = 2; assert.equal(a.typ.citrus, undefined);
});

test('offensive: the old vulgar field loads as offensive; the matcher follows the name, hyphen and whole-word rules', () => {
  const Q = parseProject('{"project":{"schema":1,"lang":"en","lib":{"version":1}},"themes":[],"entries":[{"id":1,"text":"bitch","gloss":"female dog","vulgar":true}]}');
  assert.equal(Q.entries[0].offensive, true); assert.ok(!('vulgar' in Q.entries[0]));
  assert.ok(serializeProject(Q).includes('"offensive":true'));
  const m = (text, type = 'common') => offensiveMatch({ text, type });
  assert.equal(m('witch'), 'witch'); assert.equal(m('witches'), 'witch'); assert.equal(m('wicked witch'), 'witch'); assert.equal(m("devil's claw"), 'devil');
  assert.equal(m('switch'), null); assert.equal(m('cocktail'), null); assert.equal(m('scrape'), null); assert.equal(m('shell'), null);
  assert.equal(m('Moby Dick', 'title'), null); assert.equal(m('Negro', 'place'), 'negro'); assert.equal(m('cock-a-doodle-doo'), null);
  assert.equal(m('choc ice'), 'choc ice'); assert.equal(m('cow'), null); assert.equal(m('spade'), null);
  assert.equal(offensivePiece('cock'), 'cock'); assert.equal(offensivePiece('tail'), null);
});

test('offensive: checks report an unflagged word, a theme name, and thin counts leave offensive words out', () => {
  const P = project();
  for (const w of ['apple', 'pear', 'plum']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  const bad = addEntry(P, 'witch', { gloss: 'sorceress', fam: 1, typ: { fruits: 2 } });
  addEntry(P, 'witch', { gloss: 'flatfish', fam: 4, offensive: true });
  P.themes.push(T('wiz', 'wizard words'));
  reindex(P);
  const kinds = k => validate(P).filter(i => i.kind === k);
  assert.deepEqual(kinds('offensive-word').map(i => i.entryId), [bad.id]);
  assert.equal(kinds('offensive-theme').length, 1);
  assert.equal(kinds('thin').filter(i => i.themeId === 'fruits').length, 0);   // 4 words, none offensive yet
  bad.offensive = true; P.themes.find(t => t.id === 'wiz').offensive = true; reindex(P);
  assert.equal(kinds('offensive-word').length, 0); assert.equal(kinds('offensive-theme').length, 0);
  assert.equal(kinds('thin').filter(i => i.themeId === 'fruits').length, 1);   // 3 words that are not offensive
});

test('offensive: a flagged theme leaves the default export with its words and carries theme bit 256 when included', () => {
  const P = project();
  for (const w of ['apple', 'pear', 'plum', 'fig']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  P.themes.find(t => t.id === 'fruits').offensive = true;
  reindex(P);
  const fruitsRow = X => X.themes.find(r => r[0] === 'fruits');
  assert.equal(buildExport(P).file.entries.text.length, 0);
  const inc = buildExport(P, { offensive: 'include' }).file;
  assert.equal(inc.entries.text.length, 4); assert.ok(fruitsRow(inc)[3] & 256);
  assert.equal(buildExport(P, { vulgar: 'include' }).file.entries.text.length, 4);   // a preset saved before the rename
});

// ---------- level fields: firstLevel and mustLevels (Simon, 2026-11-27) ----------
const levelProject = () => {
  const P = newProject();
  P.themes = parseOutline('Things:\n  fruits [pop:2] [ident:1]\n  trees [pop:2] [ident:1]\n').themes;
  for (const w of ['apple', 'pear', 'plum', 'fig']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  for (const w of ['oak', 'ash', 'elm', 'yew']) addEntry(P, w, { fam: 1, typ: { trees: 1 } });
  reindex(P);
  return P;
};
const LEVEL_KINDS = ['level-bad', 'level-below-first', 'level-unplayable', 'level-crowded'];
const levelIssues = P => validate(P).filter(i => LEVEL_KINDS.includes(i.kind));

test('levels: the outline tags [from:] and [at:] round-trip; [sensitive] reads as from 31 and is never written', () => {
  const text = 'Things:\n  fruits [from:40] [at:e5,12;m8;h3]\n  trees [from:-/30/-]\n  nuts [from:5/10/20] [at:h40]\n';
  const { themes, errors } = parseOutline(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(themes[1].firstLevel, [40, 40, 40]);
  assert.deepEqual(themes[1].mustLevels, [[5, 12], [8], [3]]);
  assert.deepEqual(themes[2].firstLevel, [null, 30, null]);
  assert.equal(themes[2].mustLevels, null);
  assert.deepEqual(themes[3].mustLevels, [[], [], [40]]);
  assert.equal(formatOutline(themes), text);
  const old = parseOutline('a [sensitive]\nb [sensitive] [from:-/20/-]\nc [at:m12,5,5]\n').themes;
  assert.deepEqual(old.map(t => t.firstLevel), [[31, 31, 31], [null, 20, null], null]);
  assert.deepEqual(old[2].mustLevels, [[], [5, 12], []]);   // sorted, duplicates dropped
  assert.ok(old.every(t => !('sensitive' in t)));
  assert.equal(formatOutline(old), 'a [from:31]\nb [from:-/20/-]\nc [at:m5,12]\n');
  for (const bad of ['[from:0]', '[from:1/2]', '[from:x]', '[from:-]', '[at:x5]', '[at:e0]', '[at:e5,a]', '[at:]']) assert.equal(parseOutline('t ' + bad + '\n').errors.length, 1, bad);
});

test('levels: the file leaves out empty fields, keeps set ones, and loads a theme sensitive flag as firstLevel 31', () => {
  const P = levelProject();
  const fr = P.ix.theme.get('fruits'), tr = P.ix.theme.get('trees');
  fr.firstLevel = [null, null, null]; fr.mustLevels = [[], [], []];
  tr.firstLevel = [5, null, 20]; tr.mustLevels = [[5], [], [20, 30]];
  const text = serializeProject(P);
  const line = (t, id) => t.split('\n').find(l => l.includes(`"id":"${id}"`));
  assert.ok(!/firstLevel|mustLevels/.test(line(text, 'fruits')));
  assert.ok(!/firstLevel|mustLevels/.test(line(text, 'things')));   // newTheme's nulls are not written
  const Q = parseProject(text), q = Q.themes.find(t => t.id === 'trees');
  assert.deepEqual([q.firstLevel, q.mustLevels], [[5, null, 20], [[5], [], [20, 30]]]);
  assert.ok(!('firstLevel' in Q.themes.find(t => t.id === 'fruits')));
  // A library from before 2026-11-27: a theme's sensitive: true becomes firstLevel [31, 31, 31] unless it has one; sensitive: false just goes.
  const legacy = text.replace('"id":"fruits",', '"id":"fruits","sensitive":true,').replace('"id":"things",', '"id":"things","sensitive":false,').replace('"id":"trees",', '"id":"trees","sensitive":true,');
  const L = parseProject(legacy), byId = id => L.themes.find(t => t.id === id);
  assert.deepEqual(byId('fruits').firstLevel, [31, 31, 31]);
  assert.deepEqual(byId('trees').firstLevel, [5, null, 20]);   // its own firstLevel wins
  assert.ok(L.themes.every(t => !('sensitive' in t)));
  const out = serializeProject(L);
  for (const id of ['fruits', 'things', 'trees']) assert.ok(!line(out, id).includes('sensitive'), id);
  // A script that still sets a theme's sensitive: written as firstLevel 31.
  P.ix.theme.get('fruits').sensitive = true;
  assert.ok(line(serializeProject(P), 'fruits').includes('"firstLevel":[31,31,31]'));
});

test('levels: each check fires, and a clean theme is quiet', () => {
  let P = levelProject();
  assert.deepEqual(levelIssues(P), []);
  P.ix.theme.get('fruits').firstLevel = [5, null, 31]; P.ix.theme.get('fruits').mustLevels = [[5, 9], [], [31]];
  assert.deepEqual(levelIssues(P), []);   // set and valid
  const one = (mut, kind) => { const Q = levelProject(); mut(Q, Q.ix.theme.get('fruits')); reindex(Q); const got = levelIssues(Q); assert.deepEqual(got.map(i => i.kind), [kind], kind + ': ' + JSON.stringify(got)); return got[0]; };
  one((Q, t) => { t.firstLevel = [0, null, null]; }, 'level-bad');
  one((Q, t) => { t.firstLevel = [5, 6]; }, 'level-bad');
  one((Q, t) => { t.firstLevel = [2.5, null, null]; }, 'level-bad');
  one((Q, t) => { t.mustLevels = [[5, 5], [], []]; }, 'level-bad');
  one((Q, t) => { t.mustLevels = [[9, 5], [], []]; }, 'level-bad');
  one((Q, t) => { t.mustLevels = [[5], []]; }, 'level-bad');
  one((Q, t) => { t.mustLevels = [['5'], [], []]; }, 'level-bad');
  const below = one((Q, t) => { t.firstLevel = [31, 31, 31]; t.mustLevels = [[], [12, 40], []]; }, 'level-below-first');
  assert.match(below.msg, /medium level 12, below its first medium level 31/);
  one((Q, t) => { t.mustLevels = [[5], [], []]; t.adult = true; }, 'level-unplayable');
  one((Q, t) => { t.mustLevels = [[5], [], []]; t.offensive = true; }, 'level-unplayable');
  one((Q, t) => { t.mustLevels = [[5], [], []]; t.enabled = false; }, 'level-unplayable');
  one((Q, t) => { t.mustLevels = [[5], [], []]; t.pop = 0; }, 'level-unplayable');
  one(Q => { Q.ix.theme.get('things').mustLevels = [[5], [], []]; }, 'level-unplayable');   // a group
  const thin = one((Q, t) => { t.mustLevels = [[5], [], []]; Q.entries.find(e => e.text === 'fig').typ = {}; }, 'level-unplayable');
  assert.match(thin.msg, /3 usable words \(at least 4 needed\)/);
  // level-crowded: only with settings.themesPerLevel
  P = levelProject();
  P.ix.theme.get('fruits').mustLevels = [[5], [], []]; P.ix.theme.get('trees').mustLevels = [[5, 6], [], []];
  assert.deepEqual(levelIssues(P), []);   // no setting: skipped
  P.settings.themesPerLevel = 2; assert.deepEqual(levelIssues(P), []);
  P.settings.themesPerLevel = 1;
  const c = levelIssues(P);
  assert.deepEqual(c.map(i => [i.sev, i.kind]), [['warn', 'level-crowded']]);
  assert.match(c[0].msg, /2 themes must appear in easy level 5/);
});

test('levels: the export writes firstLevel and mustLevels after the fixed theme columns; bit 2 is no longer written (v519)', () => {
  const P = levelProject();
  const fr = P.ix.theme.get('fruits'), tr = P.ix.theme.get('trees');
  fr.firstLevel = [31, 31, 40]; fr.mustLevels = [[], [35], []];
  tr.firstLevel = [null, 31, 31];
  P.ix.theme.get('things').firstLevel = [31, 31, 31];
  addEntry(P, 'kiwi', { fam: 1, typ: { fruits: 1 }, firstLevel: [31, 31, 31] });
  reindex(P);
  const { file } = buildExport(P);
  const tf = file.themeFields, row = id => file.themes.find(r => r[0] === id), col = (id, k) => row(id)[tf.indexOf(k)];
  assert.deepEqual(tf.slice(-2), ['firstLevel', 'mustLevels']);
  assert.equal(row('fruits').length, tf.length);
  assert.deepEqual(col('fruits', 'firstLevel'), [31, 31, 40]);
  assert.deepEqual(col('fruits', 'mustLevels'), [[], [35], []]);
  assert.deepEqual(col('trees', 'firstLevel'), [null, 31, 31]);
  assert.equal(col('trees', 'mustLevels'), null);
  assert.deepEqual([col('things', 'firstLevel'), col('things', 'mustLevels')], [null, null]);   // a group row
  assert.ok(!(row('fruits')[3] & 2)); assert.ok(!(row('trees')[3] & 2));   // bit 2 is no longer written (v519): the game reads firstLevel
  // No first-level filter since 2026-11-29 (Simon: "we don't need it"): an old preset's sensitive: 'exclude' leaves held-back words in; the game holds them back itself.
  const ex = buildExport(P, { sensitive: 'exclude', minWords: 1 }).file;
  assert.ok(ex.entries.text.includes('kiwi') && ex.entries.text.includes('apple') && ex.entries.text.includes('oak'));
  // The note column, when asked for, comes after them.
  assert.deepEqual(buildExport(P, { notes: true }).file.themeFields.slice(-3), ['firstLevel', 'mustLevels', 'note']);
});

test('levels on words: a root sensitive flag loads as firstLevel 31, an alias drops it; aliases follow the root in the export; checks', () => {
  const P = levelProject();
  const apple = P.entries.find(e => e.text === 'apple'), pear = P.entries.find(e => e.text === 'pear');
  const al = addEntry(P, 'apples', { fam: 1, aliasOf: apple.id, aliasKind: 'form' });
  // legacy file: sensitive on a root, on another root that has a firstLevel, and on an alias
  const text = serializeProject(P).replace(`{"id":${apple.id},"text":"apple",`, `{"id":${apple.id},"text":"apple","sensitive":true,`)
    .replace(`{"id":${pear.id},"text":"pear",`, `{"id":${pear.id},"text":"pear","sensitive":true,"firstLevel":[null,5,null],`)
    .replace(`{"id":${al.id},"text":"apples",`, `{"id":${al.id},"text":"apples","sensitive":true,`);
  assert.ok((text.match(/"sensitive":true/g) || []).length === 3);
  const L = parseProject(text), by = t => L.entries.find(e => e.text === t);
  assert.deepEqual([by('apple').firstLevel, by('pear').firstLevel, by('apples').firstLevel, by('plum').firstLevel], [[31, 31, 31], [null, 5, null], null, null]);
  assert.ok(L.entries.every(e => !('sensitive' in e)));
  const out = serializeProject(L);
  assert.ok(!out.includes('sensitive') && !/"text":"plum"[^\n]*firstLevel/.test(out) && /"text":"apple"[^\n]*"firstLevel":\[31,31,31\]/.test(out));
  // export: the entry column, the alias carries its root's value, no bit 2 (v519)
  reindex(L);
  const { file } = buildExport(L);
  const i = t => file.entries.text.indexOf(t), E = file.entries;
  assert.equal(Object.keys(E).at(-1), 'firstLevel');
  assert.deepEqual([E.firstLevel[i('apple')], E.firstLevel[i('apples')], E.firstLevel[i('pear')], E.firstLevel[i('plum')]], [[31, 31, 31], [31, 31, 31], [null, 5, null], null]);
  assert.ok(!(E.flags[i('apple')] & 2)); assert.ok(!(E.flags[i('apples')] & 2)); assert.ok(!(E.flags[i('pear')] & 2));
  // checks: a clean set is quiet; a bad value or a firstLevel on an alias is level-bad
  assert.deepEqual(levelIssues(L), []);
  by('apples').firstLevel = [31, 31, 31]; by('plum').firstLevel = [0, null, null];
  assert.deepEqual(levelIssues(L).map(x => [x.kind, x.entryId]).sort(), [['level-bad', by('apples').id], ['level-bad', by('plum').id]].sort());
});

test('kinds people and name: exported at the end of kindNames; kind-people and kind-name warn on a missing or wrong kind', () => {
  const P = newProject();
  const T = (id, name, parent = null, x = {}) => ({ id, name, parent, group: false, enabled: true, region: [], pop: 2, ident: 2, ...x });
  P.themes.push(T('scientists', 'scientists'), T('painters', 'painters', null, { tkind: 'people' }), T('mixed', 'mixed', null, { tkind: 'people' }),
    { ...T('names', 'names'), group: true }, T('girls_names', "girls' names", 'names'), T('boys_names', "boys' names", 'names', { tkind: 'name' }));
  reindex(P);
  const add = (text, type, tid) => addEntry(P, text, { type, fam: 1, typ: { [tid]: 1 } });
  for (const w of ['Newton', 'Curie', 'Darwin', 'Einstein']) add(w, 'person', 'scientists');
  for (const w of ['Monet', 'Turner', 'Goya', 'Klimt']) add(w, 'person', 'painters');
  for (const w of ['Rembrandt', 'easel', 'canvas', 'palette']) add(w, w === 'Rembrandt' ? 'person' : 'common', 'mixed');
  for (const w of ['Olivia', 'Emma', 'Ava', 'Mia']) add(w, 'person', 'girls_names');
  for (const w of ['Jack', 'Leo', 'Noah', 'Liam']) add(w, 'person', 'boys_names');
  reindex(P);
  const v = validate(P), of = k => v.filter(i => i.kind === k).map(i => i.themeId).sort();
  assert.deepEqual(of('kind-people'), ['mixed', 'scientists']);
  assert.deepEqual(of('kind-name'), ['girls_names']);
  const f = buildExport(P, {}).file, k = f.themeFields.indexOf('kind'), row = id => f.themes.find(r => r[0] === id);
  assert.deepEqual(f.kindNames.slice(-2), ['people', 'name']);
  assert.equal(f.kindNames[row('painters')[k]], 'people');
  assert.equal(f.kindNames[row('boys_names')[k]], 'name');
});

test('I5: the export takes minWords from the library setting unless the options name one', () => {
  const P = newProject();
  P.themes.push({ id: 'pets', name: 'pets', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  for (const w of ['cat', 'dog', 'hamster', 'rabbit', 'goldfish']) addEntry(P, w, { type: 'common', fam: 1, typ: { pets: 1 } });
  reindex(P);
  P.settings.minWords = 6;
  assert.equal(buildExport(P, {}).report.droppedThin.length, 1);
  assert.equal(buildExport(P, { minWords: 4 }).report.droppedThin.length, 0);
  P.settings.minWords = 5;
  assert.equal(buildExport(P, {}).report.droppedThin.length, 0);
});

test('head-word-mix: a member stored without the head word other members keep, when the full term is an entry (I40)', () => {
  const P = newProject();
  P.themes.push({ id: 'soups', name: 'soups', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  addEntry(P, 'tomato soup', { fam: 1, typ: { soups: 1 }, show: { soups: 'tomato' } });
  addEntry(P, 'lentil soup', { fam: 1, typ: { soups: 1 }, show: { soups: 'lentil' } });
  addEntry(P, 'French onion', { fam: 1, typ: { soups: 1 } });
  addEntry(P, 'clam chowder', { fam: 2, typ: { soups: 1 } });
  reindex(P);
  assert.equal(validate(P).filter(i => i.kind === 'head-word-mix').length, 0, 'no full-term entry: judgement, not reported');
  addEntry(P, 'French onion soup', { fam: 1 });
  reindex(P);
  const v = validate(P).filter(i => i.kind === 'head-word-mix');
  assert.equal(v.length, 1);
  assert.match(v[0].msg, /"French onion" in "soups".*"French onion soup"/);
  assert.equal(v[0].sev, 'warn');
});

test('theme-gap counts the band the game plays a word at: raised by its regions (the game, 2026-11-30)', async () => {
  const { regionRaise } = await import('../js/validate.js');
  const P = newProject();
  P.themes.push({ id: 'oz', name: 'oz food', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  const mk = (w, region) => addEntry(P, w, { fam: 1, typ: { oz: 1 }, region });
  const a = mk('pie', []), b = mk('roll', ['UK']), c = mk('pav', ['AU', 'NZ']), d = mk('tam', ['AU']), e = mk('mite', ['AU']);
  addEntry(P, 'rolls', { fam: 1, aliasOf: b.id, aliasKind: 'regional', region: ['US'] });
  reindex(P);
  assert.deepEqual([a, b, c].map(x => regionRaise(P, x)), [0, 0, 2], 'a UK word with a US variant is not raised');
  const v = validate(P).filter(i => i.kind === 'theme-gap');
  assert.equal(v.length, 1);
  assert.match(v[0].msg, /4th-easiest word is band 3 \(gap 2\)/, 'without the raise the 4th-easiest would be band 1');
});

test('level-past-end: a must level past 2000 is an error, 2000 is fine', () => {
  const P = newProject();
  P.themes.push({ id: 'a', name: 'a', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1, mustLevels: [[2000], [2001], []] });
  reindex(P);
  const v = validate(P).filter(i => i.kind === 'level-past-end');
  assert.equal(v.length, 1);
  assert.match(v[0].msg, /medium level 2001/);
  assert.equal(v[0].sev, 'error');
});

// ---------- the Checks read what the game shows (linkDisplay; the game, _WS_, 2026-11-30) ----------
function shownProject() {
  const P = newProject();
  P.themes.push(T('colw', 'colour words'), T('temp', 'temperature words'), T('soups', 'soups'), T('traffic', 'traffic words'), T('wheels', 'things with wheels'),
    T('fire', 'fire___', { tkind: 'compound', rule: 'compound-start:fire' }));
  reindex(P);
  return P;
}
const al = (P, root, text, aliasKind, over = {}) => addEntry(P, text, { fam: 2, aliasOf: root.id, aliasKind, ...over });
const at = (P, k) => validate(P).filter(i => i.kind === k).map(i => [i.sev, P.ix.entry.get(i.entryId)?.text, i.themeId]);

test('theme-name reads what the game shows: shownUK, a UK alias, the first synonym; not a US regional, abbreviation or the full text', () => {
  const P = shownProject();
  const cc = addEntry(P, 'color chart', { fam: 2, typ: { colw: 2 }, show: { colw: 'color' } }); al(P, cc, 'colour chart', 'spelling', { region: ['UK'] });   // UK sees "colour"
  const ch = addEntry(P, 'chowder', { fam: 2, typ: { soups: 2 } }); al(P, ch, 'clam soup', 'synonym');                                        // first synonym: shown
  const co = addEntry(P, 'consomme', { fam: 2, typ: { soups: 2 } }); al(P, co, 'clear soup', 'regional', { region: ['US'] });             // US regional: never shown
  al(P, co, 'soup c', 'abbreviation');                                                                                                     // never shown
  addEntry(P, 'pea soup', { fam: 2, typ: { soups: 2 }, show: { soups: 'pea' } });                                                          // full text after a show: not read (I40)
  const bi = addEntry(P, 'bisque', { fam: 2, typ: { soups: 2 } }); al(P, bi, 'soup bisque', 'regional', { region: ['UK'], nameOkIn: ['soups'] });   // allowed
  reindex(P);
  const tn = validate(P).filter(i => i.kind === 'theme-name');
  assert.deepEqual(tn.map(i => P.ix.entry.get(i.entryId).text).sort(), ['clam soup', 'color chart']);
  assert.match(tn.find(i => i.entryId === cc.id).msg, /UK players see "colour" \(shownUK\)/);
});

test('alias-name-word: a shown alias that is a name word of the theme, even with nameOkIn; same-display per dialect, groups exempt', () => {
  const P = shownProject();
  const fe = addEntry(P, 'fever', { fam: 2, typ: { temp: 2 } }); al(P, fe, 'temperature', 'regional', { region: ['UK'], nameOkIn: ['temp'] });
  addEntry(P, 'temperature', { gloss: 'reading', fam: 2, typ: { temp: 2 }, nameOkIn: ['temp'] });
  addEntry(P, 'trolley', { fam: 2, typ: { wheels: 2 } });
  const sc = addEntry(P, 'shopping cart', { fam: 2, typ: { wheels: 2 } }); al(P, sc, 'trolley', 'regional', { gloss: 'cart', region: ['UK'] });
  const pr = addEntry(P, 'pram', { fam: 2, typ: { wheels: 2 } }), bc = addEntry(P, 'baby carriage', { fam: 2, typ: { wheels: 2 } }); al(P, bc, 'pram', 'regional', { gloss: 'carriage', region: ['UK'] });
  P.themes.find(t => t.id === 'wheels').groups = [[pr.id, bc.id]];
  reindex(P);
  assert.deepEqual(at(P, 'alias-name-word'), [['warn', 'temperature', 'temp']]);
  assert.equal(at(P, 'theme-name').length, 0, 'nameOkIn still honoured by theme-name');
  assert.deepEqual(at(P, 'same-display').map(x => x[2]).sort(), ['temp', 'wheels']);
  assert.match(validate(P).find(i => i.kind === 'same-display' && i.themeId === 'wheels').msg, /UK players see "trolley" twice/);
});

test('show-noop and head-word-mix: a show equal to the text is no short show; show and use on one link', () => {
  const P = shownProject();
  addEntry(P, 'tomato soup', { fam: 1, typ: { soups: 1 }, show: { soups: 'tomato' } });
  addEntry(P, 'lentil soup', { fam: 1, typ: { soups: 1 }, show: { soups: 'lentil' } });
  addEntry(P, 'French onion', { fam: 1, typ: { soups: 1 }, show: { soups: 'French onion' } });
  addEntry(P, 'French onion soup', { fam: 1 });
  const mi = addEntry(P, 'minestrone', { fam: 1, typ: { soups: 1 }, show: { soups: 'mine' } }); const f = al(P, mi, 'minestrones', 'form'); mi.use = { soups: f.id };
  reindex(P);
  assert.deepEqual(at(P, 'show-noop').map(x => x[1]), ['French onion', 'minestrone']);
  assert.deepEqual(at(P, 'head-word-mix').map(x => x[1]), ['French onion']);
});

test('nameOk-unneeded: a key no shown text needs, or an alias the game never shows; compound members keep theirs', () => {
  const P = shownProject();
  addEntry(P, 'pear', { fam: 1, typ: { soups: 1 }, nameOkIn: ['soups'] });                                      // unneeded
  addEntry(P, 'oxtail soup', { fam: 1, typ: { soups: 1 }, nameOkIn: ['soups'] });                               // needed
  const ff = addEntry(P, 'firefly', { fam: 1, typ: { fire: 1 }, show: { fire: 'fly' }, nameOkIn: ['fire'] });   // needed by rule (compound)
  al(P, ff, 'fire-fly', 'spelling', { nameOkIn: ['fire'] });                                                     // exact theme: never shown
  reindex(P);
  assert.deepEqual(at(P, 'nameOk-unneeded').map(x => [x[0], x[1]]), [['info', 'pear'], ['info', 'fire-fly']]);
});

test('show-dialect and name-word-link (info)', () => {
  const P = shownProject();
  const tc = addEntry(P, 'traffic circle', { fam: 2, typ: { traffic: 2 }, show: { traffic: 'roundabout' } }); al(P, tc, 'roundabout', 'regional', { region: ['UK'] });
  addEntry(P, 'wheel', { fam: 1, typ: { wheels: 1 } }); addEntry(P, 'scooter', { fam: 1, typ: { wheels: 1 } });
  reindex(P);
  assert.deepEqual(at(P, 'show-dialect'), [['info', 'traffic circle', 'traffic']]);
  assert.deepEqual(at(P, 'name-word-link'), [['info', 'wheel', 'wheels']]);
  P.themes.find(t => t.id === 'traffic').region = ['UK']; reindex(P);
  assert.equal(at(P, 'show-dialect').length, 0);
});

// ---------- rule 4: when a short-shown link shows its full text (the game's exact tests, _WS_, 2026-11-30; ISSUES I41) ----------
test('kindsTheme: a compound theme, or a name with type(s), kind(s) or sort(s) as a whole token', () => {
  assert.equal(kindsTheme(T('f', 'fire___', { tkind: 'compound' })), true);
  assert.equal(kindsTheme(T('b', 'bus types')), true);
  assert.equal(kindsTheme(T('p', 'kinds of party')), true);
  assert.equal(kindsTheme(T('s', 'sorts')), true);
  assert.equal(kindsTheme(T('x', 'cheese/kind')), true);
  assert.equal(kindsTheme(T('c', 'soups')), false);
  assert.equal(kindsTheme(T('k', 'kindness, typing')), false, 'only whole tokens count');
  assert.equal(kindsTheme(T('w', 'wordplay types', { tkind: 'wordplay' })), true);
  assert.equal(kindsTheme(T('u', 'pets', { tkind: 'nonsense' })), false, 'an unknown kind exports as category');
});

test('dropsThemeWord: a token of the dropped part is a theme-name token, +s, +es or y->ies; tokens under 3 characters ignored', () => {
  assert.deepEqual(textTokens('Fish & Chips, 3D-tv'), ['fish', 'chips']);
  assert.equal(dropsThemeWord(T('s', 'soups'), ' soup'), true);               // plural
  assert.equal(dropsThemeWord(T('s', 'soup'), 'soups '), true);               // either direction
  assert.equal(dropsThemeWord(T('b', 'boxes'), 'box '), true);                // -es
  assert.equal(dropsThemeWord(T('b', 'berries'), ' berry'), true);            // y -> ies
  assert.equal(dropsThemeWord(T('b', 'berry'), ' berries'), true);
  assert.equal(dropsThemeWord(T('s', 'soups'), ' stew'), false);
  assert.equal(dropsThemeWord(T('o', 'ox carts'), ' ox'), false, 'short tokens are ignored');
});

test('fullShows: the entry starts or ends with the shown text (ignoring case), is longer, and the theme passes a test', () => {
  const soups = T('s', 'soups'), kinds = T('k', 'kinds of cheese'), other = T('o', 'lunch');
  assert.equal(fullShows(soups, 'tomato soup', 'tomato'), true);             // end dropped, a name word
  assert.equal(fullShows(soups, 'Soup du jour', 'du jour'), true);          // start dropped
  assert.equal(fullShows(soups, 'tomato soup', 'Tomato'), true);             // case ignored
  assert.equal(fullShows(other, 'tomato soup', 'tomato'), false);            // no test passes
  assert.equal(fullShows(kinds, 'blue cheese wedge', 'blue'), true);         // kinds theme: any dropped part
  assert.equal(fullShows(kinds, 'cheddar', 'chedd'), true);                  // not whole words
  assert.equal(fullShows(kinds, 'blue cheese', 'cheese b'), false);          // neither prefix nor suffix
  assert.equal(fullShows(kinds, 'blue', 'blue'), false);                     // not longer
  const P = newProject(); P.themes.push(soups, other); reindex(P);
  const e = addEntry(P, 'tomato soup', { fam: 1, typ: { s: 1, o: 1 }, show: { s: 'tomato', o: 'tomato' } }); reindex(P);
  assert.ok(linkDisplay(P, e, soups).some(d => d.full && d.text === 'tomato soup'));
  assert.ok(!linkDisplay(P, e, other).some(d => d.full));
});

// ---------- a broken library must not hang or crash the export (ISSUES B37-B40) ----------

const fourFruits = P => ['apple', 'pear', 'plum', 'fig'].map(w => addEntry(P, w, { fam: 1, typ: { fruits: 1 } }));

test('B37: a parent loop ends every tree walk; the export writes the looping themes at the top level', async () => {
  const { parentOf, ancestors, isAncestor, pathOf } = await import('../js/model.js');
  const P = project(); reindex(P);
  const fr = P.ix.theme.get('fruits'), ci = P.ix.theme.get('citrus'), food = P.ix.theme.get(fr.parent);
  fourFruits(P); for (const w of ['lime', 'lemon', 'pomelo', 'yuzu']) addEntry(P, w, { fam: 1, typ: { citrus: 1 } });
  reindex(P);
  assert.deepEqual(ancestors(P, 'citrus').map(t => t.id), ['fruits', food.id]);
  fr.parent = 'citrus'; reindex(P);   // fruits <-> citrus
  assert.equal(parentOf(P, fr), null); assert.equal(parentOf(P, ci), null);
  assert.deepEqual(ancestors(P, 'citrus'), []);
  assert.ok(descendants(P, 'fruits').length <= P.themes.length);
  assert.deepEqual(pathOf(P, 'citrus'), [ci.name]); assert.equal(typeof isAncestor(P, 'x', 'citrus'), 'boolean');
  assert.ok(formatOutline(P.themes).length > 0);
  assert.ok(validate(P).some(i => i.kind === 'theme-parent'));
  withDialects(P, 'citrus');
  const { file, report } = buildExport(P);
  ranContract(file);
  const row = id => file.themes.find(r => r[0] === id);
  assert.equal(row('fruits')[2], -1); assert.equal(row('citrus')[2], -1);
  assert.match(report.notes.join('\n'), /2 themes with a missing or looping parent written at the top level/);
  assert.deepEqual(checkContract(file).filter(i => i.kind === 'contract-parent'), []);
  // a theme below a loop keeps its parent: only the themes of the loop lose theirs
  P.themes.push({ id: 'limes', name: 'limes', parent: 'citrus', group: false, enabled: true, region: [] }); reindex(P);
  assert.equal(parentOf(P, P.ix.theme.get('limes')), ci);
  assert.deepEqual(ancestors(P, 'limes').map(t => t.id), ['citrus']);
});

test('B39: a theme whose parent does not exist is written with parent -1, not null', () => {
  const P = project(); reindex(P);
  fourFruits(P); P.ix.theme.get('fruits').parent = 'nowhere'; reindex(P);
  withDialects(P, 'fruits');
  const { file, report } = buildExport(P), row = file.themes.find(r => r[0] === 'fruits');
  ranContract(file);
  assert.equal(row[2], -1);
  assert.match(report.notes.join('\n'), /1 theme with a missing or looping parent written at the top level \(fruits\)/);
  assert.deepEqual(checkContract(file).filter(i => i.kind === 'contract-parent'), []);
  // a sound tree: the parent's index, and no note
  const Q = project(); reindex(Q); fourFruits(Q); reindex(Q);
  const q = buildExport(Q), qr = q.file.themes.find(r => r[0] === 'fruits');
  assert.equal(q.file.themes[qr[2]][0], Q.ix.theme.get('fruits').parent);
  assert.ok(!/missing or looping parent/.test(q.report.notes.join('\n')));
});

test('B38: an enabled alias whose root does not exist does not crash the export', () => {
  for (const opts of [{}, { slimBreaks: true, slimAliases: true, slimColumns: true }, { region: { mode: 'exclude', codes: ['AU'], v: 2 } }]) {
    const P = project(); reindex(P);
    fourFruits(P);
    addEntry(P, 'ghost', { fam: 1, aliasOf: 99999, aliasKind: 'synonym' });                              // no links: it is not written
    const linked = addEntry(P, 'phantom', { fam: 1, aliasOf: 88888, aliasKind: 'regional', typ: { fruits: 2 } });   // a link of its own: written as a word of its own
    reindex(P);
    assert.ok(validate(P).some(i => i.kind === 'alias-missing'));
    const { file } = buildExport(P, opts), i = file.entries.text.indexOf('phantom');
    assert.ok(!file.entries.text.includes('ghost'));
    assert.ok(i >= 0); assert.equal(file.entries.root[i], 0); assert.equal(file.entries.linkCount[i], 1);
    assert.equal(file.entries.text.length, 5);
    assert.ok(linked.aliasOf === 88888);   // the library is not changed
  }
});

test('B40: a theme is not kept on the links of alias rows, which are not written', () => {
  // recMin 2: the roots of "fruits" at familiarity 1 are filtered out there; an alias at familiarity 3 passes, but its root is kept (through
  // "citrus"), so the alias row writes no link. Counted, it kept "fruits" with fewer written links than the minimum.
  const P = project(); reindex(P);
  const roots = ['apple', 'pear', 'plum', 'fig'].map(w => addEntry(P, w, { fam: 1, typ: { fruits: 1, citrus: 3 } }));
  for (const r of roots) addEntry(P, r.text + 'let', { fam: 3, aliasOf: r.id, aliasKind: 'synonym' });
  reindex(P);
  const { file, report } = buildExport(P, { recMin: 2, minWords: 4 });
  const ti = id => file.themes.findIndex(r => r[0] === id), written = new Map();
  for (let i = 0, at = 0; i < file.entries.text.length; i++) for (let k = 0; k < file.entries.linkCount[i]; k++, at += 4) written.set(file.entries.links[at], (written.get(file.entries.links[at]) || 0) + 1);
  for (const [t, n] of written) assert.ok(n >= 4, `${file.themes[t][0]} is written with ${n} links`);
  assert.equal(written.get(ti('citrus')), 4);
  assert.ok(report.droppedThin.includes('fruits'));
  assert.ok(ti('fruits') < 0 || (file.themes[ti('fruits')][3] & 32), 'fruits is not written as a playable theme');
  // a root left out with two aliases kept: the first stands in and its links count once
  const Q = project(); reindex(Q);
  const qs = ['apple', 'pear', 'plum', 'fig'].map(w => addEntry(Q, w, { fam: 1, typ: { fruits: 1 } }));
  for (const r of qs) { addEntry(Q, r.text + 'let', { fam: 3, aliasOf: r.id, aliasKind: 'synonym' }); addEntry(Q, r.text + 'kin', { fam: 3, aliasOf: r.id, aliasKind: 'synonym' }); }
  reindex(Q);
  const q = buildExport(Q, { recMin: 2, minWords: 4 }).file;
  assert.deepEqual(q.entries.text.filter((x, i) => q.entries.root[i] === 0), ['applelet', 'pearlet', 'plumlet', 'figlet']);
  assert.equal(q.entries.linkCount.reduce((a, b) => a + b, 0), 4);
});

// ---------- wrong data from the app's inputs (ISSUES B31, B32, B35, B36) ----------

test('B35: a theme note with a line break or a backslash stays one outline line and comes back as it was', async () => {
  const { mergeOutline } = await import('../js/outline.js');
  const P = project(), c = P.themes.find(t => t.id === 'citrus');
  c.note = 'the members:\nlemon, lime\r\nC:\\fruit\\new and a \\n written out';
  const text = formatOutline(P.themes);
  assert.equal(text.split('\n').filter(Boolean).length, P.themes.length);   // one line per theme
  const { themes, errors } = parseOutline(text);
  assert.deepEqual(errors, []);
  assert.equal(themes.length, P.themes.length);
  assert.equal(themes.find(t => t.id === 'citrus').note, 'the members:\nlemon, lime\nC:\\fruit\\new and a \\n written out');
  // importing it into the same library changes only the \r\n (now \n), and a second round changes nothing
  mergeOutline(P, text);
  assert.deepEqual([mergeOutline(P, formatOutline(P.themes)).changed, P.themes.length], [0, 6]);
  // an outline written before the rule reads as before, unless it holds \n or \\
  assert.equal(parseOutline('a -- 50\\50 or C:\\temp\n').themes[0].note, '50\\50 or C:\\temp');
});

test('B36: part of an outline does not move its themes to the top level; a rating tag must be a whole number from 0 to 5', async () => {
  const { mergeOutline } = await import('../js/outline.js');
  const { sortDepthFirst } = await import('../js/model.js');
  const P = project(); reindex(P);
  const c = P.themes.find(t => t.id === 'citrus'), fr = P.themes.find(t => t.id === 'fruits'), top = fr.parent;
  assert.equal(c.parent, 'fruits'); assert.ok(top);
  // one line, no indent, the parent not listed: the fields are written, the place stays
  let r = mergeOutline(P, 'citrus [pop:2] -- sour\n');
  assert.deepEqual([r.added, r.changed, r.kept, c.parent, c.pop, c.note], [0, 1, 1, 'fruits', 2, 'sour']);
  // listed under another theme: it moves there
  const other = P.themes.find(t => !t.group && t.id !== 'citrus' && t.id !== 'fruits');
  r = mergeOutline(P, `${other.name}\n  citrus [pop:2] -- sour\n`); sortDepthFirst(P); reindex(P);
  assert.equal(c.parent, other.id);
  c.parent = 'fruits'; sortDepthFirst(P); reindex(P);
  // the outline lists its parent too, and citrus with no indent: the outline speaks for that part of the tree, citrus goes to the top level
  r = mergeOutline(P, formatOutline([{ ...fr, parent: null }, { ...c, parent: null }]));
  assert.deepEqual([r.kept, c.parent, fr.parent], [1, null, top]);   // fruits keeps its place (its own parent is not listed)
  // rating tags
  for (const tag of ['pop:2.5', 'pop:9', 'pop:-1', 'pop:x', 'ident:1.5', 'ident:6']) {
    const { themes, errors, bad } = parseOutline(`a [${tag}]\n`);
    assert.deepEqual(errors, [`line 1: bad tag [${tag}]`]);
    assert.deepEqual([themes[0].pop, themes[0].ident], [0, 0]);
    assert.ok(bad.get(themes[0]).has(tag.split(':')[0]));
  }
  assert.deepEqual(parseOutline('a [pop:0] [ident:5]\n').errors, []);
  // a tag that cannot be read leaves the library's value alone
  c.pop = 4; c.firstLevel = [40, 40, 40];
  r = mergeOutline(P, formatOutline(P.themes).replace('[pop:4]', '[pop:4.5]').replace('[from:40]', '[from:0]'));
  assert.equal(r.errors.length, 2);
  assert.deepEqual([c.pop, c.firstLevel], [4, [40, 40, 40]]);
});

test('B32: the lines of Add words are checked: a word, and ratings from 1 to 5', async () => {
  const { parseWordLines } = await import('../js/model.js');
  assert.deepEqual(parseWordLines('ass | donkey | 1 | 2\r\n\n  pear  \nplum||3\nfig | | | 4\n'), { errors: [], rows: [
    { text: 'ass', gloss: 'donkey', fam: 1, typ: 2 }, { text: 'pear', gloss: '', fam: 0, typ: 0 }, { text: 'plum', gloss: '', fam: 3, typ: 0 }, { text: 'fig', gloss: '', fam: 0, typ: 4 }] });
  const r = parseWordLines('x | | 9 | 7\n| donkey\ngood\ny | | 2.5\nz | a | 1 | 2 | 3\nw | | 0\n');
  assert.deepEqual(r.rows, [{ text: 'good', gloss: '', fam: 0, typ: 0 }]);
  assert.equal(r.errors.length, 5);
  assert.match(r.errors[0], /^line 1 \(x\): familiarity "9" is not a whole number from 1 to 5; typicality "7" is not/);
  assert.match(r.errors[1], /^line 2: no word before the first \|/);
  assert.match(r.errors[3], /^line 5 \(z\): more than four parts/);
});

test('B31: a list edited in a window takes over what changed in the store and keeps its own edits', async () => {
  const { rebaseList } = await import('../js/model.js');
  assert.deepEqual(rebaseList([1, 2, 3], [1, 2, 3], [1, 3]), [1, 3]);            // 2 was removed elsewhere: it does not come back
  assert.deepEqual(rebaseList([1, 2, 3], [1, 2, 3], [1, 2, 3, 4]), [1, 2, 3, 4]);  // 4 was added elsewhere: it is not dropped
  assert.deepEqual(rebaseList([1, 3, 9], [1, 2, 3], [1, 3, 4]), [1, 3, 9, 4]);     // own edits (2 removed, 9 added) stay, with the stored ones (2 removed, 4 added)
  assert.deepEqual(rebaseList([1, 2], [1, 2], [1, 2]), [1, 2]);
  assert.deepEqual(rebaseList([2], [1, 2], [1, 2]), [2]);                          // removed here only: stays removed
  assert.deepEqual(rebaseList([1, 2, 5], [1, 2], [1, 2, 5]), [1, 2, 5]);           // added in both places: once
});

test('B43, I48: theme-gap reads the variants the game shows (no US regional, adult, offensive or disabled alias)', async () => {
  const { regionRaise } = await import('../js/validate.js');
  const P = newProject();
  P.themes.push({ id: 'bags', name: 'luggage', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  const [a, b, c, d] = ['case', 'trunk', 'holdall', 'satchel'].map(w => addEntry(P, w, { fam: 1, typ: { bags: 1 } }));
  const alias = (root, text, over) => addEntry(P, text, { fam: 5, aliasOf: root.id, ...over });
  alias(a, 'grip', { aliasKind: 'regional', region: ['US'] });                    // a US regional alias is never the US text
  alias(b, 'chest', { aliasKind: 'synonym', adult: true });                        // not in the game's file
  alias(c, 'carryall', { aliasKind: 'synonym', offensive: true });
  const off = alias(d, 'sachel', { aliasKind: 'spelling', region: ['UK'], enabled: false });
  reindex(P);
  const gaps = () => validate(P).filter(i => i.kind === 'theme-gap');
  assert.deepEqual(gaps(), [], 'no player sees these four hard aliases');
  off.enabled = true; reindex(P);                                                  // a UK spelling the game does show: the word plays at band 5
  assert.match(gaps()[0].msg, /4th-easiest word is band 5/);
  off.enabled = false;
  // the region raise: a variant for the other dialect counts only if the game has it
  const uk = addEntry(P, 'holdall bag', { fam: 1, region: ['UK'] }), us = addEntry(P, 'duffel', { fam: 1, aliasOf: uk.id, aliasKind: 'regional', region: ['US'] });
  reindex(P);
  assert.equal(regionRaise(P, uk), 0);
  us.enabled = false; assert.equal(regionRaise(P, uk), 1, 'a disabled alias is no variant');
  us.enabled = true; us.offensive = true; assert.equal(regionRaise(P, uk), 1, 'nor an offensive one');
});

test('B44: case-shown-alias only for an alias the game shows in place of the root', async () => {
  const P = newProject();
  P.themes.push({ id: 'pl', name: 'planets', parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1 });
  reindex(P);
  const e = addEntry(P, 'Earth', { fam: 1, type: 'place', typ: { pl: 1 }, show: { pl: 'earth' } });
  const al = addEntry(P, 'Terra', { fam: 2, aliasOf: e.id, aliasKind: 'regional', region: ['AU'] });
  const hits = over => { Object.assign(al, { aliasKind: 'regional', region: ['AU'], enabled: true, adult: false, offensive: false }, over); reindex(P); return caseLint(P).filter(i => i.kind === 'case-shown-alias').length; };
  assert.deepEqual([hits({}), hits({ region: ['US'] }), hits({ region: ['UK'], enabled: false }), hits({ region: ['UK'], adult: true }), hits({ aliasKind: 'synonym', region: ['UK'] })], [0, 0, 0, 0, 0]);
  assert.deepEqual([hits({ region: ['UK'] }), hits({ aliasKind: 'spelling', region: ['UK'] }), hits({ aliasKind: 'spelling', region: ['US'] }), hits({ region: ['AU', 'UK'] })], [1, 1, 1, 1]);
});

test('T59: the contract checker takes the offensive theme bit (256)', () => {
  const P = newProject();
  P.themes.push({ id: 'rude', name: 'rude gestures', parent: null, group: false, enabled: true, region: [], pop: 2, ident: 2, offensive: true },
    { id: 'signs', name: 'hand signals', parent: 'rude', group: false, enabled: true, region: [], pop: 2, ident: 2 });
  reindex(P);
  for (const w of ['wave', 'salute', 'thumbs up', 'high five']) addEntry(P, w, { fam: 1, typ: { signs: 1 } });
  withDialects(P, 'signs');
  const { file } = buildExport(P), fi = file.themeFields.indexOf('flags');
  ranContract(file);
  assert.deepEqual(file.themes.map(r => r[fi]), [256 | 32, 0], 'the offensive theme is kept as an ancestor of a playable one');
  assert.deepEqual(checkContract(file).filter(i => i.kind === 'contract-theme'), []);
  file.themes[0][fi] = 512;
  assert.equal(checkContract(file).filter(i => i.kind === 'contract-theme').length, 1, 'a bit the contract does not name is still an error');
});

test('T60: contract-distinct does not count a link the game never picks (nameWordLinks)', () => {
  const P = newProject();
  P.themes.push({ id: 'tv', name: 'caf\u00E9 words', parent: null, group: false, enabled: true, region: [], pop: 2, ident: 2 });
  reindex(P);
  for (const w of ['cafe', 'barista', 'espresso']) addEntry(P, w, { fam: 1, typ: { tv: 1 } });
  withDialects(P, 'tv');
  const { file } = buildExport(P), distinct = () => checkContract(file).filter(i => i.kind === 'contract-distinct');
  ranContract(file);
  assert.equal(file.nameWordLinks.length, 1, 'the link of "cafe" shows a word of the theme name');
  assert.deepEqual(distinct(), [], 'four members are left: barista, espresso and the two dialect words');
  // one member fewer: three the game can pick, and the name-word link, which it never picks (it made the count 4)
  const Q = newProject(); Q.themes.push({ ...P.themes[0] }); reindex(Q);
  for (const w of ['cafe', 'barista']) addEntry(Q, w, { fam: 1, typ: { tv: 1 } });
  withDialects(Q, 'tv');
  const X = buildExport(Q, { minWords: 1 }).file;
  ranContract(X);
  assert.equal(X.nameWordLinks.length, 1);
  const v = checkContract(X).filter(i => i.kind === 'contract-distinct' || i.kind === 'contract-thin');
  assert.deepEqual(v.map(i => i.kind), ['contract-distinct']);
  assert.match(v[0].msg, /^3 distinct words of 4 usable/);
});

const plainTheme = (id, over = {}) => ({ id, name: id, parent: null, group: false, enabled: true, region: [], pop: 1, ident: 1, ...over });

test('B45: a synonym group is counted by its different members, and a word is in one group per theme', () => {
  const P = newProject();
  P.themes.push(plainTheme('seats'));
  reindex(P);
  const [sofa, couch, settee] = ['sofa', 'couch', 'settee', 'bench'].map(w => addEntry(P, w, { fam: 1, typ: { seats: 1 } }));
  reindex(P);
  const t = P.themes[0], groupIssues = () => validate(P).filter(i => /^group-/.test(i.kind));
  t.groups = [[sofa.id, couch.id]];
  assert.deepEqual(groupIssues(), []);
  t.groups = [[sofa.id, sofa.id]];                              // two places, one word: passed when the length was counted
  assert.deepEqual(groupIssues().map(i => i.kind), ['group-small']);
  assert.match(groupIssues()[0].msg, /lists "sofa" 2 times/);
  t.groups = [[sofa.id, couch.id, sofa.id]];
  assert.deepEqual(groupIssues().map(i => [i.kind, i.sev, i.entryId]), [['group-twice', 'warn', sofa.id]]);
  t.groups = [[sofa.id, couch.id], [settee.id, sofa.id]];      // LIBRARY-RULES 5: one group per word per theme
  assert.deepEqual(groupIssues().map(i => [i.kind, i.sev, i.entryId]), [['group-twice', 'warn', sofa.id]]);
  assert.match(groupIssues()[0].msg, /"sofa" is in two synonym groups of "seats"/);
});

test('B46: head-word-mix reads the head word as a whole word (licorice does not end with the word rice)', async () => {
  const { endsWithWord } = await import('../js/validate.js');
  assert.deepEqual([['fried rice', 'rice'], ['rice', 'rice'], ['wild-rice', 'rice'], ['licorice', 'rice'], ['price', 'rice'], ['rice cake', 'rice']].map(([a, b]) => endsWithWord(a, b)), [true, true, true, false, false, false]);
  const P = newProject();
  P.themes.push(plainTheme('grains', { name: 'grain dishes' }));
  reindex(P);
  addEntry(P, 'fried rice', { fam: 1, typ: { grains: 1 }, show: { grains: 'fried' } });
  addEntry(P, 'sticky rice', { fam: 1, typ: { grains: 1 }, show: { grains: 'sticky' } });
  addEntry(P, 'brown rice', { fam: 1, typ: { grains: 1 } });     // keeps the head word: nothing to report
  addEntry(P, 'licorice', { fam: 1, typ: { grains: 1 } });       // ends with the letters "rice", not with the word
  addEntry(P, 'licorice rice', { fam: 1 });
  reindex(P);
  const v = validate(P).filter(i => i.kind === 'head-word-mix');
  assert.deepEqual(v.map(i => i.msg.match(/^"([^"]+)"/)[1]), ['licorice']);
});

test('B47: one written form per text, so the checks that compare texts see one text as one', async () => {
  const { cleanText, oddChars, parseWordLines } = await import('../js/model.js');
  assert.deepEqual(['café', 'don’t', '“so”', 'a–b', 'a‐b', 'a b​', 'plain text', 'café ōtaki'].map(cleanText),
    ['café', "don't", '"so"', 'a-b', 'a-b', 'a b', 'plain text', 'café ōtaki']);
  assert.deepEqual([oddChars('plain'), oddChars('café'), oddChars(7)], [[], [], []]);
  assert.deepEqual([oddChars('café'), oddChars('a b'), oddChars('a​b'), oddChars('don’t'), oddChars('a–b')].map(l => l.map(o => o.sev)), [['error'], ['error'], ['error'], ['warn'], ['warn']]);
  // the app's ways in: a new entry, the lines of Add words, an outline
  const P = newProject();
  P.themes.push(plainTheme('cafes', { name: 'in a café', complete: true, note: 'devil’s claw, cat’s ear, café, décor' }));
  reindex(P);
  assert.equal(addEntry(P, 'devil’s claw', { fam: 1, typ: { cafes: 1 } }).text, "devil's claw");
  assert.deepEqual(parseWordLines('don’t | isn’t\n').rows[0], { text: "don't", gloss: "isn't", fam: 0, typ: 0 });
  assert.deepEqual(parseOutline('Lovers’ lane -- it’s here\n').themes.map(t => [t.name, t.note]), [["Lovers' lane", "it's here"]]);
  // Checks: the same word in two byte forms was two texts (no duplicate); now the odd form is an error, and once retyped the duplicate shows
  addEntry(P, "cat's ear", { fam: 1, typ: { cafes: 1 } });
  const a = addEntry(P, 'café', { fam: 1, typ: { cafes: 1 } }), b = addEntry(P, 'x', { fam: 1 }), c = addEntry(P, 'décor', { fam: 1, typ: { cafes: 1 } });
  b.text = 'café';                                         // as a script or a hand edit could write it
  reindex(P);
  const of = kind => validate(P).filter(i => i.kind === kind);
  assert.deepEqual(of('text-chars').map(i => [i.sev, i.entryId]), [['error', b.id]]);
  assert.equal(of('duplicate').length, 0);
  b.text = cleanText(b.text); reindex(P);
  assert.equal(of('text-chars').length, 0);
  assert.deepEqual(of('duplicate').map(i => i.entryId), [b.id]);
  b.text = 'rock’n’roll'; c.show = { cafes: 'décor—x' }; P.themes[0].name = 'in a café'; reindex(P);
  assert.deepEqual(of('text-chars').map(i => [i.sev, i.entryId || i.themeId]).sort(), [['error', 'cafes'], ['warn', b.id], ['warn', c.id]]);
  // a complete-set note typed with a curly apostrophe still names its members
  c.show = {}; P.themes[0].name = 'in a café'; reindex(P);
  assert.deepEqual(validate(P).filter(i => /^complete-/.test(i.kind)).map(i => i.msg), []);
  // the offensive hyphen rule knows every hyphen, not only the plain one
  assert.deepEqual(['cock-a-doodle-doo', 'cock‐a‐doodle‐doo'].map(text => offensiveMatch({ text, type: 'common' })), [null, null]);
});

test('B48: a project file with values of the wrong kind is refused with a message; a null field gets its default; unknown keys are kept', () => {
  const file = (over = {}, head = {}) => JSON.stringify({ project: { schema: 1, lang: 'en', lib: { version: 3, modified: 'x' }, nextId: 5, settings: {}, ...head },
    themes: [plainTheme('a')], entries: [{ id: 1, text: 'x', typ: { a: 1 } }], ...over });
  const P0 = parseProject(file());
  assert.deepEqual([P0.entries[0].gloss, P0.entries[0].region, 'extra' in P0], ['', [], false]);
  for (const [over, re] of [
    [{ entries: undefined }, /Not a wordlist-builder project file: it has no "entries" list\./],
    [{ entries: {} }, /"entries" is an object, not a list/],
    [{ entries: [{ id: 1, text: 'x', gloss: 7 }] }, /entry 1 \("x"\): gloss is a number, not text/],
    [{ entries: [{ id: 1, text: 7 }] }, /entry 1: text is a number, not text/],
    [{ entries: [{ id: 1, text: 'x', typ: [] }] }, /entry 1 \("x"\): typ is a list, not an object/],
    [{ entries: [{ id: 1, text: 'x', region: 'UK' }] }, /region is text, not a list/],
    [{ entries: [{ id: 1, text: 'x', show: { a: 3 } }] }, /the shown text in a is a number, not text/],
    [{ entries: [{ id: '1', text: 'x' }] }, /the id is text, not a whole number from 1/],
    [{ entries: [null] }, /entry 1 in the file is null, not an entry/],
    [{ themes: [plainTheme('a', { groups: { 1: 2 } })] }, /theme a: groups is an object, not a list of lists/],
    [{ themes: [plainTheme('a', { groups: [1, 2] })] }, /theme a: groups is a list with something that is not a list in it/],
    [{ themes: [plainTheme('a', { name: 5 })] }, /theme a: name is a number, not text/],
    [{ themes: ['a'] }, /theme 1 in the file is text, not a theme/],
  ]) assert.throws(() => parseProject(file(over)), e => !(e instanceof TypeError) && re.test(e.message), String(re));
  assert.throws(() => parseProject(file({ entries: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, text: 'x', gloss: i })) })), /has 8 values of the wrong kind.*and 3 more/);
  // a null text, list or object (or a null theme name): the default, and Checks says what is missing instead of crashing
  const P = parseProject(file({ themes: [plainTheme('a', { name: null, groups: null, note: null })], entries: [{ id: 1, text: null, gloss: null, typ: null, region: null, show: null, kin: null }, { id: 2, text: 'y', typ: { a: 1 } }] }));
  assert.deepEqual([P.themes[0].name, P.entries[0].text, P.entries[0].typ, P.entries[0].region, P.entries[0].show, P.entries[0].kin], ['', '', {}, [], {}, []]);
  reindex(P);
  const kinds = new Set(validate(P).map(i => i.kind));
  assert.ok(kinds.has('theme-no-name') && kinds.has('empty-text'), [...kinds].join(' '));
  buildExport(P);
  // any other null is read with a guard, and stays as the file has it: opening and saving does not change a file
  const N = parseProject(file({ entries: [{ id: 1, text: 'x', aliasOf: null, aliasKind: null, typ: { a: 1 } }] }));
  assert.match(serializeProject(N), /\{"id":1,"text":"x","aliasOf":null,"aliasKind":null,"typ":\{"a":1\}\}/);
  // keys this version does not know come back out on the next save
  const Q = parseProject(file({ future: { list: [1, 2] } }, { madeBy: 'a newer version' })), out = serializeProject(Q), j = JSON.parse(out);
  assert.deepEqual([j.future, j.project.madeBy, j.project.nextId], [{ list: [1, 2] }, 'a newer version', 5]);
  assert.equal(serializeProject(parseProject(out)), out);
});

test('T48: the identity of an issue includes what it is about (sub), so one fixed and another added at one place is a change', async () => {
  const { issueKey, newIssues } = await import('../tools/checks-core.mjs');
  const miss = sub => ({ sev: 'warn', kind: 'complete-missing', msg: `"${sub}" is in the note`, themeId: 't', sub });
  assert.deepEqual(newIssues([miss('mars')], [miss('venus')]), [miss('mars')], 'venus fixed, mars new: the count is the same, the issue is not');
  assert.deepEqual(newIssues([{ ...miss('mars'), msg: 'reworded' }], [miss('mars')]), []);
  assert.equal(issueKey({ sev: 'warn', kind: 'head-word-mix', msg: 'x', themeId: 'andean_crops', entryId: 403 }), 'warn|head-word-mix|andean_crops|403', 'a key without sub reads as before (the accept list)');
  // the checks set it
  const P = newProject();
  P.themes.push(plainTheme('set', { complete: true, note: 'mars, venus, pluto, ceres, vesta' }));
  reindex(P);
  const [mars, venus] = ['mars', 'venus', 'one two three four five supercalifragilisticexpialidocious'].map(w => addEntry(P, w, { fam: 1, typ: { set: 1 } }));
  P.themes[0].groups = [[mars.id, venus.id, 999], [mars.id, 998]];
  reindex(P);
  const subs = kind => validate(P).filter(i => i.kind === kind).map(i => i.sub).sort();
  assert.deepEqual(subs('complete-missing'), ['ceres', 'pluto', 'vesta']);
  assert.deepEqual(subs('long'), ['letters', 'words']);
  assert.deepEqual(subs('group-missing'), ['998', '999']);
  assert.equal(new Set(validate(P).filter(i => i.kind === 'long').map(issueKey)).size, 2, 'too many words and too many letters are two issues of one entry');
});

test('T47: the diff rules cover a first link, new aliases and shown texts, and a library that lost its split points', async () => {
  const { diffRules, diffRuleLines } = await import('../tools/checks-core.mjs');
  const { plainText } = await import('../js/model.js');
  const base = newProject(); base.themes.push(plainTheme('t')); reindex(base);
  for (const w of ['apple', 'pear', 'plum', 'fig']) addEntry(base, w, { fam: 1, typ: { t: 1 }, status: 'rev' });
  const orphan = addEntry(base, 'pomegranate', { fam: 2, status: 'rev' });                      // no link yet: never checked
  base.breaks = { pomegranates: 'pome-gran-ates' }; reindex(base);
  const next = parseProject(serializeProject(base)); reindex(next);
  const words = d => d.noBreak.map(x => `${x.what}: ${x.word}`).sort();
  assert.deepEqual(words(diffRules(base, next, plainText)), []);
  const o2 = next.entries.find(e => e.id === orphan.id); o2.typ = { t: 2 };                     // its first link
  addEntry(next, 'pomegranates', { fam: 2, aliasOf: o2.id, aliasKind: 'form', status: 'rev' }); // has a line
  addEntry(next, 'grenadines', { fam: 3, aliasOf: o2.id, aliasKind: 'synonym', status: 'rev' });
  next.entries.find(e => e.text === 'fig').show = { t: 'Smyrna figgeries' };
  reindex(next);
  const issues = [{ sev: 'info', kind: 'family-kin', msg: 'x', entryId: o2.id, otherId: next.entries[0].id }];
  const d = diffRules(base, next, plainText, { issues });
  assert.deepEqual(words(d), ['new alias: grenadines', 'new root: pomegranate', 'new shown text of root: figgeries']);
  assert.deepEqual(d.kinOpen.map(x => x.id), [o2.id], 'a root with its first link is judged for kin too');
  assert.match(diffRuleLines(d).join('\n'), /new alias \d+ "grenadines": the word "grenadines"/);
  // a library that lost every split point says so, once
  next.breaks = {};
  const lost = diffRules(base, next, plainText, { issues: [] });
  assert.deepEqual([lost.lostBreaks, lost.noBreak.length], [1, 0]);
  assert.match(diffRuleLines(lost).join('\n'), /the library has no split points at all \(the base has 1\)/);
  // another language has no break table
  next.lang = 'de';
  assert.deepEqual([diffRules(base, next, plainText).lostBreaks, diffRules(base, next, plainText).noBreak.length], [0, 0]);
});

test('T45: a word removed from a list a check looks for, or added to one it passes over, is reported', async () => {
  const { listRemoves, allowAdds, WORD_LISTS, STOP_LISTS } = await import('../tools/checks-core.mjs');
  assert.deepEqual(listRemoves('f.js', 'X', ['a', 'b', 'c'], ['a']), ['f.js X: 2 words removed, so its check finds less (b, c)']);
  assert.deepEqual(listRemoves('f.js', 'X', new Set(['a']), new Set(['a', 'z'])), []);
  assert.deepEqual(listRemoves('f.js', 'X', undefined, ['a']), [], 'a new list has nothing to compare with');
  assert.deepEqual(allowAdds('f.js', 'S', new Set(['the']), new Set(['the', 'soup'])), ['f.js S: 1 key added (soup)']);
  // every list named there is really exported by its file
  for (const [f, names] of [...Object.entries(WORD_LISTS), ...Object.entries(STOP_LISTS)]) { const m = await import('../' + f); for (const n of names) assert.ok(m[n] && m[n][Symbol.iterator], `${f} exports ${n}`); }
});

test('T56: the checks no other test made fire, each on the smallest library that has the fault', () => {
  const lib = fn => { const P = project(); for (const w of ['fig', 'plum', 'pear', 'kiwi']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); const r = fn(P, w => P.entries.find(e => e.text === w)); reindex(P); return [P, r]; };
  const one = (kind, sev, fn, where) => { const [P, r] = lib(fn), got = validate(P).filter(i => i.kind === kind && i.sev === sev); assert.ok(got.length >= 1, kind + ' fires'); if (where) assert.ok(got.some(i => where(i, r)), kind + ' at the right place'); const [Q] = lib(() => {}); assert.equal(validate(Q).filter(i => i.kind === kind).length, 0, kind + ' is silent on the library without the fault'); };
  one('alias-chain', 'error', P => { const a = addEntry(P, 'figs', { fam: 1, aliasOf: P.entries[0].id, aliasKind: 'form' }); return addEntry(P, 'figgy', { fam: 1, aliasOf: a.id, aliasKind: 'form' }); }, (i, r) => i.entryId === r.id);
  one('bad-theme', 'error', (P, w) => { w('plum').typ.orchard_gone = 2; return w('plum'); }, (i, r) => i.entryId === r.id);
  one('alias-kind', 'warn', P => addEntry(P, 'figs', { fam: 1, aliasOf: P.entries[0].id, aliasKind: '' }), (i, r) => i.entryId === r.id && /has no kind/.test(i.msg));
  one('alias-kind', 'warn', P => addEntry(P, 'figs', { fam: 1, aliasOf: P.entries[0].id, aliasKind: 'nickname' }), (i, r) => i.entryId === r.id && /unknown kind/.test(i.msg));
  one('alias-fullname', 'info', P => { const r = addEntry(P, 'Zola', { fam: 3, type: 'person', typ: { fruits: 3 } }); return addEntry(P, 'Emile Zola', { fam: 3, type: 'person', aliasOf: r.id, aliasKind: 'form', nameOkIn: ['fruits'] }); }, (i, r) => i.entryId === r.id);
  one('foreign-flag', 'warn', P => { P.themes.find(t => t.id === 'citrus').name = 'French words'; }, i => i.themeId === 'citrus');
  one('group-member', 'warn', (P, w) => { const out = addEntry(P, 'lemon', { fam: 1, typ: { citrus: 1 } }); P.themes.find(t => t.id === 'fruits').groups = [[w('fig').id, out.id]]; return out; }, (i, r) => i.themeId === 'fruits' && i.sub === String(r.id));
  one('group-words', 'warn', P => { addEntry(P, 'thing', { fam: 1, typ: { things: 1 } }); }, i => i.themeId === 'things');
  one('link-group', 'warn', P => addEntry(P, 'thing', { fam: 1, typ: { things: 1 } }), (i, r) => i.entryId === r.id);
  one('is-theme-name', 'warn', P => addEntry(P, 'Fruits', { fam: 1, typ: { fruits: 1 } }), (i, r) => i.entryId === r.id);
  one('show-theme', 'warn', (P, w) => { w('fig').show = { citrus: 'figlet' }; return w('fig'); }, (i, r) => i.entryId === r.id);
  one('show-theme', 'warn', (P, w) => { w('fig').show = { fruits: '  ' }; return w('fig'); }, (i, r) => i.entryId === r.id);
  one('spaces', 'warn', (P, w) => { w('pear').text = ' pear '; return P.entries.find(e => e.text === ' pear '); }, (i, r) => i.entryId === r.id);
  one('type', 'warn', P => addEntry(P, 'Big Apple', { fam: 2, type: 'phrase', typ: { fruits: 2 } }), (i, r) => i.entryId === r.id);
  one('use-theme', 'warn', (P, w) => { const f = addEntry(P, 'figs', { fam: 1, aliasOf: w('fig').id, aliasKind: 'form' }); w('fig').use = { citrus: f.id }; return w('fig'); }, (i, r) => i.entryId === r.id);
  one('use-form', 'warn', (P, w) => { w('fig').use = { fruits: w('plum').id }; return w('fig'); }, (i, r) => i.entryId === r.id);
  // rating-vs-zipf needs a frequency list: an easy word that is rare in text, and one that is not in the list at all
  { const [P] = lib(P => { addEntry(P, 'quince', { fam: 1, typ: { fruits: 1 } }); });
    assert.equal(validate(P).filter(i => i.kind === 'rating-vs-zipf').length, 0, 'no frequency list, no judgement');
    setFreq(parseFreq('60 fig plum pear\n20 kiwi'));
    const got = validate(P).filter(i => i.kind === 'rating-vs-zipf'), text = i => P.ix.entry.get(i.entryId).text;
    assert.deepEqual(got.filter(i => i.sev === 'warn').map(i => `${text(i)}: ${/not in the frequency list/.test(i.msg) ? 'missing' : 'rare'}`).sort(), ['kiwi: rare', 'quince: missing']); }
  // the export contract: a link count that is no whole number, and a break that leaves an offensive piece
  { const P = project(); for (const t of P.themes) { t.pop = 2; t.ident = 2; } for (const w of ['fig', 'plum', 'pear', 'cocktail']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); P.breaks = { cocktail: 'cock-tail' };
    const X = JSON.parse(JSON.stringify(buildExport(withDialects(P, 'fruits')).file)), row = X.entries.text.indexOf('cocktail'); ranContract(X);
    assert.deepEqual(X.entries.breaks[row], [4]);
    assert.deepEqual(checkContract(X).filter(i => i.kind === 'contract-offensive-break').map(i => i.at), [`entry ${row} cocktail`]);
    X.entries.breaks[row] = []; assert.equal(checkContract(X).filter(i => i.kind === 'contract-offensive-break').length, 0);
    X.entries.linkCount[row] = 1.5; assert.deepEqual(checkContract(X).filter(i => i.kind === 'contract-entry').map(i => i.at), [`entry ${row}`]); }
  // the case lint's rules no other test made fire; most need a theme of eight or more words
  { const PLACES = ['Paris', 'Rome', 'Oslo', 'Cairo', 'Lima', 'Quito', 'Hanoi', 'Seoul'], WORDS = ['fig', 'plum', 'pear', 'kiwi', 'lime', 'date', 'melon', 'peach'];
    const places = (P, tid) => PLACES.forEach(w => addEntry(P, w, { type: 'place', fam: 2, typ: { [tid]: 2 } })), words = (P, tid) => WORDS.forEach(w => addEntry(P, w, { fam: 1, typ: { [tid]: 1 } }));
    const got = fn => { const P = project(), e = fn(P); reindex(P); return caseLint(P).filter(i => i.entryId === e.id).map(i => `${i.kind} ${i.themeId}`); };
    const fires = (kind, fault, clean) => { assert.ok(got(fault).includes(kind), kind + ' fires'); assert.ok(!got(clean).some(k => k.startsWith(kind.split(' ')[0] + ' ')), kind.split(' ')[0] + ' is silent without the fault'); };
    const shown = (e, tid, text) => { e.show = { [tid]: text }; return e; };
    fires('lower-proper fruits', P => { places(P, 'fruits'); return shown(addEntry(P, 'Turin', { type: 'place', fam: 2, typ: { fruits: 2 } }), 'fruits', 'turin'); },
      P => { places(P, 'fruits'); return addEntry(P, 'Turin', { type: 'place', fam: 2, typ: { fruits: 2 } }); });
    fires('sense-proper fruits', P => { words(P, 'fruits'); addEntry(P, 'turkey', { fam: 1, typ: { citrus: 1 } }); return addEntry(P, 'Turkey', { type: 'place', fam: 2, typ: { fruits: 2 } }); },
      P => { words(P, 'fruits'); return addEntry(P, 'Turkey', { type: 'place', fam: 2, typ: { fruits: 2 } }); });   // no common entry of that spelling
    fires('sense-common fruits', P => { places(P, 'fruits'); addEntry(P, 'Turkey', { type: 'place', fam: 2, typ: { citrus: 2 } }); return addEntry(P, 'turkey', { fam: 1, typ: { fruits: 1 } }); },
      P => { places(P, 'fruits'); return addEntry(P, 'turkey', { fam: 1, typ: { fruits: 1 } }); });
    fires('common-in-names citrus', P => { P.themes.find(t => t.id === 'citrus').name = 'City names'; places(P, 'citrus'); return addEntry(P, 'market', { fam: 1, typ: { citrus: 1 } }); },
      P => { places(P, 'citrus'); return addEntry(P, 'market', { fam: 1, typ: { citrus: 1 } }); });   // the theme's title does not say names
    fires('case-shown-wordplay citrus', P => { P.themes.find(t => t.id === 'citrus').tkind = 'wordplay'; return shown(addEntry(P, 'lime', { fam: 1, typ: { citrus: 1 } }), 'citrus', 'Lime'); },
      P => shown(addEntry(P, 'lime', { fam: 1, typ: { citrus: 1 } }), 'citrus', 'Lime')); }
});

test('T56: stampSave, loadAndCheck, readBaseline, readAccept, summarize and contractReport do what the gate relies on', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync, cpSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const { stampSave } = await import('../js/store.js');
  const { loadAndCheck, readBaseline, readAccept, summarize } = await import('../tools/checks-core.mjs');
  const { contractSummary, contractReport } = await import('../tools/export-contract.mjs');
  // stampSave: one version up and the time of the save, in the library's own stamp
  const P = project(); for (const w of ['fig', 'plum', 'pear', 'kiwi']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  const bad = addEntry(P, 'lost', { fam: 1, typ: { gone: 1 } }); reindex(P);
  const v = P.lib.version; P.lib.modified = '2000-01-01 00:00'; stampSave(P);
  assert.equal(P.lib.version, v + 1); assert.match(P.lib.modified, /^20\d\d-\d\d-\d\d \d\d:\d\d/); assert.notEqual(P.lib.modified, '2000-01-01 00:00');
  const d = mkdtempSync(join(tmpdir(), 'wb-core-'));
  try {
    // loadAndCheck: the file as a library, its version, and the issues of the Checks (here one error)
    writeFileSync(join(d, 'lib.json'), serializeProject(P));
    const r = await loadAndCheck(join(d, 'lib.json'));
    assert.equal(r.version, v + 1); assert.equal(r.P.entries.length, P.entries.length);
    assert.deepEqual(r.issues.filter(i => i.kind === 'bad-theme').map(i => [i.sev, i.entryId]), [['error', bad.id]]);
    await assert.rejects(loadAndCheck(join(d, 'none.json')));
    // readBaseline and readAccept read the baseline file of a root; a count that is no whole number is refused
    mkdirSync(join(d, 'tools'));
    const write = o => writeFileSync(join(d, 'tools', 'checks-baseline.json'), JSON.stringify(o));
    write({ warn: { 'theme-name': 3, long: 0 }, contract: {}, accept: ['warn|long|fruits|7|words'] });
    assert.deepEqual(readBaseline(d), { 'theme-name': 3, long: 0 }); assert.deepEqual([...readAccept(d)], ['warn|long|fruits|7|words']);
    write({ warn: { long: '5' } }); assert.throws(() => readBaseline(d), /long/); assert.deepEqual([...readAccept(d)], [], 'no accept list is an empty one');
    // summarize: errors, and each warning kind against its count (over, below, a kind the baseline does not name counts from 0)
    const is = [{ sev: 'error', kind: 'bad-theme', msg: 'e' }, ...['long', 'long', 'theme-name', 'spaces'].map(kind => ({ sev: 'warn', kind, msg: 'w' })), { sev: 'info', kind: 'show-dialect', msg: 'i' }];
    const sm = summarize(is, { long: 1, 'theme-name': 3 });
    assert.equal(sm.errors.length, 1); assert.deepEqual(sm.info, { 'show-dialect': 1 });
    assert.deepEqual(sm.warn.map(w => [w.kind, w.n, w.max, w.status]), [['long', 2, 1, 'OVER'], ['spaces', 1, 0, 'OVER'], ['theme-name', 1, 3, 'below']]);
    assert.deepEqual(sm.over.map(w => [w.kind, w.over]), [['long', 1], ['spaces', 1]]);
    // contractReport: the lines the gate prints, errors first with their place
    const cs = [{ sev: 'error', kind: 'contract-type', msg: 'type 99', at: 'entry 3 plum' }, { sev: 'warn', kind: 'contract-thin', msg: '2 usable words', at: 'theme 1 fruits' }, { sev: 'info', kind: 'contract-root-region', msg: 'r', at: 'entry 4 pear' }];
    const lines = contractReport(contractSummary(cs, { 'contract-thin': 0, 'contract-dup-root': 2 }));
    assert.equal(lines[0], 'errors: 1 (contract-type 1)'); assert.equal(lines[1], '  [error] contract-type: entry 3 plum: type 99');
    assert.match(lines.join('\n'), /warnings \(count \/ baseline\): contract-dup-root 0\/2 \(below: lower it\), contract-thin 1\/0 OVER/); assert.match(lines.join('\n'), /info \(not gated\): contract-root-region 1/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('B34: the rule field of the theme dialog is in step with the grammar: its examples are rules the game has, and Save says what is wrong with a rule', async () => {
  const { RULE_PLACEHOLDER, RULE_HELP, ruleProblem, parseRule } = await import('../js/model.js');
  for (const r of RULE_PLACEHOLDER.split(', ')) assert.equal(parseRule(r).state, 'ok', r);
  for (const r of ['starts:@colors', 'ends:@colors', 'hidden:@birds']) { assert.ok(RULE_HELP.includes(r), r); assert.equal(parseRule(r).state, 'ok', r); }
  for (const n of ['palindrome', 'double-letters', 'onomatopoeia', 'anagram', 'no-vowels', 'roman', 'reversible', 'curated', 'homophone', 'rhyme:', 'contains:', 'starts:', 'ends:', 'hidden:@', 'compound-end:', 'compound-start:']) assert.ok(RULE_HELP.includes(n), 'the help names ' + n);
  assert.ok(!/or other|hidden:</.test(RULE_HELP));
  const has = id => id.toLowerCase() === 'colors';
  for (const r of ['palindrome', 'curated', 'no-vowels', 'homophone', 'homophone:silent-k', 'rhyme:ake', 'contains:q', 'compound-end:bag', 'starts:un', 'starts:@colors', 'ends:@Colors', 'hidden:@colors']) assert.equal(ruleProblem(r, has), '', r);
  assert.match(ruleProblem('', has), /needs a rule; use curated/);
  assert.match(ruleProblem('other', has), /"other" is not a rule the game has/);
  for (const r of ['hidden:tree', 'rhyme:A', 'starts:x', 'compound-end:']) assert.match(ruleProblem(r, has), /has a bad argument/, r);
  assert.match(ruleProblem('starts:@birds', has), /names the theme id birds, which no theme has/);
});

test('B52: of two tabs on one address, the one that did not read the last save writes nothing and is told; force writes', async () => {
  // a stand-in for the browser's IndexedDB: one store, writes kept only when the transaction completes
  const data = new Map(); let made = false;
  const db = { createObjectStore() {}, close() {}, transaction() {
    const writes = [], tx = { error: null }; let pending = 0, aborted = false, done = false;
    const settle = () => queueMicrotask(() => { if (done || pending) return; done = true; if (aborted) tx.onabort?.(); else { for (const [k, v] of writes) data.set(k, v); tx.oncomplete?.(); } });
    const request = fn => { const r = {}; pending++; queueMicrotask(() => { pending--; if (!aborted) { r.result = fn(); r.onsuccess?.(); } settle(); }); return r; };
    tx.objectStore = () => ({ transaction: tx, get: k => request(() => data.get(k)), put: (v, k) => request(() => { writes.push([k, v]); }) });
    tx.abort = () => { aborted = true; settle(); };
    return tx; } };
  const had = 'indexedDB' in globalThis, was = globalThis.indexedDB;
  globalThis.indexedDB = { open() { const r = {}; queueMicrotask(() => { r.result = db; if (!made) { made = true; r.onupgradeneeded?.(); } r.onsuccess?.(); }); return r; } };
  try {
    const tab = n => import('../js/store.js?tab=' + n + Date.now());   // each import is a module of its own, as each tab has
    const [A, B, C] = await Promise.all([tab('a'), tab('b'), tab('c')]);
    const lib = v => { const P = project(); P.lib.version = v; return P; }, stored = async () => (await C.loadLocal())?.P.lib.version;
    assert.equal(await A.loadLocal(), null);
    await A.saveLocal(lib(1), false); assert.equal(await stored(), 1);
    await A.saveLocal(lib(2), true); assert.equal(await stored(), 2);                 // its own save is the one it knows
    assert.equal((await B.loadLocal()).P.lib.version, 2);
    await B.saveLocal(lib(3), true); assert.equal(await stored(), 3);                 // B read the last save: it may write
    await assert.rejects(A.saveLocal(lib(4), true), e => e.otherTab === true && /Another tab saved/.test(e.message));
    assert.equal(await stored(), 3, 'nothing of tab A was written'); assert.equal(data.get('dirty'), true);
    await assert.rejects(A.saveLocal(lib(4), true), e => e.otherTab === true, 'and it stays so');
    await A.saveLocal(lib(5), false, { force: true }); assert.equal(await stored(), 5); assert.equal(data.get('dirty'), false);   // the user chose tab A's library
    await assert.rejects(B.saveLocal(lib(6), true), e => e.otherTab === true);        // now B is the one behind
    await B.loadLocal(); await B.saveLocal(lib(7), true); assert.equal(await stored(), 7);   // after reading again (a reload) it may write
    // a copy stored before marks existed has none: the first tab to save takes it
    data.delete('mark'); const D = await tab('d'); await D.loadLocal(); await D.saveLocal(lib(8), true); assert.equal(await stored(), 8);
  } finally { if (had) globalThis.indexedDB = was; else delete globalThis.indexedDB; }
});

test('B53: a saved project file does not carry settings.basedOn; the copy in the browser does', async () => {
  const { projectFileText } = await import('../js/store.js');
  const P = project(); P.settings.basedOn = 650; P.settings.minWords = 5; addEntry(P, 'fig', { fam: 1, typ: { fruits: 1 } });
  const text = projectFileText(P);
  assert.ok(!text.includes('basedOn')); assert.equal(P.settings.basedOn, 650, 'the library on screen keeps it');
  assert.match(serializeProject(P), /"basedOn":650/);
  const Q = parseProject(text), R = parseProject(serializeProject(P));
  assert.deepEqual(Q.settings, (({ basedOn, ...rest }) => rest)(R.settings), 'every other setting is written');
  assert.equal(Q.settings.minWords, 5); assert.deepEqual(Q.themes, R.themes); assert.deepEqual(Q.entries, R.entries); assert.deepEqual(Q.lib, R.lib);
});

test('B54: the export lists a region only when a row it writes has it, and says when it wrote a stand-in for a kind, part of speech or type it does not know', () => {
  const P = project(); for (const t of P.themes) { t.pop = 2; t.ident = 2; }
  for (const w of ['fig', 'plum', 'pear', 'kiwi']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
  addEntry(P, 'figge', { fam: 1, aliasOf: P.entries[0].id, aliasKind: 'spelling', region: ['AU'] });   // a spelling of neither dialect: the slim export leaves the row out
  reindex(P);
  assert.deepEqual(buildExport(P).file.regions, ['AU']);
  const slim = buildExport(P, { slimAliases: true });
  assert.ok(!slim.file.entries.text.includes('figge')); assert.deepEqual(slim.file.known, ['figge']);
  assert.deepEqual(slim.file.regions, [], 'no row has AU any more');
  assert.equal(kinds(P, 'kind-unknown').length, 0); assert.ok(!/does not have|not in the lists/.test(slim.report.notes.join('\n')));
  P.themes.find(t => t.id === 'fruits').tkind = 'sport'; P.entries[1].pos = 'nounn'; P.entries[2].type = 'thing'; reindex(P);
  const k = kinds(P, 'kind-unknown'); assert.deepEqual(k.map(i => [i.sev, i.themeId]), [['error', 'fruits']]); assert.match(k[0].msg, /has the kind "sport", which is not one of: category, place/);
  const r = buildExport(P), row = r.file.themes.find(x => x[0] === 'fruits');
  assert.equal(row[r.file.themeFields.indexOf('kind')], 0);
  assert.match(r.report.notes.join('\n'), /1 theme with a kind the game does not have written as category \(fruits \(sport\)\); Checks lists them as kind-unknown\./);
  assert.match(r.report.notes.join('\n'), /2 words with a part of speech or type that is not in the lists written as -1 \(plum, pear\); Checks lists them as bad-pos and bad-type\./);
});

test('B55: a rule names a theme whatever the case of the id; the British form of a shown text is worked out word by word and keeps the case', async () => {
  const { ukText } = await import('../js/model.js');
  const P = project(), wild = P.themes.find(t => t.id === 'wild'); wild.tkind = 'wordplay'; wild.rule = 'starts:@Fruits'; reindex(P);
  assert.throws(() => deleteTheme(P, 'fruits'), /the rule of "wild" names it/); assert.ok(P.themes.some(t => t.id === 'fruits'));
  wild.rule = 'starts:@citrus'; deleteTheme(P, 'fruits'); assert.ok(!P.themes.some(t => t.id === 'fruits'));
  const uk = (root, alias, text) => ukText({ text: root }, { text: alias }, text);
  for (const [text, want] of [['gray whale', 'grey whale'], ['Gray whale', 'Grey whale'], ['gray-blue', 'grey-blue'], ['Gray-Blue', 'Grey-Blue'], ['gray, then blue', 'grey, then blue'], ['(gray)', '(grey)'], ['GRAY', 'GREY'], ['GRAY AREA', 'GREY AREA'],
    ['grayling', null], ['green', null], ['', null]]) assert.equal(uk('gray', 'grey', text), want, JSON.stringify(text));
  assert.equal(uk('color wheel', 'colour wheel', 'Color wheels'), 'Colour wheels');
  assert.equal(uk('e-mail', 'email', 'E-mail address'), 'Email address');   // the hyphenated chunk as a whole
  assert.equal(uk('gray-blue', 'grey-blue', 'a gray-blue sea'), 'a grey-blue sea');
  assert.equal(uk('ice cream', 'ice-cream', 'ice cream'), null, 'another number of chunks: left alone, as before');
});

test('B56: malformed level fields stay for the check; a disabled root does not set its alias\'s band; counts under a missing parent; a move to a theme that is not there; a tree deeper than 60', async () => {
  const { normThemeLevels, levelProblems, themeProfile, isAncestor } = await import('../js/model.js');
  for (const [field, empty, bad] of [['firstLevel', [null, [null, null, null]], [[], [null, null], [null, null, null, null], 'x']], ['mustLevels', [null, [[], [], []]], [[], [[], []], [[], [], [], []], [null, null, null]]]]) {
    for (const v of empty) assert.ok(!(field in normThemeLevels({ [field]: v })), field + ' ' + JSON.stringify(v) + ' is the empty value');
    for (const v of bad) { const t = normThemeLevels({ [field]: v }); assert.deepEqual(t[field], v, field + ' ' + JSON.stringify(v) + ' stays'); assert.ok(levelProblems(t).length > 0); }
  }
  { const P = project(); P.themes.find(t => t.id === 'fruits').firstLevel = []; reindex(P);   // and through the file: written, read and reported
    const Q = parseProject(serializeProject(P)); reindex(Q); assert.deepEqual(Q.themes.find(t => t.id === 'fruits').firstLevel, []); assert.deepEqual(kinds(Q, 'level-bad').map(i => i.themeId), ['fruits']); }
  { const P = project(), root = addEntry(P, 'aubergine', { fam: 5, typ: { fruits: 1 }, enabled: false }); addEntry(P, 'eggplant', { fam: 1, aliasOf: root.id, aliasKind: 'regional' }); reindex(P);
    assert.equal(themeProfile(P, 'fruits').median, 1, 'the enabled alias stands for the word, with its own familiarity');
    root.enabled = true; reindex(P); assert.equal(themeProfile(P, 'fruits').median, 5, 'an enabled root gives the band, as before'); }
  { const P = project(); for (const w of ['lime', 'lemon', 'yuzu', 'pomelo']) addEntry(P, w, { fam: 1, typ: { citrus: 1 } });
    P.themes.find(t => t.id === 'citrus').parent = 'gone'; P.themes.find(t => t.id === 'wild').parent = 'shades_of_blue'; P.themes.find(t => t.id === 'shades_of_blue').parent = 'wild'; reindex(P);
    const c = themeCounts(P); assert.equal(c.tot.get('citrus'), 4); assert.equal(c.ready.get('citrus'), 1);
    for (const t of P.themes) for (const m of ['tot', 'ready', 'play']) assert.equal(typeof c[m].get(t.id), 'number', m + ' of ' + t.id); }
  { const P = project(); reindex(P); const before = P.themes.map(t => t.id);
    assert.throws(() => moveTheme(P, 'citrus', 'nowhere'), /There is no theme nowhere to move "citrus" into/); assert.throws(() => moveTheme(P, 'nothing', 'fruits'), /There is no theme nothing to move/);
    assert.deepEqual(P.themes.map(t => t.id), before); assert.equal(P.ix.theme.get('citrus').parent, 'fruits'); }
  { const P = project(), like = P.themes.find(t => t.id === 'fruits');
    P.themes = Array.from({ length: 70 }, (_, i) => ({ ...structuredClone(like), id: 'd' + i, name: 'deep ' + i, parent: i ? 'd' + (i - 1) : null })); reindex(P);
    assert.equal(isAncestor(P, 'd0', 'd69'), true); assert.equal(isAncestor(P, 'd69', 'd0'), false);
    assert.throws(() => moveTheme(P, 'd0', 'd69'), /cannot move into itself/); }
});

test('B57: an export uses the split points of its own library, whichever library was indexed last', () => {
  const make = brk => { const P = project(); for (const t of P.themes) { t.pop = 2; t.ident = 2; } for (const w of ['strawberries', 'plum', 'pear', 'kiwi']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); P.breaks = { strawberries: brk }; reindex(P); return P; };
  const A = make('straw-ber-ries'), B = make('strawb-erries');
  const brk = P => { const X = buildExport(P).file; return X.entries.breaks[X.entries.text.indexOf('strawberries')]; };
  assert.deepEqual(brk(A), [5, 8], 'B was indexed last'); assert.deepEqual(brk(B), [6]); assert.deepEqual(brk(A), [5, 8]);
});

test('I44: an edit by hand sets status rev on the entries it changes, so a file saved from the app passes the gate\'s rule; an added word keeps its status', async () => {
  const { markRev, watch, entrySig, nearEntry } = await import('../js/review.js');
  const { diffRules } = await import('../tools/checks-core.mjs');
  const { plainText } = await import('../js/model.js');
  const base = project(); for (const t of base.themes) { t.pop = 2; t.ident = 2; }
  const add = (w, o) => addEntry(base, w, { fam: 2, status: 'gen', ...o });   // as most of the library is: generated, never reviewed
  const fig = add('fig', { typ: { fruits: 1 } }), plum = add('plum', { typ: { fruits: 2 } }), pear = add('pear', { typ: { fruits: 2 } }), kiwi = add('kiwi', { typ: { fruits: 3 } });
  add('lime', { typ: { citrus: 1 } }); add('lemon', { typ: { citrus: 1, fruits: 2 } }); add('yuzu', { typ: { citrus: 4 } });
  const plumb = add('plumb', { aliasOf: plum.id, aliasKind: 'spelling' }); add('peach', { typ: { fruits: 1 } }); add('grape', { typ: { fruits: 1 } });
  setKin(base, plum, pear, true); reindex(base);
  const ids = { fig: fig.id, plum: plum.id, pear: pear.id, kiwi: kiwi.id, plumb: plumb.id };
  // the edits the app's screens make, each with the call the screen makes after it (mark = false: the app as it was)
  const edits = mark => {
    const P = parseProject(serializeProject(base)); reindex(P);
    const E = Object.fromEntries(Object.entries(ids).map(([k, id]) => [k, P.ix.entry.get(id)])), rev = mark ? markRev : () => 0;
    E.fig.fam = 3; rev([E.fig]);                                                                    // a cell of the word table
    { const touch = deleteTheme(P, 'citrus'); rev(touch.entries); updateIndex(P, touch); }          // a theme deleted: its words lose the link
    { const changed = watch(nearEntry(P, E.plum)), touch = deleteEntry(P, E.plum); rev(changed()); updateIndex(P, touch); }   // a root deleted: its alias becomes the root, its kin changes
    { const changed = watch([E.kiwi, E.fig]); setKin(P, E.kiwi, E.fig, true); rev(changed()); }     // kin set in the entry window
    const added = addEntry(P, 'quince', { fam: 4, typ: { fruits: 4 } }); reindex(P);                // a word added by hand: status new
    return { P, E, added };
  };
  const { P, E, added } = edits(true);
  assert.equal(added.status, 'new');
  for (const k of ['fig', 'pear', 'kiwi', 'plumb']) assert.equal(E[k].status, 'rev', k);
  for (const w of ['lime', 'lemon', 'yuzu']) assert.equal(P.entries.find(e => e.text === w).status, 'rev', w + ' lost its link to the deleted theme');
  for (const w of ['peach', 'grape']) assert.equal(P.entries.find(e => e.text === w).status, 'gen', w + ' was not touched');
  assert.deepEqual(diffRules(base, P, plainText).notRev.map(x => [x.text, x.status, x.how]), [['quince', 'new', 'added']], 'the gate asks only for the added word');
  const old = edits(false);
  assert.deepEqual(diffRules(base, old.P, plainText).notRev.map(x => x.text).sort(), ['fig', 'kiwi', 'lemon', 'lime', 'pear', 'plumb', 'quince', 'yuzu'], 'without the mark the gate refuses every edit');
  // what counts as a change: the entry as the file holds it, not the status, not the order of the keys, not a default written out
  const e = P.entries.find(x => x.text === 'peach'), sig = entrySig(e);
  { const changed = watch([e, e, null]); e.status = 'new'; e.firstLevel = null; e.show = {}; e.typ = Object.fromEntries(Object.entries(e.typ).reverse()); assert.deepEqual(changed(), []); assert.equal(entrySig(e), sig); }
  { const changed = watch([e, E.fig]); e.note = 'checked'; assert.deepEqual(changed(), [e]); assert.notEqual(entrySig(e), sig); }
  assert.equal(markRev([e, e, null, E.fig]), 1, 'counts the entries it changed'); assert.equal(e.status, 'rev'); assert.equal(markRev(undefined), 0);
  assert.deepEqual(nearEntry(base, plum).map(x => x.text).sort(), ['pear', 'plumb']);
  { const user = add('damson', { typ: { fruits: 3 } }); user.use = { fruits: plumb.id }; assert.ok(nearEntry(base, plumb).includes(user), 'a word that shows the entry as its form'); }
});

test('G10: the latest batch script stops when an option has no value (--out as the last argument was a dry run that looked like a written draft)', async () => {
  const { spawnSync } = await import('node:child_process'), { readdirSync } = await import('node:fs');
  const dir = new URL('../tools/gen/', import.meta.url);
  const latest = readdirSync(dir).map(f => /^batch(\d+)\.mjs$/.exec(f)).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
  assert.ok(latest, 'tools/gen has a batch script');
  const src = readFileSync(new URL(latest[0], dir), 'utf8');
  for (const args of [['--out'], ['--review', '--changes', 'x.txt']]) {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(latest[0], dir)), ...args], { encoding: 'utf8' });
    assert.equal(r.status, 2, latest[0] + ' ' + args.join(' ') + ': ' + (r.stderr || r.stdout).slice(0, 200)); assert.match(r.stderr, /needs a value/);
  }
  // the next batch copies this shape: new issues by identity as the gate finds them, and no entry taken out of P.entries by hand
  assert.match(src, /newIssues\(mAfter, mBefore\)/); assert.ok(!/P\.entries = P\.entries\.filter\(x => x !== /.test(src), 'an entry is deleted with deleteEntry');
});

// The gate had no test (ISSUES T56). It is run here as it runs for a commit and for a push, on a small repository made for the test: this
// project's js/ and tools/ as they are, a library of two themes, and in place of this file a test file of one line, so the gate's own step a
// does not start these tests again. The two check scripts of step d are tied to the real library's entry ids and are stood in for.
test('T56: the gate itself, on a small repository: what passes, what fails at which step, what needs approval; for a push, a commit and the working tree', async t => {
  const T0 = Date.now(), times = []; let last = T0; const lap = what => { times.push(`${what} ${((Date.now() - last) / 1000).toFixed(1)} s`); last = Date.now(); };
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync: read, readdirSync, rmSync, cpSync, appendFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join, dirname } = await import('node:path'); const { spawnSync, execFile } = await import('node:child_process');
  const { stampSave } = await import('../js/store.js');
  const REPO = fileURLToPath(new URL('..', import.meta.url)), d = mkdtempSync(join(tmpdir(), 'wb-gate-'));
  const LIB = 'data/wordlist-en.project.json', EXP = 'data/export/wordlist-game-family.json', BL = 'tools/checks-baseline.json';
  const env = { ...process.env }; for (const k of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[k];   // the gate's npm test is a run of its own; a hook's git variables would point at this repository
  const put = (f, text) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), text); };
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=gate test', '-c', 'user.email=gate-test@example.invalid', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=' + join(d, 'no-hooks'), ...a], { cwd: d, env, encoding: 'utf8' }); assert.equal(r.status, 0, 'git ' + a.join(' ') + ': ' + r.stderr); return r.stdout; };
  const exportNow = () => { const r = spawnSync(process.execPath, ['tools/export-game.mjs'], { cwd: d, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  const gate = (...a) => new Promise(res => execFile(process.execPath, [join(d, 'tools', 'gate.mjs'), ...a], { cwd: d, env, encoding: 'utf8', maxBuffer: 1 << 26 }, (err, out, errOut) => res({ status: err ? err.code : 0, out: out + errOut })));
  // a change to the library as a batch makes it: the entries, the version, the export (each can be left out, to make the fault)
  const lib = (fn, { bump = true, exp = true } = {}) => { const Q = parseProject(read(join(d, LIB), 'utf8')); reindex(Q); fn(Q); reindex(Q); if (bump) stampSave(Q); put(LIB, serializeProject(Q)); if (exp) exportNow(); };
  const peach = status => Q => addEntry(Q, 'peach', { fam: 1, typ: { fruits: 1 }, status });
  const PASS = /gate: PASS: 9 passed, 0 failed, 0 warnings/;
  try {
    cpSync(join(REPO, 'js'), join(d, 'js'), { recursive: true });
    for (const f of readdirSync(join(REPO, 'tools')).filter(f => f.endsWith('.mjs'))) put('tools/' + f, read(join(REPO, 'tools', f)));
    put('package.json', read(join(REPO, 'package.json')));
    for (const f of ['tools/gen/style-case.mjs', 'tools/gen/propword-exceptions.mjs']) put(f, "console.log('0 changes');\n");
    put('tests/core.test.mjs', "import test from 'node:test';\ntest('stand-in', () => {});\n");
    put('README.md', 'a small repository for the gate test\n');
    put('data/freq-en.txt', '60 red blue green\n50 gold pink grey gray date\n45 fig plum pear kiwi lime peach\n');
    put(BL, JSON.stringify({ warn: {}, contract: {}, accept: [] }));
    const P = newProject(); P.themes = parseOutline('Things:\n  fruits\n  colors\n').themes; for (const t of P.themes) { t.pop = 2; t.ident = 2; }
    for (const w of ['fig', 'plum', 'pear', 'kiwi', 'lime', 'date']) addEntry(P, w, { fam: 1, typ: { fruits: 1 }, status: 'rev' });
    for (const w of ['red', 'blue', 'green', 'pink', 'gold']) addEntry(P, w, { fam: 1, typ: { colors: 1 }, status: 'rev' });
    const gray = addEntry(P, 'gray', { fam: 1, typ: { colors: 1 }, status: 'rev', region: ['US'] });   // the export needs both dialects
    addEntry(P, 'grey', { fam: 1, status: 'rev', region: ['UK'], aliasOf: gray.id, aliasKind: 'spelling' });
    reindex(P); stampSave(P); put(LIB, serializeProject(P)); exportNow();
    git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'start'); lap('the repository');

    // one commit each, on a branch of its own off the start: the gate is asked as the pre-push hook and CI ask it (--base, --head)
    const CASES = [
      ['a note only: nothing to check', () => put('README.md', 'changed\n'), 0, [/1 changed file, none under data\/, no code or tests; nothing to check\./]],
      ['a library change as a batch makes it: every step runs and passes', () => lib(peach('rev')), 0, [/2 relevant/, PASS, /library version bumped \(.*\n\s+v2 -> v3/, ...'abcdefhij'.split('').map(id => new RegExp(`\\[PASS\\] ${id}\\. `))]],
      // five faults in one commit: an entry added without status rev and linked to a theme that does not exist, no new version, the old export,
      // a check script with changes left; and a raised baseline, which is allowed but shown for approval
      ['a commit with five faults: each step that should fail does', () => { lib(Q => { peach('gen')(Q).typ.orchard = 1; }, { bump: false, exp: false }); put('tools/gen/style-case.mjs', "console.log('2 changes');\n"); put(BL, JSON.stringify({ warn: { long: 3 }, contract: {}, accept: [] })); }, 1,
        [/\[FAIL\] b\. [^\n]*\n[^]*?error bad-theme: 1/, /\[FAIL\] d\. [^\n]*\n\s+style-case\.mjs 2 changes/, /\[FAIL\] e\. committed export is current/, /\[FAIL\] f\. [^\n]*\n[^\n]*must bump lib\.version/, /\[FAIL\] i\. [^\n]*\n[^]*?"peach" was added but has status "gen"/,
          /\[WARN\] j\. [^\n]*\n\s+!! needs Simon's approval: tools\/checks-baseline\.json warn\.long: 0 -> 3/, /\[PASS\] a\. npm test/, /gate: FAIL: \d passed, \d failed \([a-j, ]+\), 1 warning/]],
      ['a failing test: the tests only, and they fail', () => put('tests/core.test.mjs', "import test from 'node:test';\nimport assert from 'node:assert';\ntest('stand-in', () => assert.equal(1, 2));\n"), 1, [/no validation, export or gate code: the tests only \(tests\/core\.test\.mjs\)/, /gate: FAIL: 0 passed, 1 failed \(a\)/]],
    ];
    CASES.forEach(([name, change], i) => { git('checkout', '-q', '-b', 'c' + i, 'main'); change(); git('add', '-A'); git('commit', '-q', '-m', name); });
    git('checkout', '-q', 'main');
    // as the pre-commit hook asks (--staged): what is staged is judged. Here the export alone was changed (ISSUES T44).
    { const X = JSON.parse(read(join(d, EXP), 'utf8')); X.entries.text[0] = 'figg'; put(EXP, JSON.stringify(X)); git('add', '-A'); } lap('four commits and a staged change');
    const [staged, ...got] = await Promise.all([gate('--staged'), ...CASES.map((c, i) => gate('--base', 'main', '--head', 'c' + i))]); lap('five gates at once');
    git('reset', '-q', '--hard');
    // a base that is no commit, or an option the gate does not know, stops it with exit 2 before anything runs
    { const g = await gate('--base', 'no-such-ref-zzq'); assert.equal(g.status, 2, g.out); assert.match(g.out, /gate: no commit no-such-ref-zzq/); }
    { const g = await gate('--what'); assert.equal(g.status, 2, g.out); assert.match(g.out, /Usage: node tools\/gate\.mjs/); }
    CASES.forEach(([name, , status, res], i) => { assert.equal(got[i].status, status, name + ':\n' + got[i].out); for (const re of res) assert.match(got[i].out, re, name); });
    assert.equal(staged.status, 1, staged.out); assert.match(staged.out, /gate: index vs HEAD \(base [0-9a-f]{7}\): 1 changed files, 1 relevant/); assert.match(staged.out, /gate: FAIL: 7 passed, 2 failed \(e, f\)/); assert.match(staged.out, /the library is unchanged but data\/export\/wordlist-game-family\.json changed/);
    // as npm run gate asks: the working tree, with a file git does not know yet
    put('js/new-note.js', '// not imported by anything\n'); appendFileSync(join(d, 'js/validate.js'), '\n// a comment\n');
    { const g = await gate(); assert.equal(g.status, 0, g.out); assert.match(g.out, /gate: working tree vs HEAD \(base [0-9a-f]{7}\): 2 changed files, 1 relevant \(js\/validate\.js\)/); assert.match(g.out, PASS); lap('working tree'); }
  } finally { rmSync(d, { recursive: true, force: true, maxRetries: 5 }); t.diagnostic(times.join(', ')); }
});

// The kinds the code can give, read from the source by the calls that give them: add('warn', 'kind', ..) and add(o.sev, 'kind', ..) in the Checks,
// add('kind', ..) in the case lint, err('kind', ..), warn('kind', ..) and info('kind', ..) in the export contract.
const kindsInCode = () => {
  const out = new Map(), SEV = new Set(['error', 'warn', 'info']);
  for (const f of ['js/validate.js', 'js/caselint.js', 'tools/export-contract.mjs'])
    for (const m of readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/(?<![.\w])(?:add|err|warn|info)\(\s*(?:(?:'(?:error|warn|info)'|[\w.]+)\s*,\s*)?'([A-Za-z][\w-]*)'\s*,/g)) if (!SEV.has(m[1]) && !out.has(m[1])) out.set(m[1], f);
  return out;
};

// KEEP THIS TEST LAST. It reads what every test above got from the checks.
test('T56: every kind of issue the code can give is produced by a test above', t => {
  if ([...process.execArgv, ...process.argv].some(a => /^--test-(name-pattern|only|skip-pattern)/.test(a))) return t.skip('only some tests ran');
  const code = kindsInCode();
  assert.ok(code.size > 90, 'the kinds were read from the source: ' + code.size);
  const never = [...code].filter(([k]) => !SEEN.has(k)).map(([k, f]) => `${k} (${f})`).sort();
  assert.deepEqual(never, [], 'no test makes these fire; a check that cannot fire in a test may be dead, or may die unnoticed');
  // and nothing was produced that the reading of the source does not know: the pattern above still fits the code
  assert.deepEqual([...new Set(SAME_KEY)].slice(0, 20), [], 'two errors or warnings of one library share one identity');
  // (the Checks pass the case lint's kinds on with case- in front)
  assert.deepEqual([...SEEN].filter(k => !code.has(k) && !(k.startsWith('case-') && code.get(k.slice(5)) === 'js/caselint.js')).sort(), []);
});
