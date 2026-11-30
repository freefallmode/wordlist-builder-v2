# New theme ideas from Bubble Word Jam's theme list (2026-11-28)

**Closed (v529).** Group A was built in v529 (Simon: "Draft all of A"), and so were the 8 hard pools of group B (Simon: "let's add them"): falconry words, glassblowing words, gem words, lab techniques, guitar effects, guitar techniques, aerobatic moves, enzymes. The rest of group B and all of group C were not picked; they stay here as ideas only.

Source: the bwj metrics session's list of Bubble Word Jam's 10,858 themes (from `research/bubble-word-jam-extract/levels.json`). Used for ideas only: no list or name is copied, and each idea is named in our style.

## How the list was cut

1. Script: 1,201 themes dropped because the name matches one of ours, and 5,638 because half or more of their words sit in one theme of ours. That left 4,019.
2. Four Opus agents, about 1,000 themes each, checked every one against all 3,305 of our themes (synonyms, near-names, members of the nearest themes). They kept only ideas that can be a pool of 8 or more clear members (most BWJ themes are fixed sets of 4 loose associations), family-friendly, and not one franchise.
3. Result: 171 rows; merged here into about 150 ideas. Detail for every row (parent, closest theme of ours, BWJ sources, 10-15 example words with how many we already have, size): `research/bubble-word-jam-extract/theme-ideas.tsv`.

Ideas found by two agents are merged (philosophies, fallacies, branches of philosophy, modal verbs, printmaking, ends with ology, ___fall, things you break, words for rich, New York neighborhoods, fortune telling).

Sizes are estimates. "Words" counts often match another sense of the same text (princess, cushion, Chrome), so most themes need new entries.

## A. Recommended (about 75)

**Myth and history:** underworld gods, harvest gods (beside sun, sea and thunder gods), Roman writers (people; sibling of ancient Greek writers), treaties (child of historic documents), early humans (Stone Age), nursery rhyme characters (people), gift bringers (Santa Claus, Sinterklaas, La Befana, Tooth Fairy; with holiday characters).

**Places:** city nicknames (name: Big Apple, Windy City, Eternal City, Auld Reekie), London districts, New York neighborhoods, Tokyo districts (our first city-district themes), famous markets, famous glaciers, famous cliffs, famous tunnels, famous theaters (with opera houses), country subdivisions (county, province, canton, oblast), places to eat (bistro, trattoria, diner, food truck).

**Animals and nature:** cat coat patterns (tabby, calico, tortoiseshell), bird behaviors (preening, molting, roosting), beekeeping words, climate types, measuring scales (Richter, Beaufort, Scoville, pH), body fluids, hazard symbols.

**Philosophy (new group):** philosophies (stoicism, nihilism, existentialism), logical fallacies (straw man, red herring), branches of philosophy (ethics, logic, epistemology).

**Society and money:** economics words (inflation, recession, GDP), auction words, ways to pay, investments, social sciences, Christian denominations, Christian ritual objects (sibling of Jewish ritual objects), cheats and frauds (people).

**Food:** luxury foods (caviar, truffle, wagyu; 14 of 15 already in the library), Caribbean food, doughnuts, salts, pastry doughs.

**Arts, crafts and clothes:** printmaking, metalworking, gem cuts (brilliant, princess, marquise), interior styles, fairground games (hook-a-duck, coconut shy), crowd reactions, folk songs, singing styles, ensemble sizes (complete set), dress codes, earrings, one-piece outfits, helmets, masks, leathers, flooring, door types.

**Health:** operations, hair problems, mobility aids.

**People:** photographers, conductors, folk singers, rappers, crime writers, horror authors.

**Things you…:** things you break (record, habit, ice, news, promise), things that run (nose, tap, river, tights, errands), things you inflate, things in threes (counterpart of things in pairs).

**Compounds and wordplay:** big___, great___, grand___ (family words left out), ___fall, ___market, ___cycle, ends with ology, starts with uni.

**Grammar:** adverbs of frequency, modal verbs (complete set), branches of linguistics, Hebrew letters (beside Greek letters).

**Synonyms, the clearest gaps:** words for mistake, words for rich, words for messy, words for wet, words for scary, words for stubborn, words for talkative, words for stop.

## B. Possible, with a catch

- **More synonyms** (14): thin, careful, pale, sneaky, wobbly, think, throw, want, shake, go away, dawdle, rude, amaze, traitor. Several share words with our trait themes.
- **More things you…:** crack, cross, zip, raise, follow, cast, dip.
- **___mail.**
- **Narrow subtypes whose words mostly sit in the parent:** tapas (14 of 15 already in Spanish food), fishing methods, breakdance moves, RPG classes, meat substitutes, thickeners, natural dyes, cocktail garnishes, bar tools, plant diseases, ammunition, department store sections, musical scales (musical modes would move under it).
- **Names:** Italian names, French surnames, classic pet names.
- **Hard pools (late levels):**
  - craft and trade words: glassblowing words, falconry words, gem words, lab techniques;
  - guitar themes: guitar effects, guitar techniques;
  - other: aerobatic moves, enzymes.
- **Alcohol:** brewing words, distillery words.
- **Regions players may not know:** Chinese provinces, Texas cities (the same idea works for other states), African peoples. "Tribes" is a touchy word; this one overlaps African languages.

## C. Not recommended

- **Brands:** watch brands, tire brands, sportswear brands, web browsers, search engines, TV channels, game consoles. They need brand-sense entries, and some members are dated or tied to one region.
- **Fictional or franchise characters:** cartoon dogs, cartoon cats, famous dogs, famous cats.
- **Occult:** fortune telling (with divination methods) and alternative therapies. Most of their words would carry the offensive flag under the occult and religious rule.
- **Weak sets:**
  - EM spectrum: a complete set of 7, under the minimum of 8.
  - words from Latin: no firm rule for what belongs.

## Next

Simon picks the ideas. Each picked idea is then drafted as a theme with its members, in batches of about 20 themes: `tools/gen/batch529.mjs` onward, following LIBRARY-RULES section 3.
