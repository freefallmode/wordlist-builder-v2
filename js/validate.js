// Checks over the whole project. Returns issues { sev: 'error' | 'warn' | 'info', kind, msg, themeId?, entryId?, sub? }.
// sub: what the issue is about when the theme or entry alone does not say (the missing item of a complete set, the member of a group, words or
// letters of `long`, the other root of region-root-equiv). The gate's identity of an issue includes it (tools/checks-core.mjs issueKey; ISSUES T48).
// Errors break the model (a duplicate, a broken alias); warnings are probably mistakes; info is work still to do.
import { cleanText, oddChars, shownAlias, rootAliases, eff, linkIds, themeStats, sameText, themeLocked, shownFor, ukText, ruleTheme, parseRule, displayKey, isAncestor, plainText, themeDifficulty, themeProfile, difficultyBand, ALIAS_KINDS, POS, TYPES, MODES, levelProblems, hasMustLevels, hasFirstLevel } from './model.js';
import { zipf, freqLoaded, fold } from './freq.js';
import { caseLint, initialism } from './caselint.js';
import { familyPairs, clashGroups, CLASH_SOFT, CLASH_MAX } from './family.js';
import { FAMILY_OK } from './family-allow.js';
import { SENSE_OK } from './sense-allow.js';
import { THEME_TWIN_OK } from './theme-twin-allow.js';
import { offensiveMatch, offensiveWord } from './offensive.js';
import { OFFENSIVE_OK } from './offensive-allow.js';
import { memo, ASCII } from './memo.js';
import { THEME_KINDS } from './export.js';   // the theme kind as the export writes it (fullShows); a cycle, read only at call time

// A word of the theme's name inside an entry's text ("soup" in "tomato soup" under "soups") gives the theme away. Themes marked nameOk (wordplay, where the shared word is the point) are skipped.
export const NAME_STOP = new Set(('a an and or the of in on at to for from with by as is are that this these those your my our their its words word names name types type kinds kind famous common things thing parts part ' +
  'varieties variety styles style ways way terms term items item sorts sort different all some other about into over under more most not no blank').split(/\s+/));
const nameStem = w => w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|sses|xes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
const nameToks = s => { const l = s.toLowerCase(); return (ASCII.test(l) ? l : l.normalize('NFKD').replace(/[̀-ͯ]/g, '')).match(/[a-z]+/g) || []; };   // a fresh list each time: callers may change it
// Plurals the stem gets wrong get their singular as a second key (ISSUES B42): cookies -> cooky, but also cookie; gases -> gase, but also gas (viruses: viru, the stem of virus);
// scarves -> scarve, but also scarf (knives: knife); potatoes -> potatoe, but also potato; quizzes: quiz. A name word and a shown word are the same word when any of their keys
// are equal. nameStem itself stays as it is: the gloss and sense checks use it too.
const nameAlts = w => w.length <= 4 ? [] : /ies$/.test(w) ? [w.slice(0, -1)] : /zzes$/.test(w) ? [w.slice(0, -2), w.slice(0, -3)] : /[sz]es$/.test(w) ? [nameStem(w.slice(0, -2))]
  : /ves$/.test(w) ? [w.slice(0, -3) + 'f', w.slice(0, -3) + 'fe'] : /oes$/.test(w) ? [w.slice(0, -2)] : [];
const nameKeys = w => [nameStem(w), ...nameAlts(w)];   // the stem first
// The words of a text with the keys of each, remembered by text (ISSUES E10): a shared result, read only.
const textKeys = memo(text => { const raw = nameToks(text); return { raw, ts: raw.map(nameKeys) }; });
const nameWordsRaw = t => [...new Set(nameToks(t.name).filter(w => w.length > 2 && !NAME_STOP.has(w)))];
export const themeNameWords = t => [...new Set(nameWordsRaw(t).map(nameStem))];
// Per name word: the word and its keys. A function of the name alone, remembered by name (ISSUES E10: isNameWord worked it out again for every row of the theme); read only.
const nameKeysOf = memo(name => nameWordsRaw({ name }).map(w => ({ w, k: nameKeys(w) })), 20000);
const themeNameKeys = t => nameKeysOf(t.name);
// A single word that IS the thing the theme collects does not give it away: `pants` in pants and shorts, `bug` in garden bugs. The collected things are the last word of the name or of each part of "A and B" / "A, B" (not `police` in police words or `water` in water park). Longer text (cotton candy, tomato soup) still counts as a leak.
// A part that names "things" collects things, not its last word: `underground` in things underground, `glow` in things that glow is a leak (ISSUES I37).
const collectedOf = memo(name => new Set(name.toLowerCase().split(/\s+and\s+|\s*[,&/]\s*/).filter(p => !/\bthings?\b/.test(p)).map(p => nameToks(p).pop()).filter(w => w && w.length > 2 && !NAME_STOP.has(w)).flatMap(nameKeys)), 20000);   // remembered by name, read only
const collected = t => collectedOf(t.name);
// The same word in another verb form: `climbing` (climbing frame) for `climb` in things you climb, `baking` for bake, `running` for run (ISSUES I37).
const FORM_ENDS = ['ing', 'ed', 'er', 'ers'];
// Every form is longer than its base and starts with the same letter: most pairs are settled by that alone.
const formOf = (x, b) => b.length > 2 && x.length > b.length && x.charCodeAt(0) === b.charCodeAt(0) && FORM_ENDS.some(s => x === b + s || x === b + b.at(-1) + s || (b.endsWith('e') && x === b.slice(0, -1) + s));
const sameWord = (a, b) => a === b || formOf(a, b) || formOf(b, a);
// True when the text shown in the theme is just a word of the theme name (or its singular/plural): `snake` in "snakes", `red` in "shades of red". The leak check lets some of these through (the thing the theme collects); the export flags them so the game can leave them out.
export const isNameWord = (t, text) => { const x = textKeys(text); if (x.raw.length !== 1) return false; const ks = x.ts[0]; return themeNameKeys(t).some(n => n.k.some(k => ks.includes(k))); };
// words: the theme's name words with their keys (themeNameKeys), passed in by a caller that asks about many texts of one theme.
// Returns the word found: the stem of the name word, or for a plural matched by an extra key the singular of the two (cookie, scarf, potato).
// The verb forms (formOf) are tried on the stems only; the extra plural keys match by equality.
export function nameLeak(t, e, words = themeNameKeys(t)) {
  if (t.nameOk || !words.length || (e.nameOkIn || []).includes(t.id)) return null;
  const { raw, ts } = textKeys(e.text);
  if (ts.length === 1) { const c = collected(t); if (ts[0].some(k => c.has(k))) return null; }
  for (const n of words) for (let i = 0; i < ts.length; i++) {
    if (sameWord(ts[i][0], n.k[0])) return n.k[0];
    if (ts[i].some(k => n.k.includes(k))) return raw[i].length < n.w.length ? raw[i] : n.w;
  }
  return null;
}

// ----- what the game shows for a link (the game, _WS_, 2026-11-30) -----
// 0. Exact themes (locked: wordplay, compound, language): the link's shown text, else the entry; both dialects; never an alias.
// 1. Otherwise, a link with a shown text (show, or the use form the export writes as one): that text to both dialects; UK players get shownUK
//    (the root's UK spelling swapped in, ukText) where the export writes one; the root's UK/US aliases are not used on that link.
// 2. Otherwise (no shown text, or a case-only show, which is the root text in the link's case): UK players see the root's first UK alias
//    (spelling or regional tagged UK) else the root text; US players see the root's first US SPELLING alias else the root text (a US
//    regional alias is never shown: the root is the US default). The root's first strict synonym can be shown to both, as a reuse option.
// 3. Abbreviations, forms (as aliases), translations, untagged aliases and other synonyms are never shown.
// 4. Levels 1-50 (and later in mixed themes) a short-shown link may show the FULL entry text (rule 2 applies to it): only when the entry
//    text is longer than the shown text and starts or ends with it (ignoring case), and the theme is a kinds theme (kindsTheme) or the
//    dropped part has a theme-name token (dropsThemeWord): the game's exact tests (_WS_, 2026-11-30, ISSUES I41). Split and passenger
//    words are per-level choices that only ever stop a full text, so every link that passes is taken as one that can show it.
//    These rows carry full: true; theme-name does not read them (the accepted I40 pattern), nameOk-unneeded does.
// Each row: { text, who: 'UK' | 'US' | 'all', via, src (the entry whose text it is, whose nameOkIn applies), full }.
export { rootAliases };   // shownAlias and rootAliases live in js/model.js (the capitals lint reads them too)
// The game's tests for rule 4 (Word Safari: DynLibrary.Tokens, DynLevelFile.KindsTheme, DropsThemeWord).
// textTokens: runs of letters and digits, lowercased; tokens shorter than 3 characters are ignored.
export const textTokens = s => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => w.length >= 3);
// The theme's kind as the export writes it (js/export.js: THEME_KINDS index of tkind, unknown or none -> category).
const exportedKind = t => THEME_KINDS[Math.max(0, THEME_KINDS.indexOf(t.tkind || 'category'))];
const KIND_TOKENS = new Set(['type', 'types', 'kind', 'kinds', 'sort', 'sorts']);
// kindsTheme: a compound theme, or a name with the token type(s), kind(s) or sort(s) (split on space, -, /, comma and &).
export const kindsTheme = t => exportedKind(t) === 'compound' || t.name.toLowerCase().split(/[ \-/,&]/).some(w => KIND_TOKENS.has(w));
// One token is the other, or the other +s, +es, or y -> ies.
const tokenMatch = (a, b) => a === b || a + 's' === b || a + 'es' === b || (a.endsWith('y') && a.slice(0, -1) + 'ies' === b);
// dropsThemeWord: a token of the dropped part matches a token of the theme name (either direction).
export const dropsThemeWord = (t, dropped) => { const ns = textTokens(t.name); return textTokens(dropped).some(d => ns.some(n => tokenMatch(d, n) || tokenMatch(n, d))); };
// fullShows: the full entry text can show for a link shown short (rule 4).
export function fullShows(t, full, short) {
  if (!short || full.length <= short.length) return false;
  const f = full.toLowerCase(), s = short.toLowerCase();
  const dropped = f.startsWith(s) ? f.slice(s.length) : f.endsWith(s) ? f.slice(0, -s.length) : null;
  return dropped !== null && (kindsTheme(t) || dropsThemeWord(t, dropped));
}
export function linkDisplay(P, e, t) {
  const out = [], put = (text, who, via, src = e, full = false) => out.push({ text, who, via, src, full });
  const sh = shownFor(P, e, t.id);
  if (themeLocked(P, t)) { put(sh ? sh.text : e.text, 'all', sh ? 'shown text' : 'text'); return out; }
  const A = rootAliases(P, e), caseOnly = !!sh && !!e.show?.[t.id] && sh.text.toLowerCase() === e.text.toLowerCase();
  const plain = full => {
    const base = caseOnly ? sh.text : e.text;
    put(A.uk ? A.uk.text : base, 'UK', A.uk ? `UK ${A.uk.aliasKind} alias` : 'text', A.uk || e, full);
    put(A.us ? A.us.text : base, 'US', A.us ? 'US spelling alias' : 'text', A.us || e, full);
    if (A.syn && !full) put(A.syn.text, 'all', 'synonym alias', A.syn);
  };
  if (!sh || caseOnly) { plain(false); return out; }
  const ut = !e.aliasOf && A.ukSpell ? ukText(e, A.ukSpell, sh.text) : null;
  if (ut) { put(sh.text, 'US', 'shown text'); put(ut, 'UK', 'shownUK'); } else put(sh.text, 'all', 'shown text');
  if (fullShows(t, e.text, sh.text)) plain(true);
  return out;
}
const sees = who => who === 'all' ? 'every player sees' : `${who} players see`;
// A name word anywhere in the letters (strawberry in ___berry): a closed compound keeps its nameOkIn on purpose (LIBRARY-RULES).
const insideName = (t, text) => { const l = nameToks(text).join(''); return themeNameWords(t).some(w => w.length > 2 && l.includes(w)); };

