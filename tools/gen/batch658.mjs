// Library batch v658 (Simon, 2026-12-17: "Approve with floor"): familiarity 1 and identifiability 1 made strict at the age-8 line, for the easier modes.
// Words: 1,320 familiarity moves (1,285 from 1 to 2, 35 from 2 to 1). Five Opus reviewers read every familiarity-1 root and 823 short common words at 2;
// a second Opus reviewer checked each move, and only the moves both agreed on are here (tools/gen/strict/words-agreed.txt; for Simon: words-review.md).
// Themes: 281 identifiability changes from five Opus reviewers of every playable theme at 1 or 2 (tools/gen/strict/themes-agreed.txt; themes-review.md).
// The scale (LIBRARY-RULES section 3): 1 = a primary-school child of about 8, or a beginner after a year of English, knows the word / gets the theme at a glance.
// Base: library v657. Rerun: 0 changes.
// Run: node tools/gen/batch658.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import fs from 'node:fs';
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 658, title: 'familiarity 1 and identifiability 1 strict at the age-8 line: 1,320 word and 281 theme ratings' });
const { P, sec, setE, setT, E, lab } = B;

const RW = 'Simon v658: "age 8"';
const rows = f => fs.readFileSync(new URL(`./strict/${f}`, import.meta.url), 'utf8').split('\n').filter(Boolean);

sec('word familiarity at the age-8 line: moves two Opus reviewers agreed on (tools/gen/strict/words-review.md)');
for (const s of rows('words-agreed.txt')) {
  const [, id, v, text] = s.match(/^(\d+) ([12]) (.+)$/); const e = E(+id), to = +v, from = to === 1 ? 2 : 1;
  const shown = e.gloss ? `${e.text} [${e.gloss}]` : e.text;
  if (shown !== text && e.text !== text) throw Error(`${id} is "${shown}", not "${text}"`);
  if (e.aliasOf) throw Error(`${lab(e)} is an alias`);
  if (e.fam === to) continue;   // the rerun
  if (e.fam !== from) throw Error(`${lab(e)} has familiarity ${e.fam}, not ${from}`);
  setE(e, 'fam', to, to === 2 ? `an adult knows it, a child of about 8 or a first-year learner often not (${RW})` : `a child of about 8 knows it (${RW})`);
  // its spelling and regional aliases had the root's old familiarity: they keep the root's (LIBRARY-RULES, check spelling-fam)
  for (const a of P.entries) if (a.aliasOf === e.id && (a.aliasKind === 'spelling' || a.aliasKind === 'regional') && a.fam === from)
    setE(a, 'fam', to, `a ${a.aliasKind} alias of ${lab(e)} has its root's familiarity (${RW})`);
}
sec('theme identifiability at the age-8 line (tools/gen/strict/themes-review.md)');
// Kept at 2: their 4th-easiest word is band 3, so at difficulty 1 they would rarely play (check theme-gap, LIBRARY-RULES section 6)
const KEEP = new Set(['rabbits_and_hares', 'teen_numbers', 'officer_s_equipment']);   // officer_s_equipment: police equipment
for (const s of rows('themes-agreed.txt')) {
  const [tid, v] = s.split(' '); const to = +v;
  if (KEEP.has(tid)) continue;
  setT(tid, 'ident', to, to === 1 ? `a child of about 8 gets it at a glance (${RW})` : to === 2 ? `an adult gets it at once, a child of about 8 often not (${RW})` : `needs knowledge or reading round the words (${RW})`);
}
B.finish();
