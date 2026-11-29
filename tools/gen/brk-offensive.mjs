// Offensive words (DESIGN-entries.md 3.8): no line break may leave an offensive piece (cock-tail, jew-ellery, homo-phones).
// For every word of the library's split points (P.breaks, since v537), removes each hyphen whose part before or after it is a word of the offensive
// list (js/offensive.js offensivePiece), so the game never shows "cock" on one line of "cocktail". The other break points stay.
// node tools/gen/brk-offensive.mjs   (lists the changes and writes them to tools/gen/brk/offensive-fix.txt, word=hy-phen, for a batch's addBreakLines)
import fs from 'node:fs';
import { offensivePiece } from '../../js/offensive.js';
const P = JSON.parse(fs.readFileSync(new URL('../../data/wordlist-en.project.json', import.meta.url), 'utf8'));
const changes = [], fixes = [];
for (const [word, hy] of Object.entries(P.breaks || {})) {
  const parts = hy.split('-');
  if (parts.length < 2) continue;
  // walk the hyphens; drop one when the word before it or after it (the whole run of letters on that side) is offensive
  const keep = []; let pre = parts[0];
  for (let k = 1; k < parts.length; k++) {
    const post = parts.slice(k).join(''), w = offensivePiece(pre) || offensivePiece(post);
    keep.push(!w); if (w) changes.push(`${word}: ${parts.slice(0, k).join('')}|${post} leaves "${w}"`);
    pre += parts[k];
  }
  if (keep.every(Boolean)) continue;
  let h = parts[0]; for (let k = 1; k < parts.length; k++) h += (keep[k - 1] ? '-' : '') + parts[k];
  fixes.push(`${word}=${h}`);
}
console.log(changes.join('\n')); console.log(`${changes.length} break points to remove in ${fixes.length} words`);
fs.mkdirSync(new URL('./brk/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('./brk/offensive-fix.txt', import.meta.url), fixes.join('\n') + (fixes.length ? '\n' : ''));