const words = s => s.trim().split(/\s+/).length;
const letters = s => ASCII.test(s) ? s.replace(/[^a-zA-Z0-9]/g, '').length : s.replace(/[^\p{L}\p{N}]/gu, '').length;
// Runs of letters and digits of a text already in lower case. In plain ASCII those are a-z and 0-9: the Unicode classes cost several times as much (ISSUES E10).
const runs = l => (ASCII.test(l) ? l.match(/[a-z0-9]+/g) : l.match(/[\p{L}\p{N}]+/gu)) || [];
const label = e => e.text + (e.gloss ? ` (${e.gloss})` : '');
const isRating = v => Number.isInteger(v) && v >= 1 && v <= 5;   // pop, ident, fam, typ: 1 to 5
const ONE_FORM = 'the same text written another way would count as a different text (duplicate, needs-gloss and same-display would miss it). Retype it.';   // text-chars
// Does the text end with this head word as a whole word ("fried rice" and "rice" for "rice"; not "licorice": ISSUES B46)? Both lower-cased.
export const endsWithWord = (text, hw) => text.endsWith(hw) && (text.length === hw.length || !/[\p{L}\p{N}]/u.test(text[text.length - hw.length - 1]));

// A theme named for words in another language (numbers in german, swahili words, days of the week in french) should carry the foreign flag.
// Loanword themes (french phrases in english, words from french) are English and are left alone.
const LANGS = 'french|german|spanish|italian|japanese|chinese|mandarin|cantonese|latin|korean|russian|arabic|portuguese|dutch|swedish|norwegian|danish|finnish|polish|turkish|greek|hindi|urdu|bengali|hebrew|yiddish|welsh|irish|gaelic|swahili|zulu|maori|hawaiian|thai|vietnamese|tagalog|persian|farsi|sanskrit|esperanto';
const FOREIGN_OK = /\b(in english|words from|from other languages|speaking|languages?|letters?|cities|food|painters|writers|kings|gods|myth|cars?)\b/i;
export const foreignListName = name => !FOREIGN_OK.test(name) && new RegExp(String.raw`\bin (${LANGS})\b|\b(${LANGS}) (everyday |basic )?(words|phrases|numbers|colou?rs|greetings|vocabulary)\b`, 'i').test(name);

// What the outline format cannot carry in a theme name (B21, js/outline.js): "[" starts the tags, " -- " starts the note, a final ":" marks a group. Returns what is wrong, or ''.
export const themeNameChars = name => name.includes('[') ? '"["' : name.includes(' -- ') ? '" -- "' : name.trimEnd().endsWith(':') ? 'a final ":"' : '';
export const THEME_NAME_SOFT = 24, THEME_NAME_MAX = 30;   // theme name length (DESIGN-entries.md): soft = two lines in the game's narrowest column, hard = the check warns above it
// Distinct concepts of a theme that are not offensive: an alias family counts when one of its enabled members is not offensive.
function cleanRoots(P, tid) {
  const s = new Set();
  for (const e of P.ix.byTheme.get(tid) || []) if (e.enabled && !e.offensive) s.add(e.aliasOf || e.id);
  return s.size;
}

// Offensive words (DESIGN-entries.md 3.8; list js/offensive-words.js, allow list js/offensive-allow.js).
// offensive-word (warn): an entry whose text contains a list word, not flagged and not allowed: flag it, delete it (a crude, vulgar or slur meaning), or allow it (a harmless phrase, Simon's approval).
// offensive-theme (warn): a theme name with a list word, and the theme not offensive.
// offensive-unlisted (info): a flagged entry with no list word: right when it is a judgement (a phrase); else add the word to the list.
function offensiveChecks(P, add) {
  for (const e of P.entries) {
    const w = offensiveMatch(e);
    if (w && !e.offensive && !OFFENSIVE_OK.has(e.id)) add('warn', 'offensive-word', `"${e.text}${e.gloss ? ' (' + e.gloss + ')' : ''}" contains the offensive word "${w}" but is not flagged offensive: flag it, delete it if this meaning is crude, vulgar or a slur, or (a harmless phrase, with Simon's approval) add it to js/offensive-allow.js.`, { entryId: e.id });
    else if (!w && e.offensive) add('info', 'offensive-unlisted', `"${e.text}" is flagged offensive but contains no word of the offensive list (js/offensive-words.js): add the word there if it is offensive wherever it appears.`, { entryId: e.id });
  }
  for (const t of P.themes) {
    const w = offensiveWord(t.name);
    if (w && !eff(P, t.id).offensive) add('warn', 'offensive-theme', `The theme name "${t.name}" contains the offensive word "${w}": flag the theme offensive (its words leave the default export with it) or rename it.`, { themeId: t.id });
  }
}

// Level fields (model.js; Simon, 2026-11-27): firstLevel, the first level a theme may appear at per game mode, and mustLevels, the levels the game must show it in.
// level-bad (error): not 3 values of whole numbers 1 or more (null = anywhere), or a must list unsorted or with duplicates; on an entry, a firstLevel on an alias (it follows its root).
// level-below-first (error): a must level below that mode's firstLevel (a theme that had the sensitive flag has firstLevel 31, so this also keeps it out of early levels).
// level-unplayable (error): must levels on a theme the game cannot use: a group, adult, offensive, disabled, no popularity, or fewer usable words than the minimum (as the thin check counts).
// level-past-end (error): a must level past LAST_LEVEL, the last level the game builds (g29: a must level past 2000 is a library error there).
// level-crowded (warn): more themes must appear in one mode and level than settings.themesPerLevel; skipped when that setting is not set.
// The last level the game builds in each mode (generator g29, 2026-11-27).
const LAST_LEVEL = 2000;
function levelChecks(P, add, minWords) {
  const need = new Map();   // "mode|level" -> theme names
  for (const t of P.themes) {
    if (t.firstLevel == null && t.mustLevels == null) continue;
    const bad = levelProblems(t);
    if (bad.length) { add('error', 'level-bad', `"${t.name}" has bad level fields: ${bad.join('; ')}.`, { themeId: t.id }); continue; }
    if (!hasMustLevels(t)) continue;
    t.mustLevels.forEach((l, i) => {
      const fl = t.firstLevel?.[i], low = fl == null ? [] : l.filter(v => v < fl);
      const far = l.filter(v => v > LAST_LEVEL);
      if (far.length) add('error', 'level-past-end', `"${t.name}" must appear in ${MODES[i]} level${far.length === 1 ? '' : 's'} ${far.join(', ')}, past level ${LAST_LEVEL}, the last level the game builds.`, { themeId: t.id });
      if (low.length) add('error', 'level-below-first', `"${t.name}" must appear in ${MODES[i]} level${low.length === 1 ? '' : 's'} ${low.join(', ')}, below its first ${MODES[i]} level ${fl}.`, { themeId: t.id });
      for (const v of l) { const k = i + '|' + v; if (!need.has(k)) need.set(k, []); need.get(k).push(t.name); }
    });
    const ef = eff(P, t.id), why = [];
    if (t.group) why.push('it is a group');
    if (ef.adult) why.push('it is adult');
    if (ef.offensive) why.push('it is offensive');
    if (!ef.enabled) why.push('it is disabled');
    if (!t.group) {
      if (!isRating(t.pop)) why.push('it has no popularity');
      const n = ef.offensive ? themeStats(P, t.id).roots : cleanRoots(P, t.id);
      if (n < minWords) why.push(`it has ${n} usable word${n === 1 ? '' : 's'} (at least ${minWords} needed)`);
    }
    if (why.length) add('error', 'level-unplayable', `"${t.name}" has must levels, but the game cannot play it: ${why.join(', ')}.`, { themeId: t.id });
  }
  for (const e of P.entries) {   // words: firstLevel only, on roots
    if (e.firstLevel == null) continue;
    const bad = levelProblems({ firstLevel: e.firstLevel });
    if (e.aliasOf && hasFirstLevel(e)) bad.push('an alias has no firstLevel of its own (it follows its root)');
    if (bad.length) add('error', 'level-bad', `"${e.text}${e.gloss ? ' (' + e.gloss + ')' : ''}" has a bad firstLevel: ${bad.join('; ')}.`, { entryId: e.id });
  }
  // Starter (age 5; Simon, 2026-12-17: "use the starter flag"): the easiest mode's first levels use only starter themes and their starter words, so a starter
  // word is a root rated familiarity 1, and a starter theme is rated identifiability 1 with at least 4 starter words at typicality 1 (the game's minimum).
  { const n = new Map(), nm = e => `"${e.text}${e.gloss ? ' (' + e.gloss + ')' : ''}"`;
    for (const e of P.entries) {
      if (!e.starter) continue;
      if (e.aliasOf) { add('warn', 'starter', `${nm(e)} is an alias marked starter; mark its root (an alias follows its root).`, { entryId: e.id }); continue; }
      if (e.fam !== 1) add('warn', 'starter', `${nm(e)} is marked starter but has familiarity ${e.fam}; a starter word is rated 1.`, { entryId: e.id });
      else if (!e.adult && !e.offensive) for (const [tid, typ] of Object.entries(e.typ || {})) if (typ === 1) { if (!n.has(tid)) n.set(tid, new Set()); n.get(tid).add(e.id); }
    }
    for (const t of P.themes) {
      if (!t.starter) continue;
      if (t.group || t.ident !== 1) add('warn', 'starter', `"${t.name}" is marked starter but ${t.group ? 'is a group' : `has identifiability ${t.ident}`}; a starter theme is rated 1.`, { themeId: t.id });
      else if (t.tkind === 'property') add('warn', 'starter', `"${t.name}" is marked starter but is a property theme; its words could belong to many themes, so it is not a first-words theme (Simon, 2026-12-17).`, { themeId: t.id });
      else { // a synonym group of the theme counts once: the game never shows two of its words together (Simon, 2026-12-17: firefighter and fireman)
        const ids = n.get(t.id) || new Set(), seen = new Set(); let k = 0;
        for (const id of ids) { if (seen.has(id)) continue; k++; for (const g of t.groups || []) if (g.includes(id)) for (const x of g) seen.add(x); }
        if (k < 4) add('warn', 'starter', `"${t.name}" is marked starter but has ${k} different starter words at typicality 1 (a synonym group counts once); the easiest mode needs 4.`, { themeId: t.id });
      }
    }
  }
  const per = P.settings?.themesPerLevel;
  if (typeof per === 'number' && per > 0) for (const [k, names] of need) if (names.length > per) {
    const [i, v] = k.split('|');
    add('warn', 'level-crowded', `${names.length} themes must appear in ${MODES[+i]} level ${v}, more than the ${per} themes a level holds (settings.themesPerLevel): ${names.join(', ')}.`);
  }
}

