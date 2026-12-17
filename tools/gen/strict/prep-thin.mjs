// Starter-word pass (Simon, 2026-12-17: "Run the starter-word pass on the thin themes"): the starter themes with 6 or fewer starter words at typicality 1,
// with every familiarity-1 root linked at typicality 1-3, for an age-5 verdict and a typicality-1 verdict per word.
// Run: node tools/gen/strict/prep-thin.mjs  -> tools/gen/strict/thin.txt
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const n = {}, mem = {};
for (const e of P.entries) {
  if (e.aliasOf) continue;
  for (const [t, y] of Object.entries(e.typ || {})) {
    if (y === 1 && e.starter) n[t] = (n[t] || 0) + 1;
    if (e.fam === 1 && y <= 3 && !e.adult && !e.offensive) (mem[t] = mem[t] || []).push([e, y]);
  }
}
const thin = P.themes.filter(t => t.starter && (n[t.id] || 0) <= 6).sort((a, b) => a.name.localeCompare(b.name));
const out = [];
for (const t of thin) {
  out.push(`## ${t.id} | ${t.name} | starter words now ${n[t.id] || 0}`);
  for (const [e, y] of mem[t.id].sort((a, b) => a[1] - b[1] || a[0].text.localeCompare(b[0].text)))
    out.push(`${e.id} | ${e.show?.[t.id] || e.text} | typ ${y}${e.starter ? ' | starter' : ''}`);
}
fs.writeFileSync(D + 'thin.txt', out.join('\n') + '\n');
console.log(thin.length, 'themes,', out.length - thin.length, 'word lines');
