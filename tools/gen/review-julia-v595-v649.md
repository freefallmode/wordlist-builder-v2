# Review of Julia's v595-v649 (branch julia-category-fixes-2, 2026-12-09)

Simon: "Review the branch". 55 batches, one per branch of the theme tree: Sports & Games v595-v608, Language & Wordplay v609-v621, Food & Drink v622-v635, Home & Everyday v636-v649. The branch starts at main's v594 (255ee39) and is 55 commits ahead, 0 behind: it can merge as it is.

**Automated checks on the branch (v649):** the full gate against 255ee39 passes, 10 of 10 steps, 0 warnings (531 s): 102 tests, Checks within the baseline, strict export, export contract, every changed entry rev, kin and breaks for new roots, all 55 batches rerun to 0 changes, no baseline or allow-list key added. (The T35 fix made this one run possible.)

**Content** was read by five Opus reviewers (v595-v608, v609-v621, v622-v635, v636-v642, v643-v649), each claim looked up in the library and against Simon's earlier decisions. Their full notes are below (sections 1-5); the summary comes first.

## Simon's answers (2026-12-09)

- **D1 tobacco:** "rule: tabacco-related/cigarette adult". Julia's tobacco flags stay; the rest of the library's tobacco words get the same (list first). Cigar [racehorse] keeps offensive (a harmless sense).
- **D2:** "agreed": war and murder words offensive (war [card game], Man o' War and War Admiral, war room, blue murder, clams casino); the jargon unflagged (sniper [hockey], slashing, chokehold, chokeslam, stab pass, backstab, shotgun [formation], Bullets, cherry bomb, smoke bomb, casket [small box]).
- **kill:** "'kill' and variants: flag offensive": kill [volleyball], killer [darts], kill streak (adult -> offensive), giant killing, killer sudoku, overkill offensive. Library-wide: list first.
- **dead heat, death spiral, group of death, devil among the tailors, devilfish:** "flag all offensive": Julia's flags stay; the four leave js/offensive-allow.js.
- **Bluebeard, cyanide, curare:** "adult": Julia's flags stay.
- **D3:** "rule: drunken-related words adult": drunken boxing, drunken noodles, drunken chicken adult (not offensive). Library-wide: list first.
- **D4:** "rule: lingerie words adult": Julia's flags stay. Library-wide: list first.
- **D5 swords:** "to decide later" (I42).
- **D6 groups in synonym themes:** answered "adult": meaning unclear, asked again.
- **Clear fixes:** "agreed".
- **The smaller questions:** see below (v652).
- **The smaller questions** (put to Simon as items 1-23; his answers, 2026-12-09), applied in v652 (tools/gen/batch652.mjs): 1 tarot suits "adult"; 2 fighting and beat em up "adult" (kept); 3 Black Death "adult" (kept; not waiting for I42); 4 hanky-panky "adult" (kept); 5 taxidermy unflagged; 6 violent "offensive"; 7 full house "no flag"; 8 para shooting adult; 9-11 Spartan, genie, crochet hook linked; 12 holiday places "leave out"; 13-15 canopic jar back, unmentionables and Goliath out; 16-19 odds [chance], stilettos, mailbox [house], one countdown; 20 spelling groups accepted (merge coulibiac/kulebyaka later); 21 wines named for places under wines; 22 raffle and bingo keep playing; 23 "merge": sewing tools into sewing kit, household gadgets into things you plug in.
- **D6:** "Keep the groups" (2026-12-09): the rule in LIBRARY-RULES 5 now allows groups of near-duplicate forms in synonym and slang themes. Nothing in the review is open now.
- **Applied in v650** (tools/gen/batch650.mjs): D2, kill streak, D3 for the three drunken names, the clear fixes; the four allow-list keys removed. Still to do: the library-wide passes for tobacco, drunkenness, lingerie and kill (lists for Simon first), D6, the smaller questions, and the unquoted sense fixes (odds [chance], stilettos, para shooting, unmentionables).

## Summary

Verdict: the data is sound and most of the work is good: first answers added across food, home, rooms and wordplay themes, misfits out, the wordplay links all pass their tests, alcohol held at firstLevel 31 as the rules say. 25 of the 55 batches can merge as they are. The problems are again in the flags: Julia read the 2026-12-04 answer ("those harmless words should be flagged offensive") as covering every harmless sense that contains kill, gun, bullet, death, war, choke, stab, bomb, drunk, devil, casino or casket, and she made tobacco adult without a rule. Some of these reverse Simon's explicit decisions.

### Decisions for Simon (they cut across batches; one answer each)

| # | Question | Where | Recommendation |
|---|---|---|---|
| D1 | **Tobacco.** No rule covers it. Julia flags 12 tobacco words adult (cigar, tobacco, nicotine, durry, cigar box, snuffbox, rolling paper, ashtray, hookah, shisha, water pipe) and Cigar [racehorse] offensive, while cigarette, snuff and tobacconist play. | 1 B1, 2 B1 | Treat tobacco like alcohol: **firstLevel 31, not adult** (undo the flags, set 31; also on smoking [habit] and vape). Write it into LIBRARY-RULES 4. (Second reviewer's option: no flag at all.) |
| D2 | **How far "harmless sense = offensive" reaches.** Julia flags jargon and idioms: Bullets, shotgun [formation], sniper and slashing [hockey], chokeslam, chokehold, giant killing, killer sudoku, stab pass, backstab, overkill, cherry bomb, smoke bomb, casket [small box], clams casino, war [card game], Man o' War, war room, blue murder. | 1 B2, 2 B4, 3 B2, 5 A3, 5 B5 | **Offensive only when the word itself is the war, murder or drug word, as in Simon's examples** (war dance, murder [crows], dope): keep war [card game], Man o' War (and War Admiral the same), war room, blue murder, clams casino. **Unflag the sports and everyday jargon** (kill, gun, bullet, choke, slash, stab, sniper, bomb, casket, backstab, overkill), as Simon kept kill streak and killer [darts]. Write the line into LIBRARY-RULES 4. |
| D3 | **"Drunken" names**: drunken boxing, drunken noodles, drunken chicken flagged offensive. Alcohol is firstLevel 31, not offensive. | 1 B3, 3 B1 | No flag on the two dishes (named, not made, with alcohol); **firstLevel 31 on drunken boxing**. |
| D4 | **Lingerie**: thong, teddy, bustier, stocking suspenders, garter, hold-ups flagged adult ("sexual content"); corset and stockings play, panties is offensive. | 5 B1 | Garments are clothing: **no flag, thong offensive** like panties; garter back in weddings. |
| D5 | **Named swords**: katana, scimitar, yataghan adult while sword plays (t1 in knights). | 2 B2, 5 B6 | **Swords play** (story and costume words, fam 1): unflag katana, scimitar, yataghan; relink sword in things with handles. Daggers and guns stay adult. |
| D6 | **Groups in synonym and slang themes** (words for toilet, nonsense, polite swears): the rules say such themes take none, but 10 themes on main already have some. | 2 B11 | Keep them; reword the rule to "groups only for near-duplicate forms". |

### Clear fixes (one batch can apply them all)

- **Reversals of Simon's decisions** (unflag):
  - kill [volleyball], killer [darts], kill streak (death review kind 21, v593);
  - dead heat, death spiral, group of death (v530 allow list);
  - devil among the tailors (v432 allow list);
  - devilfish (like devil ray);
  - Bluebeard (kind 16);
  - cyanide and curare (kind 18).
- **Spelling variants grouped where they should be one root with an alias:**
  - jeez/geez, buckaroo/buckeroo, veld/veldt, paparazzi/paparazzo;
  - spear fishing into spearfishing;
  - tile grout into grout.
- **Missing groups:**
  - porridge = oatmeal;
  - cheese = extra cheese;
  - grandfather clock = longcase clock;
  - masquerade mask = Venetian mask;
  - laundry room = utility room;
  - grandma = grandmother and grandpa = grandfather in grand___.
- **Missing firstLevel 31** (Julia's notes say the batch tools cannot set it; they can, and her later batches do): bottle-o, Molson muscle, barfly, taproom, barroom.
- **Wrong fields:**
  - rum and Coke should be typed proper;
  - Sawzall needs tm;
  - seven new job surnames should be typed proper, with gloss "surname";
  - Andrew [name] should be in biblical names instead of the saint (also Peter, Paul and Mary);
  - kin is missing for Jennifer/Jenny, Edward/Ed and Christopher/Chris.
- **Senses:**
  - odds: a new [chance] entry for statistics words (the betting entry is adult);
  - stilettos [shoes] in words from Italian instead of the dagger;
  - para shooting adult like the other gun sports;
  - War Admiral treated like Man o' War (D2).
- **Small:** unmentionables out of underwear.

### Smaller questions (each with a recommendation in its section)

- 2 B3 Black Death: hold the flag for I42.
- 2 B5 hanky-panky: offensive, not adult.
- 2 B6 taxidermy: unflag.
- 2 B7 full house: split off a harmless [full venue] sense.
- 2 B8 violent: unflag.
- 2 B9 Spartan: relink.
- 2 B10 genie: relink.
- 1 B4 tarot suits: firstLevel 31 instead of offensive.
- 1 B5 game genres: accept shooter, FPS, ammo, frag; ask about fighting and beat em up.
- 3 B3 spelling groups: accept; coulibiac/kulebyaka merged in v655 (kulebyaka a spelling alias of coulibiac).
- 3 B4 wines named for places: parent wines, not red wines.
- 4 B1 mailbox: a new US [house] sense in outside the house.
- 4 B2 raffle and bingo: keep playing; lottery ticket adult.
- 5 B2 crochet hook: relink in fabrics and sewing.
- 5 B3 holiday places: relink Times Square, Ireland, Munich, Plymouth Rock.
- 5 B4 countdown: one entry, reglossed.
- Twin themes Julia asks about: sewing tools and sewing kit, household gadgets and things you plug in (Simon's call).

### Notes

- No reason in v595-v649 says "taken out of the game on request". The question to Julia about that phrase in v556-v592 is still open.
- For Julia: firstLevel can be set in a batch (`setE(e, 'firstLevel', [31, 31, 31], why)`, as in batch593).

## Verdicts by batch

| Range | Merge as is | Need a fix or a question |
|---|---|---|
| v595-v608 | v596, v601, v607 | the rest (mostly D1, D2) |
| v609-v621 | v609, v610, v611, v612, v617, v621 | v613-v616, v618-v620 |
| v622-v635 | 11 of 14 | v629, v630, v631 |
| v636-v642 | v637, v638, v641, v642 | v636, v639, v640 |
| v643-v649 | none | all small (one fix or question each) |

## How to go on

1. Simon answers D1-D6 and the smaller questions (or "take the recommendations").
2. Merge the branch to main (fast-forward), then one batch v650 applies the clear fixes and the answers, and the rules get D1, D2 and D6.
3. One notice for the game covers v595-v650.

## The reviewers' notes

### 1. Review of Julia's v595-v608 (Sports & Games: ball sports, racket and target sports, water sports, winter sports, combat sports, athletics and gymnastics, sports gear and places, sporting events, horse and animal sports, table games, video games, hobbies and crafts, toys and play, regional sports)

Every claim below was checked against the JUL library (v649 head) and MAIN (v594), `js/offensive-allow.js`, `tools/gen/review-death-words.md` (applied v593) and `review-julia-v556-v592.md`.

The batches are tidy. Ids are right, the groups are real, there are no wrong senses, and the new words and links are good. There is one main problem. Julia read Simon's 2026-12-04 answer ("those harmless words should be flagged offensive": dope, murder [crows], Kinky Boots, war dance) as covering every harmless sense that contains kill, gun, bullet, death, dead, war, choke, slash, stab, sniper, drunk or devil. That reverses three of Simon's explicit decisions:
- **v530** (2026-11-28): dead heat, death spiral and group of death are on `js/offensive-allow.js` as harmless phrases. LIBRARY-RULES section 5 says: "not dead end, sudden death, death cap".
- **v432**: devil among the tailors is on the allow list as "names a pub game".
- **v593**, review-death-words kind 21, "Kill or murder in games and sports": keep kill [volleyball], killer [darts], kill streak, murder mystery and wink murder ("Take recommendations", 2026-12-04).

`js/offensive-allow.js` is unchanged on JUL, so those entries are now both allow-listed and flagged.

#### Verdicts
| Batch | Branch | Verdict |
|---|---|---|
| v595 | ball sports | fix A1; question B2 (Bullets, shotgun) |
| v596 | racket and target sports | merge as is |
| v597 | water sports | fix A7 (small) |
| v598 | winter sports | fix A2; question B2 (sniper, slashing) |
| v599 | combat sports | questions B2, B3 |
| v600 | athletics and gymnastics | fix A6 |
| v601 | sports gear and places | merge as is |
| v602 | sporting events | fix A2; question B2 (giant killing) |
| v603 | horse and animal sports | fix A2, A4, A5; question B1 (Cigar) |
| v604 | table games | question B4 (tarot suits), B2 (war [card game]) |
| v605 | video games | fix A1; question B5 |
| v606 | hobbies and crafts | question B2 (killer sudoku); the rest is good |
| v607 | toys and play | merge as is |
| v608 | regional sports | fix A1, A3; questions B1 (hookah), B2 (stab pass) |

#### A. Clear fixes

A1. **v595, v605, v608: three entries that Simon kept on 2026-12-04 now leave the game.** review-death-words kind 21 says "keep" for kill [volleyball] 42947, killer [darts game] 46553 and kill streak 45663, and v593 applied that. Julia flags kill 42947 offensive (v595), kill streak 45663 adult (v605) and killer 46553 offensive (v608). Fix: unflag all three, which puts them back in volleyball_terms, gaming_words and british_pub_games. murder mystery 46104 and wink murder 46110 (same kind) were rightly left alone in v607.

A2. **v598, v602, v603: three death phrases that Simon allow-listed as harmless in v530 are flagged offensive.** They are death spiral 43580 (skating_words, figure_skating_moves), group of death 61739 (tournament_words) and dead heat 44865 (horse_racing_terms). All three are in `js/offensive-allow.js` from v530 (commit 8949cae: "34 harmless phrases ... approved keys"). LIBRARY-RULES section 5 flags dead and death only "where the death meaning stays", "not dead end, sudden death". Julia herself kept sudden death 44262 and dead ball 42883, which are on the same allow list (v601, v595). Fix: unflag 43580, 61739 and 44865.

A3. **v608, devil among the tailors 46544 flagged offensive.** It has been on the allow list since v432 ("names a pub game", approved by Simon). It also falls under the section 5 rule "Phrases ... not when the phrase names something harmless (devil ray, thorny devil)". Devils 58678 is flagged because the whole name is the word, which is not the case here. Fix: unflag 46544.

A4. **v603, odds 44847.** This is the betting-sense entry (gloss "betting"), but it is also linked in statistics_words at typicality 5, where it means probability. The adult flag takes the probability sense out of the game with it. A link has to sit on the entry whose sense fits. Fix: unlink 44847 from statistics_words and add a new entry, odds [chance] (noun, fam 2, all of LIBRARY-RULES section 3), linked in statistics_words at typicality 5 and unflagged. Another option is to drop the link if Simon finds it too weak.

A5. **v603, War Admiral 44985 left in while Man o' War 22337 is flagged.** Both are in famous_racehorses, both contain "war", and they are in the same batch. "Considered and left out" keeps War Admiral without giving a reason. Fix: give War Admiral the same treatment as Man o' War, whichever way B2 goes. It is fam 5, so taking it out as too obscure also works.

A6. **v600, para shooting 44119 kept in paralympic_sports.** v596 flags shooting 44061, skeet, trap shooting and clay pigeon shooting adult as gun sports, like pistol shooting 5284. Para shooting is the same gun sport. Fix: flag 44119 adult.

A7. **v597, spear fishing 43366 is a second root for spearfishing 5320.** The reason itself says "the same sport as spearfishing". LIBRARY-RULES section 5 says "Two roots for one sense are merged". Fix: merge 43366 into 5320 as a spelling alias (it gets the adult flag). scuba_words then takes a link to 5320 (typicality 5), or loses the link.

#### B. Questions for Simon

B1. **Tobacco: hookah 46259, shisha 15444 and water pipe 46262 flagged adult (v608), and Cigar [racehorse] 45010 flagged offensive (v603).**
- The reason given is "smoking words is an adult theme and smoking [habit] is flagged". LIBRARY-RULES section 4 says "do not copy a theme's flag onto a word that does not have it itself".
- Tobacco is not in the adult list (drugs, sex, violence, war, weapons, gambling, stag nights, death).
- No commit, review or rule mentions tobacco.
- The core words are unflagged and play: cigar 15438, cigarette 15437 and tobacco 15442 (brown things, perfume notes, words from Spanish).
- The flags take hookah and shisha out of bazaar, turkish_souvenirs and words_from_arabic.
- Cigar the racehorse is flagged for containing a word that is not flagged itself.

Options: (a) unflag all four, because tobacco words play; (b) make tobacco adult as a rule and pass over the whole library (cigar, cigarette, tobacco, pipe [smoking], vape ...). Julia's v613, v614 and v616 also flag tobacco words, so one answer covers them all.
Recommend (a).

B2. **How far the "harmless word offensive" rule reaches (v595, v598, v599, v602, v603, v604, v606, v608).** Apart from the items in A, Julia flags these harmless senses offensive. None of the words is on `js/offensive-words.js` (offensive-unlisted rose 112 -> 118):
- Bullets 61497 (NBA)
- shotgun [formation] 42787
- sniper [hockey] 43616
- slashing [hockey] 43627
- chokeslam 43779
- chokehold 43883
- giant killing 61740
- killer sudoku 58922
- stab pass 46379
- Man o' War 22337
- war [card game] 45411 (fam 1, first answer in card_games)

Their peers stay unflagged:
- shotgun [front seat] 48284
- glue gun 4809
- bullet train 2866
- bullet [chess] 45458 (kept by Julia in v604)
- killer whale 1305 and killer bee 9063 (kind 17: keep)
- weed killer 40578
- tug of war 44072 (kept in v607)
- flame war 42433
- bidding war 69447
- knockout and uppercut in boxing_terms

Options: (a) apply Simon's examples only where the word is the war or drug word itself (war dance, so Man o' War and war [card game] stay offensive, and then War Admiral, tug of war, flame war and bidding war need the same answer), and unflag the kill, gun, bullet, choke, slash, stab and sniper jargon, in line with kind 21; (b) flag them all and pass over their peers library-wide.
Recommend (a) for the sports jargon. For "war" names, Simon decides, since war dance is his precedent.

B3. **v599, drunken boxing 58700 flagged offensive.** Alcohol is firstLevel 31, not adult and not offensive (I31, v418), and "drunk" is not on the list. Options: firstLevel 31, or no flag. Julia's v630 drunken noodles and drunken chicken are the same case.
Recommend: firstLevel [31,31,31] in place of offensive.

B4. **v604, theme tarot_suits flagged offensive.**
- Part of the reason is wrong: sword [weapon] 20683 plays (knights, medieval weapons) and is not adult, so swords [tarot] 45601 would never need flagging.
- The other part, "tarot is occult like witchcraft", has some support: review-bwj-themes C advised against occult themes, and witchcraft is offensive with level 31. But tarot is not on the section 5 occult list (witch, wizard, sorcery, cult), and the entry tarot 22433 is unflagged.

Options: (a) no flag; (b) firstLevel 31 (religion-like), as witchcraft has; (c) offensive, as Julia did.
Recommend (b).

B5. **v605, the game-genre flags.** shooter 45606, FPS 45636, fighting 45610 (fam 1), beat em up 45623, hack and slash 45633 and frag 45662 are now adult. Meanwhile Street Fighter 5796, Halo 5794, Fortnite 5784 and battle royale 45617 keep playing. The flags match war movie and slasher (accepted in v590), and ammo 45786 matches ammunition 34569 (adult).
Recommend: accept shooter, FPS, ammo and frag. Ask whether "fighting" and "beat em up" (hand-to-hand, like boxing, which plays) should stay in.

#### Fine as they are
- v595: Redskins 61502 offensive is right (slur inside a name, like Squaw Valley; it keeps firstLevel 31).
- v596: the gun-sport and thrown-weapon flags match pistol shooting 5284. Archery, fencing, biathlon and modern pentathlon stay unflagged, which is defensible for sport names without a weapon word. Grouping double top 43179 with tops 29130 is right.
- v601: bullring and its aliases adult (bullfighting is adult). shooting range adult. drug tester and doping control officer offensive (drug words in the drug sense). Grouping linesman with assistant referee is right.
- v603: the ten betting words adult follow the gambling rule (like totalisator, v581). bookmaker leaving shopkeepers is a consequence of that.
- v604: dice poker adult (like poker 5659).
- v600, v602, v606, v607, v608 groups: shot = shot put, Olympics = Summer Olympics, 15 puzzle = slide puzzle, tag = freeze tag, kancha = goli = marbles, chinnidandu = gilli danda. Each is a same-answer group or a word and its more specific form (LIBRARY-RULES section 5, overlap).
- v606: reading 16529 and baking 68984 [pastime], fishing 5631 and hiking 5604 are good first answers on the right senses.
- v607: the new entries hot potato [game] 70327, duck duck goose 70328 and freeze tag 70329 are on the right senses and well rated.
- v608: three-card brag and its alias brag adult (gambling card game).
- No reason in v595-v608 says "taken out of the game on request".

### 2. Review of Julia's v609-v621 (Language & Wordplay: languages, alphabets and writing, grammar, foreign words, slang and sayings, words before, words after, hidden words, sound-alikes, letter play, word origins, names, opposites)

Checked against the library at v621 (`git show 6b4f57f:data/wordlist-en.project.json`) and MAIN v594, LIBRARY-RULES 4-5, `review-death-words.md` (v593) and `review-julia-v556-v592.md`. No reason in these batches says "taken out of the game on request". No baseline or allow-list file is touched in v609-v621.

Overall: careful work. Most changes are right: the swaps to the harmless sense (cannonball [dive], Battleship [game], sling [arm], boo [jeer], blackberry [fruit], business [company], cable [wire], comma [punctuation], string [cord], pen [writing]), the ~200 new links in the wordplay themes (I checked every hidden word, starts-with/ends-with, homophone and rhyme: all pass), the corrected word origins, and the first answers. The problems are mostly about flags: some reverse Simon's death-review decisions, tobacco gets a new rule nobody approved, and some new entries are typed or linked wrongly.

#### Verdicts
| Batch | Branch | Verdict |
|---|---|---|
| v609 | languages | merge as is |
| v610 | alphabets and writing | merge as is |
| v611 | grammar | merge as is |
| v612 | foreign words | merge as is |
| v613 | slang and sayings | fix A1, A5; questions B1, B5, B11 |
| v614 | words before | fix A2, A5, A10; questions B1, B4, B7 |
| v615 | words after | fix A3, A11; questions B3, B4 |
| v616 | hidden words | fix A4; questions B1, B6 |
| v617 | sound-alikes | merge as is |
| v618 | letter play | question B8 |
| v619 | word origins | fix A1, A4, A9; questions B1, B2, B9, B10 |
| v620 | names | fix A6, A7, A8 |
| v621 | opposites | merge as is |

#### A. Clear fixes

A1. v613 and v619: spelling variants were grouped when they should be aliases. LIBRARY-RULES 5 (Aliases; Same word): one word written two ways is one entry with a `spelling` alias, and a grammatical form is a `form` alias. A group is for two different words with the same answer.
- jeez 27721 / geez 27722 (v613, grouped in polite_swears and american_exclamations). Fix: make geez a `spelling` alias of jeez (fam 2, no region) and drop both groups. firstLevel stays on the root only (jeez already has 31).
- buckaroo 27578 / buckeroo 27611 (v613, cowboy_slang). Fix: make buckeroo (fam 4) a `spelling` alias of buckaroo and drop the group.
- veld 29473 / veldt 29377 (v619, words_from_afrikaans). Fix: make veldt (fam 5) a `spelling` alias of veld and drop the group. veldt's link in words_from_dutch (typ 5) goes; veld is Afrikaans anyway.
- paparazzi 4637 / paparazzo 29333 (v619, words_from_italian): the singular and the plural of one word, and paparazzo is fam 5. Fix: make paparazzo a `form` alias of paparazzi and drop the group.

A2. v614, devilfish 66442 was flagged offensive ("contains devil"). LIBRARY-RULES 5 (Offensive words) names devil ray as a harmless phrase that is not flagged ("Phrases ... not when the phrase names something harmless (witch hazel, devil ray, thorny devil)"). devil ray 8802 and thorny devil 1198 are on `js/offensive-allow.js`. devilfish is a closed compound, and letters inside a word never count. Fix: set offensive back to false. It is a fair member of ___fish (shown "devil").

A3. v615, Bluebeard 13348 was flagged adult. This reverses Simon's decision: death review kind 16 (Fairy-tale deaths: Bluebeard, poisoned apple, glass coffin) was "keep", applied in v593 ("the rest kept"). Fix: set adult back to false. Bluebeard returns to fairy tales, fairy_tale_characters, fairy_tale_villains and blue___.

A4. v616 cyanide 28651 and v619 curare 29511 were flagged adult as "death words". This reverses death review kind 18 (Deadly plants and poison: hemlock, deadly nightshade, wolfsbane, poison 67102), which was "keep" (v593). hemlock 29944, poison 67102 and arsenic 40343 stay unflagged. Fix: set adult back to false on both. cyanide returns to hidden_colors and starts_with_a_color, curare to words_from_south_american_languages.

A5. v613, v614 (also v615, v616): alcohol words were left without firstLevel 31, and the notes say "the batch tools cannot set firstLevel". That is not so: batch593 (`setE(e,'firstLevel',...)`) and batch555 (`setT(...,'firstLevel',...)`) set it, and Julia's own v631-v647 do it too. LIBRARY-RULES 4 gives alcohol firstLevel 31. Later batches fixed stubby, tinnie, two-four, highball, firewater, ice wine, moonshine and shandy. Still null on her branch head: bottle-o 27488 and Molson muscle 27570 (v613), barfly 66307, taproom 66224 and barroom 66227 (v614). Fix: set firstLevel [31,31,31] on these five.

A6. v620: seven new surnames were typed `person`, and most have no gloss: Clark 70370, Walker 70371 [surname], Parker 70372, Webster 70373, Baxter 70374, Chapman 70375, Spencer 70376. LIBRARY-RULES 5 (Entries, given names): "Surnames are `proper`". All 44 older members of surnames_that_are_jobs are `proper` with gloss `surname` (Smith 56287). Fix: set type `proper` and gloss `surname` on all seven.

A7. v620, biblical_names (a theme in the names folder): Julia linked Andrew [saint] 34337 there. LIBRARY-RULES 5 says a link in a given-name theme sits on a given-name entry (gloss `name`, type person), and the same batch created Andrew [name] 70349. Fix: link Andrew 70349 in biblical_names (typ 3) and unlink 34337. The batch's new name entries also allow the same move for three older saint links: Peter [saint] 34339 -> Peter 70347, Paul [saint] 34340 -> Paul 70348, Mary [saint] 34342 -> Mary 70339 (typ as now). Goliath 55019 [biblical giant] (newly linked, typ 2, type `proper`) is a figure, not a given name: unlink it, or keep it only if Simon reads the theme as "names of Bible figures".

A8. v620: kin was set for Peter 70347 and Pete 29846, but not for the other new name/short-form pairs. LIBRARY-RULES 5 (Same word: pet and short forms are one family; kin joins one-family roots in different themes). Fix: set kin on Jennifer 70341 <-> Jenny 70360 [name], Edward 70346 <-> Ed 70362, and Christopher 70350 [name] <-> Chris 70351.

A9. v619, stiletto 34657 [knife] was flagged adult and stays linked in words_from_italian. A harmless sense exists: stilettos 24628 (shoes, unflagged, already kin of 34657). Fix, as v614 did for cannonball and battleship: link stilettos 24628 in words_from_italian (typ 3) and unlink the dagger there. The dagger keeps its adult flag in historic_weapons and pirate_weapons.

A10. v614: the new entry laundry room 70331 sits in ___room beside utility room 24081. The two are the same room (US / UK word). LIBRARY-RULES 5 (Overlap): no two words for one thing unless grouped. Fix: group 70331 = 24081 in blank_room.

A11. v615, grand___: Julia linked grandmother 32389 next to grandma 56643, and grandfather 32393 next to grandpa 32394, as separate answers. Each pair is one person, one family (pet form) and already a group in words_for_grandparents. Fix: group grandmother = grandma and grandfather = grandpa in grand_blank.

#### B. Questions for Simon

B1. Tobacco words flagged adult: durry 27519 (v613); cigar box 66396, snuffbox 61493, rolling paper 15451 (v614); ashtray 15440 (v616); cigar 15438, tobacco 15442, nicotine 15448 (v619).
- What exists now: no rule and no commit covers tobacco. LIBRARY-RULES 4 lists drugs, sex, violence, war, weapons, gambling, stag nights and death as adult, and says "alcohol is not adult". At v594 the library is mixed: the theme smoking_words is adult (with firstLevel 31), smoking [habit] 16479 and vape 7350 are adult, but cigarette 15437, cigar, tobacco, nicotine, snuff and tobacconist are unflagged. Julia's reasons lean on the adult theme.
- Options: (a) tobacco is treated like alcohol: firstLevel 31, not adult (undo these 8 flags, set 31; also smoking [habit], vape and the smoking_words theme); (b) tobacco is adult: keep the 8 flags and add cigarette 15437, snuff 15449, tobacconist 33274 and the rest.
- Recommendation: (a). It matches the alcohol decision (I31, v418) and the smoking_words theme's firstLevel 31. Either way, write the answer into LIBRARY-RULES 4.

B2. Swords (v619): katana 20560, scimitar 20807 and yataghan 29445 were flagged adult as weapons, and Julia's own reasons say "sword [weapon] itself stays in the game". sword 20683 is unflagged at typicality 1 in knights, medieval_weapons, pirate_weapons and historic_weapons (an adult theme). Options: (a) every named weapon is adult, sword included (knights loses sword); (b) blades well known from stories and costumes (sword, katana, scimitar) play, and only real killing tools are adult. Recommendation: (a) for consistency with bayonet and mangonel, unless Simon wants sword kept as a costume or story word. Then katana goes with it. katana is fam 1, typ 1 in feudal_japan.

B3. v615, Black Death 15054 was flagged adult. The death review put it (kind 15, "Deadly diseases") with the open illness question I42. This is a pending rule: hold the flag until I42 is decided. It leaves historic_diseases and black___.

B4. v615, harmless idioms containing violent words were flagged offensive: backstab 66717, blue murder 66900 and overkill 66976 (also war room 66216 in v614). This follows the 2026-12-04 examples (murder [crows], war dance). In the death review, Simon kept wink murder 46110, killer [darts] 46553 and murder mystery unflagged (kind 21, "keep"). Question: are everyday idioms (overkill, backstab) objectionable as words? Recommendation: accept war room and blue murder (the word keeps its edge, like war dance and murder [crows]). Leave overkill and backstab unflagged (ordinary vocabulary, like kill streak). overdose 66948 as offensive (a drug word) is fine.

B5. v613, hanky-panky 27822 (and its alias 28933) was flagged adult as "a sex word". The word also means trickery, and players would snigger at it rather than read it as sexual content. The 2026-12-04 rule makes a harmless sense of an adult word `offensive`, not adult. Recommendation: offensive instead of adult. It stays out of the game either way. harem 20635 and odalisque 29441 as adult are fine.

B6. v616, taxidermy 28710 was flagged adult because "hunting words is an adult theme". It is a craft and a museum word, not killing. The death review kept nature words such as carrion and kill [safari] (kind 19). Recommendation: unflag it. It goes back to hidden_vehicles, museum and starts_with_public_transport.

B7. v614, full house 45259 was flagged adult as the poker hand, which also takes it out of ___house (typ 3). The phrase also has a harmless sense (a full theatre, bingo). jackpot 5704 was flagged adult as a betting word (typ 1 in ___pot). Options: split full house like Normandy (a new entry full house [full venue] for blank_house, the poker hand stays adult), or accept the loss. Recommendation: split full house. Keep jackpot adult: its main sense is the lottery and the slot machine.

B8. v618, violent 67083 was flagged adult ("the word means violence itself"). It is an ordinary adjective (a violent storm), linked only in starts with an instrument (viol). The adult flag is for senses that are violence, not words that describe it. Recommendation: unflag it. Second choice: offensive.

B9. v619, Spartan [warrior] 21385 was taken out of words_named_after_places because "soldiers of history is an adult theme". It is not flagged and still plays in ancient_greece and ends_with_tan, so the reason does not hold. knight and musketeer 21386 are unflagged. Recommendation: link it again (typ as before). The alternative is to flag it adult everywhere.

B10. v619, genie 12542 was taken out of words_from_arabic: it came through French génie, which translators used for the Arabic jinni. Etymologically defensible, but most players would give it, and the dictionaries tie the sense to Arabic jinn. djinn 22266 was linked in its place. Recommendation: put genie back at typ 3. Accepting the removal is also fair.

B11. v613 adds groups in synonym and slang themes: WC 27911 = water closet 27912, lav 27922 = lavatory 47325 (whose gloss is "plane", the only lavatory entry), and porta-potty 27929 = Portaloo 27928 in words_for_toilet; bunk 27308 = bunkum 27766 in words_meaning_nonsense; good gracious 27749 = goodness gracious 27748 in polite_swears. LIBRARY-RULES 5 says themes of synonyms and slang "take none". But MAIN already has groups in 10 such themes (words_for_friend, words_for_grandparents, cockney_rhyming_slang, british_slang, words_meaning_nonsense ...). Recommendation: keep the groups, since they stop near-duplicates from appearing in one level, and reword the rule to "groups only for near-duplicate forms". Or drop them if the rule stands.

#### Fine as they are
- v609: the four Celtic branch names out, zip code out of codes and signals, Esperanto and Klingon fam 2.
- v611: slew 26637 adult (the past tense of slay, kill: violence; its other sense is not this entry).
- v612: post mortem and memento mori adult (death, v593 rule); uno, dos and tres fam 1 (counting words most adults know).
- v613: cark it adult (death); gunslinger adult (gun violence, like hitman and sniper [soldier]); the foods, gear and farm animals out of the slang themes; nonsense and toilet out of their own themes (the theme-name rule).
- v614: hitman, wartime, battle line, Maginot Line, warship, passing bell, slaughterhouse, bookies, gun shop and chop shop adult; dime bag offensive (drug words are offensive, like heroin 15478); the new entries phone book, timeline and grindstone (no earlier entry exists).
- v615: the weapons, torture, blackmail and life sentence adult; Sunbeam [car brand] and rain day out; headmaster = headmistress, head waiter = head waitress and ice dance = ice dancer (family pairs grouped, as the rules ask).
- v617: the rhymes that repeat the theme word (bare, wring, pancake, cheesecake, tomcat, bobcat, copycat) out; smite and combat adult; seesaw = teeter totter.
- v618: crypt and knell adult (death, v593 rule); stab and guerrilla adult; dumb offensive (a mild insult, like idiot); pigtails, pigheaded, dogged and dogsbody out (the theme note asks for words that have nothing to do with the animal).
- v619: the mythology etymology fixes (phobia, hypnosis, mnemonic, hygiene, plutocrat, lethargy), Uber [company], Saint Nick, Pekingese and iris out; dike offensive (`dyke` is on the list, and a spelling takes its root's flag); morphine offensive (like fentanyl); quisling offensive (like Gestapo); the crime, weapon and war flags; cougar = puma, cassava = manioc, cacao = cocoa, wiener = frankfurter, Sellotape = Scotch tape; Bollywood new.
- v620: Holly, Liberty, Unity and Harmony out; the new given names (no earlier name entry existed); Rowan fam 2.
- v621: east, west, on, tall, short, high and low in opposites; kin short <-> shorts.

### 3. Review of Julia's v622-v635 (Food & Drink: fruits, vegetables, meat and seafood, breads and baking, desserts and sweets, pasta rice and grains, herbs spices and sauces, dishes, cuisines, drinks, cooking, eating out, food properties, eggs)

Overall these are good batches. Most of the work is linking first answers that were missing (melon in fruits, Coca-Cola in drinks, pasta in Italian food, restaurant in places to eat), taking out real misfits, and holding alcoholic drinks to level 31. The alcohol holds follow LIBRARY-RULES 4 ("31 in every mode for a sense that touches ... alcohol"). They set firstLevel only; none sets adult. No removal reverses a decision of Simon's that I could find: I searched the git log and the batch notices on main for every theme with a removal. No reason says "taken out of the game on request", and no tobacco words are touched. I checked every item below in Julia's library (jul2) and, where it mattered, in main's copy.

#### Verdicts
| Batch | Branch | Verdict |
|---|---|---|
| v622 | fruits | merge as is |
| v623 | vegetables | merge as is |
| v624 | meat and seafood | merge as is (clams casino: see B2) |
| v625 | breads and baking | merge as is |
| v626 | desserts and sweets | merge as is |
| v627 | pasta, rice and grains | merge as is (groups: see B3) |
| v628 | herbs, spices and sauces | merge as is (groups: see B3) |
| v629 | dishes | fix A1, A2 |
| v630 | cuisines | question B1 (drunken), B3 |
| v631 | drinks | fix A3; question B4 |
| v632 | cooking | merge as is |
| v633 | eating out | merge as is |
| v634 | food properties | merge as is |
| v635 | eggs | merge as is |

#### A. Clear fixes

A1. v629, breakfast_foods: porridge [oat dish] 48569 is newly linked (typicality 2) next to oatmeal [food] 18610 (typicality 1), with no group. They are the same dish: "porridge" in the UK is "oatmeal" in the US, and the gloss says "oat dish". The theme now holds two words for one thing (LIBRARY-RULES 5, Overlap: "never holds two words for one thing ... unless grouped"). Fix: add the group [18610, 48569] to breakfast_foods. The pair is also ungrouped in things_you_eat_with_a_spoon. That was already so on main, but the same batch can fix it.

A2. v629, pizza_toppings: cheese [dairy food] 515 is newly linked (typicality 1) next to extra cheese 19244 (typicality 2). Extra cheese is the same answer as cheese, so a level could show "cheese" and "extra cheese" together. The theme's only group is [406, 408] (corn = maize). Fix: add the group [515, 19244]. mozzarella, parmesan, feta and the other named cheeses can stay separate: they are kinds of cheese in a kinds theme, which the overlap rule allows.

A3. v631, rum and Coke 70386 (new): its type is `common`, but the text holds the proper word Coke (Coke 872 is `org`, tm). LIBRARY-RULES 5, Case: "A phrase with a proper word keeps that capital and is typed `proper`". Its group partner Cuba libre 19627 is `proper`. Fix: type common -> proper. Keep tm false: it names a generic mixed drink, not a product.

#### B. Questions for Simon

B1. v630: drunken noodles 53188 (Thai food) and drunken chicken 59781 (Chinese food) are flagged `offensive`. The reason given is "a harmless sense that contains drunken, a word some players object to ... as murder [crows] and war dance". Your 2026-12-04 rule covers harmless senses of *adult* words. Drunkenness is alcohol, and alcohol is not adult (I31, v418): alcohol words get firstLevel 31. "drunken" is not on js/offensive-words.js. Julia's precedent, drunken boxing 58700, has been offensive since generation (library v124), not by your decision. Her own v630 note says foods made with alcohol are held nowhere. Options:
   a) Unflag both. They play anywhere, as tiramisu and coq au vin do.
   b) Unflag both and give them firstLevel 31, as a name that touches alcohol.
   c) Keep offensive, and treat drunken boxing the same way.
   Recommend a). drunken noodles (fam 3, typicality 2) is a fair Thai food answer.

