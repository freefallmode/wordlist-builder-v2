// Dialogs: theme, entry, bulk add, generate, validation, export, settings.
import { h, select, check, field, dialog, toast, plural, fmtBytes } from './dom.js';
import { A } from './state.js';
import { newTheme, slug } from './outline.js';
import { POS, TYPES, TYPE_HELP, REGIONS, mergeRegions, FAMILIARITY_HELP, TYPICALITY_HELP, IDENT_HELP, ALIAS_KINDS, STATUS, STATUS_HELP, addEntry, entryDefaults, reindex, reindexThemes, indexEntry,
  cleanText, FLAG_HELP, MODES, SENSITIVE_START, hasFirstLevel, hasMustLevels, pathOf, setKin, moveKin, deleteEntry, deleteTheme, RULE_PLACEHOLDER, RULE_HELP, ruleProblem, unlinkEntry, linkTarget, moveTheme, isAncestor, ancestors, uniqueThemeId, sameText, themeStats, dialectOf, rebaseList, parseWordLines } from './model.js';
import { zipf, freqLoaded, loadFreq } from './freq.js';
import { breakPoints, breaksLoaded, breakOf, validBreak, longWords, setBreaks } from './breaks.js';
import { validate, SEV_ORDER, themeNameChars } from './validate.js';
import { caseLint } from './caselint.js';
import { buildExport, DEFAULT_EXPORT, PRESETS, fixRegion, sizeOf, exportName, lintLine, reportLists, THEME_KINDS } from './export.js';
import { download, serializeProject, serializeProjectSliced } from './store.js';
import { markRev, watch, nearEntry } from './review.js';
import { MODELS, getKey, setKey, getModel, setModel, generateWords } from './ai.js';

const FAMILIARITY_OPTS = FAMILIARITY_HELP.map((l, i) => [i, l]);
// A link's typicality is 1 to 5 (Checks: bad-rating). 0 is "not chosen yet": the entry window and Add words refuse to save a link with it (it was
// offered as "auto", a value Checks rejects: ISSUES B33).
const TYPICALITY_OPTS = [[0, 'choose…'], ...TYPICALITY_HELP.slice(1).map((l, i) => [i + 1, l])];
const POPULARITY_OPTS = [[0, 'not rated'], [1, '1 headline themes people love (fruits, weather, the planets)'], [2, '2 popular'], [3, '3 ordinary'], [4, '4 less popular'], [5, '5 narrow, dry or niche']];   // theme popularity, DESIGN.md section 5

// Region ticks in the same box, with all / none links, as the region section of the Export window.
// The region section: the "region-specific" checkbox, which switches the region ticks on and off, with all / none and the ticks on one line in a box (sits right after the flag checkboxes).
const regionBox = (boxes, label, hint, extra = []) => {   // extra: codes without a tick-box, shown as text and kept on save
  const all = on => boxes.forEach(b => { b.querySelector('input').checked = on; });
  const btns = [h('button.link', { type: 'button', onclick: () => all(true) }, 'all'), h('button.link', { type: 'button', onclick: () => all(false) }, 'none')];
  const lock = () => { const off = !toggle.querySelector('input').checked; boxes.forEach(b => { b.querySelector('input').disabled = off; }); btns.forEach(b => { b.disabled = off; }); };
  const toggle = check(label, boxes.some(b => b.querySelector('input').checked), { onchange: ev => { if (!ev.target.checked) all(false); lock(); } });
  lock();
  return h('div.regionbox', {}, h('div.chips', [toggle, ...btns, ...boxes, extra.length > 0 && h('span.hint', 'also: ' + extra.join(', '))]), h('div.hint', hint));
};

// Theme picker by name: a text box with a datalist. Returns { input, get() } where get() gives a theme id or null.
let listSeq = 0;
function themePicker(placeholder, { groups = true } = {}) {
  const P = A.P, id = 'tl' + listSeq++;
  const list = h('datalist', { id });
  const byName = new Map();
  for (const t of P.themes) { if (!groups && t.group) continue; byName.set(t.name.toLowerCase(), t.id); list.append(h('option', { value: t.name }, pathOf(P, t.id).slice(0, -1).join(' > '))); }
  const input = h('input', { list: id, placeholder });
  return { node: h('span.picker', {}, input, list), input, get: () => byName.get(input.value.trim().toLowerCase()) || null };
}

// Level boxes (model.js level fields), one per game mode. levelRow lays boxes out as Easy [ ] Medium [ ] Hard [ ].
const levelRow = (boxes, extra) => h('div.chips', {}, ...MODES.map((m, i) => h('span', {}, m[0].toUpperCase() + m.slice(1) + ' ', boxes[i])), extra);
// First level (theme and entry dialogs): a number box per mode (blank = anywhere) and a "same for all" tick that copies Easy into the other two.
// read() gives [easy, medium, hard] (null = anywhere) or throws a message for the dialog's error line.
function firstLevelBoxes(fl) {
  const fl0 = Array.isArray(fl) ? fl : [null, null, null];
  const boxes = MODES.map((m, i) => h('input.level', { type: 'number', min: 1, step: 1, value: fl0[i] ?? '', placeholder: 'anywhere', 'aria-label': 'First level, ' + m, style: 'width:6em' }));
  const same = check('same for all', fl0[0] != null && fl0.every(v => v === fl0[0]), { onchange: () => sync() });
  const sync = () => { const on = same.querySelector('input').checked; boxes.slice(1).forEach(b => { b.disabled = on; if (on) b.value = boxes[0].value; }); };
  boxes[0].addEventListener('input', () => { if (same.querySelector('input').checked) sync(); });
  sync();
  const read = () => boxes.map((b, i) => { const s = b.value.trim(); if (!s) return null; if (!/^\d+$/.test(s) || +s < 1) throw Error(`First level, ${MODES[i]}: "${s}" is not a whole number of 1 or more.`); return +s; });
  return { node: levelRow(boxes, same), boxes, read, sig: () => boxes.map(b => b.value).join('/') };
}

// ---------- theme ----------