// kind-people: a theme whose words are at least this share of type person is a people theme.
const PEOPLE_SHARE = 0.7;
// wordplay-thin: a wordplay or compound theme with fewer linked words than this almost never plays.
const WORDPLAY_MIN = 8;

export function validate(P) {
  const out = [];
  const add = (sev, kind, msg, extra = {}) => out.push({ sev, kind, msg, ...extra });
  const S = P.settings, minWords = S.minWords || 4;
  const ix = P.ix;

  // ----- the theme tree: ids unique, parents existing, no cycle (a cycle would break the tree walks, so the other checks wait for the fix) -----
  { const ids = new Set(); let cycle = false;
    for (const t of P.themes) {
      if (ids.has(t.id)) add('error', 'theme-dup-id', `Two themes have the id ${t.id}.`, { themeId: t.id }); ids.add(t.id);
      if (t.parent && !ix.theme.get(t.parent)) add('error', 'theme-parent', `"${t.name}" has the parent ${t.parent}, which does not exist (the app's tree does not show it; the export writes it at the top level).`, { themeId: t.id });
      for (let p = t.parent, n = 0; p; p = ix.theme.get(p)?.parent, n++) if (p === t.id || n > P.themes.length) { add('error', 'theme-parent', `"${t.name}" has a parent chain that loops (a theme inside itself).`, { themeId: t.id }); cycle = true; break; }
    }
    if (cycle) return out; }

  // ----- entry ids: unique. The indexes and the export hold one entry per id, so the other one would drop out without a word (ISSUES B41) -----
  { const seen = new Map();
    for (const e of P.entries) { const o = seen.get(e.id); if (o) add('error', 'entry-dup-id', `"${o.text}" and "${e.text}" have the same id ${e.id}: only one of them reaches the export.`, { entryId: e.id }); else seen.set(e.id, e); } }

  // ----- themes -----
  let unrated = 0;
  const aliasTexts = new Map();   // root id -> texts of its aliases (for the complete-set check)
  for (const e of P.entries) if (e.aliasOf) { if (!aliasTexts.has(e.aliasOf)) aliasTexts.set(e.aliasOf, []); aliasTexts.get(e.aliasOf).push(e.text); }
  const underNames = t => { for (let p = t.parent; p; p = ix.theme.get(p)?.parent) if (p === 'names') return true; return false; };   // the names folder (kind name)
  for (const t of P.themes) {
    { const rt = ruleTheme(t); if (rt && !ix.theme.get(rt)) add('error', 'rule-theme', `"${t.name}" has the rule ${t.rule}, but there is no theme with the id ${rt}.`, { themeId: t.id }); }
    if (t.tkind === 'wordplay' || t.tkind === 'compound') { const pr = parseRule(t.rule); if (pr.state !== 'ok') add('error', 'rule-unknown', `"${t.name}" is a ${t.tkind} theme with ${t.rule ? `the rule "${t.rule}", which ${pr.state === 'bad' ? 'has a bad argument' : "is not in the game's grammar"}` : 'no rule'} (GAME-CONTRACT.md: palindrome, double-letters, homophone, onomatopoeia, anagram, no-vowels, roman, reversible, curated, rhyme:X, contains:X, compound-start:X, compound-end:X, starts:X, ends:X, hidden:@id): the game never plays it.`, { themeId: t.id }); }
    if (t.tkind && !THEME_KINDS.includes(t.tkind)) add('error', 'kind-unknown', `"${t.name}" has the kind "${t.tkind}", which is not one of: ${THEME_KINDS.join(', ')} (the export writes category).`, { themeId: t.id });
    if (!t.name.trim()) add('error', 'theme-no-name', `The theme ${t.id} has no name.`, { themeId: t.id });
    for (const o of oddChars(t.name)) add(o.sev, 'text-chars', `The theme name "${t.name}" has ${o.what}: ${ONE_FORM}`, { themeId: t.id });
    { const bad = themeNameChars(t.name); if (bad) add('error', 'theme-name-chars', `The theme name "${t.name}" has ${bad}: it would not survive an outline export and import.`, { themeId: t.id }); }
    { const len = [...t.name].length; if (len > THEME_NAME_MAX) add('warn', 'theme-name-long', `The theme name "${t.name}" has ${len} characters; keep it to ${THEME_NAME_MAX} at most (aim for ${THEME_NAME_SOFT}).`, { themeId: t.id }); }
    const ef = eff(P, t.id);
    if (!ef.enabled) continue;
    const direct = (ix.byTheme.get(t.id) || []);
    if (t.group) {
      if (direct.length) add('warn', 'group-words', `"${t.name}" is a group (a folder) but has ${direct.length} words linked to it.`, { themeId: t.id });
      continue;
    }
    const st = themeStats(P, t.id);
    { const miss = [!isRating(t.pop) && 'popularity', !isRating(t.ident) && 'identifiability'].filter(Boolean);   // ratings: always all four (pop, ident, fam, typ), set in the batch that creates the theme, word or link
      if (miss.length && st.entries) add('error', 'theme-unrated', `"${t.name}" has words but no theme ${miss.join(' and no ')} (1-5).`, { themeId: t.id }); else if (!t.pop) unrated++; }
    if (!ef.foreign && foreignListName(t.name)) add('warn', 'foreign-flag', `"${t.name}" looks like a list of words in another language but is not flagged Foreign language; tick it if its words are mostly not English.`, { themeId: t.id });
    // kind-people, kind-name (Simon, 2026-11-28; GAME-CONTRACT kind row): the game holds both kinds to level 41, so the kind must not be left to a guess.
    // First names are typed person too: the names folder is checked by kind-name, not by the person share.
    if (t.tkind !== 'wordplay' && t.tkind !== 'compound') {
      const roots = direct.filter(e => !e.aliasOf), per = roots.length ? roots.filter(e => e.type === 'person').length / roots.length : 0, pc = Math.round(per * 100);
      if (underNames(t)) { if (t.tkind !== 'name') add('warn', 'kind-name', `"${t.name}" is in the names folder but its kind is ${t.tkind || 'category'}: set the kind to name (given names or surnames as words).`, { themeId: t.id }); }
      else if (t.tkind !== 'people' && roots.length >= minWords && per >= PEOPLE_SHARE) add('warn', 'kind-people', `"${t.name}": ${pc}% of its words are type person but its kind is ${t.tkind || 'category'}: set the kind to people (real people by name).`, { themeId: t.id });
      else if (t.tkind === 'people' && per < PEOPLE_SHARE) add('warn', 'kind-people', `"${t.name}" has the kind people but only ${pc}% of its words are type person: retype the words that are people, or change the kind.`, { themeId: t.id });
    }
    // wordplay-thin (info): a wordplay or compound theme with fewer than WORDPLAY_MIN linked words almost never plays (the game, 2026-11-28: 30 such themes never came up in 30,000 levels)
    if ((t.tkind === 'wordplay' || t.tkind === 'compound') && st.roots && st.roots < WORDPLAY_MIN) add('info', 'wordplay-thin', `"${t.name}" is a ${t.tkind} theme with ${st.roots} words; with fewer than ${WORDPLAY_MIN} the game almost never has 4 it can use. Add words, or merge it into a broader theme.`, { themeId: t.id });
    // head-word-mix (warn; I40, the game, 2026-11-28): in a theme where members are "<modifier> <head word>" shown short ("tomato soup" shown
    // "tomato"), a member stored without the head word ("French onion") shows next to them in full after level 50 ("tomato soup" beside
    // "French onion"). Reported when "<member> <head word>" is itself an entry: store the member as that full term shown short, or merge.
    if (!t.tkind || t.tkind === 'category' || t.tkind === 'place' || t.tkind === 'property') {
      const roots = direct.filter(e => !e.aliasOf && e.typ[t.id] !== undefined), heads = new Set();
      for (const e of roots) { const s = e.show?.[t.id]; if (!s) continue; const tl = e.text.toLowerCase(), sl = s.toLowerCase(); if (tl.startsWith(sl + ' ')) heads.add(tl.slice(sl.length + 1)); }
      if (heads.size) for (const e of roots) {
        if ((e.show?.[t.id] && e.show[t.id] !== e.text) || e.use?.[t.id]) continue;   // a show equal to the text is no short show (show-noop)
        const tl = e.text.toLowerCase();
        for (const hw of heads) { if (endsWithWord(tl, hw)) continue; const full = (ix.byText.get(tl + ' ' + hw) || []).find(x => x.id !== e.id);
          if (full) { add('warn', 'head-word-mix', `"${e.text}" in "${t.name}" is stored without the head word "${hw}", which other members keep (shown short); "${full.text}" is an entry: store the member as "${full.text}" shown "${e.text}" (merge the two if they are one thing), or leave it if it is a different thing.`, { themeId: t.id, entryId: e.id }); break; } }
      }
    }
    if (st.roots === 0) add('info', 'empty', `"${t.name}" has no words yet.`, { themeId: t.id });
    else { const n = ef.offensive ? st.roots : cleanRoots(P, t.id);   // offensive words do not count toward a theme's minimum (the export leaves them out by default; DESIGN-entries.md 3.8), unless the theme is offensive itself
      if (n < minWords) add('warn', 'thin', `"${t.name}" has ${n} distinct word${n === 1 ? '' : 's'}${n < st.roots ? ` that are not offensive (${st.roots} in all)` : ''}; a theme needs at least ${minWords}.`, { themeId: t.id }); }
    // What each linked word shows in this theme (linkDisplay: the game's rules). theme-name reads every text a player can see except the full
    // text a short-shown link shows in levels 1-50 (accepted, I40); an alias the game never shows is not read. nameOkIn of the entry whose text it is.
    const shows = [];   // [entry, rows]
    for (const e of direct) if (e.enabled && e.typ[t.id] !== undefined) shows.push([e, linkDisplay(P, e, t)]);
    if (!t.nameOk) { const ws = themeNameKeys(t);
      for (const [e, rows] of shows) { const done = new Set();
        for (const d of rows) { if (d.full || done.has(d.src.id)) continue; const w = nameLeak(t, { text: d.text, nameOkIn: d.src.nameOkIn }, ws); if (!w) continue; done.add(d.src.id);
          add('warn', 'theme-name', d.src === e && d.text === e.text ? `"${e.text}" contains "${w}" from its theme name "${t.name}", which gives the theme away.`
            : `"${e.text}": ${sees(d.who)} "${d.text}" (${d.via}) in "${t.name}", which contains "${w}" from the theme name and gives the theme away.`, { themeId: t.id, entryId: d.src.id }); } } }
    // alias-name-word (warn): an alias the game shows here is a name word of the theme (fever's UK "temperature" in temperature words); nameOkIn does
    // not help: the export's nameWordLinks only knows the root's text. Fix: unlink the root, or make the alias one the game does not show.
    // name-word-link (info): a root link whose shown text is a name word of the theme (the export's nameWordLinks): the game never picks it.
    for (const [e, rows] of shows) {
      const sh = shownFor(P, e, t.id);
      if (!e.aliasOf && isNameWord(t, sh ? sh.text : e.text)) add('info', 'name-word-link', `"${e.text}" shows "${sh ? sh.text : e.text}", a word of the theme name "${t.name}": the export lists the link in nameWordLinks and the game never picks it. Unlink it, or leave it.`, { themeId: t.id, entryId: e.id });
      const seen = new Set();
      for (const d of rows) if (!d.full && d.src !== e && !seen.has(d.src.id) && isNameWord(t, d.text)) { seen.add(d.src.id);
        add('warn', 'alias-name-word', `${sees(d.who)} "${d.text}" (${d.via} of "${e.text}") in "${t.name}", a word of the theme name: unlink "${e.text}" from the theme, or make "${d.text}" an alias the game does not show.`, { themeId: t.id, entryId: d.src.id }); }
    }
    // Synonym groups: at most one member per level. group-small counts the different members (a group [a, a] passed on its length), and group-twice
    // reports a word listed twice in a group or in two groups of the theme (LIBRARY-RULES 5: one group per word per theme; ISSUES B45).
    { const groupOf = new Map(), name = id => { const e = ix.entry.get(id); return e ? `"${label(e)}"` : `entry ${id}`; };
      for (const [n, g] of (t.groups || []).entries()) {
        const ids = [...new Set(g)];
        if (ids.length < 2) add('warn', 'group-small', `A synonym group in "${t.name}" has fewer than two members${g.length > ids.length ? ` (it lists ${name(ids[0])} ${g.length} times)` : ''}.`, { themeId: t.id });
        else if (g.length > ids.length) { const id = g.find((x, i) => g.indexOf(x) !== i); add('warn', 'group-twice', `${name(id)} is listed twice in one synonym group of "${t.name}": keep it once.`, { themeId: t.id, entryId: id }); }
        for (const id of ids) {
          const e = ix.entry.get(id);
          if (!e) add('error', 'group-missing', `Synonym group member ${id} in "${t.name}" does not exist.`, { themeId: t.id, sub: String(id) });
          else if (e.aliasOf || e.typ[t.id] === undefined) add('warn', 'group-member', `Synonym group member ${id} in "${t.name}" is not a word of that theme.`, { themeId: t.id, sub: String(id) });
          if (groupOf.has(id)) add('warn', 'group-twice', `${name(id)} is in two synonym groups of "${t.name}": a word is in one group per theme (merge the groups, or take it out of one).`, { themeId: t.id, entryId: id });
          else groupOf.set(id, n);
        }
      } }
    const shownAs = new Map();   // two words that read the same in one theme cannot both be placed: compared as the export compares them (model.js displayKey: own links only, enabled, lower-cased, accents kept)
    for (const e of direct) { if (!e.enabled || e.typ[t.id] === undefined) continue; const x = displayKey(P, e, t.id); if (shownAs.has(x)) add('info', 'same-display', `"${e.text}" and "${shownAs.get(x)}" both show as "${x}" in "${t.name}"; the export keeps the more popular one.`, { themeId: t.id, entryId: e.id }); else shownAs.set(x, e.text); }
    // same-display per dialect: two words a UK (or US) player sees as one text through an alias, shownUK or a synonym (the texts above are
    // the export's own collisions). Not for two words in one synonym group (never both in a level), adult or offensive words (not in the game's file).
    { const grp = new Map(); (t.groups || []).forEach((g, i) => { for (const id of g) grp.set(id, i); });
      const BASE = new Set(['text', 'shown text']), hits = new Map();
      for (const dia of ['UK', 'US']) { const m = new Map();
        for (const [e, rows] of shows) { if (e.adult || e.offensive) continue;
          for (const d of rows) { if (d.full || (d.who !== 'all' && d.who !== dia)) continue; const k = d.text.trim().toLowerCase(); if (!m.has(k)) m.set(k, []); m.get(k).push({ e, d }); } }
        for (const [k, xs] of m) {
          const ids = [...new Set(xs.map(x => x.e.aliasOf || x.e.id))];   // one alias family is family-twice's business
          if (ids.length < 2 || xs.every(x => BASE.has(x.d.via)) || (grp.has(ids[0]) && ids.every(id => grp.get(id) === grp.get(ids[0])))) continue;
          const key = k + '|' + ids.join(','); if (hits.has(key)) { hits.get(key).dia.push(dia); continue; }
          hits.set(key, { k, xs, dia: [dia] });
        } }
      for (const { k, xs, dia } of hits.values()) { const seen = new Set(), list = xs.filter(x => !seen.has(x.e.id) && seen.add(x.e.id));
        add('info', 'same-display', `${dia.join(' and ')} players see "${k}" twice in "${t.name}": ${list.map(x => `"${x.e.text}" (${x.d.via})`).join(', ')}. Group them, unlink one, or retag the alias.`, { themeId: t.id, entryId: list[1].e.id }); } }
    const fam = new Map();   // an alias family (a root and its aliases) may have only one member linked in a theme
    for (const e of direct) { if (e.typ[t.id] === undefined) continue; const r = e.aliasOf || e.id; if (!fam.has(r)) fam.set(r, []); fam.get(r).push(e); }
    for (const [r, es] of fam) if (es.length > 1) add('warn', 'family-twice', `"${es.map(e => e.text).join('" and "')}" are the same word (one alias family) and both linked in "${t.name}"; keep one.`, { themeId: t.id, entryId: es[0].id });
    if (t.complete) completeCheck(P, t, direct, aliasTexts, add);
  }
  if (unrated) add('info', 'theme-unrated-empty', `${unrated} empty themes have no theme popularity yet.`);

  // ----- overlap: one word inside another in the same theme (cola / Coca-Cola, pasta / pasta sauce) -----
  const toks = s => runs(s.toLowerCase());   // Unicode letters: kākā is one word, not k + k
  const hasRun = (big, small) => { for (let i = 0; i + small.length <= big.length; i++) if (small.every((w, j) => big[i + j] === w)) return true; return false; };
  for (const t of P.themes) {
    if (t.group || !eff(P, t.id).enabled) continue;
    const list = (ix.byTheme.get(t.id) || []).filter(e => !e.aliasOf && e.enabled).map(e => ({ e, w: toks(e.show?.[t.id] || e.text) })).filter(x => x.w.length);
    const grouped = new Map(); for (const g of t.groups || []) for (const id of g) grouped.set(id, g);
    for (const a of list) for (const b of list) {
      if (a.w.length >= b.w.length || !hasRun(b.w, a.w) || grouped.get(a.e.id) === grouped.get(b.e.id) && grouped.has(a.e.id)) continue;
      add('info', 'overlap', `"${t.name}" lists both "${a.e.show?.[t.id] || a.e.text}" and "${b.e.show?.[t.id] || b.e.text}". Same thing, a subtype, or a brand of it? Merge, move the brand out, group, or make a sub-theme.`, { themeId: t.id, entryId: b.e.id });
    }
  }

  familyChecks(P, add);
  offensiveChecks(P, add);
  senseTwins(P, add);
  themeTwins(P, add);
  xwordsTwins(P, add);
  senseLinks(P, add);
  themeGaps(P, add);
  regionRootEquiv(P, add);

  // ----- entries -----
  const seen = new Map(), nameFold = new Map();   // nameFold: a theme's name folded, once per theme (is-theme-name)
  for (const t of P.themes) nameFold.set(t, fold(t.name));
  for (const e of P.entries) {
    const loc = { entryId: e.id };
    const text = e.text.trim();
    if (!text) { add('error', 'empty-text', `Entry ${e.id} has no text.`, loc); continue; }
    if (text !== e.text) add('warn', 'spaces', `"${e.text}" has spaces at the start or end.`, loc);
    // text-chars (ISSUES B47): the text, the meaning and the shown texts in the library's one written form, so the checks that compare texts see one text as one
    for (const o of oddChars(e.text)) add(o.sev, 'text-chars', `"${label(e)}" has ${o.what}: ${ONE_FORM}`, loc);
    for (const o of oddChars(e.gloss)) add(o.sev, 'text-chars', `The meaning of "${label(e)}" has ${o.what}: ${ONE_FORM}`, loc);
    for (const [tid, s] of Object.entries(e.show || {})) for (const o of oddChars(s)) add(o.sev, 'text-chars', `"${label(e)}" shows "${s}" in "${ix.theme.get(tid)?.name || tid}", which has ${o.what}: ${ONE_FORM}`, { themeId: tid, entryId: e.id });
    if (!TYPES.includes(e.type)) add('error', 'bad-type', `"${text}" has type "${e.type}", which is not one of: ${TYPES.join(', ')} (the export writes -1).`, loc);
    if (!POS.includes(e.pos)) add('error', 'bad-pos', `"${text}" has part of speech "${e.pos}", which is not one of: ${POS.join(', ')} (the export writes -1).`, loc);
    const key = text.toLowerCase() + '|' + (e.gloss || '').toLowerCase();
    const famOf = x => x.aliasOf || x.id, dupOf = seen.has(key) ? ix.entry.get(seen.get(key)) : null;   // a root and its own alias with one text: alias-same reports it
    if (dupOf && famOf(dupOf) !== famOf(e)) add('error', 'duplicate', `"${label(e)}" appears twice (entries ${seen.get(key)} and ${e.id}).`, loc); else if (!dupOf) seen.set(key, e.id);

    const same = sameText(P, text), others = same.filter(o => o !== e && famOf(o) !== famOf(e));   // its own alias family: alias-same
    if (others.length && !e.gloss) add('error', 'needs-gloss', `"${text}" has ${same.length} entries; each needs a short meaning/context to tell them apart.`, loc);
    if (same.length > 1) {
      for (const o of same) if (o.id > e.id && o.pos === e.pos && !e.aliasOf && !o.aliasOf && shares(P, e, o))
        add('warn', 'maybe-duplicate', `"${label(e)}" and "${label(o)}" have the same part of speech and share a theme: one entry or two meanings?`, loc);
    }
    if (words(text) > (S.maxWords || 4)) add('warn', 'long', `"${text}" has more than ${S.maxWords || 4} words.`, { ...loc, sub: 'words' });
    if (e.type === 'phrase' && /^[A-ZÀ-Ý]/.test(text)) add('warn', 'type', `"${text}" is typed phrase but looks like a name; use person, place, org, title or proper (phrase is for ordinary expressions).`, loc);
    if (letters(text) > (S.maxLen || 20)) add('warn', 'long', `"${text}" is longer than ${S.maxLen || 20} letters.`, { ...loc, sub: 'letters' });

    if (e.type === 'acronym' && text !== text.toUpperCase() && !initialism(text)) add('warn', 'case', `"${text}" is typed as an acronym but is not in capitals.`, loc);
    if (['person', 'place', 'org', 'title', 'proper'].includes(e.type) && !/\p{Lu}|^\d/u.test(text)) add('warn', 'case', `"${text}" is a ${e.type} name but has no capital letter.`, loc);
    if (e.type === 'common' && !e.tm && /^\p{Lu}/u.test(text) && !initialism(text) && !e.aliasOf) add('info', 'case', `"${text}" is typed as a common word but starts with a capital.`, loc);   // the entry itself; what each theme shows is the case lint at the end (letter-shaped terms and trademarks are fine, as there)

    const ids = linkIds(P, e); let textFold;
    if (e.aliasOf) {
      const r = ix.entry.get(e.aliasOf);
      if (!r) add('error', 'alias-missing', `"${label(e)}" is an alias of entry ${e.aliasOf}, which does not exist.`, loc);
      else if (r.id === e.id) add('error', 'alias-self', `"${label(e)}" is an alias of itself.`, loc);
      else {
        if (r.aliasOf) add('error', 'alias-chain', `"${label(e)}" is an alias of "${label(r)}", which is itself an alias. Point it at the root.`, loc);
        { const diff = (e.aliasKind === 'spelling' || e.aliasKind === 'form') ? ['adult', 'offensive', 'tm'].filter(f => !!e[f] !== !!r[f]) : [];   // the same word takes the root's flags
          if (diff.length) add('warn', 'alias-flags', `"${label(e)}" is a ${e.aliasKind} alias of "${label(r)}" (the same word) but differs in ${diff.map(f => `${f} (${e[f] ? 'on' : 'off'}, root ${r[f] ? 'on' : 'off'})`).join(', ')}: give it the root's flags.`, loc); }
        if (r.text.toLowerCase() === text.toLowerCase()) add('warn', 'alias-same', `"${label(e)}" has the same text as its root.`, loc);
        if (e.aliasKind && !ALIAS_KINDS.includes(e.aliasKind)) add('warn', 'alias-kind', `Alias "${label(e)}" has an unknown kind (${e.aliasKind}).`, loc);
        if (!e.aliasKind) add('warn', 'alias-kind', `Alias "${label(e)}" has no kind (synonym, spelling, form, regional, abbreviation or translation).`, loc);
        if (e.aliasKind === 'form' && (e.nameOkIn || []).length && text.length > r.text.length && text.toLowerCase().includes(r.text.toLowerCase())
          && !/^(s|es|ing|ed|d)$/.test(text.toLowerCase().slice(r.text.length)) && !(/y$/i.test(r.text) && text.toLowerCase() === r.text.toLowerCase().slice(0, -1) + 'ies'))   // a plural or -ing/-ed form of the root is the same word, not a longer name
          add('info', 'alias-fullname', `"${label(e)}" is kept as a form of "${label(r)}" but is a longer name: make it an entry of its own and give the theme a shown text (show).`, loc);
        if (e.aliasKind === 'spelling' && e.region.includes('US') && !r.region.includes('US') && !((ix.aliases.get(r.id) || []).some(x => x.aliasKind === 'spelling' && x.region.includes('UK')))) add('warn', 'alias-us-root', `"${label(r)}" is the root but its US-tagged spelling "${label(e)}" is the alias: make the US spelling the root and tag the other UK (or drop the US tag if both are standard).`, loc);
        if (e.aliasKind === 'spelling' && e.fam && r.fam) {   // Simon 2026-11-20: a UK/US display spelling has its root's familiarity; no spelling is easier than its root
          if ((e.region.includes('UK') || e.region.includes('US')) && e.fam !== r.fam) add('warn', 'spelling-fam', `"${label(e)}" is a ${e.region.filter(x => x === 'UK' || x === 'US').join('/')} spelling of "${label(r)}" with familiarity ${e.fam}, root ${r.fam}: a dialect spelling has its root's familiarity.`, loc);
          else if (e.fam < r.fam) add('warn', 'spelling-fam', `"${label(e)}" is a spelling of "${label(r)}" rated easier (${e.fam}) than its root (${r.fam}): raise the alias, lower the root, or make the better-known form the root.`, loc);
        }
        if (e.aliasKind === 'regional' && !e.region.length) add('info', 'alias-region', `Regional alias "${label(e)}" has no region (UK, AU ...).`, loc);
        if (e.aliasKind === 'spelling' && e.enabled) { const why = spellingSuspect(e, r); if (why) add('info', 'alias-kind-suspect', `"${label(e)}" is a spelling alias of "${label(r)}" but ${why}: the same word? Otherwise make it regional, a synonym or its own entry.`, loc); }
      }
      { const own = [['theme links', Object.keys(e.typ || {}).length], ['shown texts', Object.keys(e.show || {}).length], ['forms used', Object.keys(e.use || {}).length], ['kin', (e.kin || []).length]].filter(x => x[1]).map(x => x[0]);
        if (own.length) add('error', 'alias-links', `Alias "${label(e)}" has ${own.join(', ')} of its own; an alias holds none: link the root (and show the alias's text there).`, loc); }
    } else if (!ids.length) add('info', 'orphan', `"${label(e)}" is not linked to any theme.`, loc);

    for (const tid of ids) {
      const t = ix.theme.get(tid);
      if (!t) { add('error', 'bad-theme', `"${label(e)}" is linked to a theme that no longer exists (${tid}).`, loc); continue; }
      if (t.group) add('warn', 'link-group', `"${label(e)}" is linked to "${t.name}", which is a group.`, loc);
      if (nameFold.get(t) === (textFold ??= fold(text))) add('warn', 'is-theme-name', `"${text}" is the name of the theme it is in ("${t.name}").`, loc);
    }
    for (const [tid, v] of Object.entries(e.typ)) if (!isRating(v)) add('error', 'bad-rating', `"${label(e)}" has a typicality of ${JSON.stringify(v)} in ${tid}; it must be 1 to 5 (rated in the batch that makes the link).`, loc);
    for (const [tid, txt] of Object.entries(e.show || {})) if (!ids.includes(tid) || !String(txt).trim()) add('warn', 'show-theme', `"${label(e)}" has a display text for ${tid}, which it is not in (or the text is empty).`, loc);
    for (const [tid, aid] of Object.entries(e.use || {})) {
      const a = ix.entry.get(aid);
      if (!ids.includes(tid)) add('warn', 'use-theme', `"${label(e)}" names a display form for ${tid}, which it is not in.`, loc);
      if (!a || a.aliasOf !== e.id || a.aliasKind !== 'form') add('warn', 'use-form', `"${label(e)}" shows entry ${aid} in ${tid}, which is not one of its forms.`, loc);
    }
    if (e.enabled && !isRating(e.fam)) add('error', 'unrated', `"${label(e)}" has ${e.fam ? 'the familiarity ' + JSON.stringify(e.fam) : 'no familiarity'}; every enabled entry and alias needs 1 to 5 (for a general UK/US adult).`, loc);
    for (const tid of e.nameOkIn || []) if (!ids.includes(tid)) add('info', 'nameOk-stale', `"${label(e)}" may contain the name of ${tid} (nameOkIn) but is not in that theme: drop the key, or it silently mutes the leak check if the word is linked there later.`, loc);
    // nameOk-unneeded (info): a nameOkIn key on a linked theme where no text of this entry that the game shows there (linkDisplay, the full text
    // of levels 1-50 included) holds a word of the theme name, or a nameOk theme: the key mutes nothing now and would mute a later mistake.
    for (const tid of e.nameOkIn || []) {
      const t = ix.theme.get(tid); if (!t || !ids.includes(tid) || t.group) continue;
      const r = e.aliasOf ? ix.entry.get(e.aliasOf) : e, owner = e.typ[tid] !== undefined ? e : r;
      let why = '';
      if (t.nameOk) why = 'the theme is nameOk';
      else if (!owner) continue;
      else {
        const texts = linkDisplay(P, owner, t).filter(d => d.src === e).map(d => d.text);
        if (owner === e && themeLocked(P, t)) texts.push(e.text);   // compound and wordplay members are the full term with nameOkIn by rule (LIBRARY-RULES)
        if (!texts.length) why = `the game never shows "${e.text}" in that theme${themeLocked(P, t) ? ' (an exact theme shows only the linked word)' : ''}`;
        else if (!texts.some(x => nameLeak(t, { text: x, nameOkIn: [] }) || (insideName(t, x) && !isNameWord(t, x)))) why = `no text it shows there (${[...new Set(texts)].map(x => `"${x}"`).join(', ')}) holds a word of the theme name`;
      }
      if (why) add('info', 'nameOk-unneeded', `"${label(e)}" may contain the name of "${t.name}" (nameOkIn), but ${why}: drop the key.`, { themeId: tid, entryId: e.id });
    }
    // show-noop (warn): a show equal to the entry text changes nothing (and hid the word from head-word-mix); show and use on one link: show wins, use is dead.
    // show-dialect (info): a show that is the root's own UK/US regional or spelling alias, in a theme with no region: every player sees that dialect's word.
    if (!e.aliasOf) for (const [tid, s] of Object.entries(e.show || {})) {
      const t = ix.theme.get(tid); if (!t) continue;
      if (s === e.text) add('warn', 'show-noop', `"${label(e)}" shows "${s}" in "${t.name}", its own text: drop the show (it changes nothing).`, { themeId: tid, entryId: e.id });
      if (e.use?.[tid]) add('warn', 'show-noop', `"${label(e)}" has both a shown text and a use form in "${t.name}": the show wins, so drop one.`, { themeId: tid, entryId: e.id });
      if (themeLocked(P, t) || (eff(P, tid).region || []).length) continue;
      const da = (ix.aliases.get(e.id) || []).find(a => a.enabled && (a.aliasKind === 'regional' || a.aliasKind === 'spelling') && a.region.some(x => x === 'UK' || x === 'US') && fold(a.text) === fold(s));
      if (da) add('info', 'show-dialect', `"${label(e)}" shows "${s}" in "${t.name}", its ${da.region.join('/')} ${da.aliasKind} alias, so every player sees that dialect's word (the theme has no region): drop the show so each dialect sees its own word, or tag the theme's region if it is about that dialect.`, { themeId: tid, entryId: e.id });
    }

    if (freqLoaded() && P.lang === 'en' && e.type === 'common' && e.fam && !e.aliasOf) {
      const z = zipf(text);
      // Frequency in text undersells concrete everyday nouns (igloo, tuba, feta sit near Zipf 2.7), so only very rare words are a warning.
      if (e.fam <= 2 && z != null && z < 2.3) add('warn', 'rating-vs-zipf', `"${label(e)}" has familiarity ${e.fam} (easy) but is rare in text (Zipf ${z.toFixed(1)}). Check the familiarity.`, loc);
      else if (e.fam <= 2 && z != null && z < 3) add('info', 'rating-vs-zipf', `"${label(e)}" has familiarity ${e.fam} (easy) and is fairly rare in text (Zipf ${z.toFixed(1)}).`, loc);
      if (e.fam <= 2 && z === null) add('warn', 'rating-vs-zipf', `"${label(e)}" has familiarity ${e.fam} (easy) but is not in the frequency list.`, loc);
      if (e.fam >= 4 && z != null && z > 5) add('info', 'rating-vs-zipf', `"${label(e)}" has familiarity ${e.fam} (hard) but is very common in text (Zipf ${z.toFixed(1)}).`, loc);
    }
  }
  // ----- capitals of shown words (js/caselint.js): one warning per link -----
  for (const i of caseLint(P)) add('warn', i.kind.startsWith('case-') ? i.kind : 'case-' + i.kind, i.msg, { themeId: i.themeId, entryId: i.entryId });
  levelChecks(P, add, minWords);
  return out;
}

