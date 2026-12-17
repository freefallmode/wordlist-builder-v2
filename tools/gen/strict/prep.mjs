// Strict level 1 (Simon, 2026-12-17: "tighten existing", "Yes, 5 each"): listings for the two review passes.
// Words: every root at familiarity 1, plus familiarity-2 roots that look like first words (short, common). Themes: playable themes at identifiability 1 or 2.
// Run: node tools/gen/strict/prep.mjs  -> tools/gen/strict/words-1..5.txt, themes-1..5.txt
import fs from 'node:fs';
const R = new URL('../../../', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const D = R + 'tools/gen/strict/';
const { parseProject } = await import('../../../js/store.js');
const { reindex } = await import('../../../js/model.js');
const { parseFreq, setFreq, zipf } = await import('../../../js/freq.js');
setFreq(parseFreq(fs.readFileSync(R + 'data/freq-en.txt', 'utf8')));
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8')); reindex(P);
const th = new Map(P.themes.map(t => [t.id, t]));
const out = t => { for (let x = t; x; x = x.parent ? th.get(x.parent) : null) if (x.adult || x.offensive || x.enabled === false) return true; return false; };
const live = e => !e.aliasOf && !e.adult && !e.offensive && e.enabled !== false;
const themesOf = e => Object.keys(e.typ || {}).filter(t => th.has(t) && !out(th.get(t)));
const z = w => { const v = zipf(w); return v ? v.toFixed(1) : '-'; };
const wl = e => `${e.id} | ${e.text}${e.gloss ? ' [' + e.gloss + ']' : ''} | ${e.type || 'common'} | rec ${e.fam} | ${themesOf(e).slice(0, 3).map(t => th.get(t).name).join('; ')} | z${z(e.text)}`;
const f1 = P.entries.filter(e => live(e) && e.fam === 1 && themesOf(e).length);
const f2 = P.entries.filter(e => live(e) && e.fam === 2 && themesOf(e).length && /^[a-z]{2,8}$/.test(e.text) && zipf(e.text) >= 4.2);
const split = (a, n) => Array.from({ length: n }, (_, k) => a.filter((_, i) => i % n === k));
split(f1, 5).forEach((a, k) => fs.writeFileSync(D + `words-${k + 1}.txt`, a.map(wl).join('\n') + '\n'));
split(f2, 5).forEach((a, k) => fs.appendFileSync(D + `words-${k + 1}.txt`, a.map(wl).join('\n') + '\n'));
// themes: easiest words by fam + typicality
const mem = new Map(); for (const e of P.entries) if (live(e)) for (const t of Object.keys(e.typ || {})) { if (!mem.has(t)) mem.set(t, []); mem.get(t).push(e); }
const kids = new Set(P.themes.filter(t => t.parent).map(t => t.parent));
const ts = P.themes.filter(t => !t.group && !out(t) && (t.ident === 1 || t.ident === 2) && (mem.get(t.id) || []).length >= 4);
const tl = t => `${t.id} | ${t.name} | ${t.tkind || 'category'} | ident ${t.ident} | pop ${t.pop}${t.complete ? ' | complete' : ''} | ${(mem.get(t.id) || []).sort((a, b) => (a.fam + a.typ[t.id]) - (b.fam + b.typ[t.id])).slice(0, 8).map(e => e.show?.[t.id] || e.text).join(', ')}`;
split(ts, 5).forEach((a, k) => fs.writeFileSync(D + `themes-${k + 1}.txt`, a.map(tl).join('\n') + '\n'));
console.log(`words: ${f1.length} at familiarity 1, ${f2.length} familiarity-2 candidates; themes: ${ts.length} at identifiability 1-2 (${ts.filter(t => t.ident === 1).length} at 1)`);