B2. v624: clams casino 17859 (seafood dishes) is flagged `offensive` because it contains casino 29326 (adult: gambling). This follows the 2026-12-04 rule literally. But that rule gives offensive only "when players object to the word" and gives nothing otherwise (bomb disposal dog). Few players object to the word "casino". The word is hard (fam 4, typicality 4), so either way the game loses little. Recommend: accept, unless you want "casino" names to play like bomb disposal dog. Then unflag it. pasta all'assassina 59530 (v627, assassin: adult) is the same kind of call, and offensive looks right there.

B3. v627, v628, v629, v630, v631, v633: Julia puts same-thing pairs in synonym groups. Some are strict synonyms, spellings or translations, which LIBRARY-RULES 5 says should be one root with an alias ("Two roots for one sense are merged"). These are:
   - coulibiac 19197 = kulebyaka 19199 (v629): two spellings of one Russian word.
   - ghost pepper 18758 = bhut jolokia 18759 (v628).
   - white pizza 64777 = pizza bianca 62981 (v629).
   - knödel 53331 = canederli 59583 (v627).
   - wheat beer 19702 = weissbier 62999 (v631).
   - mate [drink] 19416 = yerba mate 907 (v630).
   - stuffed vine leaves 53398 = warak enab 53405 (inside the v630 dolma group).

   A group is safe for the game: only one of the pair plays per level. Recommend: accept the groups now. Later, merge coulibiac/kulebyaka as a spelling alias, because it is a spelling and not a near-synonym. Leave the rest grouped.
   The other groups in these batches are fair near-synonyms or "word and its more specific form": musubi = onigiri, pierogi = vareniki, potato pancake = latke, sarma = sarmale = golabki, dolma = yalancı dolma, bofrot = puff-puff, the groundnut-stew group, kokoda = oka, mocha = mochaccino, drip = filter coffee, plongeur = dishwasher [person], saucier = sauté cook, lunch = luncheon, cafe = coffee shop, energy drink = Red Bull, Cuba libre = rum and Coke, praline = pralines and cream.

