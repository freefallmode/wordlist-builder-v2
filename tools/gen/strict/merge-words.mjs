// Agreed age-8 familiarity moves: the first reviewers' proposals (w-1..5) minus every move a checker disagreed with (c-1..5).
// Run: node tools/gen/strict/merge-words.mjs  -> tools/gen/strict/words-agreed.txt (id new-rec text) and words-review.md (for Simon)
import fs from 'node:fs';
const D = 'C:/Simon/Dev/wordlist-builder-v2/tools/gen/strict/';
const list = new Map();
for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `words-${k}.txt`, 'utf8').split('\n').filter(Boolean)) { const p = s.split(' | '); list.set(p[0].trim(), p); }
const veto = new Set(); for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `c-${k}.txt`, 'utf8').split('\n')) if (s.trim()) veto.add(s.trim());
const agreed = [], vetoed = [];
for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `w-${k}.txt`, 'utf8').split('\n').filter(Boolean)) {
  const [id, v] = s.trim().split(/\s+/); const p = list.get(id); const row = { id, v: +v, text: p[1], themes: p[4] };
  (veto.has(id) ? vetoed : agreed).push(row);
}
for (const id of veto) if (!list.has(id)) throw Error('veto of unknown id ' + id);
agreed.sort((a, b) => a.text.localeCompare(b.text));
fs.writeFileSync(D + 'words-agreed.txt', agreed.map(r => `${r.id} ${r.v} ${r.text}`).join('\n') + '\n');
const up = agreed.filter(r => r.v === 1), down = agreed.filter(r => r.v === 2);
const md = `# Familiarity at age 8: the agreed moves (for Simon's approval)

Simon, 2026-12-17: "age 8". Five Opus reviewers read all 6,327 words at familiarity 1 and 823 short, common words at 2; a second Opus reviewer checked every proposed move, and only the moves both agreed on are here. ${vetoed.length} moves were dropped by the checkers (they stay as they are): ${vetoed.map(r => r.text).join(', ')}.

- **To 1 (${up.length}):** ${up.map(r => r.text).join(', ')}.
- **To 2 (${down.length}),** of 6,327 at 1 (${Math.round(100 * down.length / 6327)}%). In alphabetical order:

${down.map(r => `${r.text}`).join(', ')}.
`;
fs.writeFileSync(D + 'words-review.md', md);
console.log(`agreed ${agreed.length} (to 1: ${up.length}, to 2: ${down.length}); dropped ${vetoed.length}`);
