// Theme difficulty mix inside each level (difficulty-curve.md, "Mix of themes"). Usage: node theme_mix.mjs <export.json> <levels.json>
// Theme difficulty mix inside each level. A theme slot's difficulty = mean familiarity of its rated words (our ratings).
// easy < 1.75, moderate 1.75-2.5, hard > 2.5. Slots with fewer than 3 rated words are left out.
import fs from 'fs';
const [exportPath, levelsPath] = process.argv.slice(2);
const ex = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
const levels = JSON.parse(fs.readFileSync(levelsPath, 'utf8')).sort((a, b) => a.level - b.level);
const norm = s => s.toLowerCase().replace(/[’']/g, "'").split(/\s+/).filter(Boolean).join(' ');
const stem = w => w.replace(/ies$/, 'y').replace(/(ches|shes|sses|xes)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');
const E = ex.entries, fam = new Map();
for (let i = 0; i < E.text.length; i++) { const f = E.familiarity[i]; if (!f) continue;
  for (const k of [norm(E.text[i]), stem(norm(E.text[i]))]) if (!fam.has(k) || fam.get(k) > f) fam.set(k, f); }
const famOf = w => fam.get(w) ?? fam.get(stem(w)) ?? null;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const cls = d => d < 1.75 ? 'easy' : d <= 2.5 ? 'mod' : 'hard';
const rows = levels.map(lv => {
  const ds = lv.themes.map(t => { const f = t.words.map(x => famOf(norm(x.word))).filter(v => v !== null);
    return f.length >= 3 ? { d: mean(f), name: t.theme } : null; }).filter(Boolean);
  const c = { easy: 0, mod: 0, hard: 0 }; for (const x of ds) c[cls(x.d)]++;
  return { level: lv.level, pos: ((lv.level - 1) % 5) + 1, n: ds.length, ...c, ds,
    spread: Math.max(...ds.map(x => x.d)) - Math.min(...ds.map(x => x.d)) };
});
const pct = (a, b) => (100 * a / b).toFixed(0) + '%';
const sum = (rs, k) => rs.reduce((a, r) => a + r[k], 0);
const groups = [['1-50', r => r.level <= 50], ['51-500', r => r.level > 50 && r.level <= 500]];
for (const p of [1, 2, 3, 4, 5]) groups.push([`501-1800 pos ${p}`, r => r.level > 500 && r.pos === p]);
groups.push(['1501-1800 pos 4-5', r => r.level > 1500 && r.pos >= 4]);
console.log('group | levels | easy | moderate | hard | hard themes per level | levels with 0 hard | levels all hard | levels with >=1 easy | max-min spread');
for (const [g, f] of groups) {
  const rs = rows.filter(f), n = sum(rs, 'n');
  console.log([g, rs.length, pct(sum(rs, 'easy'), n), pct(sum(rs, 'mod'), n), pct(sum(rs, 'hard'), n),
    (sum(rs, 'hard') / rs.length).toFixed(1), pct(rs.filter(r => !r.hard).length, rs.length),
    rs.filter(r => r.hard === r.n).length, pct(rs.filter(r => r.easy).length, rs.length),
    mean(rs.map(r => r.spread)).toFixed(2)].join(' | '));
}
// hardest levels by hard-theme share
const top = [...rows].sort((a, b) => b.hard / b.n - a.hard / a.n).slice(0, 5);
for (const r of top) console.log(`L${r.level}: ${r.easy}e ${r.mod}m ${r.hard}h :: ` +
  r.ds.map(x => `${x.name} ${x.d.toFixed(1)}`).join(', '));
for (const L of [1005, 1800]) { const r = rows.find(r => r.level === L);
  console.log(`L${L}: ${r.easy}e ${r.mod}m ${r.hard}h :: ` + [...r.ds].sort((a, b) => a.d - b.d).map(x => `${x.name} ${x.d.toFixed(1)}`).join(', ')); }
