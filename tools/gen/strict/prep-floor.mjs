// The themes the difficulty floor takes off level 1 (ident 2, popularity 1, 4+ of the easiest words), for a second look: 1 or stay 2.
// Run: node tools/gen/strict/prep-floor.mjs  -> tools/gen/strict/floor-themes.txt (same line format as themes-N.txt, the words as the game shows them)
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const th = new Map(P.themes.map(t => [t.id, t]));
const out = t => { for (let x = t; x; x = x.parent ? th.get(x.parent) : null) if (x.adult || x.offensive || x.enabled === false) return true; return false; };
const open = t => !t.group && !out(t) && !t.firstLevel && (!t.tkind || t.tkind === 'category');
const n = new Map(), mem = new Map();
for (const e of P.entries) { if (e.aliasOf) continue;
  for (const t of Object.keys(e.typ || {})) { if (!mem.has(t)) mem.set(t, []); mem.get(t).push(e); }
  if (e.adult || e.offensive || e.firstLevel || e.region?.length || e.fam !== 1) continue;
  for (const [t, typ] of Object.entries(e.typ || {})) { const x = th.get(t); if (x && open(x) && typ === 1 && !(e.diff?.[t] > 1.5)) n.set(t, (n.get(t) || 0) + 1); } }
const pick = [...n].filter(([t, c]) => c >= 4 && th.get(t).ident === 2 && th.get(t).pop === 1).map(([t]) => th.get(t));
const tl = t => `${t.id} | ${t.name} | ${t.tkind || 'category'} | ident ${t.ident} | pop ${t.pop}${t.complete ? ' | complete' : ''} | ${(mem.get(t.id) || []).sort((a, b) => (a.fam + a.typ[t.id]) - (b.fam + b.typ[t.id])).slice(0, 8).map(e => e.show?.[t.id] || e.text).join(', ')}`;
fs.writeFileSync(D + 'floor-themes.txt', pick.map(tl).join('\n') + '\n');
console.log(pick.length, 'themes');
