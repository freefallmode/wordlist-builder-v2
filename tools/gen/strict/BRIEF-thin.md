# Brief: starter words for the thin starter themes

Model: this pass runs on Opus (LIBRARY-RULES section 6); judge every line yourself, no script, keyword or pattern.

A word game's easiest mode opens with "starter" levels for a child of about **5**: only starter themes, and in them only starter words at typicality 1. Each level shows 4 words per theme; a theme that comes back shows different words. Many starter themes have only 4-6 starter words, so they run dry. Your listing (`tools/gen/strict/thin.txt`) has the 38 thin starter themes and every word in them a 5-year-old might know (familiarity 1; typicality 1-3).

Listing: `## <theme id> | <theme name> | starter words now <n>`, then one line per word: `<entry id> | <word as shown> | typ <1-3>[ | starter]`.

For each word decide two things:
1. **age5**: would most 5-year-olds know this word AND, seeing it among 4 words of this theme, connect it to the theme? (farm animals: cow, duck, goat yes; calf, rooster maybe; kid no, as a 5-year-old reads it as a child.) Words already marked starter: answer for them too (you may say no).
2. **typ1**: is it one of the first members most people would name for this theme (typicality 1)? Typicality 2 means a clear member but not among the first; 3 an edge member. Judge the theme as named, not as a child would. (farm animals: duck and goat are first-named members, so typ1 yes; turkey or donkey are clear members but not first-named, so no.) Be strict: only move a word to typ 1 when it plainly belongs among the first-named.

Different words per theme matter, but do not stretch: a theme that truly has only 4-5 age-5 words stays thin.

## Output
ONE file `tools/gen/strict/<output name given in your task>`, one line per word in the listing, in listing order: `<entry id> <theme id> <age5 y|n> <typ1 y|n>`. Every word line gets a line (533). No other text.

Do NOT edit the library, js/ or other files, and do NOT commit.

## Report (under 60 words)
File path, line count, how many age5 y and typ1 y, two examples of each.
