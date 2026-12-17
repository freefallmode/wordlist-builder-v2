// Measure the word proposals (w-1..5): per-reviewer move rate, and themes with 6+ band-1 words before and after.
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseFreq, setFreq, zipf } = await import('file:///' + R + 'js/freq.js');
setFreq(parseFreq(fs.readFileSync(R + 'data/freq-en.txt', 'utf8')));
const X = JSON.parse(fs.readFileSync(R + 'data/export/wordlist-game-family.json', 'utf8'));
const F = X.themeFields, c = k => F.indexOf(k), E = X.entries, L = E.links, T = X.themes;
const prop = new Map();
for (let k = 1; k <= 5; k++) {
  const lines = fs.readFileSync(D + `w-${k}.txt`, 'utf8').split('\n').filter(Boolean);
  const listed = fs.readFileSync(D + `words-${k}.txt`, 'utf8').split('\n').filter(s => / rec 1 /.test(s)).length;
  let dn = 0; for (const s of lines) { const [id, v] = s.trim().split(/\s+/); prop.set(+id, +v); if (+v === 2) dn++; }
  console.log(`reviewer ${k}: ${dn} of ${listed} rec-1 words to 2 (${Math.round(100 * dn / listed)}%), ${lines.length - dn} to 1`);
}
// export rows by library id: the export has no ids for entries, so match by text + familiarity is unsafe; use the library instead
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const th = new Map(P.themes.map(t => [t.id, t]));
const out = t => { for (let x = t; x; x = x.parent ? th.get(x.parent) : null) if (x.adult || x.offensive || x.enabled === false) return true; return false; };
const open = t => !t.group && !out(t) && !t.firstLevel && (!t.tkind || t.tkind === 'category');
const count = after => { const n = new Map(); for (const e of P.entries) { if (e.aliasOf || e.adult || e.offensive || e.firstLevel || e.region?.length) continue;
  const f = after && prop.has(e.id) ? prop.get(e.id) : e.fam; if (f !== 1) continue;
  for (const [t, typ] of Object.entries(e.typ || {})) { const x = th.get(t); if (x && open(x) && typ === 1 && !(e.diff?.[t] > 1.5)) n.set(t, (n.get(t) || 0) + 1); } } return n; };
for (const after of [false, true]) { const n = count(after); const v = [...n.values()];
  console.log(`${after ? 'after ' : 'before'}: open category themes with 4+ band-1 words ${v.filter(x => x >= 4).length}, 6+ ${v.filter(x => x >= 6).length}, 8+ ${v.filter(x => x >= 8).length}`); }
// words people might disagree on: a sample of moved and kept, by kind
const byText = id => P.entries.find(e => e.id === id);
const moved = [...prop].filter(([, v]) => v === 2).map(([id]) => byText(id)).filter(Boolean);
const kept = P.entries.filter(e => !e.aliasOf && e.fam === 1 && !prop.has(e.id) && Object.keys(e.typ || {}).length);
const pick = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n).map(e => e.text + (e.gloss ? ' [' + e.gloss + ']' : ''));
fs.writeFileSync(D + 'measure.txt', `moved (sample of 80): ${pick(moved, 80).join(', ')}\n\nkept (sample of 80): ${pick(kept, 80).join(', ')}\n`);
console.log('kept at 1:', kept.length, '| moved to 2:', moved.length);