B4. v631, wines_named_for_places: Julia links champagne 876, port 905, sherry 904, prosecco 901, Chablis 19671, Madeira 19674, marsala 19675 and Sancerre 67417. They do belong by the theme's name. But the theme's parent is red_wines, and none of these is a red wine. The parent was already red_wines on main, so this is not Julia's change, but her links make the misplacement plain. Recommend: move the theme's parent from red_wines to wines. This is placement only; no export flags change. (The theme already has firstLevel 31. The wine-regions question, I42, is separate.)

#### Fine as they are
- v622: almond 17235 out of stone fruits. Botanically it is a drupe, but people eat it as a nut, and it stays in nuts. millet, sorghum and teff out of edible seeds (they are in grains); quinoa, buckwheat and amaranth stay. apple seed 17408 and pea seed 17407 are left in no theme.
- v623: mushroom 17645 in vegetables is the culinary sense. v457 took mushroom out of its own-name themes only, not out of vegetables.
- v624: carcass 17905 adult matches the death rule and slaughterhouse 66316 (adult). hanging [meat] 17918 offensive matches murder [crows].
- v625: Gypsy tart 59452 offensive. The rule lists gypsy cab among slurs inside a name.
- v626: orange 76 at typicality 1 in jam flavors is right: the theme note includes marmalade. chocolate chip beside mint chocolate chip in ice cream flavors is a generic word beside its kind in a kinds theme, which is allowed.
- v628: peter pepper 18784 offensive (sexual slang). red chili and green chili out: they are colours, not varieties.
- v630: puto 53629 is offensive because it is a Spanish swear word, and the rule covers every language. mate de coca 53727 is offensive like heroin 15478 and cocaine 15476 (both offensive, not adult). palm wine 53473, tej 53491 and fernet con coca 53710 are held at firstLevel 31. kedgeree out of Indian dishes, wagashi out of Japanese sweets, chifa and rodízio out: all fine.
- v631: the 29 alcohol holds (firstLevel 31) follow LIBRARY-RULES 4. The reasons cite "Simon, 2026-12-04" for "alcohol is never adult"; the rule is older (I31, v418). That is wording only. The new gin and tonic 70385 and rum and Coke 70386 have no firstLevel, but they sit only in cocktails, which has theme firstLevel 31, like most cocktails already there. Item 7 rightly leaves the alcohol words that are still adult (sommelier, wine list, corkage, bar tab, drinking song, booze) for your I42 decision. cola = Pepsi = Coca-Cola is grouped in soft_drinks; it extends a group that was already on main, [865, 873, 19534, 19536].
- v632: knife [cutlery] 20135 in kitchen utensils beside paring knife and bread knife (generic beside kinds). air fryer, rice cooker and slow cooker out of cookware (they stay in kitchen appliances). hamper, wicker and gingham out of picnic basket.
- v633: nightcap, greasy spoon, Sunday roast and midday meal out; aperitif and digestif held at firstLevel 31.
- v634, v635: black garlic out of fermented foods, pretzel rod out, caviar in eggs (typicality 3): fine.

