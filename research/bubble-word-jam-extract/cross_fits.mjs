// Words on a Bubble Word Jam level that could fit another theme on the same level.
// Usage: node cross_fits.mjs <export.json> <levels.json> [samples=20]
// Three tests, a word on theme A counted when B is another theme on the same board:
//   game  - the game itself puts this word in theme B somewhere else (by theme name, case ignored)
//   lib   - our library links this word to a theme whose name matches B (plurals folded)
//   part  - the word is a whole word inside a multi-word bubble of B on this board (chest / treasure chest),
//           or a bubble of B is a whole word inside it
// Hits between a theme and its parent (or two sub-themes of one parent) are counted apart as 'family'.
// Left out: a word equal to another on-screen theme's name (a passenger theme, by design).
// Then the same counts on shuffled boards (the game's own themes, each level's theme count kept,
// themes drawn at random from levels within 50 of it) as a baseline for "does the game avoid it?".
import fs from 'fs';
const [exportPath, levelsPath, samplesArg] = process.argv.slice(2);
const ex = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
const levels = JSON.parse(fs.readFileSync(levelsPath, 'utf8')).sort((a, b) => a.level - b.level);
const norm = s => s.toLowerCase().replace(/[’']/g, "'").split(/\s+/).filter(Boolean).join(' ');
const stem = w => w.replace(/ies$/, 'y').replace(/(ches|shes|sses|xes)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');

// our library: word (and stem) -> set of theme-name stems
const TF = ex.themeFields, ti = k => TF.indexOf(k);
const tname = ex.themes.map(t => stem(norm(t[ti('name')])));
const E = ex.entries, libThemes = new Map();
let off = 0;
for (let i = 0; i < E.text.length; i++) {
  const w = norm(E.text[i]);
  for (const k of [w, stem(w)]) {
    if (!libThemes.has(k)) libThemes.set(k, new Set());
    for (let j = 0; j < E.linkCount[i]; j++) libThemes.get(k).add(tname[E.links[(off + j) * 4]]);
  }
  off += E.linkCount[i];
}
const libFits = (w, themeKey) => (libThemes.get(w) || libThemes.get(stem(w)) || new Set()).has(stem(themeKey));

// the game's own theme membership
const gameThemes = new Map();
const slots = [];
for (const lv of levels) for (const t of lv.themes) {
  const k = norm(t.theme), ws = t.words.map(x => norm(x.word));
  slots.push({ level: lv.level, k, name: t.theme, ws, parent: t.parent ? norm(t.parent) : null });
  for (const w of ws) { if (!gameThemes.has(w)) gameThemes.set(w, new Set()); gameThemes.get(w).add(k); }
}
const tokens = s => s.split(/[\s-]+/).filter(Boolean);

function check(board) {
  const names = new Set(board.map(t => t.k));
  const hits = [];
  for (const A of board) for (const w of A.ws) {
    if (names.has(w) || names.has(stem(w))) continue;            // passenger theme name
    for (const B of board) {
      if (B === A || B.k === A.k) continue;
      if (B.ws.includes(w)) continue;                               // same word in both: not ours to judge
      const kinds = [];
      if (gameThemes.get(w)?.has(B.k)) kinds.push('game');
      if (libFits(w, B.k)) kinds.push('lib');
      if (B.ws.some(b => b !== w && ((b.includes(' ') && tokens(b).includes(w)) || (w.includes(' ') && tokens(w).includes(b)))))
        kinds.push('part');
      if (kinds.length) hits.push({ w, a: A.name, b: B.name, kinds, family: A.parent === B.k || B.parent === A.k || (A.parent && A.parent === B.parent) });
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
  return { levels: n, anyFit: p(c.any), game: p(c.game), lib: p(c.lib), part: p(c.part),
    unrelatedPairs: p(c.unrelated), unrelatedWordsPerLevel: (c.unrelatedWords / n).toFixed(2), wordsPerLevel: (c.words / n).toFixed(2), wordShare: (100 * c.words / c.slots).toFixed(2) + '%' };
};

const byLevel = levels.map(lv => slots.filter(s => s.level === lv.level));
console.log('REAL', JSON.stringify(summarise(byLevel)));
for (const [a, b] of [[1, 100], [101, 500], [501, 1800]])
  console.log(`  levels ${a}-${b}`, JSON.stringify(summarise(byLevel.filter(bd => bd[0].level >= a && bd[0].level <= b))));

// shuffled baseline
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const S = +(samplesArg || 20), agg = [];
for (let s = 0; s < S; s++) {
  const boards = byLevel.map(bd => {
    const lvl = bd[0].level, pool = slots.filter(x => Math.abs(x.level - lvl) <= 50), out = [], seen = new Set();
    while (out.length < bd.length) { const x = pool[Math.floor(rnd() * pool.length)]; if (!seen.has(x.k)) { seen.add(x.k); out.push(x); } }
    return out;
  });
  agg.push(summarise(boards));
}
const avg = k => (agg.reduce((a, r) => a + parseFloat(r[k]), 0) / agg.length).toFixed(1);
console.log('SHUFFLED x' + S, JSON.stringify({ anyFit: avg('anyFit') + '%', unrelatedPairs: avg('unrelatedPairs') + '%', game: avg('game') + '%', lib: avg('lib') + '%', part: avg('part') + '%', wordShare: avg('wordShare') + '%' }));

// examples from the real levels
const ex2 = { game: [], lib: [], part: [] }; // examples between themes that are not parent and sub-theme
for (const bd of byLevel) for (const h of check(bd)) for (const k of h.kinds)
  if (!h.family && ex2[k].length < 400) ex2[k].push(`L${bd[0].level}: "${h.w}" in ${h.a} / ${h.b}`);
for (const k of ['game', 'lib', 'part']) {
  const xs = ex2[k]; console.log(`== ${k}: sample`);
  for (let i = 0; i < 12; i++) console.log('  ' + xs[Math.floor(i * xs.length / 12)]);
}
