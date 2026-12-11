// App shell: loading, the theme tree, the theme view, file actions.
import { h, sig, $, select, dialog, toast, debounce, plural } from './dom.js';
import { A } from './state.js';
import { parseOutline, formatOutline, mergeOutline } from './outline.js';
import { flagKey, linkIds, placeTheme, deleteTheme, newProject, reindex, updateIndex, eff, themeStats, themeCounts, touchedThemes, themeProfile, dialectMember, themeLocked, difficultyBand, typicality, pathOf, descendants, sortDepthFirst, sortByKey, FAMILIARITY_HELP, themeDifficulty, hasFirstLevel, hasMustLevels, firstLevelText, mustLevelsText } from './model.js';
import { loadLocal, saveLocal, projectFileText, parseProject, download, pickFile, stampSave } from './store.js';
import { themeNameChars } from './validate.js';
import { loadFreq } from './freq.js';
import { editTheme, addTheme, editEntry, bulkAdd, generate, showValidation, showExport, showSettings, openPath } from './dialogs.js';
import { isAncestor, ancestors, cleanText } from './model.js';
import { allWordsView } from './allwords.js';
import { markRev } from './review.js';
import { allThemesView } from './allthemes.js';

const VERSION = '2';

// ---------- change handling ----------

let savedAt = '', held = null;   // held: the error when the library stored in the browser could not be read; autosave writes nothing until the user chooses (unreadable())
// other: another tab of this address saved the stored copy after this tab read it; autosave writes nothing until the user chooses (otherTab()).
// force: the next save writes whatever is stored (the user chose this tab's library, or the stored copy could not be read). ISSUES B52.
let other = false, force = false;
const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('wlb2-saved') : null;   // tells the other tabs at once, so a tab learns before its next edit, not after
// The save makes the library's text a slice at a time, so the page stays usable while it does (ISSUES E12: half a second held after every edit).
// asked counts the requests: a save that is still making its text when another is asked for (an edit, another library opened) gives up, and
// the new request saves. hurry: the page is going away, so the text is made at once. saveErr: why the last save failed, shown on a click.
let asked = 0, hurry = false, saveErr = '';
const autosaveRun = debounce(async () => {
  if (held || other) return renderStatus();
  const mine = asked, P = A.P;
  try {
    await saveLocal(P, A.dirty, { force, still: hurry ? null : () => asked === mine && A.P === P && !held && !other });
    force = false; saveErr = ''; savedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); tabs?.postMessage('saved');
  } catch (e) {
    if (e.changed) return;   // the request that changed it is on its way
    if (e.otherTab) stale();
    else { const why = e?.message || String(e); if (!saveErr) toast(`Autosave failed: ${why} The library is only on this screen until a save works: save a project file to keep it.`, true); saveErr = why; savedAt = 'failed'; }
  }
  renderStatus();
}, 700);
const autosave = () => { asked++; autosaveRun(); };
autosave.flush = () => { hurry = true; try { autosaveRun.flush(); } finally { hurry = false; } };
function stale() { if (other) return; other = true; renderStatus(); toast('Another tab saved this library. Autosave is off in this tab: click the status line at the top for the choices.', true); }
if (tabs) tabs.onmessage = () => stale();
addEventListener('pagehide', () => autosave.flush());

// touch names what the edit changed so only that is re-indexed (model.js updateIndex); without it every index is rebuilt.
A.changed = touch => {
  const P = A.P, ix = P.ix, k = memo || kept, inc = k?.ix === ix && touch && !touch.themes && ix?.at, dirty = inc ? touchedThemes(P, touch, new Set(k.dirty)) : null;
  updateIndex(P, touch); memo = null;
  kept = dirty && P.ix === ix && touchedThemes(P, touch, dirty) ? { ix, c: k.c, dirty } : null; A.dirty = true; A.edits++; autosave(); render(); };   // A.edits: read by the Checks window to say its list is out of date
A.render = keep => render(keep);
// An edit of one entry made by hand in a table cell: it is a review, so the entry gets status rev (js/review.js, ISSUES I44).
const edited = e => { markRev([e]); A.changed({ entries: [e] }); };

function renderStatus() {
  $('#save').textContent = held ? (A.dirty ? 'Unsaved to file · ' : '') + 'Autosave off: browser copy unreadable (click for choices)'   // never "File saved" while the browser copy is held: nothing is being kept
    : other ? (A.dirty ? 'Unsaved to file · ' : '') + 'Autosave off: another tab saved this library (click for choices)'
    : (A.dirty ? 'Unsaved to file · ' : 'File saved · ') + (savedAt === 'failed' ? 'autosave failed (click for the reason)' : savedAt ? 'autosaved ' + savedAt : '');
  const P = A.P; let themes = 0, on = 0;   // counted in loops: filter() copied the 60,000 entries on every render
  for (const t of P.themes) if (!t.group) themes++;
  for (const e of P.entries) if (e.enabled) on++;
  $('#lib').textContent = `library v${P.lib.version} · ${P.lib.modified} · ${themes.toLocaleString()} themes · ${P.entries.length.toLocaleString()} words (${on.toLocaleString()} enabled)`;
}

// ---------- tree ----------

let memo = null;   // counts() of the last render, kept until the next edit (A.changed) or another library (its indexes are another object)
let kept = null;   // the last counts and the themes edited since: only those are recounted (the indexes must still be the same object; an edit that names its themes or entries wrongly is outside that promise, as for updateIndex)
function counts() {
  if (memo?.ix === A.P.ix) return memo.c;
  const k = kept?.ix === A.P.ix ? kept : null, c = themeCounts(A.P, k && k.c, k && k.dirty); kept = null; memo = { ix: A.P.ix, c }; return c;
}
function badges(t) {
  const ef = eff(A.P, t.id), b = [];
  const add = (txt, cls, title) => b.push(h('span.badge.' + cls, { title }, txt));
  if (t.complete) add('✓', 'complete', 'Complete set');
  if (ef.adult) add('A', 'adult', 'Adult');
  if (ef.offensive) add('O', 'offensive', 'Offensive');
  { const fl = firstLevelText(t.firstLevel); if (fl) add('≥' + fl, 'sens', 'First level (easy/medium/hard): ' + fl); }
  { const ml = mustLevelsText(t.mustLevels); if (ml) add('!', 'sens', 'Must appear in levels: ' + ml); }
  if (ef.tm) add('T', 'tm', 'Trademark');
  if (ef.lang) add('L', 'lang', 'Language-specific');
  if (ef.foreign) add('F', 'lang', 'Foreign language');
  if (ef.region.length) add(ef.region.join('/'), 'region', 'Region-specific');
  return b;
}

function rowButtons(t) {
  const btn = (label, title, fn) => h('button.rb', { title, onclick: ev => { ev.stopPropagation(); fn(); } }, label);
  return h('span.acts', {},
    btn('+', 'Add a sub-theme', () => addTheme(t.id)),
    btn('✎', 'Rename', () => renameTheme(t)),
    btn('🗑', 'Delete', () => {
      if (!confirm(`Delete "${t.name}"? Its sub-themes move up a level and words stay but lose this link.`)) return;
      let touch; try { touch = deleteTheme(A.P, t.id); } catch (err) { return toast(err.message, true); }
      markRev(touch.entries); if (A.sel === t.id) A.sel = t.parent; A.changed(touch);   // the words that lose the link are changed by hand (js/review.js)
    }));
}

function renameTheme(t) {
  const input = h('input', { value: t.name });
  dialog('Rename theme', h('div.form', {}, input), [
    { label: 'Cancel' },
    { label: 'Rename', primary: true, action: () => {
      const name = cleanText(input.value).trim();
      if (!name) throw Error('A theme needs a name.');
      if (themeNameChars(name)) throw Error(`A theme name cannot have ${themeNameChars(name)} (the outline format uses it).`);
      if (A.P.themes.some(x => x !== t && x.name.toLowerCase() === name.toLowerCase())) throw Error('Another theme already has this name.');
      t.name = name; A.changed({ themes: true });
    } },
  ]);
  setTimeout(() => { input.focus(); input.select(); }, 30);
}

