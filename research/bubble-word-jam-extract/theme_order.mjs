// Does a level list easier themes, and easier words within a theme, first? (difficulty-curve.md, "Order within a level"). Levels 51 on.
// Usage: node theme_order.mjs <export.json> <levels.json>
import fs from 'fs';
const ex = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const L = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const norm = s => s.toLowerCase().replace(/[’']/g, "'").split(/\s+/).filter(Boolean).join(' ');
const E = ex.entries, fam = new Map();
for (let i = 0; i < E.text.length; i++) { const f = E.familiarity[i]; if (f && (!fam.has(norm(E.text[i])) || fam.get(norm(E.text[i])) > f)) fam.set(norm(E.text[i]), f); }
const b = [[], [], []], wb = [[], [], [], []];
for (const lv of L.filter(l => l.level > 50)) { const n = lv.themes.length;
  lv.themes.forEach((t, i) => { const f = t.words.map(x => fam.get(norm(x.word))).filter(Boolean);
    if (f.length >= 3) b[Math.min(2, Math.floor(3 * i / n))].push(f.reduce((a, c) => a + c, 0) / f.length);
    t.words.forEach((x, j) => { const v = fam.get(norm(x.word)); if (v) wb[j].push(v); }); }); }
const m = xs => (xs.reduce((a, c) => a + c, 0) / xs.length).toFixed(2);
console.log('theme order thirds', b.map(m), 'word position in theme', wb.map(m));
