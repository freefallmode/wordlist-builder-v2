// Second opinion on the age-8 word moves: each check file holds moves made by a different reviewer than the one who checks it.
// Run: node tools/gen/strict/prep-check.mjs  -> tools/gen/strict/check-1..5.txt
import fs from 'node:fs';
const D = 'C:/Simon/Dev/wordlist-builder-v2/tools/gen/strict/';
const list = new Map();
for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `words-${k}.txt`, 'utf8').split('\n').filter(Boolean)) list.set(s.split(' | ')[0].trim(), s);
const moves = [];
for (let k = 1; k <= 5; k++) for (const s of fs.readFileSync(D + `w-${k}.txt`, 'utf8').split('\n').filter(Boolean)) {
  const [id, v] = s.trim().split(/\s+/); if (!list.has(id)) throw Error('unknown id ' + id);
  moves.push({ k, line: `${list.get(id)} | proposed ${v}` });
}
// file j is checked by checker j: it holds the moves of reviewer (j % 5) + 1, so nobody checks their own moves
for (let j = 1; j <= 5; j++) { const from = (j % 5) + 1; fs.writeFileSync(D + `check-${j}.txt`, moves.filter(m => m.k === from).map(m => m.line).join('\n') + '\n'); }
console.log(moves.length, 'moves split into 5 check files');
