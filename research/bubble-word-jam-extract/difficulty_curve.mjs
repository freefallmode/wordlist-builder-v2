// Bubble Word Jam difficulty curve: per-level measures, summarised by level band.
// Word familiarity and theme difficulty come from our game export (words and theme names matched ignoring case, plurals folded).
// Usage: node difficulty_curve.mjs <export.json> <levels.json> <out.json> [bandSize=100]
import fs from 'fs';
const [exportPath, levelsPath, outPath, bandArg] = process.argv.slice(2);
const BAND = +(bandArg || 100);
const ex = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
const levels = JSON.parse(fs.readFileSync(levelsPath, 'utf8')).sort((a, b) => a.level - b.level);
const norm = s => s.toLowerCase().replace(/[’']/g, "'").split(/\s+/).filter(Boolean).join(' ');
const stem = w => w.replace(/ies$/, 'y').replace(/(ches|shes|sses|xes)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const r2 = x => x === null ? null : +x.toFixed(2);

// ---- our side: word familiarity (easiest sense), theme difficulty ----
const E = ex.entries, fam = new Map();
for (let i = 0; i < E.text.length; i++) {
  const f = E.familiarity[i];
  if (!f) continue;
  for (const k of [norm(E.text[i]), stem(norm(E.text[i]))]) if (!fam.has(k) || fam.get(k) > f) fam.set(k, f);
}
const TF = ex.themeFields, ti = k => TF.indexOf(k);
const tdiff = new Map();
for (const t of ex.themes) { const d = t[ti('difficulty')]; if (d > 0) tdiff.set(stem(norm(t[ti('name')])), d); }
const famOf = w => fam.get(w) ?? fam.get(stem(w)) ?? null;

// ---- BWJ global: when each theme and word first appears, how many themes each word is in ----
const firstTheme = new Map(), firstWord = new Map(), wordThemes = new Map(), themeUses = new Map();
for (const lv of levels) for (const t of lv.themes) {
  const k = norm(t.theme);
  if (!firstTheme.has(k)) firstTheme.set(k, lv.level);
  themeUses.set(k, (themeUses.get(k) || 0) + 1);
  for (const x of t.words) {
    const w = norm(x.word);
    if (!firstWord.has(w)) firstWord.set(w, lv.level);
    if (!wordThemes.has(w)) wordThemes.set(w, new Set());
    wordThemes.get(w).add(k);
  }
}

// ---- per level ----
const rows = levels.map(lv => {
  const names = lv.themes.map(t => norm(t.theme));
  const nameSet = new Set(names);
  const words = lv.themes.flatMap(t => t.words.map(x => ({ w: norm(x.word), t: norm(t.theme), x })));
  const fams = words.map(o => famOf(o.w)).filter(f => f !== null);
  const tds = names.map(n => tdiff.get(stem(n))).filter(Boolean);
  // decoys: a word that, somewhere in the game, also belongs to another theme on this board
  const decoys = words.filter(o => [...wordThemes.get(o.w)].some(k => k !== o.t && nameSet.has(k))).length;
  // a word on the board that is the name of another theme on the board (sub-theme bubble)
  const specials = words.filter(o => o.x.special && o.x.special.length).length;
  return {
    level: lv.level, themes: lv.themes.length, words: words.length,
    splitWords: lv.split_words ?? words.filter(o => o.x.split).length,
    moves: lv.start_moves_est ?? null, slack: lv.move_slack ?? null,
    movesPerWord: lv.start_moves_est ? lv.start_moves_est / words.length : null,
    onScreen: lv.max_bubbles_on_screen ?? null,
    specials, randomSpecials: Object.keys(lv.random_specials || {}).length > 0,
    subThemes: lv.themes.filter(t => t.parent).length,
    letters: mean(words.map(o => o.w.replace(/[^a-z]/g, '').length)),
    multiWord: words.filter(o => o.w.includes(' ')).length / words.length,
    famKnown: fams.length / words.length, fam: mean(fams),
    hardWords: fams.filter(f => f >= 4).length / (fams.length || 1),
    easyWords: fams.filter(f => f <= 2).length / (fams.length || 1),
    themeDiff: mean(tds), themeDiffKnown: tds.length / names.length,
    newThemes: names.filter(n => firstTheme.get(n) === lv.level).length / names.length,
    newWords: words.filter(o => firstWord.get(o.w) === lv.level).length / words.length,
    decoys: decoys / words.length,
    themeNameWords: mean(names.map(n => n.split(' ').length)),
  };
});

// ---- bands ----
const keys = Object.keys(rows[0]).filter(k => k !== 'level' && k !== 'randomSpecials');
const bands = [];
const edges = [[1, 10], [11, 25], [26, 50], [51, 100]];
for (let s = 101; s <= rows[rows.length - 1].level; s += BAND) edges.push([s, s + BAND - 1]);
for (const [a, b] of edges) {
  const rs = rows.filter(r => r.level >= a && r.level <= b);
  if (!rs.length) continue;
  const o = { band: `${a}-${Math.min(b, rs[rs.length - 1].level)}`, n: rs.length };
  for (const k of keys) o[k] = r2(mean(rs.map(r => r[k]).filter(v => v !== null)));
  o.randomSpecials = r2(rs.filter(r => r.randomSpecials).length / rs.length);
  bands.push(o);
}

// ---- correlation of each measure with level number (Spearman) ----
const rank = xs => { const idx = xs.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(xs.length);
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2; i = j + 1; } return r; };
const pearson = (x, y) => { const mx = mean(x), my = mean(y); let n = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; } return n / Math.sqrt(dx * dy); };
const corr = {};
for (const k of keys) {
  const rs = rows.filter(r => r[k] !== null);
  corr[k] = r2(pearson(rank(rs.map(r => r.level)), rank(rs.map(r => r[k]))));
}

// ---- sawtooth: position within each block of 10 levels ----
const cycle = {};
for (let p = 0; p < 10; p++) {
  const rs = rows.filter(r => r.level > 50 && r.level % 10 === p);
  cycle[p] = { themes: r2(mean(rs.map(r => r.themes))), splitWords: r2(mean(rs.map(r => r.splitWords))),
    slack: r2(mean(rs.map(r => r.slack).filter(v => v !== null))), fam: r2(mean(rs.map(r => r.fam).filter(v => v !== null))),
    specials: r2(mean(rs.map(r => r.specials))) };
}
const out = { bands, corr, cycle, rows: rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v]))) };
fs.writeFileSync(outPath, JSON.stringify(out, null, 1));
console.log('corr with level (Spearman):', JSON.stringify(corr));
console.table(bands);
console.log('by last digit of level (levels 51+):'); console.table(cycle);
