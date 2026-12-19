// The cross_fits.mjs tests run on Word Safari levels from a generator dump, for comparison with Bubble Word Jam.
// Usage: node ws_cross_fits.mjs <repo> <levels dump .txt> [samples=5]
// Dump lines: L<n> ... [<themeId> "<name>" <rating>: w, w, w, w] [...] {notes}; sections "== easy" etc.
// Tests, a word on theme A counted when B is another theme on the same board:
//   game - the dump puts this word in theme B (same theme id) on some other level of any mode
//   lib  - our library links this word (entry text, alias text or a shown text) to theme B's id
//   part - the word is a whole word inside one of B's multi-word bubbles on this board, or the other way round
// 'family': A and B are parent and sub-theme, or two sub-themes of one parent (the library's theme tree).
// Left out: a word equal to another on-screen theme's name. The library is only read.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const [repo, dumpPath, samplesArg] = process.argv.slice(2);
const { parseProject } = await import(pathToFileURL(path.join(repo, 'js/store.js')).href);
const P = parseProject(fs.readFileSync(path.join(repo, 'data/wordlist-en.project.json'), 'utf8'));
const norm = s => s.toLowerCase().replace(/[’']/g, "'").replace(/\*$/, '').split(/\s+/).filter(Boolean).join(' ');
const stem = w => w.replace(/ies$/, 'y').replace(/(ches|shes|sses|xes)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');

// library: word -> theme ids
const parent = new Map(P.themes.map(t => [t.id, t.parent || null]));
const byId = new Map(P.entries.map(e => [e.id, e]));
const lib = new Map();
const add = (w, ids) => { for (const k of [norm(w), stem(norm(w))]) { if (!lib.has(k)) lib.set(k, new Set()); for (const id of ids) lib.get(k).add(id); } };
for (const e of P.entries) {
  if (e.enabled === false) continue;
  const root = e.aliasOf ? byId.get(e.aliasOf) : e;
  if (!root) continue;
  const ids = Object.keys(root.typ || {});
  add(e.text || '', ids);
  // a shown text belongs to one theme only (blackbird shows as "black" in the blank-bird wordplay theme)
  for (const [tid, v] of Object.entries(e.show || {})) if (typeof v === 'string' && ids.includes(tid)) add(v, [tid]);
}
const libFits = (w, id) => (lib.get(w) || lib.get(stem(w)) || new Set()).has(id);

// dump
const modes = {}; let mode = null;
for (const line of fs.readFileSync(dumpPath, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^== (\w+)/);
  if (m) { mode = m[1]; modes[mode] = []; continue; }
  const l = line.match(/^L(\d+) /);
  if (!l || !mode) continue;
  const board = [];
  for (const t of line.matchAll(/\[(\S+) "([^"]*)" [\d.]+: ([^\]]*)\]/g))
    board.push({ level: +l[1], mode, id: t[1], k: norm(t[2]), name: t[2], ws: t[3].split(',').map(norm).filter(Boolean) });
  modes[mode].push(board);
}
const gameThemes = new Map();
for (const bds of Object.values(modes)) for (const bd of bds) for (const t of bd) for (const w of t.ws) {
  if (!gameThemes.has(w)) gameThemes.set(w, new Set()); gameThemes.get(w).add(t.id);
}
const tokens = s => s.split(/[\s-]+/).filter(Boolean);
function check(board) {
  const names = new Set(board.map(t => t.k));
  const hits = [];
  for (const A of board) for (const w of A.ws) {
    if (names.has(w) || names.has(stem(w))) continue;
    for (const B of board) {
      if (B === A || B.id === A.id) continue;
      if (B.ws.includes(w)) continue;
      const kinds = [];
      if (gameThemes.get(w)?.has(B.id)) kinds.push('game');
      if (libFits(w, B.id)) kinds.push('lib');
      if (B.ws.some(b => b !== w && ((b.includes(' ') && tokens(b).includes(w)) || (w.includes(' ') && tokens(w).includes(b))))) kinds.push('part');
      const pa = parent.get(A.id), pb = parent.get(B.id);
      if (kinds.length) hits.push({ w, a: A.name, b: B.name, kinds, family: pa === B.id || pb === A.id || (pa && pa === pb) });
    }
  }
  return hits;
}
const summarise = boards => {
  const c = { any: 0, game: 0, lib: 0, part: 0, words: 0, slots: 0, unrelated: 0, unrelatedWords: 0 };
  for (const b of boards) {
    const h = check(b); c.slots += b.reduce((a, t) => a + t.ws.length, 0);
    c.words += new Set(h.map(x => x.a + '|' + x.w)).size;
    if (h.length) c.any++;
    const u = h.filter(x => !x.family); if (u.length) c.unrelated++; c.unrelatedWords += new Set(u.map(x => x.a + '|' + x.w)).size;
    for (const k of ['game', 'lib', 'part']) if (h.some(x => x.kinds.includes(k))) c[k]++;
  }
  const n = boards.length, p = x => (100 * x / n).toFixed(1) + '%';
  return { levels: n, themesPerLevel: (boards.reduce((a, b) => a + b.length, 0) / n).toFixed(1), anyFit: p(c.any),
    unrelatedPairs: p(c.unrelated), game: p(c.game), lib: p(c.lib), part: p(c.part),
    wordsPerLevel: (c.words / n).toFixed(2), unrelatedWordsPerLevel: (c.unrelatedWords / n).toFixed(2),
    wordShare: (100 * c.words / c.slots).toFixed(2) + '%' };
};
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const S = +(samplesArg || 5);
const shuffled = boards => {
  const slots = boards.flat(), agg = [];
  for (let s = 0; s < S; s++) agg.push(summarise(boards.map(bd => {
    const pool = slots.filter(x => Math.abs(x.level - bd[0].level) <= 50), out = [], seen = new Set();
    while (out.length < bd.length) { const x = pool[Math.floor(rnd() * pool.length)]; if (!seen.has(x.id)) { seen.add(x.id); out.push(x); } }
    return out;
  })));
  const avg = k => (agg.reduce((a, r) => a + parseFloat(r[k]), 0) / agg.length).toFixed(1) + '%';
  return { anyFit: avg('anyFit'), unrelatedPairs: avg('unrelatedPairs'), wordShare: avg('wordShare') };
};
const all = Object.values(modes).flat();
for (const [name, bds] of [...Object.entries(modes), ['all', all]]) {
  console.log(`== ${name}`, JSON.stringify(summarise(bds)));
  console.log('   1-100', JSON.stringify(summarise(bds.filter(b => b[0].level <= 100))));
  console.log('   101+ ', JSON.stringify(summarise(bds.filter(b => b[0].level > 100))));
  console.log('   shuffled', JSON.stringify(name === 'all' ? Object.values(modes).map(shuffled) : shuffled(bds)));
}
const ex = { game: [], lib: [], part: [] };
for (const bd of all) for (const h of check(bd)) for (const k of h.kinds)
  if (!h.family) ex[k].push(`${bd[0].mode} L${bd[0].level}: "${h.w}" in ${h.a} / ${h.b}`);
for (const k of ['game', 'lib', 'part']) {
  const xs = ex[k]; console.log(`== ${k} examples (${xs.length} hits)`);
  for (let i = 0; i < Math.min(14, xs.length); i++) console.log('  ' + xs[Math.floor(i * xs.length / Math.min(14, xs.length))]);
}
