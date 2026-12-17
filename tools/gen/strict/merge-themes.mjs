// Theme proposals (t-1..5) with the agreed word moves: the review file for Simon, and the supply of easy themes after both.
// Run: node tools/gen/strict/merge-themes.mjs  -> tools/gen/strict/themes-agreed.txt, themes-review.md
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/', D = R + 'tools/gen/strict/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const P = parseProject(fs.readFileSync(R + 'data/wordlist-en.project.json', 'utf8'));
const th = new Map(P.themes.map(t => [t.id, t]));
const tp = new Map();
for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `t-${k}.txt`, 'utf8').split('\n').filter(Boolean)) {
  const [id, v] = s.trim().split(/\s+/); if (!th.has(id)) throw Error('unknown theme ' + id); tp.set(id, +v);
}
const wp = new Map(fs.readFileSync(D + 'words-agreed.txt', 'utf8').split('\n').filter(Boolean).map(s => { const [id, v] = s.split(' '); return [+id, +v]; }));
const out = t => { for (let x = t; x; x = x.parent ? th.get(x.parent) : null) if (x.adult || x.offensive || x.enabled === false) return true; return false; };
const diff = t => { const i = tp.get(t.id) ?? t.ident; return Math.min(5, Math.max(1, Math.round((i + (t.pop ? 0.5 * (t.pop - 3) : 0)) * 10) / 10)); };
const open = t => !t.group && !out(t) && !t.firstLevel && (!t.tkind || t.tkind === 'category');
const count = (after) => { const n = new Map(); for (const e of P.entries) { if (e.aliasOf || e.adult || e.offensive || e.firstLevel || e.region?.length) continue;
  const f = after && wp.has(e.id) ? wp.get(e.id) : e.fam; if (f !== 1) continue;
  for (const [t, typ] of Object.entries(e.typ || {})) { const x = th.get(t); if (x && open(x) && typ === 1 && !(e.diff?.[t] > 1.5)) n.set(t, (n.get(t) || 0) + 1); } } return n; };
const supply = (after) => { const n = count(after); const res = {}; for (const lim of [6, 8]) res[lim] = [...n].filter(([t, c]) => { const x = th.get(t); const i = after ? (tp.get(t) ?? x.ident) : x.ident; return c >= lim && i === 1; }).length; return res; };
const s0 = supply(false), s1 = supply(true);
const rows = [...tp].map(([id, v]) => { const t = th.get(id); return { id, name: t.name, from: t.ident, to: v, d0: diff({ ...t, id: '' }), d1: diff(t) }; }).sort((a, b) => a.from - b.from || a.to - b.to || a.name.localeCompare(b.name));
fs.writeFileSync(D + 'themes-agreed.txt', rows.map(r => `${r.id} ${r.to}`).join('\n') + '\n');
const grp = (f, t) => rows.filter(r => r.from === f && r.to === t);
const line = a => a.map(r => `${r.name} (difficulty ${r.d0} -> ${r.d1})`).join(', ');
const md = `# Identifiability at age 8: the proposed theme changes (for Simon's approval)

Simon, 2026-12-17: "age 8". Five Opus reviewers read all ${fs.readFileSync(D + 'themes-1.txt', 'utf8').split('\n').filter(Boolean).length * 5 - 3} playable themes rated identifiability 1 or 2 (the brief: tools/gen/strict/BRIEF-themes.md). ${rows.length} changes. Theme difficulty is ident + 0.5 x (popularity - 3), so it moves with them.

Easy themes for the game (open category themes rated ident 1 with enough easiest words: familiarity 1, typicality 1), together with the agreed word moves (words-review.md):
- now: ${s0[6]} with 6 or more such words, ${s0[8]} with 8 or more;
- after both passes: ${s1[6]} with 6 or more, ${s1[8]} with 8 or more.

- **1 -> 3 (${grp(1, 3).length}):** ${line(grp(1, 3))}.
- **1 -> 2 (${grp(1, 2).length}):** ${line(grp(1, 2))}.
- **2 -> 1 (${grp(2, 1).length}):** ${line(grp(2, 1))}.
- **2 -> 3 (${grp(2, 3).length}):** ${line(grp(2, 3))}.
`;
fs.writeFileSync(D + 'themes-review.md', md);
console.log(`${rows.length} theme changes: 1->2 ${grp(1, 2).length}, 1->3 ${grp(1, 3).length}, 2->1 ${grp(2, 1).length}, 2->3 ${grp(2, 3).length}; supply ident 1 with 6+/8+ easiest words: now ${s0[6]}/${s0[8]}, after ${s1[6]}/${s1[8]}`);
