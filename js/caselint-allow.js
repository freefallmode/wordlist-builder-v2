// Links where the capital (or lowercase) is intended for the sense the word has in that theme, so the case lint does not flag them.
// Key: entryId|themeId. Add a line only after checking the word is right as shown. Lines are added and removed by hand or by a library batch script (tools/gen/batchNNN.mjs).
// A key that keeps nothing off the list any more (its entry or theme is gone, or the check no longer reports it) fails `npm run check` and
// the gate: take the line out in the change that makes it so (ISSUES I45).
export const CASE_OK = new Set([
  '57763|colors_named_after_places', // bordeaux [color], the color named after the wine (Simon, 2026-11-23, v447)
  '68257|charity_words',       // Comic Relief, the UK charity, in charity words (Simon, 2026-11-23, v440)
  '50194|fans_and_followers',  // Deadhead, the Grateful Dead fan (Merriam-Webster capitalizes it) (Simon, 2026-11-23, v440)
  '45559|word_games',          // I spy: the pronoun I is a capital in a common phrase (Simon, 2026-11-23, v442)
  '45559|road_trip_games',     // I spy: the pronoun I is a capital in a common phrase (Simon, 2026-11-23, v442)
  '633|desserts_and_sweets', // Skittles in desserts and sweets
  '20295|canned_foods', // Spam in canned foods
  '1532|horse_breeds', // mustang in horse breeds
  '5722|asian_board_games', // Go, the board game, keeps its capital in Asian board games (left with few capitals once Parchís went; Go [language] is the twin the check sees) (v548, Simon 2026-11-30: "Yes, commit")
  '50478|public_transportation', // Greyhound in public transportation
  '47256|flying_machines', // Harrier in flying machines
  '50479|submarine_words', // Nautilus in submarine words
  '3158|special_vehicles', // Bobcat in special vehicles
  '3158|construction_vehicles', // Bobcat in construction vehicles
  '3656|fitness', // Peloton in fitness
  '4459|military', // Pentagon in military
  '4459|camps_and_fortifications', // Pentagon in camps and fortifications
  '29382|school_subjects', // Mandarin in school subjects
  '55461|western_wear', // Wrangler in western wear
  '43450|rowing_words', // Henley in rowing words
  '61743|tournament_words', // Sweet Sixteen in tournament words
  '61743|stages_of_a_tournament', // Sweet Sixteen in stages of a tournament
  '58909|pinball_words', // Stern in pinball words
  '5726|logic_puzzles', // Mastermind in logic puzzles
  '2552|navigation_tools', // Crux in navigation tools
  '6939|giants_of_legend', // cyclops in giants of legend
  '7004|fantasy', // Merlin in fantasy
  '7020|fantasy', // ent in fantasy
  '7020|fantasy_races', // ent in fantasy races
  '59422|wild_west_town', // Tombstone in Wild West town
  '7109|stars', // sun in stars: shown Sun, the name of the star among Sirius and Vega (the entry is the everyday word)
  '26072|phonetic_alphabet', // Alpha in phonetic alphabet
  '26074|phonetic_alphabet', // Bravo in phonetic alphabet
  '26075|phonetic_alphabet', // Charlie in phonetic alphabet
  '26076|phonetic_alphabet', // Delta in phonetic alphabet
  '26077|phonetic_alphabet', // Echo in phonetic alphabet
  '26080|phonetic_alphabet', // Kilo in phonetic alphabet
  '26083|phonetic_alphabet', // Oscar in phonetic alphabet
  '26084|phonetic_alphabet', // Papa in phonetic alphabet
  '21|things_that_spin', // Earth in things that spin
  '22|red_things', // Mars in red things
  '7354|things_with_screens', // Kindle in things with screens
  '20690|honorifics', // Sir in honorifics
  '32572|honorifics', // Lady in honorifics
  '5728|table_games', // Ludo in table games
  '5728|board_games', // Ludo in board games
  '27376|street_names', // high street in street names
  '15383|brand_names_used_as_words', // plaster in brand names used as words: shown Band-Aid, the brand the theme is about
  '23024|wild_west_town', // Deadwood (the town) in Wild West town, beside the common word deadwood
  '7691|colors_named_after_places', // burgundy the colour in colors named after places, beside Burgundy the wine and the region
  '7684|colors_named_after_places', // magenta the colour in colors named after places, beside Magenta [name] (v397)
  '7712|colors_named_after_places', // sienna the colour in colors named after places, beside Sienna [name] (v397)
  '19663|red_wines', // Bordeaux the wine in red wines: capital kept (Simon's precedent; M-W, Random House, Collins, Oxford Learner's all capitalise it), beside bordeaux the colour (v385)
  '19663|wines', // Bordeaux the wine in wines: capital kept as in red wines (v388 lowercased rioja, beaujolais, chianti, marsala there), beside bordeaux the colour
  '21|things_with_layers', // Earth the planet (crust, mantle, core) in things with layers, beside earth [soil] (Simon, 2026-11-25, v475)
]);
