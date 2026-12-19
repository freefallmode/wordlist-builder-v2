// Library batch v665 (Simon, 2026-12-19: "Read the levels and give me a summary before you fix what you find", "Strong and mixed (31)"): missing links behind
// level traps. Six Opus readers read the game's g40 levels (900; tools/gen/levels/read-*.txt, read-agreed.txt); the 31 strong and mixed traps both readers of
// a mode agreed on came to 29 fixes (fix.txt). Two Opus reviewers chose, for each, the sense to link and its typicality (fix-a.txt, fix-b.txt, BRIEF-fix.md).
// Applied where both chose the same action and entry; typicality is the higher (rarer) of the two. Skipped: rainbow -> rain words (both: a rainbow is not
// rain), fish -> aquarium (split) and sand toys -> toys (it holds the theme name). The game already refuses a word when any entry with its text is linked to another theme on screen, so these links
// remove the traps; each linked word also becomes a word of that theme. Base: library v664. Rerun: 0 changes.
// Run: node tools/gen/batch665.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import fs from 'node:fs';
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 665, title: 'missing links behind level traps (both reviewers agree)' });
const { sec, E, T, lab, linkE, newEntry } = B;
const D = 'C:/Simon/Dev/wordlist-builder-v2/tools/gen/levels/';
const rd = f => fs.readFileSync(D + f, 'utf8').trim().split('\n').map(l => { const [head, ...act] = l.split('|').map(x => x.trim()); const [word, tid] = head.split(' -> '); return { word, tid, act }; });
const A = rd('fix-a.txt'), Bv = rd('fix-b.txt');
if (A.length !== 29 || Bv.length !== 29) throw Error('29 lines each expected');
const RW = 'Simon v665: "Strong and mixed (31)"; a level trap; both Opus reviewers agree';
let links = 0, skipped = [];
sec('links that remove level traps');
for (let i = 0; i < 29; i++) {
  const a = A[i], b = Bv[i]; if (a.word !== b.word || a.tid !== b.tid) throw Error('lines out of step at ' + i);
  const [ka, ...ra] = a.act[0].split(/\s+/), [kb, ...rb] = b.act[0].split(/\s+/);
  T(a.tid);
  if (ka === 'link' && kb === 'link' && ra[0] === rb[0]) {
    const e = E(+ra[0]); if (e.text.toLowerCase() !== a.word.toLowerCase()) throw Error(`entry ${ra[0]} is ${lab(e)}, not "${a.word}"`);
    if (B.leakOf(e, a.tid)) { skipped.push(`${a.word} -> ${a.tid}: it holds the theme name ("${B.leakOf(e, a.tid)}"), not a fair member`); continue; }
    if (linkE(e, a.tid, Math.max(+ra[1], +rb[1]), `${a.word} could be put in this theme on a level (${RW})`)) links++;
  } else if (ka === 'new' && kb === 'new' && a.act[1] === b.act[1]) {
    const gloss = a.act[1], fam = Math.max(+a.act[2], +b.act[2]), typ = Math.max(+ra[0], +rb[0]);
    const e = newEntry(a.word, gloss, { pos: 'noun', type: 'common', fam }, `the sense of "${a.word}" that fits ${a.tid} was missing (${RW})`);
    if (linkE(e, a.tid, typ, `${RW}`)) links++;
  } else skipped.push(`${a.word} -> ${a.tid}: ${ka}/${kb}`);
}
console.log(`${links} links; not changed: ${skipped.join('; ')}`);
B.finish();
