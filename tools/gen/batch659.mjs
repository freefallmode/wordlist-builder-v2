// Library batch v659 (Simon, 2026-12-17: "Apply the floor with the second look"): the theme difficulty floor, and a second look at the themes it takes off level 1.
// The floor is code (themeDifficulty in js/model.js): difficulty is never more than half a step below ident, so a theme rated 2 never plays at level-1
// difficulty however popular it is (94 themes' difficulty rises by 0.5). The second look: two Opus reviewers read the 48 popular ident-2 themes the floor
// takes off level 1, judging the words as the game shows them from level 1 (short shown texts: cakes shows "birthday, carrot"; tools/gen/strict/BRIEF-floor.md);
// the 7 both moved to 1 are here (sports equipment, moved by one, stays 2). Base: library v658. Rerun: 0 changes.
// Run: node tools/gen/batch659.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 659, title: 'theme difficulty floor (code); 7 popular themes to identifiability 1 after a second look' });
const { sec, setT, T } = B;

const RW = 'Simon v659: "Apply the floor with the second look"';
sec('identifiability 1: a child of about 8 names the theme at a glance from the words as shown (two Opus reviewers agreed; tools/gen/strict/f-1.txt, f-2.txt)');
for (const [tid, name] of [
  ['fluffy_things', 'fluffy things'], ['living_room', 'living room'], ['barbecue_foods', 'barbecue foods'], ['picnic_basket', 'picnic basket'],
  ['things_with_wings', 'things with wings'], ['wardrobe', 'closet contents'], ['things_you_do_at_school', 'things you do at school'],
]) {
  if (T(tid).name !== name) throw Error(`${tid} is "${T(tid).name}", not "${name}"`);
  setT(tid, 'ident', 1, `a child of about 8 gets it at a glance from the words as shown (${RW})`);
}
B.finish();
