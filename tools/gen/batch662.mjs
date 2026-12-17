// Library batch v662 (Simon, 2026-12-17: "Check the theme kinds"): 10 themes filed as categories are properties (members of different sorts share an
// attribute), so the game holds them back like other property themes (Medium: level 31). Found from fluffy things on Medium level 3. Two Opus reviewers read
// the 181 category themes rated identifiability 1 or 2 whose name could read as an attribute (tools/gen/strict/kinds.txt, BRIEF-kinds.md); both picked these 10
// (ka.txt, kb.txt; colors named after foods and old-fashioned English words were picked by one and stay categories). Base: library v661. Rerun: 0 changes.
// Run: node tools/gen/batch662.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 662, title: '10 category themes that are properties become property themes; property themes lose the starter mark' });
const { sec, setT, T } = B;

sec('kind property: different sorts of thing that share an attribute (two reviewers agreed)');
for (const [tid, name] of [
  ['fluffy_things', 'fluffy things'], ['things_with_wings', 'things with wings'], ['things_you_climb', 'things you climb'], ['things_you_inflate', 'things you inflate'],
  ['things_that_grow_on_trees', 'things that grow on trees'], ['endangered_animals', 'endangered animals'], ['extinct_animals', 'extinct animals'],
  ['poisonous_plants', 'poisonous plants'], ['luxury_foods', 'luxury foods'], ['brand_names_used_as_words', 'brands used as words'],
]) {
  if (T(tid).name !== name) throw Error(`${tid} is "${T(tid).name}", not "${name}"`);
  setT(tid, 'tkind', 'property', `members of different sorts share an attribute (Simon v662: "Check the theme kinds")`);
}
sec(`starter off on property themes (Simon v662: "they're not easy. the objects with properties could be part of many themes")`);
for (const t of B.P.themes) if (t.starter && t.tkind === 'property') { setT(t.id, 'starter', false, 'a property theme is not a first-words theme: its words could belong to many themes (Simon v662)'); delete t.starter; }   // written only when true
B.finish();
