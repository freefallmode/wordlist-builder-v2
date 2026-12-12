// Library batch v657 (Simon, 2026-12-12: "Draft v657"): two small faults of the file, no word or theme changes.
// ISSUES I50: split points for the 4 aliases the game shows that had none (wholegrain, mail redirection, disorganised, dishevelled).
// ISSUES I49: 3 roots lose a stray null (aliasOf on coveralls, Regency Era and otitis media; aliasKind on Regency Era too). Base: library v656. Rerun: 0 changes.
// Run: node tools/gen/batch657.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
// The shared code of a batch (loading, the helpers, the comparison before and after, the review, the write) is tools/gen/batch-lib.mjs (ISSUES G11):
// this file is the batch's own changes, and the shape the next batch copies.
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 657, title: 'split points for 4 aliases the game shows (ISSUES I50); 3 roots lose a stray null in the file (ISSUES I49)' });
const { sec, chk, lab, E, setE, setBreak, confirm } = B;

const RW = 'Simon v657';
sec('split points for the 4 aliases the game shows that had none (ISSUES I50): the game could not hyphenate them');
// [alias id, its text, the word, the form, what the form follows]
for (const [id, text, word, form, like] of [
  [16531, 'wholegrain', 'wholegrain', 'whole-grain', 'a compound, broken at the join as whole-meal, whole-sale and mul-ti-grain are'],
  [24265, 'mail redirection', 'redirection', 're-di-rec-tion', 'as re-di-rect, di-rec-tion and mis-di-rec-tion'],
  [70054, 'disorganised', 'disorganised', 'dis-or-gan-ised', 'as or-gan-ised and dis-or-der (its US root is dis-or-ga-nized)'],
  [70057, 'dishevelled', 'dishevelled', 'di-shev-elled', 'as its US root di-shev-eled, and can-celled, chan-nelled for the double l'],
]) {
  const e = chk(id, text);
  if (!e.aliasOf) throw Error(`${lab(e)} is not an alias`);
  if (!e.text.toLowerCase().split(/[^\p{L}']+/u).includes(word)) throw Error(`${lab(e)} has no word "${word}"`);
  if (setBreak(word, form, `${lab(e)}, ${e.aliasKind} alias of ${lab(E(e.aliasOf))}: ${like} (${RW}; ISSUES I50)`)) confirm.add(id);
}
sec('3 roots lose a stray null in the file (ISSUES I49): a root has no aliasOf and no aliasKind field; nothing the app or the game reads changes');
for (const [id, text] of [[4893, 'coveralls'], [22837, 'Regency Era'], [62722, 'otitis media']]) {
  const e = chk(id, text);
  if (e.aliasOf === null) setE(e, 'aliasOf', 0, 'a root: the field is left out of the file, as on every other root (' + RW + '; ISSUES I49)');
  if (e.aliasKind === null) setE(e, 'aliasKind', '', 'a root has no alias kind: the field is left out of the file (' + RW + '; ISSUES I49)');
  if (e.aliasOf) throw Error(`${lab(e)} is an alias`);
}
B.finish();