// ----- complete themes (DESIGN.md 6): the note lists the exact members, separated by commas -----
// Note: an optional label before a colon is ignored; "(a)" in an item holds alternatives. Items compare folded, without a trailing full stop or a leading "the".
const noteKey = s => fold(cleanText(s)).replace(/\s+/g, ' ').trim().replace(/\.$/, '').trim().replace(/^the /, '');
export function noteItems(note) {
  // A label ends at the first colon when it is "Exactly", starts with "the" or a digit, or the note has a second colon; otherwise the colon belongs to the first item (Star Wars: A New Hope).
  let s = String(note || ''); const c = s.indexOf(':'), head = c >= 0 ? s.slice(0, c).trim() : '';
  if (c >= 0 && !/[,(]/.test(head) && (/^(exactly$|the\b|\d)/i.test(head) || s.indexOf(':', c + 1) >= 0)) s = s.slice(c + 1);
  const parts = []; let depth = 0, cur = '';
  for (const ch of s) { if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1); if (ch === ',' && !depth) { parts.push(cur); cur = ''; } else cur += ch; }
  parts.push(cur);
  return parts.map(p => p.trim()).filter(Boolean).map(p => { const m = p.match(/^(.*?)\s*\(([^)]*)\)\s*\.?$/); const alts = m ? [m[1], m[2]] : [p]; return { raw: p, keys: alts.map(noteKey).filter(Boolean) }; });
}
function completeCheck(P, t, direct, aliasTexts, add) {
  const loc = { themeId: t.id };
  if (!String(t.note || '').trim()) { add('warn', 'complete-no-note', `"${t.name}" is complete but has no note listing the exact members.`, loc); return; }
  const items = noteItems(t.note), known = new Map();
  for (const it of items) for (const k of it.keys) known.set(k, it);
  const shown = e => e.show?.[t.id] || P.ix.entry.get(e.use?.[t.id])?.text || e.text;
  const own = e => { const r = e.aliasOf || e.id, root = P.ix.entry.get(r) || e; return [shown(e), e.text, root.text, ...(aliasTexts.get(r) || [])]; };
  const partners = new Map(); for (const g of t.groups || []) { const es = g.map(id => P.ix.entry.get(id)).filter(Boolean); for (const e of es) partners.set(e.id, es); }
  const covered = new Set();
  for (const e of direct) {
    if (!e.enabled || e.typ[t.id] === undefined) continue;
    const texts = [...own(e), ...(partners.get(e.id) || []).flatMap(own)];
    let hit = false; for (const x of texts) { const it = known.get(noteKey(x)); if (it) { hit = true; covered.add(it); } }
    if (!hit) add('warn', 'complete-extra', `"${shown(e)}" is in the complete theme "${t.name}" but is not in its note; the note lists the exact members, so remove it or fix the note.`, { themeId: t.id, entryId: e.id });
  }
  for (const it of items) if (!covered.has(it)) add('warn', 'complete-missing', `"${it.raw}" is in the note of the complete theme "${t.name}" but no word covers it.`, { ...loc, sub: it.keys[0] || it.raw });
}

