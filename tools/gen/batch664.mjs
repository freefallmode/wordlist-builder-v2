// Library batch v664 (Simon, 2026-12-17: "make the 16 new candidates starter themes"): the 16 rating-1 themes (not property) that have 4 or more starter
// words at typicality 1 since v663 become starter themes. In the focused pass (v660) the reviewers put each of them at age 8, not 5; Simon chose to add them.
// Emergency workers and seating are left out: counted with a synonym group once (firefighter / fireman, police officer / policeman; sofa / couch),
// they have 2 and 3 different starter words, under the 4 the game needs (Simon: "These should be synonyms in that theme": they are; the starter check now counts a group once).
// Base: library v663. Rerun: 0 changes.
// Run: node tools/gen/batch664.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 664, title: '14 more starter themes' });
const { sec, setT, T } = B;
const IDS = {
  dairy_and_eggs: 'dairy', breads_and_baking: 'breads and baking', african_animals: 'African animals', garden_tools: 'garden tools',
  weather_conditions: 'weather conditions', bakery: 'bakery', beach_vacation: 'beach vacation', water_vehicles: 'water vehicles', jobs: 'jobs',
  wardrobe: 'closet contents', furniture: 'furniture', bathroom_fixtures: 'bathroom fixtures',
  space: 'space', things_in_space: 'things in space',
};
sec('starter themes (Simon v664)');
for (const [tid, name] of Object.entries(IDS)) {
  const t = T(tid); if (t.name !== name || t.ident !== 1 || t.group || t.tkind === 'property') throw Error(`${tid} is not the rating-1 theme "${name}"`);
  setT(tid, 'starter', true, 'has 4 or more starter words at typicality 1 since v663 (Simon v664: "make the 16 new candidates starter themes")');
}
B.finish();