### 4. Review of Julia's v636-v642 (Home & Everyday: rooms, where things are kept, furniture, appliances, tools, cleaning, house and building)

Checked against Julia's library (JUL, v649 head) and MAIN (v594): every changes file read in full, the touched themes and entries looked up with parseProject, groups compared with the same pairs in sibling themes, and Simon's decisions searched in git history and `tools/gen/review-*.md`. `npm run check` on JUL passes (all warning kinds at baseline).

Overall these are good, careful batches. They mostly link plain first answers that were missing (sink in bathroom, table in tables and desks, money in a wallet, knife and scissors in things with a blade, computer in home electronics) and take out clear misfits. Every new synonym group matches a group the same pair already has in a sibling theme: comforter = quilt (bedding, bedroom, cozy things, sleep), French doors = patio doors (windows and doors), spirit level = level (tools). I found two small fixes and two questions.

#### Verdicts
| Batch | Branch | Verdict |
|---|---|---|
| v636 | rooms (new themes basement, hallway) | question B1 (mailbox), otherwise merge |
| v637 | where things are kept | merge as is (see B2 on raffle; this does not block) |
| v638 | furniture | merge as is |
| v639 | appliances | fix A1 (tile grout) |
| v640 | tools | fix A2 (Sawzall tm) |
| v641 | cleaning | merge as is |
| v642 | house and building | merge as is |

