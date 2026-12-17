// Library batch v663 (Simon, 2026-12-17: "Run the starter-word pass on the thin themes"): more starter words for the 38 starter themes with 6 or fewer
// starter words at typicality 1 (they ran dry on the starter levels: a returning theme must show new words). Two Opus reviewers judged the 533 familiarity-1
// words at typicality 1-3 in them (tools/gen/strict/thin.txt, BRIEF-thin.md, ta.txt, tb.txt). Only additions, where both agree:
// 1. starter on a word both say a child of about 5 knows and ties to the theme; 2. typicality 1 in that theme where both say it is a first-named member.
// A "no" on a word already starter or at typicality 1 changes nothing here. Base: library v662. Rerun: 0 changes.
// Run: node tools/gen/batch663.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import fs from 'node:fs';
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 663, title: 'more starter words for the thin starter themes' });
const { P, sec, setE, lab } = B;
const D = 'C:/Simon/Dev/wordlist-builder-v2/tools/gen/strict/';
const read = f => new Map(fs.readFileSync(D + f, 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/)).map(([id, tid, a, t]) => [id + ' ' + tid, [a, t]]));
const A = read('ta.txt'), Bv = read('tb.txt');
const lines = fs.readFileSync(D + 'thin.txt', 'utf8').split('\n');
if (A.size !== 533 || Bv.size !== 533) throw Error(`verdicts: ${A.size}, ${Bv.size} (533 expected)`);
const byId = new Map(P.entries.map(e => [String(e.id), e]));
const RW = 'Simon v663: "Run the starter-word pass on the thin themes"; both Opus reviewers agree';
const typ1 = [], starter = [];
let tid = null;
for (const l of lines) {
  const h = l.match(/^## (\S+)/); if (h) { tid = h[1]; continue; }
  const m = l.match(/^(\d+) \|/); if (!m) continue;
  const k = m[1] + ' ' + tid, a = A.get(k), b = Bv.get(k);
  if (!a || !b) throw Error('no verdict for ' + k);
  const e = byId.get(m[1]); if (!e || e.aliasOf || e.fam !== 1 || !e.typ?.[tid]) throw Error('entry changed since the listing: ' + k);
  if (a[1] === 'y' && b[1] === 'y' && e.typ[tid] > 1) typ1.push([e, tid]);
  if (a[0] === 'y' && b[0] === 'y' && !e.starter) starter.push([e, tid]);
}
sec(`typicality 1: first-named members (${typ1.length})`);
for (const [e, t] of typ1) setE(e, 'typ', { ...e.typ, [t]: 1 }, `one of the first members named for ${t} (${RW})`);
sec(`starter: a child of about 5 knows it and ties it to the theme (${starter.length} judgements)`);
for (const [e, t] of starter) setE(e, 'starter', true, `a child of about 5 knows it (in ${t}; ${RW})`);
B.finish();