// ----- word families (DESIGN-entries.md 3.7) -----
const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
export const familyAllowed = (a, b, tid) => FAMILY_OK.has(pairKey(a, b)) || (tid !== undefined && FAMILY_OK.has(pairKey(a, b) + '|' + tid));
function familyChecks(P, add) {
  const ix = P.ix, playable = P.themes.filter(t => !t.group && eff(P, t.id).enabled), isPlay = new Set(playable.map(t => t.id));
  // family-pair: two separate entries (different alias families) of one word family linked in one theme, not in one of its synonym groups
  for (const t of playable) {
    if (t.familyOk || themeLocked(P, t)) continue;
    const items = (ix.byTheme.get(t.id) || []).filter(e => e.enabled && e.typ[t.id] !== undefined).map(e => ({ id: e.id, text: e.text, r: e.aliasOf || e.id }));
    if (items.length < 2) continue;
    const grp = new Map(); (t.groups || []).forEach((g, i) => { for (const id of g) grp.set(id, i); });
    for (const [a, b] of familyPairs(items)) {
      if (a.r === b.r || (grp.has(a.r) && grp.get(a.r) === grp.get(b.r)) || familyAllowed(a.id, b.id, t.id) || familyAllowed(a.r, b.r, t.id)) continue;
      add('warn', 'family-pair', `"${a.text}" and "${b.text}" are one word family and both separate answers in "${t.name}": put them in one synonym group, or keep the one that fits best (mark the theme familyOk only when the form is the point).`, { themeId: t.id, entryId: b.id });
    }
  }
  // clash groups as the export makes them (synonym groups + kin, union across themes)
  const cg = clashGroups(P, playable, id => !!ix.entry.get(id)?.enabled);
  for (const [c, ids] of cg.members()) {   // counted as the export writes the clash column: each root and its enabled aliases (an alias carries its root's id)
    const rows = ids.flatMap(id => [ix.entry.get(id), ...(ix.aliases.get(id) || []).filter(a => a.enabled)]).filter(Boolean);
    if (rows.length <= CLASH_SOFT) continue;
    const names = rows.map(e => e.text + (e.aliasOf ? '*' : ''));
    if (rows.length <= CLASH_MAX) add('info', 'clash-large', `A clash group (synonym groups and kin joined across themes) has ${rows.length} words (* an alias), more than ${CLASH_SOFT} (up to ${CLASH_MAX} is allowed for real look-alikes in big themes): ${names.join(', ')}.`, { entryId: ids[0] });
    else add('warn', 'clash-big', `A clash group (synonym groups and kin joined across themes) has ${rows.length} words (* an alias), more than ${CLASH_MAX}: ${names.join(', ')}. It can starve a theme of words; unlink the weaker family member instead of joining groups.`, { entryId: ids[0] });
  }
  // kin: symmetric, between existing root entries
  for (const e of P.entries) for (const id of e.kin || []) {
    const k = ix.entry.get(id);
    if (!k) add('error', 'kin-missing', `"${e.text}" has kin ${id}, which does not exist.`, { entryId: e.id });
    else if (e.aliasOf || k === e || k.aliasOf || !(k.kin || []).includes(e.id)) add('warn', 'kin-bad', `"${e.text}" has kin ${id} ("${k.text}"), which is ${e.aliasOf ? 'set on an alias (kin belongs on the root)' : k === e ? 'itself' : k.aliasOf ? 'an alias (kin belongs on the root)' : 'not kin back (kin is stored on both)'}.`, { entryId: e.id });
  }
  // family-kin: one-family root entries linked in different themes, with no kin relation and not kept apart already by one clash group
  const items = [];
  for (const e of P.entries) {
    if (e.aliasOf || !e.enabled) continue;
    const ts = Object.keys(e.typ).filter(tid => isPlay.has(tid));
    if (ts.length) items.push({ id: e.id, text: e.text, ts: new Set(ts), e });
  }
  for (const [a, b] of familyPairs(items)) {
    if ((a.e.kin || []).includes(b.id) || familyAllowed(a.id, b.id)) continue;
    if (a.e.type !== b.e.type || /^\p{Lu}/u.test(a.text) !== /^\p{Lu}/u.test(b.text)) continue;   // a name and a common word (Skinner / skin) are rarely one family
    if (cg.id(a.id) && cg.id(a.id) === cg.id(b.id)) continue;
    if (![...a.ts].some(t => !b.ts.has(t)) && ![...b.ts].some(t => !a.ts.has(t))) continue;   // the same themes: family-pair's work
    add('info', 'family-kin', `"${a.text}" and "${b.text}" look like one word family in different themes: if they are, make them kin (Related words) so the game keeps them apart in a level.`, { entryId: a.id, otherId: b.id });
  }
}

