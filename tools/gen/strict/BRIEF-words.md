# Brief: strict familiarity 1 (words)

A word-sorting game for all ages builds its easiest mode and its first levels on words rated familiarity (`rec`) 1. Simon has made level 1 strict (2026-12-17):

- **1:** a word a primary-school child of about 8 knows, or a beginner after a year of English lessons (Simon, 2026-12-17: "age 8"): mother, chair, cat, red, ball, apple, igloo, cheetah, moth, raisin, fifteen, staircase, letter [mail], pigtails, Jupiter, China, Monday, London, Santa Claus, Spider-Man.
- **2:** a word nearly every adult knows, but an 8-year-old or a first-year learner often doesn't: pharmacy, florist, pliers, cappuccino, brie, parmesan, beagle, tuba, mortgage, reservation, tax, horoscope, career; and adult senses of easy spellings: bet [wager], cape [bullfighting], kingdom [biology rank], cut [cards].
- Expect to move roughly a quarter to a third of the rec-1 words, not most of them. Think about each word; do not use a script or rules of thumb to decide.
- 3-5 as before: many adults, not all (3); people with the interest (4); few people (5).

Listing lines: `<id> | <text> [<meaning label>] | <type> | rec <current> | <up to three themes> | z<word frequency, 7 is "the", 5 everyday, 3 uncommon>`.
The label says which sense the entry is: rate that sense, not the spelling. "key [music]" is not the door key; "bat [animal]" may be 1 while "bat [cricket]" is 2. The themes show the sense too. The frequency is only a hint: it counts every sense of the spelling.

Your file has two parts:
1. Words at rec 1 now (most of the file). Move a word to **2** when a typical 8-year-old, or an adult after a year of English lessons, would not know this sense. Leave real first words alone.
2. Words at rec 2 now (the last lines, short and common). Move one to **1** only when it is clearly a first word in this sense (mother, chair, table). Most stay 2: second senses (key [music], bank [river]) and adult words (mortgage, tax, election).

Rules:
- Names: 1 for names an 8-year-old knows: the planets, big countries and world cities (China, France, Paris, New York), famous characters (Mickey Mouse, Spider-Man, Santa Claus), days, months and holidays. Other well-known names are 2: most people (Andy Warhol, Roger Federer), smaller countries and cities (Norway, Oxford), brands (Pepsi, Snickers).
- Food, drink, brands and hobby words: adult things are 2 even when common in adult life (coffee is 1, cappuccino and espresso are 2; pizza 1, mozzarella 2; dog 1, poodle 2 at most, beagle 2).
- Change a rating only when you are confident. Only 1 or 2 in this pass; never 3-5.
- Do not change anything else (text, labels, themes).

## Output
ONE file `tools/gen/strict/w-<n>.txt` (n is given in your task). One line for each entry whose rating should change: `<id> <new rec>`. Nothing else in the file: no comments. Read the whole listing; do not skip lines or stop early. If nothing needs changing, write an empty file.

Do NOT edit the library, anything under js/ or other agents' files, and do NOT commit.

## Report (under 60 words)
File path, how many lines you wrote, how many 1 -> 2 and how many 2 -> 1, and the kinds of words you most often moved.
