// Merge the two readers' ambiguity findings (ambig-a.txt, ambig-b.txt): a finding both report (mode, level, word) is "agreed"; classify each.
import fs from 'node:fs';
const D = 'C:/Simon/Dev/wordlist-builder-v2/tools/gen/levels/';
const read = f => fs.readFileSync(D + f, 'utf8').split('\n').filter(l => l.includes('|')).map(l => { const [lv, w, s, o, g, r] = l.split('|').map(x => x.trim()); return { lv, w: w.toLowerCase(), s: s.replace(/^shown in /, ''), o: o.replace(/^also fits /, ''), g, r }; });
const A = read('ambig-a.txt'), B = read('ambig-b.txt'), key = f => f.lv + ' ' + f.w;
const bk = new Map(B.map(f => [key(f), f]));
const sing = s => s.toLowerCase().replace(/(ies)$/, 'y').replace(/s$/, '');
const kind = f => sing(f.w) === sing(f.o) ? 'theme name' : 'meaning';
const both = A.filter(f => bk.has(key(f))).map(f => ({ ...f, gb: bk.get(key(f)).g, kind: kind(f) }));
const out = both.map(f => `${f.lv} | ${f.w} | shown in ${f.s} | also fits ${f.o} | ${f.g}/${f.gb} | ${f.kind} | ${f.r}`);
fs.writeFileSync(D + 'ambig-agreed.txt', out.join('\n') + '\n');
const c = {}; for (const f of both) { const k = f.kind + ' ' + (f.g === 'strong' && f.gb === 'strong' ? 'both strong' : 'mixed/weak'); c[k] = (c[k] || 0) + 1; }
console.log('A', A.length, 'B', B.length, 'agreed', both.length, JSON.stringify(c));
for (const l of out) if (/strong\/strong/.test(l)) console.log(l);