// ----- heuristics for review (info; each has an allow list or a clear fix) -----
// alias-kind-suspect: a spelling alias far from its root (edit distance at least 3 and above 40% of the longer text, accents plain), or of another type or capitalisation.
function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
function spellingSuspect(e, r) {
  const a = plainText(e.text).toLowerCase(), b = plainText(r.text).toLowerCase(), d = editDistance(a, b), why = [];
  if (d >= 3 && d > 0.4 * Math.max(a.length, b.length)) why.push(`differs in ${d} of ${Math.max(a.length, b.length)} letters`);
  if (e.type !== r.type) why.push(`is typed ${e.type}, the root ${r.type}`);
  if (/^\p{Lu}/u.test(e.text) !== /^\p{Lu}/u.test(r.text)) why.push('differs in its initial capital');
  return why.join(' and ');
}

// sense-twin: two enabled roots with the same text, part of speech and type that look like one sense entered twice (their meanings share a word:
// port [ship side] / port [ship left]), or a root linked in a theme whose name its twin's meaning names and its own does not (Maltese [language]
// in dog breeds while Maltese [dog] exists: the link is probably on the wrong sense). Allow list: js/sense-allow.js.
export const GLOSS_STOP = new Set('also with from that this type kind sort used word name thing something someone other more very made like into small large'.split(' '));
const glossToks = s => runs(fold(s || '')).map(nameStem);
function senseTwins(P, add) {
  const ix = P.ix, byText = new Map();
  for (const e of P.entries) if (!e.aliasOf && e.enabled) { const k = e.text.trim().toLowerCase(); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(e); }
  const ok = (a, b, tid) => SENSE_OK.has(pairKey(a.id, b.id)) || (tid !== undefined && SENSE_OK.has(pairKey(a.id, b.id) + '|' + tid));
  const live = tid => { const t = ix.theme.get(tid); return t && !t.group && eff(P, tid).enabled ? t : null; };
  for (const es of byText.values()) {
    if (es.length < 2) continue;
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const a = es[i], b = es[j];
      if (a.pos !== b.pos || a.type !== b.type || ok(a, b)) continue;
      const ga = glossToks(a.gloss), gb = glossToks(b.gloss);
      const shared = ga.filter(w => w.length >= 4 && !GLOSS_STOP.has(w) && gb.includes(w));
      if (shared.length) { add('info', 'sense-twin', `"${label(a)}" and "${label(b)}" have the same text, part of speech and type, and their meanings share "${shared[0]}": one sense entered twice? Merge them, or list the pair in js/sense-allow.js.`, { entryId: b.id }); continue; }
      for (const [x, y, gx, gy] of [[a, b, ga, gb], [b, a, gb, ga]]) for (const tid of Object.keys(x.typ)) {
        const t = live(tid); if (!t || y.typ[tid] !== undefined || ok(a, b, tid)) continue;
        const ws = themeNameWords(t), hit = ws.find(w => gy.includes(w));
        if (hit && !ws.some(w => gx.includes(w))) add('info', 'sense-twin', `"${label(x)}" is in "${t.name}", but the meaning of "${label(y)}" names the theme ("${hit}"): is the link on the wrong sense? Move it, or list the pair in js/sense-allow.js.`, { themeId: tid, entryId: x.id });
      }
    }
  }
}

