# Brief: what a young child knows: the themes and words of level 1

Model: this pass runs on Opus (LIBRARY-RULES section 6); judge every line yourself, no script, keyword or pattern.

A word game for all ages builds its first levels, and a new easiest mode, from themes rated identifiability 1 and words rated familiarity 1. Testing showed level 1 still gets themes and words a young child does not know: "illnesses" (flu, cold, measles, Covid) and "weddings" (bride, groom, ring, wedding cake). Simon (2026-12-17) is considering an age-5 line for the first 10-20 levels of the easiest mode, above the age-8 line used so far. Your verdicts tell him how many themes each line leaves.

Each listing line is one theme rated 1 now with its easiest words (all rated 1 now):
`<theme id> | <theme name> | <kind> [| complete] | <word>; <word>; ...` where a word is `<text> [<meaning>] (<id>)`, or `<short text shown> = <full term> (<id>)` when the game shows a short form (the easiest mode shows the full term in its first levels, the other modes the short text).

## The three verdicts
- **5:** a child of about 5 (before or just starting school: picture books, home, family, playground, nursery rhymes, cartoons) knows it. Words: dog, apple, red, ball, mummy, bed, car, rain, banana, teddy, crayon, sun, moon, cake, Santa Claus. Themes: the child names it from four of its words: colors, farm animals, fruits, toys, body parts (eye, nose, mouth), things at bedtime, weather (rain, sun, snow).
- **8:** a primary-school child of about 8 knows it, a 5-year-old often not: moth, raisin, fifteen, Jupiter, China, skeleton, volcano, astronaut, dentist; themes such as planets, continents, school subjects a child does (reading, sums, spelling), musical instruments a child plays, jobs a child meets (firefighter, nurse, teacher).
- **2:** older: an adult knows it, a child of 8 often not. **Themes from adult life are 2, whatever their words:** weddings and ceremonies, illness and medicine (beyond "cold", "cough", "tummy ache"), work and offices, money, law and crime, politics, religion, alcohol and smoking, dating, housework as an adult does it (taxes, mortgages, appliances' brand names). **Words from that adult side are 2:** groom, best man, bridesmaid, measles, cancer, coronavirus (Covid as the word a child heard is 8), mortgage, lawyer, jury. Also 2: real people, brands and places a child of 8 does not know, adult senses of easy spellings.

Judge the sense the meaning label gives. Judge the theme by its name and the words as shown. A theme whose words are mostly 2 is 2.

## Output
ONE file `tools/gen/strict/<output name given in your task>` with:
- one line `t <theme id> <5|8|2>` for EVERY theme in the listing;
- one line `w <word id> <8|2>` for each word that is NOT age 5 (leave age-5 words out). A word in several themes: once is enough.
Nothing else: no comments. Read the whole listing.

Do NOT edit the library, anything under js/ or other files, and do NOT commit.

## Report (under 70 words)
File path; themes at 5 / 8 / 2; words at 8 and at 2; the kinds of themes you put at 2.
