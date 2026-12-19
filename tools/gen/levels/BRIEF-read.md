# Brief: read generated levels for words that fit two themes

Model: this pass runs on Opus; judge every level yourself, no script, keyword or pattern.

Players of a word game report that on some levels a word could belong to two of the themes on screen. A level shows several themes, each with 4 words, all mixed up; the player sorts the words back into their themes (theme names are revealed as groups are found). A word is a trap when a thoughtful player could reasonably put it in a different theme on the same level, so the sort becomes a guess. Each finding will become a library fix (a missing link or meaning), so be exact.

Your file: `tools/gen/levels/g40-<mode>.txt` (300 levels; library v664, generator g40). Level line: `L<n> ... : [<theme id> "<theme name>" <rating>: word, word, word, word] [...] {notes}`. A `*` after a word only marks a word shown in full; ignore it. Lines starting with spaces are summaries; skip them.

For every level, test every word against every OTHER theme on that level, as a player reads that theme's name and its words. Report a word when it plainly fits the other theme:
- **meaning**: the word belongs there too ("cold" in illnesses with weather on screen; "monkey" in Chinese zodiac with rainforest animals; "shovel" in construction site with tools).
- **other-sense**: another meaning of the same spelling belongs there ("bat" in baseball with nocturnal animals; "ruby" in gems with programming languages).
- **compound**: the word reads as part of a word of the other theme, or the theme's words are compounds built on it ("sand" in beach with playground, as sandbox; "chest" in torso with pirates, as treasure chest).

Do NOT report: a word that equals the name of another theme on the level ("shoes" in closet contents next to a shoes theme: a passenger theme, by design); far-fetched fits, puns, a fit only to a theme not on that level; fill-in-the-blank themes ("___ shop") unless the word truly completes the blank.

## Output
ONE file `tools/gen/levels/read-<mode>-<letter>.txt` (mode and letter given in your task), one line per finding:
`L<n> | <word> | <theme id it is shown in> | <theme id it also fits> | meaning|other-sense|compound | strong|weak | <reason, under 12 words>`
strong: most players would hesitate; weak: some would. Use theme ids from the brackets. Last line: `levels read: <n>` (300 expected).

Do NOT edit any other file and do NOT commit.

## Report (under 60 words)
File path, counts by kind and strength, three clearest examples.