function setLock(on) {
  A.unlock = on;
  try { localStorage.setItem('wlb2-unlock', on ? '1' : ''); } catch {}
  const b = $('#btn-lock');
  b.textContent = on ? '🔓' : '🔒';
  b.title = on ? 'Dragging themes is on: drop on a theme to nest it, near a row edge to reorder. Click to lock.' : 'Dragging themes is off. Click to unlock.';
  renderTree();
}

// Dragging themes in the tree (only while unlocked).
let drag = null;
const zone = e => e.target.closest && e.target.closest('#tree [data-id], #tree [data-root]');
const where = (e, r) => { if (r.dataset.root) return 'root'; const b = r.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; return y < .28 ? 'before' : y > .72 ? 'after' : 'in'; };
const clearZones = () => document.querySelectorAll('.dz, .dzt, .dzb').forEach(n => n.classList.remove('dz', 'dzt', 'dzb'));
function canDrop(id, r, w) {
  if (!id) return false;
  const tid = r.dataset.id || null;
  if (id === tid) return false;
  const target = tid && A.P.ix.theme.get(tid);
  const parent = w === 'root' ? null : w === 'in' ? tid : target.parent;
  return !(parent && isAncestor(A.P, id, parent));
}
document.addEventListener('dragstart', e => {
  const r = e.target.closest && e.target.closest('#tree [data-id]'); if (!r || !A.unlock) return;
  drag = r.dataset.id; e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragover', e => {
  const r = zone(e); if (!drag || !r) return;
  const w = where(e, r); clearZones();
  if (canDrop(drag, r, w)) { e.preventDefault(); r.classList.add(w === 'before' ? 'dzt' : w === 'after' ? 'dzb' : 'dz'); }
});
document.addEventListener('dragleave', e => { const r = zone(e); if (r) r.classList.remove('dz', 'dzt', 'dzb'); });
document.addEventListener('drop', e => {
  const r = zone(e); if (!drag || !r) return;
  e.preventDefault();
  const w = where(e, r);
  if (canDrop(drag, r, w) && placeTheme(A.P, drag, r.dataset.id || null, w)) {
    if (w === 'in') A.open.add(r.dataset.id);
    A.changed({ themes: true });
  }
  drag = null; clearZones();
});
document.addEventListener('dragend', () => { drag = null; clearZones(); });

const searchOpen = { themes: true, words: true };

// Tree filter (the select above the tree): themes with a flag (each theme its own), plus their parents for context.
const THEME_FILTERS = [
  ['', 'All themes'],
  ['off', 'Disabled themes', (P, t, ef) => !ef.enabled],
  ['group', 'Groups (folders)', (P, t) => t.group],
  ['complete', 'Complete sets', (P, t) => t.complete],
  ['adult', 'Adult themes', (P, t, ef) => ef.adult],
  ['offensive', 'Offensive themes', (P, t, ef) => ef.offensive],
  ['late', 'Themes with a first level', (P, t) => hasFirstLevel(t)],
  ['must', 'Themes with must levels', (P, t) => hasMustLevels(t)],
  ['tm', 'Trademark / copyright themes', (P, t, ef) => ef.tm],
  ['lang', 'Language-specific themes', (P, t, ef) => ef.lang],
  ['foreign', 'Foreign-language themes', (P, t, ef) => ef.foreign],
  ['region', 'Region-specific themes', (P, t, ef) => ef.region.length > 0],
  ['locked', 'Locked words (no substitution)', (P, t) => !t.group && themeLocked(P, t)],
  ['pop', 'Popularity…'],
  ['ident', 'Identifiability…'],
  ['diff', 'Fills level…'],
];
// The "Popularity…", "Identifiability…" and "Fills level…" choices open a second select for the level.
// Each theme's profile is worked out once and kept until the library changes (A.edits counts the edits; another library is another P). The filter
// asked for the profile of every theme on every drawing of the tree, and only the counting kept them (ISSUES E14).
let profKept = { P: null, edits: -1, m: new Map() };
const prof = (P, t) => { if (profKept.P !== P || profKept.edits !== A.edits) profKept = { P, edits: A.edits, m: new Map() }; let p = profKept.m.get(t.id); if (!p) profKept.m.set(t.id, p = themeProfile(P, t.id)); return p; };
const LEVEL_FILTERS = {
  pop: [['0', 'not rated', (P, t) => !t.pop], ...[1, 2, 3, 4, 5].map(n => [String(n), String(n) + (n === 1 ? ' (most popular)' : n === 5 ? ' (least popular)' : ''), (P, t) => t.pop === n])],
  ident: [['0', 'not rated', (P, t) => !t.ident], ...[1, 2, 3, 4, 5].map(n => [String(n), String(n) + (n === 1 ? ' (obvious)' : n === 5 ? ' (obscure)' : ''), (P, t) => t.ident === n])],
  diff: [["0", "too few words to fill a set", (P, t) => !prof(P, t).lo],   // can serve a level: the 4th easiest and 4th hardest words straddle it
    ...[1, 2, 3, 4, 5].map(n => [String(n), 'can serve ' + n + (n === 1 ? ' (easiest)' : n === 5 ? ' (hardest)' : ''), (P, t) => { const p = prof(P, t); return p.lo > 0 && p.lo <= n && n <= p.hi; }])],
};
function filterVisible() {
  const lv = LEVEL_FILTERS[A.tflag]?.find(x => x[0] === A.tlevel)?.[2];
  const f = lv ? (P, t, ef) => !t.group && lv(P, t, ef) : THEME_FILTERS.find(x => x[0] === A.tflag)?.[2];
  if (!f) return null;
  const P = A.P, vis = new Set(), hit = new Set();
  for (const t of P.themes) if (f(P, t, eff(P, t.id))) { hit.add(t.id); for (let x = t; x; x = x.parent && P.ix.theme.get(x.parent)) vis.add(x.id); }
  vis.hits = hit.size; vis.hit = hit;
  return vis;
}
// Search ranking: exact match first, then names starting with the text, then whole-word matches, then other substrings; shorter names first within each rank.
const searchRank = (name, q) => { const n = name.toLowerCase(), i = n.indexOf(q); if (i < 0) return -1; if (n === q) return 0; if (i === 0) return 1;
  for (let j = i; j >= 0; j = n.indexOf(q, j + 1)) if (!/[a-z0-9]/.test(n[j - 1] || ' ') && !/[a-z0-9]/.test(n[j + q.length] || ' ')) return 2; return 3; };
const ranked = (items, nameOf, q, cap) => { const hits = []; for (const it of items) { const r = searchRank(nameOf(it), q); if (r >= 0) hits.push([r, nameOf(it).length, nameOf(it).toLowerCase(), it]); }
  hits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)); return { total: hits.length, list: hits.slice(0, cap).map(x => x[3]) }; };