// Split points (editable since v537, Simon 2026-11-29): where the game may split a word into two halves or wrap it in a balloon. They belong to the
// word, not the entry: the library's table P.breaks maps each long word (8+ letters, lowercase) to its hyphenated form (dis-cov-er; the word itself
// keeps it whole). One box per long word of the text, following the text as it is typed; a change applies to every entry and theme name with that word.
// Returns { node, check }: check() checks the boxes (throws on a form that does not spell its word) and returns the function that writes the changes
// into P.breaks. The dialog calls that one only when nothing else can refuse the save, so a refused save changes nothing (ISSUES B30).
function splitsField(P, input, hint) {
  const view = h('div.splits'), edits = new Map();
  const uses = w => { const re = new RegExp(`(^|[^\\p{L}'])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}']|$)`, 'iu'); let n = 0; for (const e of P.entries) if (re.test(e.text)) n++; for (const t of P.themes) if (re.test(t.name)) n++; return n; };
  const draw = () => {
    const t = input.value.trim();
    if (P.lang !== 'en') { view.replaceChildren(h('span.hint', 'English only.')); return; }
    const ws = longWords(t);
    const bp = breakPoints(t);
    view.replaceChildren(h('div.splitshow', {}, bp.length ? t.split('').map((c, i) => (bp.includes(i) ? '·' : '') + c).join('') : (ws.length ? 'None yet' : 'No word of 8 or more letters')),
      ...ws.map(w => { const cur = edits.has(w) ? edits.get(w) : (breakOf(w) ?? ''), n = uses(w);
        const box = h('input.splitbox', { value: cur, placeholder: 'e.g. ' + (w.length > 6 ? w.slice(0, 3) + '-' + w.slice(3) : w) + ' (or the word itself: no split)', 'aria-label': 'Split points of ' + w,
          oninput: ev => { edits.set(w, ev.target.value.trim().toLowerCase()); box.classList.toggle('bad', !!ev.target.value.trim() && !validBreak(w, ev.target.value.trim().toLowerCase())); } });
        return h('label.splitrow', {}, h('span.splitword', w), box, h('span.hint', n > 1 ? `used in ${n} entries and theme names` : ''));
      }));
  };
  input.addEventListener('input', draw); draw();
  const check = () => {
    const todo = [];
    for (const w of longWords(input.value.trim())) {
      if (!edits.has(w)) continue;
      const v = edits.get(w);
      if (!v) { if (breakOf(w) !== undefined) throw Error(`Split points of "${w}": write the word itself to keep it whole, or its hyphenated form.`); continue; }
      if (!validBreak(w, v)) throw Error(`Split points of "${w}": "${v}" does not spell the word (put hyphens between its letters, nothing else).`);
      if (P.breaks?.[w] !== v) todo.push([w, v]);
    }
    return () => { for (const [w, v] of todo) { P.breaks ||= {}; P.breaks[w] = v; } if (todo.length) setBreaks(P.breaks); return todo.length; };
  };
  return { node: field('Split points', view, `${hint}. Hyphens where the word may split (dis-cov-er); the word itself keeps it whole. A change applies to every entry and theme name with that word.`), check };
}

export async function editTheme(t, isNew = false) {
  const P = A.P;
  const w = { ...t, region: [...t.region] };
  const parentPick = themePicker('(top level)');
  parentPick.input.value = (t.parent && P.ix.theme.get(t.parent)?.name) || '';   // a parent that does not exist shows as none (it threw here); Save then puts the theme at the top level
  const f = {
    name: h('input', { value: w.name }),
    note: h('textarea', { rows: 3 }, w.note),
    tkind: select(THEME_KINDS.map(k => [k, k]), w.tkind || 'category'),
    rule: h('input', { value: w.rule || '', placeholder: RULE_PLACEHOLDER }),
    pop: select(POPULARITY_OPTS, w.pop || 0),
    ident: select(IDENT_HELP.map((l, v) => [v, l]), w.ident || 0),
    locked: select([['auto', 'Follow the kind (locked for wordplay, compound and language-specific)'], ['locked', 'Locked: show exactly the linked word'], ['free', 'Allowed: regional and family words may stand in']], w.locked === undefined ? 'auto' : w.locked ? 'locked' : 'free'),
  };
  const flags = ['enabled', 'group', 'complete', 'adult', 'offensive', 'tm', 'lang', 'foreign', 'starter', 'nameOk'];   // adult, offensive, trademark, language: the order of the Export window (themes have no sensitive flag since 2026-11-27: First level 31)
  const flagLabel = { enabled: 'Enabled', group: 'Group (a folder, never played)', complete: 'Complete set (finite, fixed: months, planets)', adult: 'Adult content', offensive: 'Offensive topic (its words leave the default export)',
    tm: 'Trademark / copyright', lang: 'Language-specific (English spelling, sound or slang)', foreign: 'Foreign language (the words are mostly not English)', starter: 'Starter (age 5): the easiest mode\'s first levels', nameOk: "Words may contain the theme's own words (wordplay themes)" };
  const boxes = Object.fromEntries(flags.map(k => [k, check(flagLabel[k], w[k])]));
  const famBox = check('Same-family words may be separate answers (tenses, male/female titles, anagrams)', !!w.familyOk, { title: 'familyOk: the family-pair check skips this theme. Only for themes where the form of the word is the point. This theme only (not inherited); generation never sets it.' });
  const regionBoxes = REGIONS.map(c => check(c, w.region.includes(c), { 'data-c': c }));
  // Level fields (model.js): First level per game mode (blank = anywhere), with "same for all" copying the easy box; Must appear in levels, comma-separated per mode.
  const flBoxes = firstLevelBoxes(w.firstLevel), ml0 = hasMustLevels(w) ? w.mustLevels : [[], [], []];
  const mlBox = MODES.map((m, i) => h('input.levels', { value: ml0[i].join(', '), placeholder: 'e.g. 5, 12', 'aria-label': 'Must appear in levels, ' + m, style: 'width:9em' }));
  let splits = null;
  const body = h('div.form', {},
    field('Name', f.name),
    (splits = splitsField(P, f.name, 'Where the game may break the long words of this name across lines')).node,
    field('Parent theme', parentPick.node, 'Leave empty for a top-level group.'),
    h('div.flags', [...Object.values(boxes), famBox]),
    regionBox(regionBoxes, 'Region-specific', 'Tick the countries the theme is mainly known in (US states, British politics).', w.region.filter(c => !REGIONS.includes(c))),
    h('div.hint.flaghelp', {}, ['adult', 'offensive', 'tm', 'lang', 'foreign'].map(k => h('div', {}, FLAG_HELP[k]))),
    field('First level', flBoxes.node, `The first level of each game mode the theme may appear at; blank = anywhere. A sensitive topic (religion, politics, death) starts at ${SENSITIVE_START}. Otherwise set only when Simon asks.`),
    field('Must appear in levels', levelRow(mlBox), 'Levels of each game mode in which the game must show the theme, comma-separated (5, 12); blank = none. Set only when Simon asks.'),
    field('Kind', f.tkind, 'category = kinds of one thing; place; property = members share an attribute; wordplay = chosen by spelling or sound; compound = members combine with a shared word; people = real people by name; name = given names or surnames as words.'),
    field('Rule', f.rule, RULE_HELP),
    field('Word substitution', f.locked, 'Whether the game may show a regional, spelling or alias word in place of the one linked (US word for a UK player). Locked themes always show the linked word.'),
    field('Theme popularity', f.pop, 'How familiar and appealing the theme is for a general player (1 most popular ... 5 least). How hard a theme is to work out is its identifiability.'),
    field('Identifiability', f.ident, 'How easily a player works out the theme from its members (1 obvious ... 5 obscure). Wordplay themes and broad themes ("things made of metal") rate high even when their words are easy.'),
    field('Note', f.note, 'Shown to the word generator and to people. For complete sets, list the exact members.'),
    !isNew && h('p.hint', {}, `${plural(themeStats(P, t.id).entries, 'entry')} linked. Flags belong to this theme only: sub-themes do not inherit them.`));
  return dialog(isNew ? 'New theme' : 'Theme: ' + t.name, body, [
    { label: 'Cancel' },
    !isNew && { label: 'Delete', action: async () => {
      if (!confirm(`Delete "${t.name}"? Its sub-themes move up a level and words stay but lose this link.`)) return false;
      const touch = deleteTheme(P, t.id); markRev(touch.entries); if (A.sel === t.id) A.sel = t.parent; A.changed(touch); } },
    { label: 'Save', primary: true, action: () => {
      const name = cleanText(f.name.value).trim();   // one written form (ISSUES B47)
      if (!name) throw Error('A theme needs a name.');
      if (themeNameChars(name)) throw Error(`A theme name cannot have ${themeNameChars(name)} (the outline format uses it).`);
      if (P.themes.some(x => x !== t && x.name.toLowerCase() === name.toLowerCase())) throw Error('Another theme already has this name.');
      const writeSplits = splits.check();   // split points of the name's long words (P.breaks): checked here, so a bad form stops the save; written below, once nothing can refuse it
      const pname = parentPick.input.value.trim(), parent = pname ? parentPick.get() : null;
      if (pname && !parent) throw Error('Parent theme not found.');
      if (parent && !isNew && (parent === t.id || isAncestor(P, t.id, parent))) throw Error('A theme cannot be inside itself.');   // a new theme has no id yet: its placeholder id ("theme") refused the parent whose id is theme (ISSUES B58)
      Object.assign(w, { name, note: f.note.value.trim(), pop: +f.pop.value, ident: +f.ident.value });
      const tk = f.tkind.value, rule = f.rule.value.trim();
      if (tk === 'compound' && !/^compound-(end|start):./.test(rule)) throw Error('A compound theme needs a rule: compound-end:<word> or compound-start:<word>.');
      if (tk === 'wordplay' || tk === 'compound') { const why = ruleProblem(rule, id => P.ix.theme.has(id)); if (why) throw Error(why); }   // the id as it is written, as the Checks ask (rule-theme); the game itself does not mind the case
      if (tk === 'category') delete w.tkind; else w.tkind = tk;
      if ((tk === 'wordplay' || tk === 'compound') && rule) w.rule = rule; else delete w.rule;
      for (const k of flags) w[k] = boxes[k].querySelector('input').checked;
      if (!w.starter) delete w.starter;   // written only when true
      { const fl = flBoxes.read();
        const ml = mlBox.map((b, i) => { const ps = b.value.split(/[\s,]+/).filter(Boolean); const bad = ps.find(s => !/^\d+$/.test(s) || +s < 1); if (bad) throw Error(`Must appear in levels, ${MODES[i]}: "${bad}" is not a whole number of 1 or more.`); return [...new Set(ps.map(Number))].sort((a, b) => a - b); });
        ml.forEach((l, i) => { const low = fl[i] == null ? [] : l.filter(v => v < fl[i]); if (low.length) throw Error(`Must appear in levels, ${MODES[i]}: ${low.join(', ')} ${low.length === 1 ? 'is' : 'are'} below the first ${MODES[i]} level ${fl[i]}.`); });
        if (fl.some(v => v != null)) w.firstLevel = fl; else delete w.firstLevel;
        if (ml.some(l => l.length)) w.mustLevels = ml; else delete w.mustLevels; }
      w.region = mergeRegions(t.region, regionBoxes.filter(b => b.querySelector('input').checked).map(b => b.querySelector('input').dataset.c));
      const oldParent = t.parent;
      writeSplits();
      Object.assign(t, w, { parent: oldParent });
      if (!w.tkind) delete t.tkind;
      if (!w.rule) delete t.rule;
      if (!w.firstLevel) delete t.firstLevel; if (!w.mustLevels) delete t.mustLevels;
      if (f.locked.value === 'auto') delete t.locked; else t.locked = f.locked.value === 'locked';
      if (famBox.querySelector('input').checked) t.familyOk = true; else delete t.familyOk;
      if (isNew) { t.id = uniqueThemeId(P, slug(name)); P.themes.push(t); reindexThemes(P); moveTheme(P, t.id, parent); A.sel = t.id; if (parent) A.open.add(parent); }
      else if ((parent || null) !== (oldParent || null)) { reindexThemes(P); moveTheme(P, t.id, parent); if (parent) A.open.add(parent); }
      A.changed({ themes: true });
    } },
  ].filter(Boolean), { wide: true });
}

