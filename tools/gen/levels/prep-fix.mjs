// Trap fixes (Simon, 2026-12-19: "Strong and mixed (31)"): the agreed strong and mixed traps from read-agreed.txt, each with every library entry of the word's
// text (all senses: id, gloss, familiarity, themes and typicality) and the target theme (name, kind, identifiability, a sample of its words).
// Run: node tools/gen/levels/prep-fix.mjs  -> tools/gen/levels/fix.txt
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/levels/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const T = new Map(P.themes.map(t => [t.id, t]));
const byText = new Map(); for (const e of P.entries) { const k = e.text.toLowerCase(); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(e); }
const mem = new Map(); for (const e of P.entries) if (!e.aliasOf) for (const [t, y] of Object.entries(e.typ || {})) { if (!mem.has(t)) mem.set(t, []); mem.get(t).push([e, y]); }
const rows = fs.readFileSync(D + 'read-agreed.txt', 'utf8').trim().split('\n').map(l => l.split('|').map(x => x.trim())).filter(r => r[5] !== 'weak');
const seen = new Set(), out = [];
for (const [lv, w, s, o, kind, strength, , reason] of rows) {
  const k = w.toLowerCase() + ' ' + o; if (seen.has(k)) continue; seen.add(k);
  const t = T.get(o);
  out.push(`## ${w} -> ${o} | "${t.name}" (${t.tkind || 'category'}, identifiability ${t.ident}) | trap at ${lv}, shown in ${s} | ${kind}, ${strength} | ${reason || ''}`);
  out.push(`   theme words (typ 1-2): ${(mem.get(o) || []).filter(([, y]) => y <= 2).slice(0, 14).map(([e, y]) => e.text + ' ' + y).join(', ')}`);
  for (const e of byText.get(w.toLowerCase()) || []) {
    const r = e.aliasOf ? P.entries.find(x => x.id === e.aliasOf) : null;
    out.push(`   entry ${e.id}${r ? ` (alias of ${r.id} ${r.text})` : ''} | ${e.gloss || '-'} | ${e.pos} ${e.type} | fam ${e.fam} | ${Object.entries(e.typ || {}).map(([x, y]) => x + ' ' + y).join(', ') || 'no links'}`);
  }
}
fs.writeFileSync(D + 'fix.txt', out.join('\n') + '\n');
console.log(seen.size, 'fixes');
