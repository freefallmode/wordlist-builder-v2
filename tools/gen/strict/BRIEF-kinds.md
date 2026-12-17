# Brief: category or property?

Model: this pass runs on Opus (LIBRARY-RULES section 6); judge every line yourself, no script, keyword or pattern.

A word game's library gives every theme a kind. The game holds **property** themes back to later levels (Medium: from level 31), so a property theme filed as a category reaches level 1 too early. Simon (2026-12-17) found "fluffy things" (sheep, bunny, cloud, teddy bear, kitten) on Medium level 3. Your listing is every theme filed as a category, rated identifiability 1 or 2, whose name could read as a shared attribute. Decide for each whether it is really a property.

The kinds (LIBRARY-RULES section 3):
- **category:** kinds of one thing; the members are all the same sort of thing, and the name names that sort: fruits, farm animals, African animals (animals of one place), breakfast foods (foods of one meal), classroom items, animal sounds, banking words, army words (the vocabulary of one field or activity). Things that go together in one place or activity are a category too (beach gear, things you write with, things in the sky).
- **property:** the members are different sorts of thing that share an attribute, and the attribute is the point: fluffy things (sheep, cloud, teddy), red things (fire engine, strawberry, rose), round things, loud things, things that fly (bird, plane, kite), things with buttons, soft things. Also an attribute cut across one kind when the attribute is the puzzle: fast animals, striped animals, nocturnal animals, spicy foods, venomous animals, foods you peel. The library already files these as property.

The test: would a player name the members by thinking of a sort of thing (category), or by thinking of the attribute and then searching across sorts (property)? "Things that fly" mixes birds, planes and kites: property. "Things in the sky" is what you see up there (sun, cloud, moon): category. "Angry words" (furious, cross, mad) are words meaning one thing: category (a synonym set). Region and meal themes (Australian animals, breakfast foods) are categories.

Listing lines: `<id> | <name> | ident <n> | <up to 10 easiest words as shown>`.

## Output
ONE file `tools/gen/strict/<output name given in your task>`: one line `<id> property` for each theme that should be a property. Nothing else; categories are left out. Read the whole listing.

Do NOT edit the library, anything under js/ or other files, and do NOT commit.

## Report (under 50 words)
File path, how many you made property, and a few examples.