// region-root-equiv (LIBRARY-RULES.md, Aliases; Simon 2026-11-23): an enabled root with regions (not both UK and US) that has a same-sense
// untagged root, which the rules say it should be a regional alias of. The game raises a root's band by its regions (+1 UK- or US-only, +2
// other regions only), which is right for a regional word with no equivalent (Stilton, poutine) and wrong for one that has one. Precision
// first; a pair is one sense when either
//   (a) the two roots are in one synonym group of an enabled theme, with the same part of speech and type, neither a trademark, and neither
//       text made of the other's words plus more (Scottish wildcat / wildcat is a subtype, not a synonym); or
//   (b) the sense-twin test calls them one sense (same text, part of speech and type, meanings sharing a word; js/sense-allow.js respected).
// Fix: make the regional root a `regional` (or `synonym`) alias of the other in a batch; or, when the group is wrong, ungroup them.
const regionTagged = e => e.region.length > 0 && !(e.region.includes('UK') && e.region.includes('US'));
function regionRootEquiv(P, add) {
  const ix = P.ix, live = e => e && !e.aliasOf && e.enabled, hits = new Map();
  const toks = s => runs(s.toLowerCase());
  const wordsOf = (a, b) => { const x = toks(a), y = toks(b); return x.length !== y.length && (x.every(w => y.includes(w)) || y.every(w => x.includes(w))); };
  const hit = (a, b, why) => { if (!hits.has(a.id)) hits.set(a.id, { a, b, why }); };
  for (const t of P.themes) {
    if (t.group || !(t.groups || []).length || !eff(P, t.id).enabled) continue;
    for (const g of t.groups) {
      const m = g.map(id => ix.entry.get(id)).filter(live);
      for (const a of m) if (regionTagged(a)) for (const b of m)
        if (b !== a && !b.region.length && a.pos === b.pos && a.type === b.type && !a.tm && !b.tm && !wordsOf(a.text, b.text)) hit(a, b, `are in one synonym group in "${t.name}"`);
    }
  }
  const byText = new Map();
  for (const e of P.entries) if (live(e)) { const k = e.text.trim().toLowerCase(); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(e); }
  for (const es of byText.values()) for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const [a, b] = regionTagged(es[i]) && !es[j].region.length ? [es[i], es[j]] : regionTagged(es[j]) && !es[i].region.length ? [es[j], es[i]] : [];
    if (!a || a.pos !== b.pos || a.type !== b.type || SENSE_OK.has(pairKey(a.id, b.id))) continue;
    const gb = glossToks(b.gloss), shared = glossToks(a.gloss).find(w => w.length >= 4 && !GLOSS_STOP.has(w) && gb.includes(w));
    if (shared) hit(a, b, `have the same text and meanings sharing "${shared}"`);
  }
  for (const { a, b, why } of hits.values())
    add('warn', 'region-root-equiv', `"${label(a)}" [${a.region.join(', ')}] is a root with regions, and it and the untagged root "${label(b)}" ${why}: the same sense? Then make it a regional alias of "${b.text}" (the game raises a regional root's band; LIBRARY-RULES.md, Aliases), or ungroup them if they differ.`, { entryId: a.id, sub: String(b.id) });
}

// theme-twin: two playable themes, neither inside the other, where at least 80% of the smaller one's words (8 or more) are in the larger one:
// a near-duplicate theme (bike races / cycling races). Allow list: js/theme-twin-allow.js.
export const TWIN_SHARE = 0.8, TWIN_MIN = 8;
function themeTwins(P, add) {
  const ix = P.ix, words = new Map(), inv = new Map();
  for (const t of P.themes) {
    if (t.group || !eff(P, t.id).enabled) continue;
    const s = new Set((ix.byTheme.get(t.id) || []).filter(e => e.enabled && e.typ[t.id] !== undefined).map(e => e.aliasOf || e.id));
    words.set(t.id, s); for (const r of s) { if (!inv.has(r)) inv.set(r, []); inv.get(r).push(t.id); }
  }
  for (const [a, sa] of words) {
    if (sa.size < TWIN_MIN) continue;
    const n = new Map(); for (const r of sa) for (const b of inv.get(r)) if (b !== a) n.set(b, (n.get(b) || 0) + 1);
    for (const [b, k] of n) {
      const sb = words.get(b);
      if (k < TWIN_SHARE * sa.size || sb.size < sa.size || (sb.size === sa.size && b < a)) continue;   // a is the smaller (ties: once, by id)
      if (isAncestor(P, a, b) || isAncestor(P, b, a) || THEME_TWIN_OK.has(a < b ? a + '|' + b : b + '|' + a)) continue;
      add('info', 'theme-twin', `"${ix.theme.get(a).name}" shares ${k} of its ${sa.size} words with "${ix.theme.get(b).name}" (${sb.size} words): a near-duplicate theme? Merge them, make one a sub-theme, or list the pair in js/theme-twin-allow.js.`, { themeId: a });
    }
  }
}

