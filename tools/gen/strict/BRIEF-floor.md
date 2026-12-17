# Brief: second look at popular themes rated identifiability 2 (age 8)

Model: this pass runs on Opus (LIBRARY-RULES section 6); judge every line yourself, no script.

A word game for all ages is adding an easiest mode. Its first levels use only themes rated identifiability (`ident`) 1. Each theme below is rated 2 and very popular, and so far it played as level-1 difficulty anyway; from the next version a theme rated 2 no longer does. Decide for each: does it belong at 1, or stay at 2?

**1 (Simon, 2026-12-17: "age 8"):** a primary-school child of about 8, or a beginner after a year of English, sees four of the words and names the theme at a glance, from things they can picture or do, under an everyday name. **Never 1:** categories of categories, school subjects, open-ended themes where almost any word fits (things to pack, things you brush), named things you must know, foreign words, a technical name for an easy idea (marsupials), and **themes whose words are shown short and read right only inside the theme**.

**Judge the words exactly as listed: that is what the player sees from level 1** (Simon, 2026-12-17). Many themes show a short form of the full term: cakes shows "birthday, wedding, carrot, chocolate", not "birthday cake". A child seeing "birthday, carrot, chocolate, lemon" does not get "cakes" at a glance, so cakes stays 2. A short form that is itself the thing (oak in trees, hose in a fire station) is fine.

Listing lines: `<id> | <name> | <kind> | ident <n> | pop <n> | [complete |] <8 easiest words as shown>`.

## Output
ONE file `tools/gen/strict/f-<n>.txt` (n is given in your task): one line `<id> 1` for each theme that belongs at 1. Nothing else; themes that stay 2 are left out. Read the whole listing.

Do NOT edit the library, anything under js/ or other files, and do NOT commit.

## Report (under 60 words)
File path, how many themes you moved to 1, and the kinds you kept at 2.
