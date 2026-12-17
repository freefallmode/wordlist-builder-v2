// Theme kinds (Simon, 2026-12-17: "Check the theme kinds"): category themes rated identifiability 1 or 2 whose name reads like a shared attribute
// (fluffy things, red things, slow animals), for a category / property verdict. The game holds property themes back (Medium: level 31).
// Run: node tools/gen/strict/prep-kinds.mjs  -> tools/gen/strict/kinds.txt
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const mem = new Map();
for (const e of P.entries) { if (e.aliasOf) continue; for (const [t, typ] of Object.entries(e.typ || {})) { if (!mem.has(t)) mem.set(t, []); mem.get(t).push([e, typ]); } }
// a name with a generic plural head (things, animals, foods ...) and something before it, or a "things that / you / with" name
const GENERIC = /\b(things|stuff|objects|items|animals|creatures|foods|food|drinks|plants|sounds|words|places|jobs|people)$/i;
const pick = P.themes.filter(t => !t.group && (!t.tkind || t.tkind === 'category') && t.ident <= 2 && (/\bthings\b/i.test(t.name) || (GENERIC.test(t.name) && t.name.split(' ').length > 1)));
const line = t => `${t.id} | ${t.name} | ident ${t.ident} | ${(mem.get(t.id) || []).sort((a, b) => (a[0].fam + a[1]) - (b[0].fam + b[1])).slice(0, 10).map(([e]) => e.show?.[t.id] || e.text).join(', ')}`;
fs.writeFileSync(D + 'kinds.txt', pick.sort((a, b) => a.name.localeCompare(b.name)).map(line).join('\n') + '\n');
console.log(pick.length, 'themes');
