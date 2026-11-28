# Bubble Word Jam difficulty curve

How the game gets harder over its 1,800 levels (`levels.json`, as this device plays them). Word familiarity uses our library's ratings (1 = every child knows it ... 5 = few people know it), taking the easiest sense of each word. About 85% of the game's words on a board have a rating. Built 2026-11-28; rebuild with `node difficulty_curve.mjs ../../data/export/wordlist-game-family.json levels.json difficulty.json`.

## In short

- **The main lever is board size: how many themes a level has.** From level 501 the game repeats a fixed five-level cycle of 10, 10, 12, 14, 16 themes (40 to 64 words). Before that the cycle is looser and its peaks climb.
- **Words get harder in two ways.** In each cycle, the 14- and 16-theme levels also use harder words. Over the whole game, words drift slowly towards less familiar ones.
- **The move budget is not a lever after the tutorial.** From level 101, a level starts with one move per word plus split words plus 10 (1,698 of 1,700 levels), so a bigger board gets more moves, not fewer.
- **Mechanics are added early, then held steady.** Split words start at level 10, placed special bubbles at 21 (to level 500), and random special bubbles at 501 (about 85% of levels after that). After level 50, none of these rises with level number.
- **Not a lever: decoys.** About 2% of words on a board also belong to another theme on the same board, flat across the game.
- **Not a lever: theme repeats.** Later levels bring back more old themes, which if anything makes them easier.
- **The game stores no difficulty.** `levelDifficulty` is 0 on every level. The HARD and EXPERT tags seen in play come from remote config.

## The five-level cycle (levels 501-1800)

Each row is a position in the block of five (levels 1, 6, 11 ... are position 1).

| Position | Themes | Words | Mean familiarity | Hard words (4-5) |
|---|---|---|---|---|
| 1 | 10 | 40 | 1.72 | 6% |
| 2 | 10 | 40 | 1.71 | 6% |
| 3 | 12 | 48 | 1.85 | 8% |
| 4 | 14 | 56 | 2.05 | 13% |
| 5 | 16 | 64 | 2.12 | 15% |

This holds on 1,291 of the 1,300 levels.

Example of a light level, 1001 (10 themes): orchestra sections, bullet, having a car, berry, cricket, woven, horse coats, punctual, violin, garden insects.

Example of a peak level, 1005 (16 themes): visions, lounge, mathematical fields, juicy foods, meat delicacies, how the mind works, fragrant, hormones, ethnic clothing, religious leaders, martial arts, topology, sonata, aikido, exist, classical forms.

## By stage

Themes for each position in the five-level cycle, then the stage's word measures.

| Levels | Themes by cycle position (1-5) | Mean familiarity | Easy words (1-2) | Hard words (4-5) | Letters per word | What else changes |
|---|---|---|---|---|---|---|
| 1-10 | 5-12, no cycle | 1.12 | 98% | 1% | 5.2 | 15 spare moves on most levels; features introduced one by one |
| 11-50 | about 9-10, no cycle | 1.3-1.5 | 92% | 1% | 6.2 | Split words from 10, special bubbles from 21. Spare moves vary from 3 to 15. They are tight (3-8) on 12 of these 40 levels, including HARD 8, 19, 39 and EXPERT 25, but not on HARD 24 or EXPERT 40 |
| 51-100 | 8, 10, 10, 10, 12 | 1.40 | 92% | 2% | 6.2 | the cycle starts to show |
| 101-200 | 11, 12, 13, 14, 15 | 1.57 | 86% | 3% | 6.3 | 10 spare moves from here on |
| 201-300 | about 15 throughout | 1.77 | 78% | 6% | 6.2 | the heaviest stretch for steady load |
| 301-400 | 10, 10, 12, 14, 16 | 1.69 | 82% | 4% | 6.1 | the fixed cycle appears |
| 401-500 | 14, 14, 16, 18, 19 | 1.91 | 74% | 11% | 6.4 | the hardest stretch in the game: biggest boards (up to 20 themes) |
| 501-1000 | 10, 10, 12, 14, 16 | 1.77-1.89 | 74-82% | 5-9% | 6.6 | Random special bubbles replace placed ones. Boards drop back to the fixed cycle |
| 1001-1700 | 10, 10, 12, 14, 16 | 1.80-2.02 | 70-78% | 8-12% | 6.4 | words keep drifting harder |
| 1701-1800 | 10, 10, 12, 14, 16 | 2.20 | 62% | 15% | 7.0 | the hardest words in the game; longer theme names; 12% multi-word entries |

