// Focused pass on what level 1 uses (Simon, 2026-12-17: "Run the focused pass on the 312 themes. Perhaps we need to drop to kids age 5"):
// every playable theme rated ident 1, with its easiest words (familiarity 1, typicality 1), for an age-5 / age-8 / older verdict.
// Run: node tools/gen/strict/prep-focus.mjs  -> tools/gen/strict/focus-1.txt, focus-2.txt (two halves)
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const mem = new Map();
for (const e of P.entries) { if (e.aliasOf || e.adult || e.offensive) continue;
  for (const [t, typ] of Object.entries(e.typ || {})) if (e.fam === 1 && typ === 1) { if (!mem.has(t)) mem.set(t, []); mem.get(t).push(e); } }
const word = (e, t) => { const s = e.show?.[t]; const full = e.text + (e.gloss ? ` [${e.gloss}]` : ''); return s && s.toLowerCase() !== e.text.toLowerCase() ? `${s} = ${full} (${e.id})` : `${full} (${e.id})`; };
const ts = P.themes.filter(t => !t.group && t.ident === 1).sort((a, b) => a.name.localeCompare(b.name));
const line = t => `${t.id} | ${t.name} | ${t.tkind || 'category'}${t.complete ? ' | complete' : ''} | ${(mem.get(t.id) || []).slice(0, 14).map(e => word(e, t.id)).join('; ')}`;
const h = Math.ceil(ts.length / 2);
fs.writeFileSync(D + 'focus-1.txt', ts.slice(0, h).map(line).join('\n') + '\n');
fs.writeFileSync(D + 'focus-2.txt', ts.slice(h).map(line).join('\n') + '\n');
console.log(ts.length, 'themes;', new Set(ts.flatMap(t => (mem.get(t.id) || []).slice(0, 14).map(e => e.id))).size, 'distinct words');
