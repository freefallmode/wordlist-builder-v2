// Library batch v660 (Simon, 2026-12-17: "Run the focused pass on the 312 themes", "Just the age-5 split, use the starter flag"): level 1 after Simon's tests.
// The focused pass: two Opus reviewers per theme read the 312 themes rated identifiability 1 and their easiest words, each as age 5, age 8 or older;
// the stricter verdict wins (tools/gen/strict/focus-agreed.txt; for Simon: focus-review.md; brief BRIEF-focus.md).
// 1. Themes from adult life leave rating 1 (6) and their adult words go to familiarity 2 (11), with their spelling and regional aliases.
// 2. The new starter flag (age 5) on the themes both reviewers put at age 5 that keep 4 or more age-5 words at familiarity 1 and typicality 1, and on
//    those words. Only the easiest mode's first levels read it; rating 1 stays the age-8 line. Base: library v659. Rerun: 0 changes.
// Run: node tools/gen/batch660.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import fs from 'node:fs';
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 660, title: 'level 1 after the tests: 6 adult-life themes and 11 words leave rating 1; the starter flag (age 5) on themes and words' });
const { P, sec, setE, setT, E, T, lab } = B;

const RW = 'Simon v660: focused pass on level 1';
const v = { t: new Map(), w: new Map() };
for (const s of fs.readFileSync(new URL('./strict/focus-agreed.txt', import.meta.url), 'utf8').split('\n').filter(Boolean)) { const [k, id, x] = s.split(' '); v[k].set(id, x); }

sec('themes from adult life leave rating 1 (two reviewers, the stricter verdict)');
for (const [tid, x] of v.t) if (x === '2') setT(tid, 'ident', 2, `adult life: an adult gets it, a child of 8 often not (${RW})`);

sec('their adult words go to familiarity 2, with their spelling and regional aliases');
for (const [id, x] of v.w) {
  if (x !== '2') continue;
  const e = E(+id); if (e.aliasOf) throw Error(`${lab(e)} is an alias`);
  if (e.fam === 1) {
    setE(e, 'fam', 2, `an adult knows it, a child of 8 often not (${RW})`);
    for (const a of P.entries) if (a.aliasOf === e.id && (a.aliasKind === 'spelling' || a.aliasKind === 'regional') && a.fam === 1)
      setE(a, 'fam', 2, `a ${a.aliasKind} alias of ${lab(e)} has its root's familiarity (${RW})`);
  }
}

sec('starter (age 5): themes both reviewers put at age 5 with 4 or more age-5 words, and those words');
// only the words the reviewers saw in that theme (the listing showed up to 14 per theme: tools/gen/strict/focus-1.txt, focus-2.txt)
const seen = new Map();
for (const f of ['focus-1.txt', 'focus-2.txt']) for (const s of fs.readFileSync(new URL('./strict/' + f, import.meta.url), 'utf8').split('\n').filter(Boolean)) seen.set(s.split(' | ')[0], new Set([...s.matchAll(/\((\d+)\)/g)].map(m => +m[1])));
const age5 = e => !e.aliasOf && !e.adult && !e.offensive && e.fam === 1 && !v.w.has(String(e.id));
const words = tid => P.entries.filter(e => e.typ?.[tid] === 1 && seen.get(tid)?.has(e.id) && age5(e));
for (const [tid, x] of v.t) {
  if (x !== '5') continue;
  const t = T(tid), ws = words(tid);
  if (t.ident !== 1 || ws.length < 4) continue;
  setT(tid, 'starter', true, `a child of about 5 names it at a glance (${ws.length} starter words; ${RW})`);
  for (const e of ws) setE(e, 'starter', true, `a child of about 5 knows it (in ${t.name}; ${RW})`);
}
B.finish();