// Show in tree: from a search hit, the left panel shows the tree opened down to that theme (scrolled to it, marked), with a bar back to the
// results; the search text stays in the box and the results come back at the same scroll. A tap on a hit still loads it on the right.
let branch = null;   // { id, scroll, total } while the tree is shown from a search hit
const inTree = (id, title) => h('button.intree', { title: title || 'Show in tree', onclick: ev => { ev.stopPropagation(); showInTree(id); } }, '⤷');
function showInTree(id) {
  const box = $('#tree'), total = box.querySelectorAll('.hit').length;
  branch = { id, scroll: box.scrollTop, total }; openPath(id); renderTree();
  const row = box.querySelector(`.node[data-id="${CSS.escape(id)}"]`);
  if (row) row.scrollIntoView({ block: 'center' });
}
function backToResults() { const s = branch?.scroll || 0; branch = null; renderTree(); $('#tree').scrollTop = s; }
function renderTree() {
  const P = A.P, box = $('#tree'), q = A.search.trim().toLowerCase();
  if (!q) branch = null;
  if (q && !branch) {
    const only = filterVisible();   // the filter above the tree narrows the search too: only matching themes, and words in them
    const tr = ranked(only ? P.themes.filter(t => only.hit.has(t.id)) : P.themes, t => t.name, q, 60), themes = tr.list;
    const wr = q.length < 2 ? { total: 0, list: [] } : ranked(only ? P.entries.filter(e => linkIds(P, e).some(id => only.hit.has(id))) : P.entries, e => e.text, q, 60), words = wr.list;
    const sect = (key, title, hits) => [
      h('div.sechead.fold', { onclick: () => { searchOpen[key] = !searchOpen[key]; renderTree(); } }, (searchOpen[key] ? '▾ ' : '▸ ') + title),
      ...(searchOpen[key] ? hits : [])];
    box.replaceChildren(...[
      only && h('div.sechead', `Only the ${plural(only.hit.size, 'theme')} matching the filter`),
      sect('themes', `Themes (${tr.total > themes.length ? themes.length + ' of ' + tr.total : themes.length})`,
        themes.map(t => h('div.hit', { onclick: () => select_(t.id) }, h('b', t.name), h('span.path', pathOf(P, t.id).slice(0, -1).join(' › ')), inTree(t.id)))),
      sect('words', `Words (${wr.total > words.length ? words.length + ' of ' + wr.total : words.length})`,
        words.map(e => h('div.hit', { onclick: () => editEntry(e) }, h('b', e.text), e.gloss && h('span.path', e.gloss),
          h('span.path', ...Object.keys(e.typ).filter(id => P.ix.theme.has(id)).slice(0, 3).flatMap((id, i) => [i ? ', ' : '',
            h('a.tlink', { href: '#', title: 'Show this theme in the tree', onclick: ev => { ev.preventDefault(); ev.stopPropagation(); showInTree(id); } }, P.ix.theme.get(id).name)]))))),
    ].flat().filter(Boolean));
    return;
  }
  const c = counts(), min = P.settings.minWords || 4, frag = document.createDocumentFragment(), vis = filterVisible();
  if (branch) frag.append(h('div.backbar', { onclick: backToResults, title: 'Back to the search results' }, `← Back to results${branch.total ? ` (${branch.total})` : ''}`));
  if (vis) frag.append(h('div.sechead', `${plural(vis.hits, 'theme')} match`));
  const walk = (key, depth) => {
    for (const t of (P.ix.kids.get(key) || []).filter(k => !vis || vis.has(k.id))) {
      const kids = (P.ix.kids.get(t.id) || []).filter(k => !vis || vis.has(k.id)), open = vis ? true : A.open.has(t.id), off = !eff(P, t.id).enabled;
      const n = t.group ? null : c.own.get(t.id);
      frag.append(h('div.node', { class: [t.group ? 'group' : '', A.sel === t.id ? 'sel' : '', branch?.id === t.id ? 'spot' : '', off ? 'off' : '', !t.group && n === 0 ? 'empty' : '', !t.group && n > 0 && n < min ? 'thin' : ''].join(' '),
        style: `padding-left:${6 + depth * 14}px`, 'data-id': t.id, onclick: () => select_(t.id) },
        h('span.tog', { onclick: ev => { ev.stopPropagation(); open ? A.open.delete(t.id) : A.open.add(t.id); renderTree(); } }, kids.length ? (open ? '▾' : '▸') : ''),
        h('span.nm', t.name), badges(t), rowButtons(t),
        h('span.cnt', { title: t.group || kids.length ? `${c.ready.get(t.id)} of ${c.play.get(t.id)} themes have ${min}+ words` : '' },
          t.group ? `${c.ready.get(t.id)}/${c.play.get(t.id)}` : kids.length ? `${n} · ${c.ready.get(t.id) - (n >= min ? 1 : 0)}/${c.play.get(t.id) - 1}` : n)));
      if (A.unlock) frag.lastChild.draggable = true;
      if (open) walk(t.id, depth + 1);
    }
  };
  walk('', 0);
  if (A.unlock) frag.append(h('div.dropRoot', { 'data-root': '1' }, 'Drop here to make top level'));
  box.replaceChildren(frag);
}

function select_(id) {
  if (A.sel === id && !A.filter) { A.sel = null; render(); return; }
  A.sel = id; openPath(id); A.filter = '';
  if ((A.P.ix.kids.get(id) || []).length) A.open.add(id);
  render();
}

// ---------- main pane ----------

const RECCLASS = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5'];
const themeBadge = (P, t) => { const p = themeProfile(P, t.id); return p.reach ? h('span.badge.d', { title: `Worked out from the words: the difficulty levels in which the theme can fill a 4-word set from its words. Roots at difficulty 1-5: ${p.counts.slice(1).join(' / ')}` }, (() => { const d = p.lo ? [p.lo, p.hi] : [1, 2, 3, 4, 5].filter(n => p.counts[n]); return `fills levels ${d[0]}–${d[d.length - 1]}`; })()) : null; };
const famTpl = {};   // the rating select is built once per kind and cloned for each row (two per row of the word table)
const familiaritySel = (value, onchange, auto = false) => {
  // auto: the typicality of a link, which is 1 to 5: its "not rated" option shows on a link without a rating and cannot be chosen (it was offered as "auto", ISSUES B33)
  const s = (famTpl[auto] ||= (() => { const t = select([[0, '–'], 1, 2, 3, 4, 5], 0); if (auto) { t.options[0].disabled = true; t.options[0].hidden = true; } return t; })()).cloneNode(true);
  s.className = 'rs ' + RECCLASS[value]; s.value = value; s.addEventListener('change', onchange); return s;
};

function overview() {
  const P = A.P, c = counts(), min = P.settings.minWords || 4;
  const tops = P.ix.kids.get('') || [];
  const playable = P.themes.filter(t => !t.group && eff(P, t.id).enabled).length;
  const ready = [...c.own].filter(([id, n]) => n >= min && eff(P, id).enabled).length;
  return h('div.overview', {},
    h('h1', 'Wordlist builder'),
    h('p', {}, `${plural(P.entries.length, 'entry')} · ${plural(playable, 'playable theme')} · ${ready.toLocaleString()} with ${min}+ words · language: ${P.lang}`),
    h('div.actions', {}, h('button', { onclick: () => { A.view = 'words'; render(); } }, 'All words…'), h('button', { onclick: () => { A.view = 'themes'; render(); } }, 'All themes…')),
    h('p.hint', 'Pick a theme on the left. Add words by hand, paste a list, or generate with Claude (Settings → API key). The checks button finds problems; Export writes the game file.'),
    h('table.ov', {}, h('tr', {}, h('th', 'Group'), h('th', 'Themes'), h('th', `With ${min}+ words`), h('th', 'Words')),
      tops.map(t => h('tr.clickable', { onclick: () => select_(t.id) }, h('td', t.name), h('td', c.play.get(t.id)), h('td', c.ready.get(t.id)), h('td', c.tot.get(t.id))))));
}

function bandBar(st) {
  const total = st.entries || 1;
  return h('div.bands', {}, [1, 2, 3, 4, 5, 0].map(b => h('div.band.r' + b, { style: `flex:${Math.max(st.bands[b], 0)} 0 auto`, title: `${FAMILIARITY_HELP[b]}: ${st.bands[b]} entries (${st.rootBands[b]} distinct)` },
    h('span', {}, b ? b : '?'), h('b', st.bands[b]))));
}