#### A. Clear fixes
A1. v639, tile grout 23632: taken out of bathroom_fixtures and now in no theme, but it is the same thing as grout 23819, which stays in diy_words and bathroom. That leaves two roots for one sense in the library. LIBRARY-RULES section 5 ("Same word or related words") says two roots for one sense are merged, the weaker one becoming an alias. Fix: make tile grout 23632 a synonym alias of grout 23819 (aliasOf 23819), or delete it. The unlink from bathroom_fixtures is right.

A2. v640, Sawzall 62782: v640 groups it with reciprocating saw 23692 in saws, which is right (a brand beside its generic word is one answer, LIBRARY-RULES section 5, Overlap). But the entry has `tm` false, and Sawzall is a Milwaukee trade name (case rule 7: `tm` marks product and brand names). The flag was missing before Julia's batch, but this batch touches the entry, so it can fix it: set tm true on 62782 (its type stays as it is) and set its status to rev.

#### B. Questions for Simon
B1. v636, mailbox 38221 [postbox] out of outside_the_house (it was typicality 3 in MAIN). Julia's reason is that this entry means the street postbox, "as Simon fixed mailbox earlier". I could not find that decision. The only earlier mention is review-aliases.md item 117, which only keeps mailbox [postbox] and mail slot apart in post_office. The entry's links (red_things, street_furniture, post_office) do mean the street box. But for US players the mailbox at the curb or on the porch is one of the first things outside a house, and outside_the_house now has no word for it. Options: (a) accept the unlink; (b) add a new sense entry "mailbox" [house] (US, fam 1) and link it to outside_the_house at typicality 2, with kin to 38221 if the family check asks for it; (c) relink 38221 as it was. My recommendation is (b): it keeps the sense split clean and keeps the answer.