// xwords-twin: an "X words" or "X terms" theme sharing at least 30% of its distinct words (4 or more) with another playable theme, the two
// unrelated or a direct parent and child (a deeper ancestor is the tree's business): same-topic "X words" themes are merged into the topic
// (LIBRARY-RULES 6, Simon 2026-11-22; v430 merged nine such pairs, most of them parent and child). Allow list: THEME_TWIN_OK (both themes stay).
export const XWORDS_SHARE = 0.3, XWORDS_MIN = 4;
const xwordsName = name => / (words|terms)$/i.test(name.trim());
function xwordsTwins(P, add) {
  const ix = P.ix, words = new Map(), inv = new Map();
  for (const t of P.themes) {
    if (t.group || !eff(P, t.id).enabled) continue;
    const s = new Set((ix.byTheme.get(t.id) || []).filter(e => e.enabled && e.typ[t.id] !== undefined).map(e => e.aliasOf || e.id));
    words.set(t.id, s); for (const r of s) { if (!inv.has(r)) inv.set(r, []); inv.get(r).push(t.id); }
  }
  const done = new Set(), depth = (a, b) => { let t = ix.theme.get(b), n = 0; while (t && n++ < 60) { if (t.id === a) return n - 1; t = t.parent && ix.theme.get(t.parent); } return -1; };
  for (const [a, sa] of words) {
    const ta = ix.theme.get(a);
    if (sa.size < XWORDS_MIN || !xwordsName(ta.name)) continue;
    const n = new Map(); for (const r of sa) for (const b of inv.get(r)) if (b !== a) n.set(b, (n.get(b) || 0) + 1);
    for (const [b, k] of n) {
      const key = a < b ? a + '|' + b : b + '|' + a;
      if (k < XWORDS_SHARE * sa.size || done.has(key) || THEME_TWIN_OK.has(key)) continue;
      if (depth(a, b) > 1 || depth(b, a) > 1) continue;   // a grandparent or deeper: not a twin
      done.add(key);
      const tb = ix.theme.get(b), rel = ta.parent === b ? ' (its parent)' : tb.parent === a ? ' (its sub-theme)' : '';
      add('info', 'xwords-twin', `"${ta.name}" shares ${k} of its ${sa.size} words (${Math.round(100 * k / sa.size)}%) with "${tb.name}"${rel} (${words.get(b).size} words): the same topic? Merge the things into "${tb.name}"; if "${ta.name}" is how people talk about it, rename it for what it is (pirate talk); or list the pair in js/theme-twin-allow.js.`, { themeId: a });
    }
  }
}

// sense-link: a link whose entry has a sibling root (same text, case ignored, another meaning) that fits the theme clearly better.
// Each sense is scored by the words of its gloss (stemmed, 3+ letters, not generic) found in the theme's own name (3 each), an ancestor's
// name (1) and the texts and glosses of the theme's other members (1 per member, at most 3 per word). Reported when the sibling scores at
// least 3 and at least twice the linked sense plus 2, and more of the theme's other members share another theme with the sibling than
// with the linked sense (neighbours), by 5 or more when the sibling scores only 3: trench [ocean] in army words, trench [military] exists.
// Not reported: wordplay and compound themes (the sense is not the point), a sibling linked in the theme too (maybe-duplicate), two glosses
// sharing a word (sense-twin), entries with no gloss (needs-gloss). Many hits are one sense entered twice under unrelated glosses (calf
// [cattle] / calf [animal]): a merge. Allow list: js/sense-allow.js (idA|idB or idA|idB|themeId).
export const SENSE_STOP = new Set(('a an and or the of in on at to for from with by as is are that this these those your my our their its words word names name types type kinds kind famous common things thing parts part ' +
  'varieties variety styles style ways way terms term items item sorts sort different all some other about into over under more most not no ' +
  'also used something someone very made like small large person people general one two act').split(/\s+/));
const senseToks = s => [...new Set(runs(fold(s || '')).map(nameStem).filter(w => w.length >= 3 && !SENSE_STOP.has(w)))];
function senseLinks(P, add) {
  const ix = P.ix, byText = new Map(), tk = new Map();
  for (const e of P.entries) if (!e.aliasOf && e.enabled) { const k = e.text.trim().toLowerCase(); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(e); }
  for (const [k, es] of byText) if (es.length < 2) byText.delete(k);
  const toksOf = e => { let x = tk.get(e.id); if (!x) tk.set(e.id, x = { text: senseToks(e.text), gloss: senseToks(e.gloss) }); return x; };
  const ok = (a, b, tid) => SENSE_OK.has(pairKey(a.id, b.id)) || SENSE_OK.has(pairKey(a.id, b.id) + '|' + tid);
  for (const t of P.themes) {
    if (t.group || t.tkind === 'wordplay' || t.tkind === 'compound' || !eff(P, t.id).enabled) continue;
    const mem = (ix.byTheme.get(t.id) || []).filter(e => !e.aliasOf && e.enabled && e.typ[t.id] !== undefined);
    const cand = mem.filter(e => e.gloss && byText.has(e.text.trim().toLowerCase()));
    if (!cand.length) continue;
    const own = new Set(senseToks(t.name)), up = new Set(), bag = new Map();
    for (let x = t.parent && ix.theme.get(t.parent), n = 0; x && n++ < 60; x = x.parent && ix.theme.get(x.parent)) for (const w of senseToks(x.name)) up.add(w);
    for (const e of mem) { const x = toksOf(e); for (const w of new Set([...x.text, ...x.gloss])) bag.set(w, (bag.get(w) || 0) + 1); }
    for (const e of cand) {
      const ex = toksOf(e), eAll = new Set([...ex.text, ...ex.gloss]);
      const score = s => { let n = 0; for (const w of toksOf(s).gloss) if (!ex.text.includes(w)) n += (own.has(w) ? 3 : up.has(w) ? 1 : 0) + Math.min(3, (bag.get(w) || 0) - (eAll.has(w) ? 1 : 0)); return n; };
      let se = null, ce = null;
      for (const o of byText.get(e.text.trim().toLowerCase())) {
        if (o === e || !o.gloss || o.typ[t.id] !== undefined || fold(o.gloss) === fold(e.gloss) || ok(e, o, t.id)) continue;
        if (toksOf(o).gloss.some(w => w.length >= 4 && ex.gloss.includes(w))) continue;
        const so = score(o);
        if (so < 3) continue;
        if (se === null) se = score(e);
        if (so < 2 * se + 2) continue;
        const near = x => { const ts = new Set(Object.keys(x.typ)); ts.delete(t.id); let n = 0; for (const m of mem) if (m !== e && Object.keys(m.typ).some(k => ts.has(k))) n++; return n; };
        if (ce === null) ce = near(e);
        const co = near(o);
        if (co <= ce || (so < 4 && co < ce + 5)) continue;
        add('info', 'sense-link', `"${label(e)}" is in "${t.name}", but "${label(o)}" fits it better (its meaning matches the theme's name and words: ${so} to ${se}; ${co} of the other words share a theme with it, ${ce} with the linked sense): is the link on the wrong sense (move it to entry ${o.id}), or are the two one sense entered twice (merge them)? If both are right, list the pair in js/sense-allow.js.`, { themeId: t.id, entryId: e.id });
      }
    }
  }
}

// theme-gap: LIBRARY-RULES 6, "Theme difficulty against its words" (I30): the 4th-easiest usable word's band (themeProfile lo) 2 or more
// above the theme difficulty (themeDifficulty): the game rarely finds four words easy enough for the theme, so it seldom plays.
export const GAP_MAX = 2;
// The band the game plays a root at: its band raised by its regions (GAME-CONTRACT regions row, g24 DynWord.RegionRaise), capped at 5:
// UK-only or US-only with no variant for the other dialect +1; both UK and US, or with such a variant, +0; only other regions +2 (the game, 2026-11-30:
// australian food is rated 2 but plays at band 4 through pavlova, Vegemite and Tim Tam).
export function regionRaise(P, e) {
  const r = e.region || []; if (!r.length) return 0;
  const uk = r.includes('UK'), us = r.includes('US');
  if (!uk && !us) return 2;
  if (uk && us) return 0;
  const other = uk ? 'US' : 'UK';
  // a variant the game has: a disabled, adult or offensive alias is not in its file (it counted here: ISSUES B43)
  return (P.ix.aliases.get(e.id) || []).some(a => shownAlias(a) && (a.aliasKind === 'spelling' || a.aliasKind === 'regional') && (a.region || []).includes(other)) ? 0 : 1;
}
function themeGaps(P, add) {
  for (const t of P.themes) {
    if (t.group || !eff(P, t.id).enabled) continue;
    const td = themeDifficulty(t); if (!td) continue;   // unrated: theme-unrated
    // As the game's RatingGapPass (the game, 2026-11-30): a word's band is raised to its hardest variant (UK text, US text, first strict synonym)
    // for every player, except in exact themes (locked, wordplay, compound), then by its regions; links that show just a word of the theme name are
    // left out; the theme band is the difficulty rounded half up; flagged when the 4th-easiest band is 2 or more above it.
    const words = (P.ix.byTheme.get(t.id) || []).filter(e => !e.aliasOf && e.typ[t.id] !== undefined && e.enabled && !e.adult && !e.offensive && !isNameWord(t, e.show?.[t.id] || e.text));
    const exact = themeLocked(P, t);
    const bands = words.map(e => { let x = difficultyBand(P, e, t.id) || 5;
      // The variants are the ones the game shows (rootAliases, as linkDisplay): a US regional alias is never the US text, and an adult or
      // offensive alias is not in the game's file. Both counted here, so the check measured texts no player sees (ISSUES B43, I48).
      if (!exact) { const A = rootAliases(P, e); for (const a of [A.uk, A.us, A.syn]) if (a && a.fam > x) x = a.fam; }
      return Math.max(1, Math.min(5, x + regionRaise(P, e))); }).sort((a, b) => a - b);
    const lo = bands.length >= 4 ? bands[3] : 0; if (!lo) continue;   // fewer than 4 words: thin
    const gap = lo - Math.floor(Math.min(5, td) + 0.5);
    if (gap >= GAP_MAX) add('warn', 'theme-gap', `"${t.name}" has the theme difficulty ${td} (ident ${t.ident}, pop ${t.pop || '-'}) but its 4th-easiest word is band ${lo} (gap ${gap}): the theme rarely plays. Fix a wrong word rating, add easier words, or raise ident (or pop).`, { themeId: t.id });
  }
}

function shares(P, a, b) {
  const x = new Set(linkIds(P, a));
  return linkIds(P, b).some(t => x.has(t));
}

export const SEV_ORDER = { error: 0, warn: 1, info: 2 };