function themeView(t) {
  const P = A.P, ef = eff(P, t.id), st = themeStats(P, t.id), min = P.settings.minWords || 4;
  const kids = P.ix.kids.get(t.id) || [];
  const path = pathOf(P, t.id);
  const head = h('div.thead', {},
    h('div.crumbs', {}, h('a', { href: '#', onclick: ev => { ev.preventDefault(); A.sel = null; A.view = null; render(); } }, 'Overview › '), path.slice(0, -1).map((n, i) => h('a', { href: '#', onclick: ev => { ev.preventDefault(); select_(P.ix.theme.get(pathIds(t.id)[i]).id); } }, n + ' › '))),
    h('div.titlebar', {}, h('div.titleleft', {}, h('h1', {}, t.name, t.group && h('span.tag', 'group'), !ef.enabled && h('span.tag.off', 'disabled')), h('div.chips', {}, badges(t), t.pop ? h('span.badge.d', { title: 'Theme popularity (1 most popular)' }, 'popularity ' + t.pop) : h('span.badge.d0', 'popularity not rated'), t.ident ? h('span.badge.d', { title: 'Identifiability (1 obvious, 5 obscure)' }, 'identifiability ' + t.ident) : h('span.badge.d0', 'identifiability not rated'), themeDifficulty(t) > 0 && h('span.badge.d', { title: 'Theme difficulty: identifiability moved by popularity (1 easiest, 5 hardest); worked out from the two ratings' }, 'difficulty ' + themeDifficulty(t).toFixed(1)), !t.group && themeBadge(A.P, t))),
      h('div.actions', {}, h('button', { onclick: () => editTheme(t) }, 'Theme settings…'), h('button', { onclick: () => addTheme(t.id) }, '+ Sub-theme'),
      !t.group && h('button', { onclick: () => bulkAdd(t.id) }, '+ Add words…'), !t.group && h('button.primary', { onclick: () => generate(t.id) }, 'Generate with Claude…'))),
    t.note && h('p.note', t.note));
  const parts = [head];
  if (t.group) { if (!kids.length) parts.push(h('p.hint', 'This group is empty. Add a sub-theme.')); else parts.push(entryTable(t)); return parts; }

  const status = st.roots >= min ? h('span.ok', `${st.roots} distinct words ✓`) : h('span.bad', `${st.roots} of ${min} needed`);
  parts.push(h('div.poolbar', {}, status, h('span.hint', ` · ${plural(st.entries, 'entry')} · pool depth by difficulty:`), bandBar(st),
    t.complete && h('span.hint', ' · complete set: the list must be every member')));
  parts.push(entryTable(t));
  return parts;
}

function pathIds(id) { return A.P.ix.theme.has(id) ? [...ancestors(A.P, id).map(t => t.id).reverse(), id] : []; }   // ancestors never loops (ISSUES B37)