export const addTheme = parentId => editTheme(Object.assign(newTheme('', parentId || null), { name: '' }), true);

// ---------- entry ----------

export async function editEntry(e, { isNew = false } = {}) {
  const P = A.P;
  const w = { ...e, region: [...e.region], typ: { ...e.typ }, show: { ...e.show } };
  const f = {
    text: h('input', { value: w.text, autofocus: true }),
    gloss: h('input', { value: w.gloss, placeholder: 'only if the text has other meanings, e.g. donkey' }),
    pos: select(POS, w.pos), type: select(TYPES.map(t => [t, `${t} — ${TYPE_HELP[t]}`]), w.type),
    fam: select(FAMILIARITY_OPTS, w.fam), status: select(STATUS.map(s => [s, `${s} — ${STATUS_HELP[s]}`]), w.status),
    note: h('textarea', { rows: 2 }, w.note), kind: select(ALIAS_KINDS.map(k => [k, k || '(not an alias)']), w.aliasKind),
  };
  const flags = { enabled: 'Enabled', adult: 'Adult', offensive: 'Offensive', tm: 'Trademark / copyright', starter: 'Starter (age 5)' };   // the order of the Export window (no sensitive since 2026-11-27: First level 31)
  const flBoxes = firstLevelBoxes(w.firstLevel);   // roots only: an alias follows its root
  const boxes = Object.fromEntries(Object.keys(flags).map(k => [k, check(flags[k], w[k])]));
  const regionBoxes = REGIONS.map(c => check(c, w.region.includes(c), { 'data-c': c }));

  // alias target: text box + datalist of matching entries ("text (meaning) #id")
  const aliasList = h('datalist', { id: 'al' + listSeq });
  const aliasInput = h('input', { list: 'al' + listSeq++, placeholder: 'type a word, pick from the list' });
  const labelOf = x => `${x.text}${x.gloss ? ' (' + x.gloss + ')' : ''} #${x.id}`;
  const root0 = w.aliasOf && P.ix.entry.get(w.aliasOf);
  if (root0) aliasInput.value = labelOf(root0);
  aliasInput.addEventListener('input', () => {
    const q = aliasInput.value.toLowerCase().replace(/ #\d+$/, '');
    aliasList.replaceChildren(...(q.length < 2 ? [] : P.entries.filter(x => x !== e && !x.aliasOf && x.text.toLowerCase().startsWith(q)).slice(0, 12).map(x => h('option', { value: labelOf(x) }))));
  });

  // Related words (kin): root entries of the same word family in other themes (DESIGN-entries.md 3.7). Kept on both entries; applied at save.
  const kin = [...(e.kin || [])];
  // Another entry's window, opened from this one, can change this entry's stored kin (kin is kept on both words). kinBase is the stored list this
  // window's copy started from; syncKin takes over what changed in the store and keeps this window's own edits (ISSUES B31).
  let kinBase = [...kin];
  const syncKin = () => { const now = e.kin || []; kin.splice(0, kin.length, ...rebaseList(kin, kinBase, now)); kinBase = [...now]; drawKin(); };
  const kinList = h('datalist', { id: 'kl' + listSeq });
  const kinInput = h('input', { list: 'kl' + listSeq++, placeholder: 'type a word, pick from the list' });
  kinInput.addEventListener('input', () => {
    const q = kinInput.value.toLowerCase().replace(/ #\d+$/, '');
    kinList.replaceChildren(...(q.length < 2 ? [] : P.entries.filter(x => x !== e && !x.aliasOf && !kin.includes(x.id) && x.text.toLowerCase().startsWith(q)).slice(0, 12).map(x => h('option', { value: labelOf(x) }))));
  });
  const kinBox = h('div.kin');
  const kinRow = id => {
    const k = P.ix.entry.get(id), n = k ? Object.keys(k.typ).length : 0;
    return h('div.row', {},
      h('a', { href: '#', onclick: async ev => { ev.preventDefault(); if (!k) return; await editEntry(k); syncKin(); } }, k ? labelOf(k).replace(/ #\d+$/, '') : '#' + id + ' (missing)'),
      k && ` · ${n} theme${n === 1 ? '' : 's'} `,
      h('button.link', { type: 'button', title: 'Remove this kin', onclick: () => { kin.splice(kin.indexOf(id), 1); drawKin(); } }, '✕'));
  };
  const drawKin = () => kinBox.replaceChildren(
    ...(kin.length ? kin.map(kinRow) : [h('p.hint', 'None.')]),
    h('div.row', {}, h('span.picker', {}, kinInput, kinList), h('button', { type: 'button', onclick: () => {
      const m = kinInput.value.match(/#(\d+)$/), k = m && P.ix.entry.get(+m[1]);
      if (!k || k === e) return toast('Pick a word from the list.', true);
      if (k.aliasOf) return toast('Pick the root entry, not an alias.', true);
      if (!kin.includes(k.id)) kin.push(k.id);
      kinInput.value = ''; drawKin();
    } }, 'Add kin')));
  drawKin();
  const kinBlock = !w.aliasOf && h('div', {}, h('h3', 'Related words (kin)'),
    h('p.hint', 'The same word family in other themes (joy in emotions, joyful in happy words). The game never puts kin in one level. Stored on both words.'), kinBox);

  // Has anything been changed since the dialog opened? (Used to ask before leaving for a theme.)
  const sig = () => JSON.stringify([f.text.value, f.gloss.value, f.pos.value, f.type.value, f.fam.value, f.status.value, f.note.value, f.kind.value, aliasInput.value,
    Object.values(boxes).map(b => b.querySelector('input').checked), regionBoxes.map(b => b.querySelector('input').checked), flBoxes.sig(), w.typ, w.show, kin.filter(id => !kinBase.includes(id)), kinBase.filter(id => !kin.includes(id))]);   // kin: this window's own edits only
  const initialSig = sig();
  const linksBox = h('div.links');
  const addPick = themePicker('add a theme…', { groups: false });
  const drawLinks = () => {
    const rootId = (() => { const m = aliasInput.value.match(/#(\d+)$/); return m ? +m[1] : 0; })();
    const root = rootId && P.ix.entry.get(rootId);
    const ids = new Set([...Object.keys(w.typ), ...(root ? Object.keys(root.typ) : [])]);
    linksBox.replaceChildren(
      ids.size ? h('table.links', {}, h('tr', {}, h('th', 'Theme'), h('th', root ? 'Typicality here (auto = harder of root and own)' : 'Typicality in this theme'), h('th', { title: 'What the theme shows the player instead of the full text, e.g. sun for sun hat in hats. Leave empty to show the full text.' }, 'Shown as'), h('th')),
        [...ids].map(tid => {
          const inherited = !!root && !(tid in w.typ);
          const own = tid in w.typ;
          return h('tr', { class: inherited ? 'inherited' : '' },
            h('td', {}, h('a', { href: '#', title: pathOf(P, tid).join(' > '), onclick: async ev => {
              ev.preventDefault();
              if (!P.ix.theme.has(tid)) return;
              const dlg = ev.target.closest('dialog');
              if (sig() !== initialSig) {
                // Unsaved edits: offer to save them, drop them, or stay.
                const choice = await dialog('Unsaved changes', h('p', 'You have changed this entry. Save before going to the theme?'), [
                  { label: 'Stay', action: () => 'stay' },
                  { label: 'Discard changes', action: () => 'discard' },
                  { label: 'Save and go', primary: true, action: () => { save(); return 'save'; } },   // a validation error stays in the prompt
                ]);
                if (choice !== 'save' && choice !== 'discard') return;
              }
              A.sel = tid; openPath(tid); A.filter = '';
              dlg.dispatchEvent(new Event('cancel'));   // closes the entry dialog
              A.render();
            } }, P.ix.theme.get(tid)?.name || tid + ' (missing)'), inherited && h('span.hint', ' from root (links live on the root)')),
            h('td', {}, inherited ? select(TYPICALITY_OPTS, root.typ[tid] || 0, { disabled: true }) : select(TYPICALITY_OPTS, w.typ[tid] || 0, { onchange: ev => { w.typ[tid] = +ev.target.value; } })),
            h('td', {}, own && h('input.shown', { value: w.show[tid] || '', placeholder: 'full text', size: 14, oninput: ev => { const v = cleanText(ev.target.value).trim(); if (v) w.show[tid] = v; else delete w.show[tid]; } })),
            h('td', {}, (own || !root) && h('button.link', { type: 'button', title: 'Unlink', onclick: () => { delete w.typ[tid]; delete w.show[tid]; drawLinks(); } }, '✕')));
        })) : h('p.hint', 'Not linked to any theme yet.'),
      root ? h('p.hint', 'An alias holds no links of its own: the themes are those of the root. Edit the root to link a theme.') : h('div.row', {}, addPick.node, h('button', { type: 'button', onclick: () => {
        const tid = addPick.get();
        if (!tid) return toast('Pick a theme from the list.', true);
        if (!(tid in w.typ)) w.typ[tid] = 0;
        addPick.input.value = ''; drawLinks();
      } }, 'Link')));
  };
  aliasInput.addEventListener('change', drawLinks);
  drawLinks();

  const aliases = P.entries.filter(a => a.aliasOf === e.id);
  // "This is an alias of" (for an alias) and "Aliases of this entry" (for a root) sit in one place, under Themes; only the one that applies shows.
  const rootEntry = () => { const m = aliasInput.value.match(/#(\d+)$/); return m && P.ix.entry.get(+m[1]); };
  const rootLabel = () => { const r = rootEntry(); return r ? r.text + (r.gloss ? ` (${r.gloss})` : '') : ''; };
  const rootLink = h('a', { href: '#', onclick: async ev => {
    ev.preventDefault();
    const r = rootEntry();
    if (!r) return toast('Pick the root entry first.', true);
    await editEntry(r); syncKin();   // the window records its own edit: a second A.changed() here rebuilt every index (ISSUES E15)
  } }, rootLabel());
  const picker = field('Pick the root entry', aliasInput, 'An alias takes its themes from its root and holds no link of its own (Checks: alias-links). To show the alias\'s word in a theme, link the root and give that link a shown text. An alias has its own flags and familiarity. Spelling = same word spelled differently (color/colour); regional = the same thing under another regional word (sidewalk/pavement); synonym = a strict substitute that is always the same answer (besan/gram flour). A near match in meaning (sofa/couch) is an entry of its own, with a synonym group in the theme.');
  const linkRow = h('div.row', {}, rootLink, h('button.link', { type: 'button', onclick: () => { picker.hidden = !picker.hidden; } }, 'change'));
  picker.hidden = !!w.aliasOf;
  linkRow.hidden = !w.aliasOf;
  aliasInput.addEventListener('change', () => { rootLink.textContent = rootLabel(); linkRow.hidden = !rootEntry(); });
  const aliasSection = h('div', {}, h('h3', 'This is an alias of'), linkRow, picker, aliasList, field('Alias kind', f.kind));
  const aliasesList = h('div', {}, h('h3', 'Aliases of this entry'), aliases.map(a => h('div.row', {},
    h('a', { href: '#', onclick: async ev => { ev.preventDefault(); await editEntry(a); syncKin(); } }, a.text),
    ` ${a.aliasKind || '?'}${a.region.length ? ' · ' + a.region.join('/') : ''} · familiarity ${a.fam || '?'}`)));
  // A root that has aliases cannot become one; a root without any gets a link that reveals the field.
  const revealer = h('div.row', {}, h('button.link', { type: 'button', onclick: () => { revealer.replaceWith(aliasSection); picker.hidden = false; } }, 'Make this an alias of another entry…'));
  const aliasBlock = w.aliasOf ? aliasSection : aliases.length ? aliasesList : revealer;
  const zv = freqLoaded() && w.text ? zipf(w.text) : undefined;
  const splits = splitsField(P, f.text, 'Where the game may split this word into two halves or wrap it in a balloon');

  const body = h('div.form', {},
    h('div.two', {}, field('Text (as written, with capitals)', f.text), field('Meaning/context', f.gloss)),
    h('div.two', {}, field('Part of speech', f.pos), field('Type', f.type)),
    h('div.two', {}, field('Familiarity (the word itself)', f.fam, zv === undefined ? '' : zv === null ? 'Not in the frequency list.' : `Zipf frequency ${zv.toFixed(1)} (4+ common, 3 uncommon, 2 rare).`), field('Status', f.status, isNew ? 'A word added here is not a reviewed one: choose rev once it is checked (the commit gate takes an added or changed word only as rev).' : 'Saving a change sets rev, since an edit by hand is a review, unless you choose a status here.')),
    splits.node,
    h('div.flags', Object.values(boxes)),
    regionBox(regionBoxes, 'Region-specific', 'Tick the countries the word is mainly known in (lorry, pavement).', w.region.filter(c => !REGIONS.includes(c))),
    h('div.hint.flaghelp', {}, ['adult', 'offensive', 'tm'].map(k => h('div', {}, FLAG_HELP[k]))),
    w.aliasOf ? h('p.hint', 'First level: an alias follows its root.') : field('First level', flBoxes.node, `The first level of each game mode the word may appear at; blank = anywhere. ${FLAG_HELP.late}`),
    h('h3', 'Themes'), linksBox,
    aliasBlock,
    kinBlock,
    !e.aliasOf && !isNew && h('div.row', {}, h('button', { type: 'button', onclick: async () => {
      const a = Object.assign(entryDefaults(), { aliasOf: e.id, aliasKind: 'synonym', pos: e.pos, type: e.type });
      await editEntry(a, { isNew: true }); syncKin();
    } }, '+ Add alias')),
    field('Note', f.note));

  const save = () => {
    const text = cleanText(f.text.value).trim();   // one written form: a pasted curly apostrophe becomes the straight one (ISSUES B47)
    if (!text) throw Error('The word cannot be empty.');
    const gloss = cleanText(f.gloss.value).trim();
    const dup = sameText(P, text).find(x => x !== e && (x.gloss || '').toLowerCase() === gloss.toLowerCase());
    if (dup) throw Error(`"${text}${gloss ? ' (' + gloss + ')' : ''}" already exists. Give each a meaning/context to tell them apart.`);
    const others = sameText(P, text).filter(x => x !== e);
    if (others.length && !gloss) throw Error(`"${text}" already exists with another meaning; give this one a meaning/context.`);
    const m = aliasInput.value.match(/#(\d+)$/);
    const aliasOf = aliasInput.value.trim() ? (m ? +m[1] : -1) : 0;
    if (aliasOf === -1 || (aliasOf && !P.ix.entry.get(aliasOf))) throw Error('Pick the alias target from the list.');
    if (aliasOf && P.ix.entry.get(aliasOf).aliasOf) throw Error('Point the alias at the root entry, not at another alias.');
    if (aliasOf && aliasOf === e.id) throw Error('An entry cannot be an alias of itself.');
    if (aliasOf && Object.keys(w.typ).length) throw Error('An alias holds no links of its own: unlink it from its themes (✕) and link the root instead.');
    { const tid = Object.keys(w.typ).find(tid => !(w.typ[tid] >= 1 && w.typ[tid] <= 5)); if (tid) throw Error(`Choose the typicality in "${P.ix.theme.get(tid)?.name || tid}" (1 to 5).`); }
    if (aliasOf && e.id && P.entries.some(a => a.aliasOf === e.id)) throw Error('This entry has aliases of its own; move them first.');
    const writeSplits = splits.check();   // split points of the text's long words (P.breaks): checked before the entry changes, so a bad form stops the save
    const fl = aliasOf ? null : flBoxes.read();   // the last thing that can refuse the save: nothing is written before it
    writeSplits();
    // An edit by hand is a review (js/review.js): what this save changes gets status rev, the entry itself unless a status was chosen here.
    const statusWas = e.status, changedOf = watch([!isNew && e, aliasOf && P.ix.entry.get(aliasOf), ...[...new Set([...(e.kin || []), ...kin])].map(id => P.ix.entry.get(id))]);
    Object.assign(w, { text, gloss, pos: f.pos.value, type: f.type.value, fam: +f.fam.value, status: f.status.value, note: f.note.value.trim(), aliasOf,
      aliasKind: aliasOf ? (f.kind.value || 'synonym') : '' });
    for (const k of Object.keys(flags)) w[k] = boxes[k].querySelector('input').checked;
    w.firstLevel = fl && fl.some(v => v != null) ? fl : null;   // firstLevel lives on roots; an entry that becomes an alias drops it
    w.region = mergeRegions(e.region, regionBoxes.filter(b => b.querySelector('input').checked).map(b => b.querySelector('input').dataset.c));
    const unlinked = isNew ? [] : Object.keys(e.typ).filter(tid => !(tid in w.typ));
    const kinOld = e.kin || [];
    delete w.kin;
    Object.assign(e, w);
    for (const tid of unlinked) unlinkEntry(P, e, tid);   // also drops its form used, name allowance and synonym groups there; made an alias of a root of that theme, the root takes its place in the groups
    if (e.aliasOf && Object.keys(e.use || {}).length) e.use = {};   // an alias uses no form (alias-links)
    if (isNew) { e.id = P.nextId++; e.kin = []; P.entries.push(e); }
    const kinTouched = [...new Set([...kinOld, ...kin])].map(id => P.ix.entry.get(id)).filter(Boolean);
    for (const k of kinTouched) setKin(P, e, k, kin.includes(k.id));
    if (e.aliasOf && e.kin.length) { const r = P.ix.entry.get(e.aliasOf); kinTouched.push(r); moveKin(P, e, r); }   // kin lives on the root
    { const ch = changedOf(); markRev(ch.filter(x => x !== e)); if (ch.includes(e) && e.status === statusWas) e.status = 'rev'; }
    A.changed({ entries: [e, ...kinTouched] });   // its aliases are re-filed with it
  };
  return dialog(isNew ? 'New entry' : `Entry: ${e.text}${e.gloss ? ' (' + e.gloss + ')' : ''}`, body, [
    { label: 'Cancel' },
    !isNew && { label: 'Delete', action: () => { if (!confirm(`Delete "${e.text}"?`)) return false; const changedOf = watch(nearEntry(P, e)), touch = deleteEntry(P, e); markRev(changedOf()); A.changed(touch); } },   // its aliases, kin and the words that showed it change with it
    { label: 'Save', primary: true, action: save },
  ].filter(Boolean), { wide: true });
}

// ---------- add words ----------

export async function bulkAdd(tid) {
  const P = A.P, t = P.ix.theme.get(tid);
  const ta = h('textarea', { rows: 12, placeholder: 'One word per line.\nOptional extras after |  :  meaning | familiarity | typicality (each 1 to 5)\n  ass | donkey | 1 | 2' });
  const d = { pos: select(POS, 'noun'), type: select(TYPES, 'common'), fam: select(FAMILIARITY_OPTS, 0), typicality: select(TYPICALITY_OPTS, 0) };
  const body = h('div.form', {}, h('p', {}, `Adding to "${t.name}". Words that already exist are just linked.`), ta,
    h('div.two', {}, field('Part of speech', d.pos), field('Type', d.type)), h('div.two', {}, field('Familiarity', d.fam), field('Typicality in this theme', d.typicality)));
  return dialog('Add words', body, [{ label: 'Cancel' }, { label: 'Add', primary: true, action: () => {
    let added = 0, linked = 0; const problems = [], touched = [], viaRoot = [];
    const { rows, errors } = parseWordLines(ta.value);   // every line is checked before anything changes (ISSUES B32)
    if (errors.length) throw Error(`Nothing was added. ${errors.slice(0, 5).join('. ')}${errors.length > 5 ? `. And ${errors.length - 5} more.` : '.'}`);
    if (!+d.typicality.value && rows.some(r => !r.typ)) throw Error('Nothing was added. Choose the typicality in this theme (1 to 5) under the list, or give it on each line.');   // ISSUES B33
    for (const { text, gloss, fam, typ } of rows) {
      const same = sameText(P, text), hit = same.find(x => (x.gloss || '').toLowerCase() === gloss.toLowerCase());
      if (hit) { const m = linkTarget(P, hit); if (m !== hit) viaRoot.push(text); if (!(tid in m.typ)) { m.typ[tid] = typ || +d.typicality.value; markRev([m]); touched.push(m); linked++; } continue; }   // an alias holds no links: its root is linked
      if (same.length && !gloss) { problems.push(text); continue; }
      const en = addEntry(P, text, { gloss, pos: d.pos.value, type: d.type.value, fam: fam || +d.fam.value, typ: { [tid]: typ || +d.typicality.value } });
      indexEntry(P, en); touched.push(en); added++;   // filed at once: a later line may repeat it; named in the touch so the theme is recounted (ISSUES B25)
    }
    A.changed({ entries: touched });
    toast(`${plural(added, 'word')} added, ${linked} linked` + (viaRoot.length ? `; ${viaRoot.join(', ')} ${viaRoot.length === 1 ? 'is an alias' : 'are aliases'}: the root was linked` : '') + (problems.length ? `; need a meaning/context: ${problems.join(', ')}` : ''), problems.length > 0);
  } }], { wide: true });
}

// ---------- generate ----------

export async function generate(tid) {
  const P = A.P, t = P.ix.theme.get(tid);
  const f = {
    model: select(MODELS, getModel()), n: h('input', { type: 'number', value: 20, min: 4, max: 80 }),
    spread: select([['even', 'spread across easy, medium, hard'], ['easy', 'well-known words first'], ['hard', 'harder words']], 'even'),
    extra: h('input', { placeholder: 'optional, e.g. include some tropical ones' }),
  };
  const out = h('div.gen');
  let result = null;
  const run = async (st, signal) => {   // signal: aborted by Stop or Esc while the request runs (dom.js dialog)
    setModel(f.model.value);
    st.textContent = 'Asking Claude…'; st.classList.remove('err');
    const r = await generateWords(P, t, { n: +f.n.value || 20, spread: f.spread.value, extra: f.extra.value, model: f.model.value, signal });
    result = r.entries.map(x => ({ ...x, take: true }));
    st.textContent = `${plural(result.length, 'entry')} · cost $${r.cost.toFixed(3)}`;
    draw();
    return false;
  };
  const clamp = n => Math.max(1, Math.min(5, Math.round(+n) || 3));
  const draw = () => {
    out.replaceChildren(h('table.gen', {}, h('tr', {}, h('th'), h('th', 'Word'), h('th', 'pos'), h('th', 'type'), h('th', 'familiarity'), h('th', 'typicality'), h('th', 'flags'), h('th', 'aliases')),
      result.map(x => {
        const exists = sameText(P, x.text).find(o => (o.gloss || '').toLowerCase() === (x.gloss || '').toLowerCase());
        return h('tr', { class: exists ? 'exists' : '' },
          h('td', {}, h('input', { type: 'checkbox', checked: x.take, onchange: ev => { x.take = ev.target.checked; } })),
          h('td', {}, x.text, x.gloss && h('span.hint', ` (${x.gloss})`), exists && h('span.hint', ' · exists, will be linked')),
          h('td', x.pos.slice(0, 3)), h('td', x.type), h('td', clamp(x.familiarity)), h('td', clamp(x.typicality)),
          h('td', ['adult', 'level31', 'tm', 'offensive'].filter(k => x[k]).map(k => k === 'level31' ? '31+' : k[0].toUpperCase()).join(' ') + (x.region.length ? ' ' + x.region.join('/') : '')),
          h('td', x.aliases.map(a => `${a.text} (${a.kind}${a.region.length ? ' ' + a.region.join('/') : ''}, ${clamp(a.familiarity)})`).join(', ')));
      })));
  };
  const add = () => {
    let created = 0, linked = 0; const touched = [];
    for (const x of result.filter(r => r.take)) {
      const text = cleanText(x.text).trim(); if (!text) continue;   // one written form (a reply often has curly apostrophes: ISSUES B47)
      const gloss = cleanText(x.gloss || '').trim();
      let root = sameText(P, text).find(o => (o.gloss || '').toLowerCase() === gloss.toLowerCase());
      if (root) {   // an existing word (or one of its alias family) is linked if no member of the family is in the theme yet; an alias is linked through its root
        const fam = root.aliasOf ? P.ix.entry.get(root.aliasOf) : root;
        if (![fam, ...P.entries.filter(a => a.aliasOf === fam.id)].some(m => tid in m.typ)) { const m = linkTarget(P, root); m.typ[tid] = clamp(x.typicality); markRev([m]); touched.push(m); linked++; }
        root = fam;
      } else {
        root = addEntry(P, text, { gloss, pos: x.pos, type: x.type, fam: clamp(x.familiarity), adult: x.adult, firstLevel: x.level31 ? [SENSITIVE_START, SENSITIVE_START, SENSITIVE_START] : null, tm: x.tm, offensive: x.offensive, region: x.region,
          status: 'gen', typ: { [tid]: clamp(x.typicality) } });
        indexEntry(P, root); touched.push(root); created++;   // named in the touch so the theme is recounted (ISSUES B25)
      }
      for (const a of x.aliases) {
        const at = cleanText(a.text).trim(), ag = cleanText(a.gloss || '').trim(); if (!at || at.toLowerCase() === text.toLowerCase()) continue;
        if (sameText(P, at).some(o => (o.gloss || '').toLowerCase() === ag.toLowerCase())) continue;
        const al = addEntry(P, at, { gloss: ag, pos: root.pos, type: root.type, fam: clamp(a.familiarity), aliasOf: root.id, aliasKind: a.kind, region: a.region, status: 'gen',
          adult: root.adult, tm: root.tm, offensive: root.offensive });
        indexEntry(P, al); touched.push(al); created++;   // the alias follows its root's links; a family has only one member linked in a theme
      }
    }
    A.changed({ entries: touched });
    toast(`${plural(created, 'entry')} added, ${linked} linked. Status "gen": review them.`);
  };
  const body = h('div.form', {}, h('p', {}, `Generate words for "${t.name}". ${getKey() ? '' : 'You need an API key: Settings.'}`),
    h('div.two', {}, field('Model', f.model), field(t.complete ? 'Words (complete set: all of them)' : 'About how many words', f.n)),
    field('Difficulty mix', f.spread), field('Extra instructions', f.extra), out);
  return dialog('Generate words', body, [
    { label: 'Close' },
    { label: 'Generate', action: run, stoppable: true },
    { label: 'Add selected', primary: true, action: () => { if (!result) throw Error('Generate first.'); add(); } },
  ], { wide: true });
}

// ---------- validation ----------

export async function showValidation() {
  const P = A.P;
  // The list is worked out when the window opens and when "Check again" is pressed (one run takes seconds on the whole library). After an edit made
  // from the window, a line above the list says it may be out of date (it stayed as it was, with no word of it: ISSUES B51).
  let issues = [], counts, at, job = null, took = '';   // job: the run in progress (its worker, when it has one)
  const sev = { error: true, warn: true, info: false };
  const kind = h('select'), head = h('div.row'), list = h('div.issues'), old = h('p.hint', { hidden: true });
  // One run, beside the page (js/checks-worker.js): the window stays usable and says that it is checking (ISSUES E11: the page froze for the
  // seconds a run takes). The library goes to the worker as the project file's text. Without a worker (a browser that cannot start one, or
  // one that fails) the run happens here, after the message is on screen.
  const runBeside = (text, freq) => new Promise((resolve, reject) => {
    const w = new Worker(new URL('./checks-worker.js', import.meta.url), { type: 'module' }); job.worker = w;
    w.onmessage = ev => { w.terminate(); ev.data.error ? reject(Error(ev.data.error)) : resolve(ev.data.issues); };
    w.onerror = ev => { w.terminate(); ev.preventDefault?.(); reject(Error(ev.message || 'the worker did not start')); };
    w.postMessage({ text, freq });
  });
  const compute = async () => {
    job?.worker?.terminate();   // a run still going is given up: only the last one counts
    const mine = job = { worker: null }, edits = A.edits, t0 = performance.now();
    old.hidden = true; head.replaceChildren(); list.replaceChildren(h('p.hint', 'Checking the whole library…'));
    await new Promise(r => setTimeout(r, 30));   // the message is drawn before any work starts
    if (job !== mine) return;
    let found, where = 'beside the page';
    try {
      let text = await serializeProjectSliced(P, () => job === mine);   // a slice at a time, as autosave makes it; null when an entry was added or deleted meanwhile
      if (job !== mine) return;
      text ??= serializeProject(P);
      found = await runBeside(text, freqLoaded() ? new URL('../data/freq-en.txt', import.meta.url).href : '');
    }
    catch (err) { if (job !== mine) return; where = 'on the page (' + err.message + ')'; found = validate(P); }
    if (job !== mine) return;
    job = null;
    issues = found.sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);
    counts = { error: 0, warn: 0, info: 0 }; issues.forEach(i => counts[i.sev]++);
    at = edits; old.hidden = true; took = `checked in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${where}`;
    const was = kind.value, kinds = [...new Set(issues.map(i => i.kind))].sort();
    kind.replaceChildren(...[['', 'all kinds'], ...kinds.map(k => [k, k])].map(([v, l]) => h('option', { value: v }, l))); kind.value = kinds.includes(was) ? was : '';
    head.replaceChildren(...['error', 'warn', 'info'].map(s => check(`${s} (${counts[s]})`, sev[s], { onchange: ev => { sev[s] = ev.target.checked; draw(); } })), kind);
    draw(); stale();   // an edit made while the run was going
  };
  const stale = () => { if (A.edits === at) return; old.hidden = false; old.replaceChildren('The library has changed since this list was made: some lines may be out of date. ', h('button.link', { type: 'button', onclick: compute }, 'Check again')); };
  const draw = () => {
    const shown = issues.filter(i => sev[i.sev] && (!kind.value || i.kind === kind.value));
    list.replaceChildren(...[h('p.hint', `${plural(shown.length, 'issue')}${shown.length > 400 ? ' (showing the first 400)' : ''}; ${took}`),
      shown.slice(0, 400).map(i => h('div.issue.' + i.sev, {}, h('span.sevtag', i.sev), ' ', i.msg, ' ',
        i.themeId && h('button.link', { type: 'button', onclick: ev => { A.sel = i.themeId; openPath(i.themeId); A.render(); ev.currentTarget.closest('dialog').dispatchEvent(new Event('cancel')); } }, 'go to theme'),   // its own window (it closed the first one on the page)
        i.entryId && h('button.link', { type: 'button', onclick: async () => { const e = P.ix.entry.get(i.entryId); if (e) { await editEntry(e); stale(); } } }, 'edit')))].flat());
  };
  const body = h('div', {}, head, old, list);
  kind.addEventListener('change', draw);
  compute();
  const closed = dialog('Checks', body, [{ label: 'Close', primary: true }], { wide: true });
  closed.then(() => { job?.worker?.terminate(); job = null; });   // a run still going when the window closes is given up
  return closed;
}

export function openPath(tid) {
  for (const t of ancestors(A.P, tid)) A.open.add(t.id);   // never loops, and stops at a missing parent (ISSUES B37)
}

// ---------- export ----------

export async function showExport() {
  const P = A.P;
  const presets = { ...PRESETS, ...(P.settings.exportPresets || {}) };
  // A preset over the defaults; minWords from the library setting unless the preset names one (I5). The screen opens on full, so it starts from full.
  const start = name => { const p = presets[name] || {}, x = Object.assign(JSON.parse(JSON.stringify(DEFAULT_EXPORT)), JSON.parse(JSON.stringify(p))); if (p.minWords === undefined) x.minWords = P.settings.minWords || 4; return x; };
  let o = start('full'), presetName = 'full';
  const info = h('div.exportinfo', 'Press Preview to see the counts and size.');
  const stale = () => { info.textContent = 'Press Preview to update.'; };
  const num = (key, label, min, max) => field(label, h('input', { type: 'number', min, max, value: o[key], onchange: ev => { o[key] = +ev.target.value; stale(); } }));
  const tick = (label, key) => check(label, o[key], { onchange: ev => { o[key] = ev.target.checked; stale(); } });
  const inc = (label, key) => check(label, o[key] !== 'exclude', { onchange: ev => { o[key] = ev.target.checked ? 'include' : 'exclude'; stale(); } });   // flag filters: ticked = include, unticked = leave out
  const preset = select(Object.keys(presets), 'full', { onchange: ev => {
    presetName = ev.target.value; o = start(presetName);
    form.replaceWith(form = build()); stale();
  } });
  const build = () => {
    o.region = fixRegion(o.region);
    if (o.region.mode === 'only') o.region.mode = 'all';
    const boxes = REGIONS.map(c => check(c, o.region.codes.includes(c), { onchange: () => set() }));
    const set = () => { o.region.codes = boxes.filter(b => b.querySelector('input').checked).map(b => b.textContent.trim()); stale(); };
    const all = on => { boxes.forEach(b => { b.querySelector('input').checked = on; }); set(); };
    const lock = () => { const off = o.region.mode === 'all'; boxes.forEach(b => { b.querySelector('input').disabled = off; }); both.forEach(b => { b.disabled = off; }); };
    const both = [h('button.link', { type: 'button', onclick: () => all(true) }, 'all'), h('button.link', { type: 'button', onclick: () => all(false) }, 'none')];
    const mode = check('Include region-specific words and themes', o.region.mode === 'all', { onchange: ev => { o.region.mode = ev.target.checked ? 'all' : 'exclude'; lock(); stale(); } });
    const region = h('div.regionbox', {}, mode,
      h('div.hint', 'If unticked, leave out words and themes tagged with any of these regions:'), h('div.chips', [...both, ...boxes]));
    lock();
    return h('div.form', {},
      h('div.two', {}, inc('Include adult content', 'adult'), inc('Include offensive words (off by default)', 'offensive'), inc('Include trademark / copyright', 'tm'), inc('Include language-specific themes', 'lang')),
      region,
      h('div.two', {}, tick('Include synonyms (couch / sofa)', 'synonyms'), tick('Include spelling variants (color / colour)', 'spellings'), tick('Include unrated words', 'unrated'), tick('Zipf frequency column', 'zipf'), tick('Meanings', 'gloss'), tick('Notes', 'notes')),
      h('div.two', {}, num('recMin', 'Easiest difficulty to include', 1, 5), num('recMax', 'Hardest difficulty to include', 1, 5), num('minWords', 'Minimum words per theme', 1, 20), num('maxEntryWords', 'Longest entry in words (0 = no limit)', 0, 10)),
      // The game's size cuts (GAME-CONTRACT.md "Size cuts"): on in the "Word Safari slim" preset, off elsewhere.
      h('div.hint', 'Size cuts for Word Safari (the game never reads what these leave out; see GAME-CONTRACT.md "Size cuts"):'),
      h('div.two', {}, tick('Split points only on single words (none on phrases or theme names)', 'slimBreaks'), tick('Leave out aliases the game never shows (their texts go to "known")', 'slimAliases'),
        tick('Leave out columns the game never reads (one "other" region code)', 'slimColumns')));
  };
  let form = build();
  let last = null;
  const run = async (unsaved = false) => {
    reindex(P);
    const brkErr = P.lang === 'en' && !breaksLoaded() ? 'the library has no split points' : null;   // the split points are in the library (P.breaks, since v537); English only
    let frqErr = null; if (o.zipf && P.lang === 'en' && !freqLoaded()) try { await loadFreq(); } catch (e) { frqErr = e instanceof TypeError ? 'could not fetch it; serve the folder over http' : e.message; }   // the Zipf column is zeros without the list
    last = buildExport(P, o);
    if (unsaved) last.file.lib.unsaved = true;   // the library has edits no project file holds: this export's version is not a saved version (GAME-CONTRACT.md, DESIGN.md 8.6)
    const text = JSON.stringify(last.file);
    const s = await sizeOf(text);
    const r = last.report;
    info.replaceChildren(...[h('p', {}, `${plural(r.entriesOut, 'entry')} of ${r.entriesIn.toLocaleString()} · ${plural(r.themesOut, 'theme')} of ${r.themesIn.toLocaleString()}`),
      h('p', {}, `Size ${fmtBytes(s.raw)}${s.gz ? ' · gzipped ' + fmtBytes(s.gz) : ''}`),
      brkErr && h('p.hint', `No split points (${brkErr}): this file has no break points, so the game will not hyphenate long words.`),
      frqErr && h('p.hint', `Frequency list did not load (${frqErr}): the Zipf column of this file is all zeros.`),
      r.droppedThin.length > 0 && h('p.hint', `${r.droppedThin.length} themes left out for having fewer than ${o.minWords} words after filtering.`),
      ...reportLists(r, o.minWords).map(l => h('details', {}, h('summary', {}, l.title), h('p.hint', {}, l.why), h('ul.hint', {}, l.lines.map(x => h('li', {}, x))))),
      ...r.notes.map(n => h('p.hint', n)), h('p.hint', lintLine(caseLint(P).length))].filter(Boolean));
    return text;
  };
  const body = h('div', {}, field('Preset', preset), form, info);
  return dialog('Export library', body, [
    { label: 'Close' },
    { label: 'Save as preset…', action: () => { const n = prompt('Preset name'); if (!n) return false; (P.settings.exportPresets ||= {})[n] = JSON.parse(JSON.stringify(o)); A.changed(); toast('Preset saved with the project.'); return false; } },
    { label: 'Preview', action: async () => { await run(); return false; } },
    { label: 'Download', primary: true, action: async () => {
      let unsaved = false;
      if (A.dirty) {   // the version in the file is the last saved one, so two different exports could carry the same version
        const ans = await dialog('Save the project file first?', h('p', {}, `The library has edits that are not in a project file, so this export would carry the version of the last save (v${P.lib.version}). Saving first gives it a new version.`),
          [{ label: 'Cancel', action: () => 'cancel' }, { label: 'Export anyway', action: () => 'anyway' }, { label: 'Save', primary: true, action: () => 'save' }]);
        // Saving downloads the project file. The export is a second file, and a browser lets one click start one download (the second was blocked,
        // or asked about, back to back: ISSUES B49): the window stays open and Download is pressed again for the export.
        if (ans === 'save') { A.saveFile(); info.replaceChildren(h('p', {}, `Project file saved as v${P.lib.version}. Press Download again for the export.`)); return false; }
        if (ans === 'anyway') unsaved = true; else return false;
      }
      const text = await run(unsaved);
      download(exportName(P, presetName, true).replace(/.json$/, unsaved ? '-unsaved.json' : '.json'), text);
    } },
  ], { wide: true });
}

// ---------- settings ----------

export const LANGUAGES = [['en', 'en: English'], ['pt', 'pt: Portuguese'], ['de', 'de: German'], ['es', 'es: Spanish'], ['fr', 'fr: French'], ['ja', 'ja: Japanese']];

export async function showSettings() {
  const P = A.P, S = P.settings;
  const key = h('input', { type: 'password', value: getKey(), placeholder: 'sk-ant-…', autocomplete: 'off' });
  const remember = check('Remember the key in this browser (localStorage)', !!(() => { try { return localStorage.getItem('wlb2-key'); } catch { return ''; } })());
  const f = { model: select(MODELS, getModel()), lang: select(LANGUAGES, P.lang), min: h('input', { type: 'number', value: S.minWords, min: 1 }),
    maxW: h('input', { type: 'number', value: S.maxWords, min: 1 }), maxL: h('input', { type: 'number', value: S.maxLen, min: 3 }),
    dialect: select([['', '(none)'], ...REGIONS.map(c => [c, c])], dialectOf(P)) };
  const body = h('div.form', {},
    h('h3.sect', 'General (this app, all libraries)'),
    field('Anthropic API key', key, 'Used only from this browser, straight to the Anthropic API. Kept for this session unless you tick remember.'), remember,
    field('Model for generation', f.model),
    h('h3.sect', 'Library (saved with this library)'),
    field('Language', f.lang, 'The language of the words in this library. The frequency check and the generation prompt are written for English.'),
    field('Default dialect', f.dialect, 'Which variant the word tables show when a word has regional or spelling variants (US: color, UK: colour). Only the display changes; no data moves. Each library has its own, as languages spell differently.'),
    h('div.three', {}, field('Minimum words per theme', f.min), field('Longest entry, in words', f.maxW), field('Longest entry, in letters', f.maxL)));
  return dialog('Settings', body, [{ label: 'Cancel' }, { label: 'Save', primary: true, action: () => {
    setKey(key.value, remember.querySelector('input').checked);
    setModel(f.model.value);
    P.lang = f.lang.value;
    Object.assign(S, { dialect: f.dialect.value, minWords: +f.min.value || 4, maxWords: +f.maxW.value || 4, maxLen: +f.maxL.value || 20 });
    A.changed();
  } }]);
}
