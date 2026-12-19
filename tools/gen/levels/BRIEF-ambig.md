# Brief: words that could match two themes on one level

Model: this pass runs on Opus; judge every level yourself, no script, keyword or pattern.

Players of a word game report that on some levels a word could belong to two of the themes on screen. A level shows several themes (by name), each with 4 words, all mixed up; the player sorts the words back into their themes. A word is a problem when a thoughtful player could reasonably put it in a different theme on the same level, so the sort becomes a guess.

Your file: `tools/gen/levels/levels-v664-g39.txt`. Each level line: `L<n> ... : [<theme id> "<theme name>" <rating>: word, word, word, word] [...]`, then `{notes}`; sections `== easy`, `== medium`, `== hard`. A `*` after a word only marks that it shows in full; ignore it. Summary lines start with spaces; skip them.

For every level, look at every word and every other theme NAME on that level. Report a word when it plainly fits another theme on the level as a player would read the theme's name, e.g. "sand" in beach vacation when "playground" is also on screen; "bed" in bedroom with "parts of a house"; "milk" in breakfast foods with "drinks"; "cloud" in weather with "things in the sky". Also report a word whose short text reads as a member of another theme ("clown" in circus when "fish" is on screen and shows short forms like "sword", "cat").

Do not report a word that equals the name of another theme on the level ("shoes" in closet contents next to a shoes theme): that is a passenger theme, by design: completing the shoes group makes "shoes" a word of closet contents (Simon, 2026-12-19). Do not report: far-fetched fits, puns, or a fit only to a theme not on that level.

## Output
ONE file `tools/gen/levels/ambig-<letter given in your task>.txt`, one line per finding:
`<mode> L<n> | <word> | shown in <theme name> | also fits <theme name> | strong|weak | <reason, under 12 words>`
strong: most players would hesitate; weak: some would. Then a last line `levels read: <n>` (120 expected).

Do NOT edit any other file and do NOT commit.

## Report (under 80 words)
File path, count strong and weak, the 5 clearest examples.