const SUB_CAP = 500;
// The word column's width is adjustable (drag the edge of its heading, double-click to reset); the synonyms column takes whatever space is left. The width is remembered in the browser.
const WORD_W = 230, wordWidth = w => document.documentElement.style.setProperty('--wordw', w + 'px');
try { const w = +localStorage.getItem('wordColW'); if (w >= 80) wordWidth(w); } catch { /* storage unavailable: the default width stays */ }
function wordHead(thEl) {
  thEl.append(h('span.colgrip', { title: 'Drag to change the width of the word column; double-click to reset',
    onclick: ev => ev.stopPropagation(),
    ondblclick: ev => { ev.stopPropagation(); wordWidth(WORD_W); try { localStorage.removeItem('wordColW'); } catch { /* ignore */ } },
    onmousedown: ev => {
      ev.preventDefault(); ev.stopPropagation();
      const x0 = ev.clientX, w0 = thEl.getBoundingClientRect().width; let w = w0;
      const move = e => { w = Math.max(80, Math.min(700, w0 + e.clientX - x0)); wordWidth(w); };
      const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); try { localStorage.setItem('wordColW', String(Math.round(w))); } catch { /* ignore */ } };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    } }));
  return thEl;
}
function entryTable(t) {
  const P = A.P, sub = !!A.showSub;
  // With "sub-themes" on, the table holds the words of this theme and of every theme below it (each word once).
  const subIds = new Set([t.id, ...descendants(P, t.id).map(x => x.id)]);
  const pool = sub ? [...new Map([...subIds].flatMap(id => P.ix.byTheme.get(id) || []).map(e => [e.id, e])).values()] : (P.ix.byTheme.get(t.id) || []);
  const tools = h('div.tools', {}, h('input.filter', { placeholder: 'filter words…', value: A.filter, oninput: debounce(ev => { A.filter = ev.target.value; render(true); }, 150) }),
    h('label.chk', {}, h('input', { type: 'checkbox', checked: A.showOff, onchange: ev => { A.showOff = ev.target.checked; render(); } }), ' show disabled'),
    h('label.chk', { title: 'Also list the words of every sub-theme' }, h('input', { type: 'checkbox', checked: sub, onchange: ev => { A.showSub = ev.target.checked; render(); } }), ' show words in sub-themes'));
  if (t.group && !sub) return h('div.etable', {}, tools);
  const formsOf = { get: id => (P.ix.aliases.get(id) || []).filter(a => a.aliasKind === 'form') };   // a word's forms (rainy for rain) are not rows of their own: the row shows the form this theme uses, with the root after an arrow
  const shown = e => { const u = !e.aliasOf && P.ix.entry.get(e.use?.[t.id]); return u?.enabled ? u : e; };   // the form only when it is enabled: the export falls back to the root text otherwise (shownFor in model.js)
  // What a word holds for one theme (its synonym group, the form it uses) is edited only where the word is linked to the theme on screen: with
  // "sub-themes" on, a word of a theme below has none of that here, and writing it put groups and forms on the wrong theme (ISSUES B28).
  const inT = e => !sub || e.typ[t.id] !== undefined;
  const own = e => e.typ[t.id] !== undefined;   // linked to this theme itself. For an alias that is the error alias-links (an alias holds no link): its row stays in the list, marked, so it can be found and unlinked (ISSUES B59); otherwise an alias only sits under its root
  const selfLinked = (H, a) => a.aliasOf && own(a) && H('span.bad', { title: 'An alias holds no link of its own (Checks: alias-links). Open it, unlink it from this theme, and link its root; give that link a shown text to show this word.' }, ' ⚠ linked itself');
  const locked = themeLocked(P, t);   // a locked theme never swaps in an alias it does not link itself, so such aliases are not listed under their root
  const dm = e => locked ? e : dialectMember(P, e);   // a locked theme shows exactly the linked word, whatever the library's dialect
  const label0 = e => ((!e.aliasOf || own(e)) && e.show?.[t.id]) ||(shown(e) !== e ? shown(e) : dm(e)).text;   // what the player sees for this word in this theme
  const labs = new Map(), label = e => { let l = labs.get(e); if (l === undefined) labs.set(e, l = label0(e)); return l; };   // worked out once per render (sort key, readAs, row); handlers that run later use label0
  const f = A.filter.toLowerCase();
  const list = pool.filter(e => (A.showOff || e.enabled) && (!f || (e.text + ' ' + e.gloss).toLowerCase().includes(f) || (formsOf.get(e.id) || []).some(a => a.text.toLowerCase().includes(f))));
  const inList = new Set(list.map(e => e.id));
  const roots = list.filter(e => !e.aliasOf || !inList.has(e.aliasOf));
  const key = { text: e => label(e).toLowerCase(), fam: e => e.fam || 9, pos: e => e.pos, typ: e => typicality(P, e, t.id) || 9, diff: e => difficultyBand(P, e, t.id) || 9, status: e => e.status, type: e => e.type, flags: flagKey, syn: e => groupMates(t, e).toLowerCase() || '￿' }[A.sort] || (e => e.text.toLowerCase());
  const dir = A.sortDesc ? -1 : 1;
  sortByKey(roots, key, dir, sortMemo);   // the last order is reused when no key changed (most edits)
  let rows = [];
  const under = new Map(), openRows = A.expanded || (A.expanded = new Set());   // other names of a word (spellings, regional words ...) sit behind a button on its row
  const inRoot = new Map(); for (const x of list) if (x.aliasOf) { if (!inRoot.has(x.aliasOf)) inRoot.set(x.aliasOf, []); inRoot.get(x.aliasOf).push(x); }   // the aliases in the list by root, in list order (filtering the list once per root was quadratic)
  for (const e of roots) { const as = !inRoot.has(e.id) ? NONE : inRoot.get(e.id).filter(x => x.aliasKind !== 'form' && !(locked && !own(x))); under.set(e.id, as); rows.push(e); if (openRows.has(e.id)) { const d = dm(e); rows.push(...(d !== e ? [{ asRoot: e }] : []), ...as.filter(a => a !== d)); } }   // the row already shows the dialect's word: list the root (if it is not the one shown) and the other names, never the one on the row
  const underRow = new Set(); for (const id of openRows) for (const a of under.get(id) || []) underRow.add(a.id);
  const total = rows.length;
  if (sub && total > SUB_CAP) rows = rows.slice(0, SUB_CAP);
  const where = e => linkIds(P, e).filter(id => subIds.has(id)).map(id => `${P.ix.theme.get(id)?.name} ${difficultyBand(P, e, id) || ''}`.trim()).join(', ');
  const th = (label, k) => h('th.sortable', { class: A.sort === k ? 'sorted' : '', title: A.sort === k ? 'Click to reverse the order' : 'Click to sort by ' + label, onclick: () => { A.sortDesc = A.sort === k ? !A.sortDesc : false; A.sort = k; render(); } }, label, h('span.sortmark', A.sort === k ? (A.sortDesc ? ' ▼' : ' ▲') : ' ⇅'));
  const flagsOf = (H, e) => ['adult', 'late', 'tm', 'offensive'].filter(k => k === 'late' ? hasFirstLevel(e) : e[k]).map(k => k === 'late' ? H('span.badge.sens', { title: 'First level (easy/medium/hard)' }, '≥' + firstLevelText(e.firstLevel)) : H('span.badge.' + k, { title: k }, k === 'tm' ? 'T' : k[0].toUpperCase())).concat(e.region.length ? [H('span.badge.region', e.region.join('/'))] : []);
  const readAs = new Map();   // the meaning label is left out when the theme already gives the meaning; it shows for words that read the same as another word of the table, and in the sub-theme view (which needs no count)
  if (!sub) for (const x of roots) { const k = label(x).toLowerCase(); readAs.set(k, (readAs.get(k) || 0) + 1); }
  const needLabel = e => sub || readAs.get(label(e).toLowerCase()) > 1;
  livePool = pool;
  // A row is written once for two builders (H, F): h and familiaritySel build it, sig and famSig give its signature, so a row whose signature, entries and control values are unchanged is not built again (rowFor).
  const synCell = (H, t, e) => [...mateIds(t, e).map(id => H('span.chip', {}, groupName(t, id), H('a.x', { href: '#', title: 'Not a synonym', onclick: ev => { ev.preventDefault(); leaveGroup(t, id); } }, '✕'))),
    H('input.synadd', { placeholder: '+', autocomplete: 'off', title: 'Type to find a word of this theme', ...lookup(() => livePool.filter(x => !x.aliasOf && x.typ[t.id] !== undefined && x.id !== e.id && !mateIds(t, e).includes(x.id) && (x.enabled || A.showOff)).map(x => [x.id, label0(x)]), id => joinSynonyms(t, e.id, id)) })];
  // another name of a word (an alias, or the root when the row shows a dialect variant) sits under its row with its own part of speech, type, familiarity, flags and status
  const subRow = (H, F, a, note) => H('tr.alias', { class: a.enabled ? '' : 'off' }, H('td.on', {}, H('div.onwrap', {}, H('span.expander.none'), H('input', { type: 'checkbox', checked: a.enabled, title: 'enabled', onchange: ev => { a.enabled = ev.target.checked; edited(a); } }))),
    H('td.word', { onclick: () => editEntry(a) }, a.show?.[t.id] || a.text, a.show?.[t.id] && H('span.root', {}, ' ← ', H('span.rootname', {}, a.text)), a.gloss && H('span.gloss', ` (${a.gloss})`), note && H('span.hint', ' ' + note), selfLinked(H, a)), H('td'), H('td.dim', a.pos), H('td.dim', a.type), H('td', {}, F(a.fam, ev => { a.fam = +ev.target.value; edited(a); })), H('td'), H('td'),
    H('td', flagsOf(H, a)), H('td', H('span.dot.' + a.status, { title: a.status }, a.status === 'rev' ? '✓' : a.status === 'gen' ? 'g' : '·')));
  // v: the entry the row's columns describe (the form or dialect variant it shows, else the entry itself)
  const mainRow = (H, F, e, s, v, forms) => H('tr', { class: [e.aliasOf && !own(e) ? 'alias' : '', e.enabled ? '' : 'off'].join(' ') },
        H('td.on', {}, H('div.onwrap', {}, (under.get(e.id) || []).length > 0 ? H('a.expander', { href: '#', title: (openRows.has(e.id) ? 'Hide' : 'Show') + ' its ' + under.get(e.id).length + ' other name(s): spellings, regional words ...', onclick: ev => { ev.preventDefault(); ev.stopPropagation(); openRows.has(e.id) ? openRows.delete(e.id) : openRows.add(e.id); render(); } }, openRows.has(e.id) ? '▾' : '▸') : H('span.expander.none'), H('input', { type: 'checkbox', checked: e.enabled, title: 'enabled', onchange: ev => { e.enabled = ev.target.checked; edited(e); } }))),
        H('td.word', { onclick: () => editEntry(s !== e ? e : v) },
          s !== e ? H('span.shownform', { title: 'Open this form', onclick: ev => { ev.stopPropagation(); editEntry(s); } }, label(e)) : label(e),
          label(e) !== e.text && H('span.root', { title: 'Open the entry behind it' }, ' ← ', H('span.rootname', {}, e.text)), e.gloss && needLabel(e) && H('span.gloss', ` (${e.gloss})`),
          forms.length > 0 && inT(e) && H('a.useform', { href: '#', title: 'Choose the form this theme shows', onclick: ev => { ev.preventDefault(); ev.stopPropagation(); formMenu(ev.currentTarget, [[0, e.text], ...forms.map(a => [a.id, a.text])], s === e ? 0 : s.id, v => { if (v) e.use = { ...e.use, [t.id]: v }; else { delete e.use[t.id]; if (!Object.keys(e.use).length) e.use = {}; } edited(e); }); } }, '▾'), e.aliasKind && H('span.hint', ` (${e.aliasKind} alias${e.aliasOf && !inList.has(e.aliasOf) ? ' of ' + (P.ix.entry.get(e.aliasOf)?.text || '?') : ''})`), selfLinked(H, e)),
        H('td.dim.syn', { title: 'Words of this theme that mean the same: only one of them appears in a level' }, e.aliasOf || !inT(e) ? '' : synCell(H, t, e)),
        H('td.dim', v.pos), H('td.dim', v.type), H('td', {}, F(v.fam, ev => { v.fam = +ev.target.value; edited(v); })),
        sub ? H('td.dim', where(e))
          // an alias holds no link of its own (alias-links): a row that shows one, because its root is filtered out, shows the root's rating and cannot change it (ISSUES B27)
          : e.aliasOf ? H('td.dim', { title: 'An alias takes its typicality from its root: open the root to change it' }, typicality(P, e, t.id) || '–')
          : H('td', {}, F(e.typ[t.id] || 0, ev => { e.typ[t.id] = +ev.target.value; edited(e); }, true)),
        H('td', {}, sub ? '' : H('span.diffcell.' + RECCLASS[difficultyBand(P, e, t.id)], { title: 'Difficulty: the harder of familiarity and typicality (worked out, not editable)' }, difficultyBand(P, e, t.id) || '–')),
        H('td', flagsOf(H, v)), H('td', H('span.dot.' + v.status, { title: v.status }, v.status === 'rev' ? '✓' : v.status === 'gen' ? 'g' : '·')));
  const K = [P, t, sub], rc = rowCache.k?.every((x, i) => x === K[i]) ? rowCache.rows : new Map(), nc = new Map();
  const rowFor = (key, ids, make) => {   // the row built for the last render when it would come out the same, else a new one
    const sg = make(sig, famSig), c = rc.get(key);
    let tr = c && c._sig === sg && sameIds(c._ids, ids) && c._cs.every((x, i) => ctlv(x) === c._cv[i]) ? c : null;
    if (!tr) { tr = keyed(make(h, familiaritySel), key, ids); tr._sig = sg; tr._cs = [...tr.querySelectorAll('select, input')]; tr._cv = tr._cs.map(ctlv); }
    nc.set(key, tr); return tr;
  };
  const trs = rows.map(e => { if (e.asRoot) return rowFor('R' + e.asRoot.id, [e.asRoot], (H, F) => subRow(H, F, e.asRoot, '(root)')); if (e.aliasOf && underRow.has(e.id)) return rowFor('U' + e.id, [e], (H, F) => subRow(H, F, e, '(' + (e.aliasKind || 'unknown') + ' alias)'));
    const s = shown(e), v = s !== e ? s : dm(e), forms = e.aliasOf ? [] : formsOf.get(e.id) || [];
    return rowFor(e.id, [e, s, v, ...forms, ...(e.aliasOf ? [] : mateIds(t, e))], (H, F) => mainRow(H, F, e, s, v, forms)); });
  rowCache = { k: K, rows: nc };
  const tb = h('table', { class: sub ? 'sub' : '' }, h('tr', {}, h('th.on', ''), wordHead(th('word', 'text')), th('synonyms', 'syn'), th('pos', 'pos'), th('type', 'type'), th('familiarity', 'fam'), sub ? h('th', { title: 'Themes below this one that hold the word, with the typicality in each' }, 'themes') : th('typicality', 'typ'), th('difficulty', 'diff'), th('flags', 'flags'), th('status', 'status')));
  const out = Object.assign(h('div.etable', {}, tools, sub && total > SUB_CAP && h('p.hint', `Showing the first ${SUB_CAP} of ${total} entries. Use the filter to narrow them.`), tb), { _k: K });
  if (!trs.length) tb.append(h('tr', h('td', { colspan: 10, class: 'hint' }, 'No words yet. Use “Add words…” or “Generate with Claude…”.')));
  else if (trs.some(r => r.isConnected)) out._rows = trs;   // rows kept from the table on screen stay where they are: patchTable puts the list in place (a fresh render appends it)
  else tb.append(...trs);
  return out;
}
// Re-rendering the same word table keeps every row that comes out the same (render, patchTable): the browser then lays out only the rows that changed, a few ms instead of 25-200.
// A row is the same when its elements and control values match and its handlers refer to the same entries (_ids); handlers read the theme's words through livePool, so a kept row never holds an old list.
// A row is not even built again when its signature (sig: the row as h() would build it, handlers aside), entries and control values match the last render's (rowFor, rowCache).
let livePool = [], rowCache = { k: null, rows: new Map() };
const sortMemo = {}, NONE = Object.freeze([]);
const famSig = (value, onchange, auto = false) => '\u0001rs' + (auto ? '+' : '-') + value + '\u0005';   // familiaritySel's signature: what it builds depends on these two only
const keyed = (tr, key, ids) => Object.assign(tr, { _key: key, _ids: ids });
const ctlv = c => c.value + (c.checked ? '+' : '');
const ctl = r => [...r.querySelectorAll('select, input')].map(ctlv);
const sameIds = (a, b) => a?.length === b?.length && (a || []).every((x, i) => x === b[i]);
const sameRow = (a, b) => sameIds(a._ids, b._ids) && a.isEqualNode(b) && ctl(a).join('\n') === ctl(b).join('\n');
function patchTable(old, neu) {   // old: the .etable on screen, neu: the one just built for the same theme, library and view; old takes neu's content, keeping the rows that did not change
  const [ot, nt] = [old, neu].map(x => x.querySelector(':scope > table'));
  [...old.children].filter(c => c !== ot).forEach(c => c.remove());
  for (const c of [...neu.children]) if (c !== nt) old.insertBefore(c, ot);
  if (!ot.firstElementChild.isEqualNode(nt.firstElementChild)) ot.firstElementChild.replaceWith(nt.firstElementChild); else nt.firstElementChild.remove();
  const rows = [...ot.children].slice(1), olds = new Map(rows.map(r => [r._key, r]));
  const want = (neu._rows || [...nt.children]).map(r => {
    if (r.parentNode === ot) { olds.delete(r._key); return r; }   // kept by rowFor
    const o = olds.get(r._key); if (!o || !sameRow(o, r)) return r;
    olds.delete(r._key); o._sig = r._sig; o._cv = r._cv; if (rowCache.rows.get(r._key) === r) rowCache.rows.set(r._key, o);   // built again but the same: the row on screen stays and stands for it next time
    return o;
  }), keep = new Set(want);
  rows.forEach(o => keep.has(o) || o.remove());
  let ref = ot.firstElementChild.nextElementSibling;
  for (const r of want) if (r === ref) ref = ref.nextElementSibling; else ot.insertBefore(r, ref);
}

