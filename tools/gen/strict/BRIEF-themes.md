# Brief: strict identifiability 1 (themes)

A word-sorting game for all ages: each level shows words from several themes, and the player sorts them. Its easiest mode and its first levels use themes rated identifiability (`ident`) 1. Simon has made level 1 strict (2026-12-17). Theme difficulty is computed from ident and popularity, so this rating decides how early a theme can appear.

The test: picture four of the theme's easiest words, with no title. What would the player say?
- **1:** a primary-school child of about 8, or a beginner after a year of English (Simon, 2026-12-17: "age 8"), gets the theme at a glance, from things they can picture or do, under an everyday name: colors, fruits, farm animals, body parts, clothes, toys, kitchen, weather, jump/walk/run/hop.
- **2:** a typical adult names it after a second look, or names a wider theme first and the title is an obvious refinement: musical instruments, chess pieces, street food, alkali metals. Also 2: an easy idea under a technical name (marsupials, optical instruments); everyday but abstract (emotions, dog commands); synonyms (words for smart).
- **3:** needs a moment: several themes fit, a loose property, or knowledge decides.
- 4-5 as before (hard; obscure).

Never 1:
- categories of categories (food groups: protein, dairy, grains);
- school subjects (body systems, cell parts, physics words, figures of speech);
- open-ended themes where almost any word fits (things to pack, in a cave, things you brush, basement);
- named things you must know (supervillains, awards, motor races, cat breeds);
- foreign words (thanks around the world), a cuisine's dishes (Thai food);
- themes whose words are short forms that read right only inside the theme (breads: white, rye; penguins: emperor, king; boots: cowboy, rain). These are 2, or 3 when most words are like that.

Listing lines: `<id> | <name> | <kind> | ident <current> | pop <popularity> | [complete |] <up to eight of its easiest words, as the game shows them>`.

Your file holds themes rated 1 or 2 now:
- A 1 that fails the strict test goes to **2**, or **3** when it needs knowledge or is a category of categories.
- A 2 that passes it goes to **1**. A 2 that needs knowledge or fits a "never 1" case that is really harder goes to **3**.
- Change only when you are confident. Only 1, 2 or 3 in this pass.
- A complete set (planets, months, the four humours) is rated like any theme: by whether a child gets it. The game handles complete sets itself.
- Do not change anything else.

## Output
ONE file `tools/gen/strict/t-<n>.txt` (n is given in your task). One line for each theme whose rating should change: `<id> <new ident>`. Nothing else in the file: no comments. Read the whole listing; do not skip lines or stop early. If nothing needs changing, write an empty file.

Do NOT edit the library, anything under js/ or other agents' files, and do NOT commit.

## Report (under 60 words)
File path, how many lines, how many 1 -> 2, 1 -> 3, 2 -> 1 and 2 -> 3, and the kinds of themes you most often moved.
