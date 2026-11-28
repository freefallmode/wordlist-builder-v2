# Plan: dead and death become offensive words (Simon, 2026-11-28)

Simon: "dead/death in the library should be flagged offensive".

## How it works

The rule is LIBRARY-RULES section 5, Offensive words.

- "dead" and "death" join the `ADD` list in `tools/gen/offensive-list-make.mjs`, which rebuilds `js/offensive-words.js`. The plural "deaths" matches automatically.
- The `offensive-word` check then reports every entry that has either as a whole word. Each one gets one of two outcomes:
  - **Flag** the entry offensive when the word keeps its death meaning. A flagged entry leaves the default export.
  - **Allow** it (`js/offensive-allow.js`, Simon's approval) when the phrase names something harmless.
- **Names are exempt.** Proper, place, title and person entries, and hyphenated phrases, match only when the whole text is the word.
  - Not caught: Dead Sea, Death Valley, Black Death, Day of the Dead, Book of the Dead, Death Star, Red Dead Redemption, Death Note, death's-head hawkmoth and drop-dead gorgeous.
  - Caught: Death, the horseman of the Apocalypse.
- **Two theme names contain the word:** Black Death (30 words, medieval times) and Day of the Dead (38 words, festivals). Each must be flagged offensive or renamed. A flagged theme takes all its words out of the default export.

## Proposal (about 60 entries)

**Flag** (the death meaning stays):
- **the words themselves:** dead [not alive], Death [horseman]
- **death of people:** death penalty, death row, life after death, over my dead body, dance of death, dead cart (both from the Black Death theme), death mask
- **the dead, killing and danger:** living dead, death knight, death ray, death zone, dead fish

**Allow** (a harmless phrase where "dead" means stopped, exact or worn out):
- **everyday:** dead end, dead heat, dead calm, dead ahead, dead weight
- **devices and signals:** dead battery, dead batteries, dead zone (phone), dead zone (game stick), dead air, dead letter, dead latch, dead leaves
- **idioms and set terms:** dead of night, dead metaphor, dead drop, dead letter box, dead reckoning, dead presidents, dead cat bounce, play dead
- **sport:** dead ball, dead ball line, sudden death, group of death, death spiral

**Allow (living things named for death):** death adder, death cap, death watch beetle, dead man's fingers.

**Simon to decide:**
- death metal, death stare, death duties: flag or allow?
- **Black Death theme:** flag it, or rename it (for example "medieval plague")?
- **Day of the Dead theme:** flag it, or rename it ("Día de Muertos")?

## Steps

1. Change the list.
2. Write a batch (after v529) that sets the flags. It adds the allow-list lines only with Simon's approval, and renames or flags the two themes.
3. Update LIBRARY-RULES section 5 (serious topics: dead, death).