function groupName(t, id) { const e = A.P.ix.entry.get(id); return (e && (e.show?.[t.id] || A.P.ix.entry.get(e.use?.[t.id])?.text)) || e?.text || '?'; }   // a group member is named as its theme shows it
function groupMates(t, e) { return (t.groups || []).filter(g => g.includes(e.id)).flatMap(g => g.filter(id => id !== e.id)).map(id => groupName(t, id)).join(', '); }
// A menu is fixed to the window; while anything scrolls it follows its anchor, and it closes once the anchor is gone or scrolled out of sight.
function stick(menu, anchor) {
  const move = () => {
    if (!menu.isConnected) return document.removeEventListener('scroll', move, true);
    const r = anchor.getBoundingClientRect();
    if (!anchor.isConnected || r.bottom < 0 || r.top > innerHeight) { menu.remove(); return document.removeEventListener('scroll', move, true); }
    menu.style.left = Math.round(r.left) + 'px'; menu.style.top = Math.round(r.bottom + 2) + 'px';
  };
  document.addEventListener('scroll', move, { capture: true, passive: true });
}
// A search box with its own list under it (the browser's datalist looks different everywhere): type to narrow, arrows and Enter or a click to choose.
function lookup(items, pick) {
  let menu = null, at = 0, shown = [];
  const close = () => { menu?.remove(); menu = null; };
  const open = ev => {
    const input = ev.target, q = input.value.trim().toLowerCase();
    shown = items().filter(([, text]) => !q || text.toLowerCase().includes(q)).sort((a, b) => (b[1].toLowerCase().startsWith(q) - a[1].toLowerCase().startsWith(q)) || a[1].localeCompare(b[1])).slice(0, 60);
    close(); if (!shown.length) return;
    at = 0; const r = input.getBoundingClientRect();
    menu = h('div.formmenu.lookup', { style: `left:${Math.round(r.left)}px;top:${Math.round(r.bottom + 2)}px;min-width:${Math.max(160, Math.round(r.width))}px` },
      shown.map(([id, text], n) => h('div', { class: n === at ? 'cur' : '', onmousedown: e2 => { e2.preventDefault(); close(); pick(id); } }, text)));
    document.body.append(menu); stick(menu, input);
  };
  const mark = n => { at = (n + shown.length) % shown.length; [...menu.children].forEach((c, j) => c.classList.toggle('cur', j === at)); menu.children[at].scrollIntoView({ block: 'nearest' }); };
  return { oninput: open, onfocus: open, onblur: close, onkeydown: ev => {
    if (ev.key === 'Escape') close();
    else if (ev.key === 'ArrowDown' && menu) { ev.preventDefault(); mark(at + 1); }
    else if (ev.key === 'ArrowUp' && menu) { ev.preventDefault(); mark(at - 1); }
    else if (ev.key === 'Enter' && menu) { ev.preventDefault(); const id = shown[at][0]; close(); pick(id); }
  } };
}
function formMenu(anchor, items, current, pick) {   // a small list under the arrow, as wide as its longest form
  document.querySelectorAll('.formmenu').forEach(m => m.remove());
  const r = anchor.getBoundingClientRect();
  const m = h('div.formmenu', { style: `left:${Math.round(r.left)}px;top:${Math.round(r.bottom + 2)}px` }, items.map(([v, text]) => h('div', { class: v === current ? 'cur' : '', onclick: ev => { ev.stopPropagation(); m.remove(); pick(v); } }, text)));
  document.body.append(m); stick(m, anchor);
  const off = ev => { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', off, true); } };
  setTimeout(() => document.addEventListener('click', off, true));
}
const mateIds = (t, e) => ((t.groups || []).find(g => g.includes(e.id)) || []).filter(id => id !== e.id);
function joinSynonyms(t, a, b) {   // a and b (and the words already grouped with either) become one group: a word is in one group per theme
  const all = new Set([a, b]);
  for (const g of t.groups || []) if (g.includes(a) || g.includes(b)) g.forEach(id => all.add(id));
  t.groups = (t.groups || []).filter(g => !g.includes(a) && !g.includes(b));
  t.groups.push([...all]); A.changed({});   // synonym groups are not indexed
}
function leaveGroup(t, id) {
  t.groups = (t.groups || []).map(g => g.filter(x => x !== id)).filter(g => g.length > 1);
  if (!t.groups.length) delete t.groups;
  A.changed({});
}

// ---------- shell ----------

function render(keepFocus = false) {
  const main = $('#main'), top = main.scrollTop;
  const focus = !!document.activeElement?.classList.contains('filter');   // whatever caused the render: the one after the frequency list loaded took the focus out of the box while the user typed (ISSUES B58)
  const pos = focus ? document.activeElement.selectionStart : 0;
  if (!keepFocus) renderTree();   // render(true) is a filter keystroke or a column width: the tree is unchanged
  const t = A.sel && A.P.ix.theme.get(A.sel);
  const next = [].concat(t ? themeView(t) : A.view === 'words' ? allWordsView() : A.view === 'themes' ? allThemesView(counts(), select_) : overview());
  const old = main.querySelector(':scope > .etable'), neu = next.find(n => n.classList?.contains('etable'));   // the same word table again (same library, theme and view): patched in place, not replaced
  if (old?._k && neu?._k && old._k.every((x, i) => x === neu._k[i]) && old.querySelector(':scope > table') && neu.querySelector(':scope > table')) {
    [...main.childNodes].forEach(c => c !== old && c.remove());
    let after = false; for (const n of next) if (n === neu) after = true; else if (after) main.append(n); else main.insertBefore(n, old);
    patchTable(old, neu);
  } else { if (neu?._rows) neu.querySelector(':scope > table').append(...neu._rows); main.replaceChildren(...next); }
  main.scrollTop = top;
  if (focus) { const f = $('.filter'); if (f) { f.focus(); f.setSelectionRange(pos, pos); } }
  renderStatus();
}

async function loadSkeleton() {
  const text = await (await fetch('data/themes.txt')).text();
  const { themes, errors } = parseOutline(text);
  if (errors.length) console.warn(errors);
  const P = newProject();
  P.themes = themes;
  return P;
}

function saveFile() {   // also used by the Export dialog's "Save the project file first?"
  stampSave(A.P);
  download(`wordlist-${A.P.lang}.project.json`, projectFileText(A.P));
  A.dirty = false; autosave(); render();
}
A.saveFile = saveFile;

const menuItem = (label, fn) => h('button.mi', { onclick: ev => { ev.target.closest('details').open = false; fn(); } }, label);

// The starter library shipped with the app (data/wordlist-en.project.json). Used when the browser holds no library, and offered when it is newer than the one in the browser.
async function fetchStarter() {
  try {
    const r = await fetch('data/wordlist-en.project.json', { cache: 'no-store' });
    if (!r.ok) return null;
    const P = parseProject(await r.text());
    return P.themes.length ? P : null;
  } catch { return null; }
}

async function offerStarterUpdate() {
  const S = await fetchStarter(), P = A.P;
  const base = P.settings.basedOn ?? P.lib.version;   // the shipped version this copy came from (Save project file raises lib.version on its own); a copy without the field is compared as before
  if (!S || S.lang !== P.lang || S.lib.version <= base) return;
  let declined = 0;
  try { declined = +localStorage.getItem('wlb2-starter-declined') || 0; } catch {}
  if (declined >= S.lib.version) return;
  const words = S.entries.filter(e => !e.aliasOf).length.toLocaleString();
  const news = `A newer starter library is available: v${S.lib.version} (${S.themes.length.toLocaleString()} themes, ${words} words). Yours is v${P.lib.version}${P.settings.basedOn && P.settings.basedOn !== P.lib.version ? ` (from starter v${P.settings.basedOn})` : ''}.`;
  const open = () => { S.settings.basedOn = S.lib.version; reindex(S); A.P = S; A.sel = null; A.view = null; A.dirty = false; autosave(); A.render(); toast('Opened starter library v' + S.lib.version); };
  const decline = () => { try { localStorage.setItem('wlb2-starter-declined', String(S.lib.version)); } catch {} };
  if (A.dirty) {   // edits that are in no project file: one OK must not be enough to lose them (ISSUES B26). Closing the window with Esc asks again at the next load.
    const c = await dialog('Newer starter library', h('div', {}, h('p', news),
      h('p', {}, h('b', 'Your library has changes that are not saved to a project file.'), ' Opening the starter replaces your library, in this browser too, and the changes cannot be brought back.'),
      h('p.hint', 'Keep mine: you will not be asked again for this version.')), [
      { label: 'Keep mine', action: () => 'keep' },
      { label: 'Open without saving', action: () => 'open' },
      { label: 'Save my project file, then open', primary: true, action: () => 'save' },
    ]);
    if (c === 'keep') decline();
    else if (c === 'save' || c === 'open') { if (c === 'save') saveFile(); open(); }
    return;
  }
  if (confirm(`${news}

OK opens it and REPLACES your current library (yours has no changes since its last save to a project file).
Cancel keeps yours; you will not be asked again for this version.`)) open(); else decline();
}

// Replacing the library on screen loses the edits that are in no project file (A.dirty), and autosave then overwrites the browser copy: ask first
// (ISSUES B26). Resolves true to go on (after saving the project file, when that was chosen), false to keep the library.
async function okToReplace(what) {
  if (!A.dirty) return true;
  const c = await dialog('Unsaved changes', h('div', {},
    h('p', {}, h('b', 'The library has changes that are not saved to a project file.')),
    h('p', `${what} replaces the library, in this browser too. The changes cannot be brought back.`)), [
    { label: 'Cancel', action: () => 'cancel' },
    { label: 'Replace without saving', action: () => 'replace' },
    { label: 'Save project file, then replace', primary: true, action: () => 'save' },
  ]);
  if (c === 'save') saveFile();
  return c === 'save' || c === 'replace';
}

// Throws on a file that is not a project (before anything is asked or replaced); the caller shows the message. Resolves false when the user kept the library.
async function openProject(f) {
  const P = parseProject(f.text);
  if (!await okToReplace(`Opening ${f.name}`)) return false;
  delete P.settings.basedOn;   // a file written before B53 may carry it; a library opened from a file did not come from the starter
  if (held) force = true;   // the stored copy could not be read, and the user chose this file in its place
  A.P = P; reindex(P); A.sel = null; A.dirty = false; held = null; autosave(); render(); toast('Opened ' + f.name);
  return true;
}

// The browser holds a library that could not be read (DESIGN.md section 7: nothing replaces it unless the user chooses). Autosave stays off until
// the user opens a project file or chooses the library on screen (the starter); the stored text, when it was read, can be downloaded first.
function unreadable() {
  const raw = held.raw;
  return dialog('Browser library could not be read', h('div', {},
    h('p', held.message),
    h('p', 'The copy stored in this browser has not been changed. Autosave is off, so it stays that way until you choose: the starter library is shown meanwhile and edits to it are not saved to the browser.'),
    raw ? h('p', `The stored text (${raw.length.toLocaleString()} characters) can be downloaded so it can be repaired or kept.`) : h('p', 'Reloading the page tries to read it again.')), [
    raw && { label: 'Download stored text', action: () => { download('wordlist-browser-copy.project.json', raw); return false; } },
    { label: 'Keep autosave off', primary: true },
    { label: 'Open project file…', action: async () => { const f = await pickFile('.json'); if (!f) return false; if (!await openProject(f)) return false; } },
    { label: 'Use the starter library', action: () => {
      if (!confirm('Replace the library stored in this browser with the one on screen? The stored copy is lost; this cannot be undone.')) return false;
      held = null; force = true; autosave(); render(); toast('Autosave is on again.');
    } },
  ].filter(Boolean));
}

// Another tab saved the stored copy after this tab read it (ISSUES B52). Nothing is written from here until the user chooses which library to keep.
function otherTab() {
  return dialog('Saved by another tab', h('div', {},
    h('p', 'Another tab or window of this address saved the library stored in this browser after this tab read it. Autosave is off in this tab, so that copy has not been overwritten.'),
    h('p', A.edits ? 'This tab has edits of its own. They are only on this screen: save them as a project file if they matter.' : 'This tab has made no edits since it loaded.'),
    h('p.hint', 'Work in one tab at a time: the browser keeps one copy of the library per address.')), [
    { label: 'Keep autosave off', primary: true },
    { label: 'Save this tab as a project file', action: () => { saveFile(); return false; } },
    { label: 'Load the stored copy here', action: () => { if (A.edits && !confirm('Load the library the other tab saved? The edits made in this tab are lost unless you saved them as a project file.')) return false; location.reload(); } },
    { label: 'Keep this tab, overwrite the stored copy', action: () => {
      if (!confirm('Write the library on this screen over the one the other tab saved? That copy is lost; this cannot be undone.')) return false;
      other = false; force = true; autosave(); render(); toast('Autosave is on again in this tab.');
    } },
  ]);
}

async function boot() {
  $('#version').textContent = 'v' + VERSION;
  let P = null, dirty = false;
  try { const L = await loadLocal(); if (L) ({ P, dirty } = L); } catch (e) { held = e; console.error(e); }
  const fresh = !P || !P.themes.length;
  if (fresh) { const S = await fetchStarter(); P = S || await loadSkeleton(); if (S) P.settings.basedOn = S.lib.version; dirty = false; }
  A.P = P; A.dirty = dirty; reindex(P);
  if (fresh) autosave();   // writes nothing while held
  $('#save').onclick = () => { if (held) unreadable(); else if (other) otherTab(); else if (savedAt === 'failed') toast(`Autosave failed: ${saveErr} The library is only on this screen until a save works: save a project file to keep it.`, true); };
  loadFreq().then(() => A.render()).catch(e => toast('Frequency list did not load: ' + (e instanceof TypeError ? 'could not fetch it (serve the folder over http)' : e.message) + '.', true));
  $('#search').addEventListener('input', debounce(ev => { A.search = ev.target.value; branch = null; renderTree(); }, 120));   // a new search leaves the tree view
  $('#btn-checks').onclick = showValidation;
  $('#btn-export').onclick = showExport;
  $('#btn-settings').onclick = showSettings;
  try { A.unlock = !!localStorage.getItem('wlb2-unlock'); } catch {}
  setLock(!!A.unlock);
  $('#btn-lock').onclick = () => setLock(!A.unlock);
  $('#btn-expand').onclick = () => { A.open = new Set(A.P.themes.filter(t => (A.P.ix.kids.get(t.id) || []).length).map(t => t.id)); renderTree(); };
  $('#btn-collapse').onclick = () => { A.open.clear(); renderTree(); };
  const tf = $('#tflag');
  tf.append(...THEME_FILTERS.map(([v, l]) => h('option', { value: v, 'data-label': l }, l)));
  const tl = $('#tlevel');
  // How many themes each choice matches, shown after its name; worked out when a list is opened or filled, so the numbers follow edits.
  const countThemes = f => { const P = A.P; let n = 0; for (const t of P.themes) if (f(P, t, eff(P, t.id))) n++; return n; };
  const label = (o, f) => { o.textContent = `${o.dataset.label}${f ? ' (' + countThemes(f).toLocaleString() + ')' : ''}`; };
  const countMain = () => { for (const o of tf.options) { const row = THEME_FILTERS.find(x => x[0] === o.value); label(o, row[0] === '' ? () => true : row[2]); } };
  const countLevels = () => { const lv = LEVEL_FILTERS[tf.value]; if (!lv) return; lv.forEach(([, , f], i) => label(tl.options[i], (P, t, ef) => !t.group && f(P, t, ef))); };
  tf.addEventListener('mousedown', countMain); tl.addEventListener('mousedown', countLevels);
  tl.onchange = () => { A.tlevel = tl.value; renderTree(); };
  tf.onchange = () => {
    A.tflag = tf.value;
    const lv = LEVEL_FILTERS[A.tflag];
    tl.hidden = !lv;
    if (lv) { tl.replaceChildren(...lv.map(([v, l]) => h('option', { value: v, 'data-label': l }, l))); tl.value = A.tlevel = lv[1][0]; countLevels(); }
    countMain(); renderTree();
  };
  countMain();
  $('#btn-home').onclick = () => { A.sel = null; A.view = null; render(); };
  $('#filemenu .mpop').append(
    // With no changes the same file is downloaded again, version unchanged: a save whose download was cancelled or lost had no way back, because
    // the save had already cleared the unsaved flag (ISSUES B49; the page cannot see whether a download was kept).
    menuItem('Save project file', () => { if (A.dirty) return saveFile(); download(`wordlist-${A.P.lang}.project.json`, projectFileText(A.P)); toast(`No changes since the last save: the same file (v${A.P.lib.version}) downloaded again.`); }),
    menuItem('Open project file…', async () => {
      const f = await pickFile('.json'); if (!f) return;
      try { await openProject(f); } catch (e) { toast(e.message, true); }
    }),
    menuItem('Import theme outline…', async () => {
      const f = await pickFile('.txt'); if (!f) return;
      const r = mergeOutline(A.P, f.text);
      if (r.added || r.changed) { sortDepthFirst(A.P); A.changed(); }
      toast(`${r.added} themes added, ${r.changed} updated` + (r.kept ? `; ${r.kept} listed without their parent kept their place` : '') + (r.errors.length ? `; ${r.errors.length} problems (see console)` : ''), r.errors.length > 0); if (r.errors.length) console.warn(r.errors);
    }),
    menuItem('Export theme outline', () => download('themes.txt', formatOutline(A.P.themes), 'text/plain')),
    menuItem('Reset to the starter theme tree…', async () => {
      if (!confirm('Replace everything (all themes and words) with the empty starter tree? This cannot be undone.')) return;
      A.P = await loadSkeleton(); reindex(A.P); A.sel = null; A.changed();
    }));
  render();
  if (held) { let seen = false; try { seen = !!sessionStorage.getItem('wlb2-unreadable-shown'); sessionStorage.setItem('wlb2-unreadable-shown', '1'); } catch {}   // once per session, so a browser where storage never works is not asked on every load (the status line still opens it)
    if (!seen) unreadable(); } else if (!fresh) offerStarterUpdate();
}

boot().catch(e => { document.body.append(h('pre.fatal', String(e && e.stack || e))); console.error(e); });
