# Brief: fix level traps with missing library links

Model: this pass runs on Opus (LIBRARY-RULES section 6); judge every item yourself, no script, keyword or pattern.

A word game sorts words into themes. Readers found words that a player could put into another theme on the same level ("ruler" in a pencil case next to royal titles). The game already refuses to show a word when ANY library entry with that text is linked to another theme on screen; these traps get through because no such link exists. The fix: add the missing link. A link also makes that entry a playable word of the theme, at its typicality (1 first-named member ... 5 far edge; the game shows typicality 4-5 words only at high difficulty).

Your listing: `tools/gen/levels/fix.txt`, 29 items. Each: `## <word> -> <target theme id> | "<name>" (...) | trap ... | reason`, then the target's best words with typicality, then every library entry with that text: `entry <id> | <gloss> | <pos type> | fam <1-5> | <its themes and typicality>`.

For each item choose ONE action:
- `link <entry id> <typ>`: link this existing entry (pick the sense that belongs in the target theme) at typicality 1-5. Judge typicality against the target's words shown.
- `new <typ> | <gloss> | <fam>`: the sense that belongs is not in the library (e.g. "mummy" meaning mother); a new noun entry with this gloss (2-4 words), familiarity 1-5, linked at <typ>.
- `skip | <reason>`: no sense of the word honestly belongs to the target theme as a member (it only relates to it); a link would put a wrong word in the theme.

Rules for a link (LIBRARY-RULES section 3, 11): the word must be a fair member a thoughtful player accepts; not a bare category word for the theme (e.g. "fish" in aquarium is the content itself: decide honestly whether it is a member like goldfish, or skip); not a more specific form of a word already in the theme unless both are worth having.

## Output
ONE file `tools/gen/levels/<output name given in your task>`, one line per item in listing order: `<word> -> <target theme id> | <action as above>`. 29 lines, no other text.

Do NOT edit the library or other files, and do NOT commit.

## Report (under 60 words)
File path, counts of link / new / skip, two examples of each.
