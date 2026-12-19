// Merge the level readers' findings (read-<mode>-a/b.txt, BRIEF-read.md): a finding both readers of a mode report (level, word, other theme) is agreed.
// For each agreed finding, list the library entries with the word's text and whether any is already linked to the other theme.
// Run: node tools/gen/levels/merge-read.mjs  -> tools/gen/levels/read-agreed.txt, summary on stdout
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/levels/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const tname = new Map(P.themes.map(t => [t.id, t.name]));
const byText = new Map(); for (const e of P.entries) { const k = e.text.toLowerCase(); if (!byText.has(k)) byText.set(k, []); byText.get(k).push(e); }
const read = f => fs.readFileSync(D + f, 'utf8').split('\n').filter(l => /^L\d+ \|/.test(l)).map(l => { const [lv, w, s, o, kind, g, r] = l.split('|').map(x => x.trim()); return { lv, w, s, o, kind, g, r }; });
const out = [], tally = {};
for (const mode of ['easy', 'medium', 'hard']) {
  const A = read(`read-${mode}-a.txt`), B = read(`read-${mode}-b.txt`);
  const key = f => `${f.lv} ${f.w.toLowerCase()} ${f.o}`, bk = new Map(B.map(f => [key(f), f]));
  for (const a of A) {
    const b = bk.get(key(a)); if (!b) continue;
    const ents = byText.get(a.w.toLowerCase()) || [], linked = ents.some(e => e.typ?.[a.o]);
    const strength = a.g === 'strong' && b.g === 'strong' ? 'strong' : a.g === 'strong' || b.g === 'strong' ? 'mixed' : 'weak';
    out.push({ mode, ...a, strength, kindB: b.kind, senses: ents.filter(e => !e.aliasOf).length, linked });
    const k = `${a.kind}/${strength}`; tally[mode] = tally[mode] || {}; tally[mode][k] = (tally[mode][k] || 0) + 1;
  }
}
fs.writeFileSync(D + 'read-agreed.txt', out.map(f => `${f.mode} ${f.lv} | ${f.w} | ${f.s} | ${f.o} | ${f.kind}${f.kindB !== f.kind ? '/' + f.kindB : ''} | ${f.strength} | senses ${f.senses}${f.linked ? ' | already linked' : ''} | ${f.r}`).join('\n') + '\n');
console.log('agreed:', out.length, JSON.stringify(tally));
console.log('levels with an agreed trap:', JSON.stringify(Object.fromEntries(['easy', 'medium', 'hard'].map(m => [m, new Set(out.filter(f => f.mode === m).map(f => f.lv)).size]))));
console.log('already linked (the game should bar these):', out.filter(f => f.linked).length);
for (const f of out.filter(f => f.strength !== 'weak')) console.log(`${f.mode} ${f.lv}: "${f.w}" in ${tname.get(f.s) || f.s}, fits ${tname.get(f.o) || f.o} [${f.kind}, ${f.strength}] ${f.r}`);