Over the whole game:
- Mean familiarity on a board goes from 1.1 to 2.2.
- The share of hard words goes from 1% to 15%.
- Mean word length goes from 5.2 to 7.0 letters.
- Theme names go from 1.2 to 1.8 words: specific themes ("bonsai styles", "japanese yokai", "moons of saturn") replace broad ones (Food, Toys, Music).

## Which measures follow level number

Spearman rank correlation with level number over all 1,800 levels: 1 means a measure always rises with level number, 0 means it is unrelated.

| Measure | Correlation | Reading |
|---|---|---|
| Mean familiarity | +0.39 | words get rarer |
| Hard-word share | +0.36 | |
| Easy-word share | −0.38 | |
| Letters per word | +0.25 | |
| Words in a theme name | +0.24 | more specific themes |
| Theme difficulty (our rating, matched themes only) | +0.17 | weak |
| Themes per level | −0.06 | none overall: the cycle, not a ramp |
| Spare moves | +0.06 | none |
| Decoy words | −0.04 | none |
| New themes on the board | −0.45 | more repeats later (easier) |
| Placed special bubbles | −0.62 | replaced by random specials from 501 |

## So, is it the themes and words?

The themes and words make the game harder, but only slowly and in the background. What you feel from level to level is the board: every fifth level has 60% more themes than the first two levels of its block. The game also picks harder words for those big boards.

Over the long run, a level-1500 board looks much like a level-600 board in size. Its words are rarer, though, and its themes narrower.

## Mix of themes within a level

Each theme on a board is rated by the average of our familiarity ratings for its words: easy below 1.75, moderate 1.75 to 2.5, hard above 2.5. A theme is left out when fewer than 3 of its words have a rating. Rebuild with `node theme_mix.mjs ../../data/export/wordlist-game-family.json levels.json`.

| Levels | Easy | Moderate | Hard | Hard themes per level | Levels with no hard theme | Levels with an easy theme |
|---|---|---|---|---|---|---|
| 1-50 | 80% | 18% | 2% | 0.2 | 88% | 100% |
| 51-500 | 58% | 30% | 12% | 1.5 | 35% | 100% |
| 501-1800, positions 1-2 (10 themes) | 58% | 30% | 12% | 1.0 | 37% | 100% |
| 501-1800, position 3 (12) | 48% | 37% | 15% | 1.6 | 23% | 99% |
| 501-1800, position 4 (14) | 41% | 35% | 24% | 2.7 | 8% | 98% |
| 501-1800, position 5 (16) | 40% | 34% | 26% | 3.3 | 8% | 97% |
| 1501-1800, positions 4-5 | 32% | 33% | 35% | 4.2 | 2% | 98% |

**A hard level is a mixed board with more hard themes, not a board of only hard themes.**
- Easy themes stay on almost every board.
- A peak level late in the game is about a third easy, a third moderate and a third hard.
- The gap between a board's easiest and hardest theme widens from about 1 rating point early on to 2.7 at the late peaks.

For example, level 1800 has 13 rated themes:
- easy: london, wolves, days of week, tower, beetles
- moderate: forest, rock subgenres, notable queens
- hard: famous castles, bonsai styles, french pastries, japanese yokai, moons of saturn

Only a couple of levels have nothing but hard themes, around levels 825-830 (palaeography, volcanology, tephra, dendrochronology, papyrology).

The ratings under-count hard themes. The unrated themes are mostly ones whose words are not in our library, so they are probably the more obscure ones. Level 1005 has only 9 of its 16 themes rated.

## Order within a level

From level 51 on, each level's theme list was split into thirds, and each theme rated as above. The 1st to 4th word of each theme were rated the same way. Rebuild with `node theme_order.mjs ../../data/export/wordlist-game-family.json levels.json`.

| Theme's place in the level's list | First third | Middle third | Last third |
|---|---|---|---|
| Mean familiarity | 1.81 | 1.83 | 1.93 |

| Word's place in its theme | 1st | 2nd | 3rd | 4th |
|---|---|---|---|---|
| Mean familiarity | 1.78 | 1.85 | 1.89 | 1.95 |

The lists lean slightly towards easier items first, but only slightly: a tenth to a sixth of a rating point. This is weak evidence. The list order in the data may not be the order the bubbles appear on screen, so it doesn't show what the player sees first.