B2. v637, lottery ticket 23304 flagged adult. This follows the rule (gambling is adult; LIBRARY-RULES sections 4 and 5, "Flag, do not remove"), so it is correct as it stands. It takes the word out of in_a_wallet, things_made_of_paper and things_with_numbers. It also shows an inconsistency elsewhere: raffle 5670 (charity_words, fundraising_events) and bingo 5668 (road_trip_games, things_with_numbers, casino_games) are unflagged and still play. The adult-theme words lottery 5666, lotto 5667 and scratch-off 5674 are unflagged too, but their themes are adult, so that makes no difference. Question: does a charity raffle count as gambling? Options: flag raffle adult, or keep it unflagged as a harmless charity sense. My recommendation: keep lottery ticket adult and leave raffle and bingo as they are (their senses in the playing themes are charity and game, not betting). Record the line in LIBRARY-RULES if you agree.

#### Fine as they are
- v642 hardcore 24062 [rubble] flagged offensive. The bare word has a well-known sexual sense that players would snigger at, so it passes the "harmless meaning" test. The entry is UK, fam 4 and typicality 5, so the game loses nothing. hardcore punk 51653, hardcore fan 35640 and hardcore techno 51686 rightly stay unflagged (phrases that name something harmless).
- v642 back door 70388 [house] (new): fam 1, status rev, shown "back" in doors like its siblings. Its kin is empty, like front door 23240, and the gate's diff rules pass. The sexual slang sense is not what most players would think of first, so it is unflagged, which is correct.
- v641 pipe cleaner 15475 out of cleaning_items: it stays in smoking_words (an adult theme) and art_materials (the craft stem, which plays). Nothing about tobacco is decided here: the smoking theme was already adult.
- v636 new themes basement and hallway: no twin theme exists (rooms had only attic, garage and so on), both have a member note and pop and ident set, and no member's text has the theme's name word. Small inconsistency, not worth a fix: cobweb 9114 is in basement although spider was left out as an association (attic has cobweb too).
- v636 backyard = garden, v637 money = cash and felt tip = marker, v638 footstool = pouf = tuffet and toy box = toy chest, v641 hand brush = dustpan brush, v642 HOA fees = condo fees and security camera = CCTV: each is the same answer, or a word and its more specific form (the overlap rule allows them grouped).
- v640 toolbox, workbench and sawhorse out of tools; v641 mop out of brooms and brushes; v636 laundry basket out of bathroom (typicality 5): none of these is a member of the theme by its name. No earlier decision of Simon's on any of the removed words was found in commit messages or reviews.
- v639 hearth fam 3 to 2, and the first-answer ratings (trousers 1 in closet contents, grandfather clock 2 in antique furniture, flashlight and lantern 2 in lights and lamps) fit the rule.
- The orphans (v639 wet room; v641 housework, trash day; v642 clinker (fam 5), top step, meter reading, late fee, standing charge) are kept in the library and not exported, which is acceptable. Only tile grout needs action (A1).

