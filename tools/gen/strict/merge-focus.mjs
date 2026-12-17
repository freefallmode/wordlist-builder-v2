// Focused pass (age 5 / 8 / older) on the themes rated ident 1: two Opus reviewers per half (fa-N, fb-N), the stricter verdict wins.
// Run: node tools/gen/strict/merge-focus.mjs  -> tools/gen/strict/focus-agreed.txt, focus-review.md
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const rank = { 5: 0, 8: 1, 2: 2 }, worse = (a, b) => (a === undefined ? b : rank[b] > rank[a] ? b : a);
const T = new Map(), W = new Map(), split = new Map();
const lines = f => fs.readFileSync(D + f, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const theme = new Map(), words = new Map();   // listing: theme -> name, word ids
for (const f of ['focus-1.txt', 'focus-2.txt']) for (const s of lines(f)) {
  const [id, name, , ...rest] = s.split(' | '); theme.set(id, name);
  words.set(id, [...rest.join(' | ').matchAll(/([^;]*?)\((\d+)\)/g)].map(m => ({ id: m[2], text: m[1].trim() })));
}
const wtext = new Map([...words.values()].flat().map(w => [w.id, w.text]));
for (const f of ['fa-1.txt', 'fb-1.txt', 'fa-2.txt', 'fb-2.txt']) {
  const seenT = new Set();
  for (const s of lines(f)) { const [k, id, v] = s.split(/\s+/);
    if (k === 't') { if (!theme.has(id)) throw Error(`${f}: unknown theme ${id}`); seenT.add(id); const p = T.get(id); if (p !== undefined && p !== v) split.set(id, true); T.set(id, worse(p, v)); }
    else if (k === 'w') { if (!wtext.has(id)) throw Error(`${f}: unknown word ${id}`); W.set(id, worse(W.get(id), v)); }
    else throw Error(`${f}: bad line ${s}`); }
  const half = f.endsWith('-1.txt') ? 'focus-1.txt' : 'focus-2.txt';
  for (const s of lines(half)) if (!seenT.has(s.split(' | ')[0])) throw Error(`${f}: no verdict for ${s.split(' | ')[0]}`);
}
const wv = id => W.get(id) || '5';
const at = (id, line) => words.get(id).filter(w => rank[wv(w.id)] <= rank[line]).length;
const supply = line => ({ 4: [...T].filter(([id, v]) => rank[v] <= rank[line] && at(id, line) >= 4).length, 6: [...T].filter(([id, v]) => rank[v] <= rank[line] && at(id, line) >= 6).length });
const s5 = supply('5'), s8 = supply('8');
const byV = v => [...T].filter(([, x]) => x === v).map(([id]) => theme.get(id)).sort();
const wByV = v => [...W].filter(([, x]) => x === v).map(([id]) => wtext.get(id)).sort();
fs.writeFileSync(D + 'focus-agreed.txt', [...[...T].map(([id, v]) => `t ${id} ${v}`), ...[...W].map(([id, v]) => `w ${id} ${v}`)].join('\n') + '\n');
const md = `# Level 1 at age 5 or age 8: the focused pass (for Simon)

Simon, 2026-12-17: "Run the focused pass on the 312 themes. Perhaps we need to drop to kids age 5." Two Opus reviewers read each of the 312 themes rated identifiability 1 and its ${wtext.size} easiest words (tools/gen/strict/BRIEF-focus.md); the stricter verdict wins. ${split.size} themes had different verdicts from the two reviewers.

Themes left for level 1, counting only words at that line:
- **age-5 line:** ${byV('5').length} themes; ${s5[4]} with 4 or more age-5 words, ${s5[6]} with 6 or more;
- **age-8 line:** ${byV('5').length + byV('8').length} themes; ${s8[4]} with 4 or more words at 5 or 8, ${s8[6]} with 6 or more.

- **Themes older (2), ${byV('2').length}:** ${byV('2').join(', ')}.
- **Words older (2), ${wByV('2').length}:** ${wByV('2').join(', ')}.
- **Themes at age 8, ${byV('8').length}:** ${byV('8').join(', ')}.
- **Themes at age 5, ${byV('5').length}:** ${byV('5').join(', ')}.
- **Words at age 8, ${wByV('8').length}:** ${wByV('8').join(', ')}.
`;
fs.writeFileSync(D + 'focus-review.md', md);
console.log(md.split('\n').slice(0, 9).join('\n'));