### 5. Review of Julia's v643-v649 (Home & Everyday: clothes, accessories, fabrics and sewing, holidays and celebrations, time, household objects, household properties)

Checked against JUL's library (state after v649) and MAIN v594. `npm run check` on JUL passes (all warning kinds at baseline). None of these batches has a "taken out of the game on request" reason, a tobacco word, or a pending-rule word (wine region, RoboCop and the like, illness, franchise theme). The alcohol holds (Dry January 16527, osmanthus wine 55692, happy hour 13895 at [31,31,31]) and the religion hold (kiddush cup 55847) follow LIBRARY-RULES 4.

#### Verdicts
| Batch | Branch | Verdict |
|---|---|---|
| v643 | clothes | question B1, fix A1 |
| v644 | accessories | fix A2 (small), otherwise good |
| v645 | fabrics and sewing | question B2, otherwise good |
| v646 | holidays and celebrations | fix A3, questions B3, B4 |
| v647 | time | fix A4, otherwise good |
| v648 | household objects | question B5, otherwise good |
| v649 | household properties | question B6, otherwise good |

#### A. Clear fixes

A1. v643, underwear: underclothes 24400 left the theme as "a synonym of the theme name", but its group partner unmentionables 24431 (t4) stays. Unmentionables is also just a word for underwear, and it is now a group of one in the theme. Fix: unlink unmentionables 24431 from underwear for the same reason. It is in no other theme, so it goes unexported like underclothes.

A2. v644, masks: the new masquerade mask 70391 (t2, shown "masquerade") sits beside Venetian mask 69626 (t2, shown "Venetian"). A Venetian mask is a kind of masquerade mask, so the theme has a word and a more specific form of it (LIBRARY-RULES 5, Overlap). Fix: group masquerade mask 70391 = Venetian mask 69626 in masks.

A3. v646, fireworks: cherry bomb 25252 and smoke bomb 25238 are flagged `offensive` as harmless senses that contain "bomb". The 2026-12-04 rule gives `offensive` only when players object to the word, and otherwise no flag (bomb disposal dog). "bomb" is not an objectionable word: bath bomb 3813 and stink bomb 39710 are unflagged and play. Fix: set offensive false on 25252 and 25238. Simon may still want cherry bomb (a real explosive firecracker) adult, but offensive is the wrong flag for it.

A4. v647, clock types and clocks and calendars: grandfather clock 23524 is newly linked (t1 in clock_types, t2 in clocks_and_calendars, shown "grandfather"). longcase clock 65848 is already in both themes (t1 / t2, shown "longcase"), and it is the same clock. The themes now hold two words for one thing, with no group. Fix: group grandfather clock 23524 = longcase clock 65848 in clock_types and in clocks_and_calendars. The cleaner fix is to make longcase clock a synonym alias of grandfather clock, which is the more familiar word (f2 against f4), but that is a bigger change. git history has no earlier decision on either word; longcase was only expanded from a bare "longcase" in v533.

#### B. Questions for Simon

B1. v643, the lingerie words flagged adult: thong 24410, teddy [lingerie] 24420, bustier 24421, stocking suspenders 24419, garter [stocking band] 5015 and hold-ups 24570. Julia's reason is "sexual content is adult, as negligee". But negligee 16060 is still status `gen`: its adult flag was never reviewed, and no commit or review records a decision on lingerie. The same themes keep corset 22967, stockings 24413, chemise, bralette and girdle unflagged, and panties 24403 is `offensive`, not adult. Garter also drops out of weddings and what_the_couple_wears_and_carries (t3), where the bridal garter is an ordinary wedding custom.
Options: (a) accept the adult flags as they are; (b) treat these garments as clothing: no flag on teddy, bustier, stocking suspenders, hold-ups and garter, and `offensive` on thong, as for panties, since players snigger at it; (c) flag all of them offensive.
Recommendation: (b). A garment is not sexual content, and (b) keeps the underwear theme consistent with panties. If Simon picks (b), negligee 16060 could also be revisited (offensive or no flag).

B2. v645, crochet hook 5093: it leaves fabrics_and_sewing, sewing_tools and knitting_words and is now in no theme. It is a well-known word (f3), and a player would give it in a sewing and yarn-craft context. Options: keep it out; or relink it in fabrics_and_sewing, the topic theme whose children include knitting words. Recommendation: relink it in fabrics_and_sewing (t3). Julia also asks whether to merge the twins sewing tools and sewing kit (15 of 18 words shared) or to allow-list them; that is Simon's call.

B3. v646, the new rule "places, countries and months leave the holiday themes". These links come from generation (v124), and no earlier decision by Simon covers them. Julia applied one rule to all of them. Some of the removed words are what a player would name first for a topic theme: Times Square 2350 (the ball drop) in New Year, Ireland 2138 and Dublin 2251 in St. Patrick's Day, Munich 2272 in Oktoberfest, Plymouth Rock 23030 in Thanksgiving, Mecca 34296 in Ramadan and Eid. Others are obscure or loose: Theresienwiese 55764, Chicago River 55780, Lone Pine 55748, Kislev 55728, Ayodhya 36067, and the months April 15, June 16 and March 25266.
Options: (a) accept the blanket rule; (b) keep the iconic places and drop the rest.
Recommendation: (b): relink Times Square (new_year), Ireland (st_patrick_s_day), Munich (oktoberfest) and Plymouth Rock (thanksgiving) at t3, and accept the other removals. Big Ben 2314 (New Year) could go either way.

B4. v646, countdown [New Year] 70394 is a new entry beside countdown [space] 7153. Both are the same meaning: counting down to zero before an event. LIBRARY-RULES 5 allows one entry per meaning and says to reuse an existing entry. Recommendation: do not add 70394. Instead regloss 7153 (for example [count to zero]) and link it in new_year at t1, unless Simon prefers the split. Julia notes that contract-dup-root is unchanged either way.

B5. v648, casket [small box] 25516 is flagged `offensive` because its coffin sense is adult. But that coffin sense, casket 21741 (an alias of coffin 21740), is adult only, not offensive. The 2026-12-04 rule makes a harmless sense offensive only when players object to the word itself, and nobody objects to "coffin" or "casket" as words. The murder [crows] analogy fails because "murder" is the death word itself. Options: no flag (it plays in containers and things_with_lids at t4), or keep offensive because US players read "casket" as coffin first. Recommendation: no flag.

B6. v649, things with handles: sword 20683 leaves because it is "a weapon, not a household thing". The theme is not household-only: it holds axe, hatchet, cleaver, scythe, pickaxe, bicycle, window and joystick. Sword is unflagged and plays elsewhere, and v511's "flag, do not remove" ruled out dropping a correct member for its topic. In the same batch, canopic jar 20351 leaves things_with_lids as "loosely linked", yet the jars are known for their lids, and sarcophagus, urn and reliquary stay in that theme. Recommendation: relink sword in things_with_handles (t3) and canopic jar in things_with_lids (t4). Both are low stakes.

#### Fine as they are
- v643: socks out of underwear, bustle out of dresses and skirts, tea cosy, argyle and Fair Isle out of knitwear, and hosiery and rainwear out of their own themes are all right. The new groups (hoop skirt = crinoline, jumpsuit = coveralls, sheepskin coat = shearling) are good. On tuxedo 4885 out of coats_and_jackets: its UK alias is "dinner jacket", so a UK player could argue for it, but Julia's "a suit" reading is defensible, and v646 links it in weddings and what the couple wears.
- v644: toque and snood out of historical hats are right, because the linked entries are the modern knit senses. Boots in shoes, sunglasses in glasses types, and the new ski helmet 70389 and diving mask 70390 are all good.
- v645: jute = burlap, belt out of fastenings, and crochet out of knitting words are all fine.
- v646: skull in Halloween follows the death-word review (kind 2). The ANZAC days stay at 31 (kind 9). Angel 4295, Three Wise Men 69164, bat mitzvah 32552 and first communion 32553 already have firstLevel 31. Golden wedding out of wedding anniversaries is right, because that theme's note lists gift materials. Eid = Eid al-Fitr is fine (Eid al-Adha is not in the theme).
- v647: Roman numeral out of clocks and calendars matches v511, where Simon took it out of other themes. Breakfast and vespers out of times of day are right, and today, tomorrow and yesterday t2 are right.
- v648: the first answers in the spoon, cup and bowl themes and the new chef's knife 70395 are good, and the new groups are true same-answer pairs. Side note, not caused by the batch: floss [dental] 3731 and dental floss 14517 are two roots for one sense, and the batch links one of them in morning_routine and the other in cords_and_strings. A later merge (dental floss as an alias of floss) would tidy this.
- v649: panic button, duffel coat, waistband, teacup, coffee cup and pepper pot out are all right. Julia flags household gadgets as a near-twin of things you plug in (8 of 10 words shared); that is Simon's call.

