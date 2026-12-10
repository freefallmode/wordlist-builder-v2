# Review of Julia's v556-v592 (branch julia-category-fixes-2, 2026-12-04)

Simon: "review the branch". 37 batches, one per branch of the theme tree: Animals v556-v565, Places & Geography v566-v575, Science & Tech v576-v583, Arts & Entertainment v584-v592. The branch starts at main's v555 (4a17741) and is 37 commits ahead, 0 behind: it can merge as it is.

**Automated checks on the branch (v592):** all 37 batches rerun to 0 changes; check --diff against v555 with `--export`: OK (no new errors or warnings, every changed entry rev); 102 of 102 tests pass; the gate (`--base 4a17741`) passes steps b-f and h-j; steps a and g time out on a merge this size (T35), and were run on their own instead (the two results above).

**Content** was read by five Opus reviewers (v556-v560, v561-v565, v566-v575, v576-v583, v584-v592), each claim looked up in the library and against Simon's earlier decisions. Their full notes are below (sections 1-5); this summary comes first.

**Already decided:** nuclear words adult (v577): accepted (Simon, 2026-12-04). **Decide later (I42):** wine regions adult (v567), RoboCop and Terminator adult (v583, and Deadpool, v591, goes with them), the franchise themes (v590-v591).

## Simon's answers (2026-12-04)

- **Death:** "death topics/words should be adult" (a new rule; LIBRARY-RULES 4 updated). So Julia's adult flags on cemetery (v574), the memorials, war cemeteries and museums (v569-v570: Arlington, Vietnam Memorial, Cenotaph [Whitehall], Hiroshima Peace Park, Anne Frank House, Imperial War Museum) stay; section 3's A1 and B2 are answered. The rest of the library's death words get the same flag in a separate pass (list for Simon first).
- **Harmless words:** "those harmless words should be flagged offensive, except rock genres are ok": dope [slang], murder [crows], Kinky Boots and war dance get `offensive` in place of `adult`; the drug-named rock genres (psychedelic rock, acid rock, stoner rock, acid house) keep Julia's adult flag.
- **Illness** (HIV, herpes, papillomavirus, v578): to-do list (I42).
- Earlier: nuclear words adult (v577) accepted; wine regions, RoboCop/Terminator (and Deadpool), franchise themes: to-do list (I42).
- **The other questions and the clear fixes:** "Take recommendations" (2026-12-04). Applied in v594 (tools/gen/batch594.mjs, items 1-24 as put to Simon): king of the jungle back in big cats; bird sounds lang; predators gets killer whale, puma, mountain lion (grouped), fox, snake; sum out of math operations; ft an abbreviation alias of foot; alt = option, F1 = function key, PCIe slot = expansion slot, the two feed senses merged and grouped with newsfeed; Optimus [Tesla robot] out of the Optimus Prime group; slit drum, taiko, panpipes and quena groups completed; Peter Pan tm; pig, sheep, goat, rabbit in mammals; horse, goat in farm; bird in animal categories; cloaca, mongrel, hammer and sickle offensive in place of adult; bomb disposal dog plays; Gallipoli split into the battle (adult) and the peninsula (peninsulas, Turkish landmarks, Ottoman Empire); suitcase = luggage at the airport; branches of math pop 2, ident 2; psychedelia and psytrance adult; toucan and beetle out. Accepted as they are: the mollusk classes (v559), Lonesome George (v564), and the other "accept" questions.
- **Closed 2026-12-10 (Simon: "close"):** item 25, the question for Julia about "taken out of the game on request" (summary pattern 2): not asked; nothing left open.

## Summary

Verdict: nothing is broken in the data (checks clean, every batch reruns to 0 changes), and most batches are right. The problems are in the flags and in work left half done.

Patterns across the whole run:
1. **Adult used where the rules say firstLevel 31 or offensive.** The rules give adult to drugs, sex and violence; death, religion, politics and alcohol get firstLevel 31; a word some players object to gets offensive. Julia's batches flag adult:
   - death and remembrance: cemetery (v574, clear fix), memorials, war cemeteries and museums (v569-v570: Arlington, Vietnam Memorial, Cenotaph [Whitehall], Hiroshima Peace Park, Anne Frank House, Imperial War Museum);
   - alcohol: wine list, corkage, bar tab, sommelier (v572), wine cask (v581), drinking song (v585), and the wine regions theme (v567, held);
   - politics: hammer and sickle (v575);
   - illness: HIV, herpes, papillomavirus (v578; v439 held HIV at 31 instead);
   - a word inside a harmless sense or a name: dope [excellent], murder [crows], Kinky Boots, war dance, the drug-named rock genres, bomb disposal dog;
   - body words the library flags offensive: cloaca, and milt's reason ("like anal fin", which is offensive);
   - insults the library flags offensive: mongrel.
2. **"Taken out of the game on request."** Several reasons say so (alcohol words, war horse, bomb disposal dog, mongrel). Neither repo records such a request. Ask Julia whose request it was: if it is Simon's, the rules in LIBRARY-RULES 4 need changing to match, and the rest of the library needs the same pass.
3. **Half-done groups and additions.** The reason fits more words than the batch changed: mammals without pig, sheep, goat, rabbit (v556); farm without horse, goat (v572); predators without killer whale, puma, mountain lion, fox, snake (v563); instrument groups without the other slit drums, taiko and panpipes (v584); keyboard and internet pairs (v582).
4. **Two reversals of approved decisions:** king of the jungle out of big cats (v556, against v435: a clear fix) and the mollusk class words out of mollusks (v559, against v452: accept, but ship v559 with v565). Lonesome George out of extinct animals (v564, against v435): accept.
5. **Notices** say "0 links out" while flagged words leave the export (v558, v560, v578, v581, v585-v591). The removed rows are listed, so nothing is lost; the headlines need correcting before they are sent.

## Verdicts by batch

| Batch | Branch | Verdict |
|---|---|---|
| v556 | mammals | fix A1 (king of the jungle); question B1 |
| v557 | birds | merge as is |
| v558 | fish | fix A2, A3; question B3 |
| v559 | sea life | question B2 (ship with v565) |
| v560 | insects | fix A3; question B3 |
| v561 | domestic animals | question B5 |
| v562 | habitats | merge as is |
| v563 | traits (predators) | fix A2-A4 (section 2) |
| v564 | prehistoric life | question B6 (accept) |
| v565 | animal words (bird sounds) | fix A1 (section 2); questions B1-B4, B7, B8 |
| v566 | cities (fashion capitals) | merge as is |
| v567 | regions (wine regions) | held (I42) |
| v568 | natural features | question B3 (Gallipoli) |
| v569 | landmarks | question B2 |
| v570 | landmarks by place | question B2 (memorials) |
| v571 | place names | merge as is |
| v572 | everyday places | questions B1, B5 |
| v573 | places to visit | merge as is (optional B6) |
| v574 | streets and roads (cemetery) | fix A1 (section 3) |
| v575 | national symbols | question B4 |
| v576 | chemistry | merge as is |
| v577 | physics (nuclear words) | merge as is (Simon accepted) |
| v578 | biology | question B1 (section 4) |
| v579 | math | fix A1 (sum) |
| v580 | measurement | fix A2 (ft alias) |
| v581 | science history | questions B2-B4 |
| v582 | computers | fix A3-A5 |
| v583 | gadgets | held (I42); older error A6 |
| v584 | instruments | fix A1 (section 5) |
| v585 | music styles | fix A2, A3; question B1 |
| v586 | music words | merge as is |
| v587 | dance | fix A4 |
| v588 | art | merge as is |
| v589 | theater | question B2 (Kinky Boots) |
| v590 | film and TV | genres fine; franchise themes held (I42) |
| v591 | literature | fix A5 (Peter Pan tm); Deadpool and Hogwarts held (I42) |
| v592 | shows and fun | merge as is |

## How to go on

1. Simon answers the questions (or "take the recommendations").
2. Merge the branch to main as it is (fast-forward, v592), then one fix batch v593 with the clear fixes and the answers. Or: Julia applies them on her branch first.
3. The notices are combined into one for the game, with the headline counts corrected.

## The reviewers' notes

### 1. Review of Julia's batches v556-v560 (Animals: mammals, birds, fish, sea life, insects and bugs)

Checked against the J library (v592), the main library at 4a17741 (v555), the batch scripts, changes, notices and earlier batch records (de23cae).

#### Verdicts

- v556 (mammals get 8 easy words; king of the jungle out of big cats; pika out of rabbits and hares): merge with fixes (A1; question B1).
- v557 (sea eagle out of seabirds): merge as is.
- v558 (milt flagged adult): merge with fixes (A2, A3; question B3).
- v559 (scampi out of crustaceans; bivalve, gastropod, cephalopod out of mollusks): question for Simon (B2). The scampi part is fine.
- v560 (crab louse flagged adult): merge with fixes (A3; question B3).

Checked and fine:
- The 8 mammals links take the right senses: lion 215, tiger 216 [animal] (not Tiger 49099 [tank]), dog 1435 [pet animal] (the only animal dog), cat 1440 [pet], cow 149 [animal], horse 153 [animal] (not horse 50271 [heroin]), whale 1284 [animal] (not whale 45216 [gambler]), dolphin 1285 [sea mammal] (not dolphin 62734 [asana]). All were already `rev`. No earlier batch took them out of mammals. mammals goes from 27 to 35 easy words; its difficulty (1) does not change.
- pika 8066 out of rabbits and hares: right (a pika is a relative, not a rabbit or a hare). It keeps 3 themes. No earlier decision on it.
- sea eagle 8110 out of seabirds: right (a bird of prey). It keeps birds of prey, eagles and sea ___. No other raptor is left in seabirds. No earlier decision on it.
- scampi 8871 out of crustaceans: consistent with calamari leaving mollusks in v435 (Simon: "Take all"). langoustine 509 stays in crustaceans. scampi keeps shellfish (grouped with langoustine there) and seafood dishes.
- Status `rev` and version stamps: as required in all five batches.

#### A. Clear fixes

1. v556, big cats (big_cats), king of the jungle 7766. The batch reverses a decision Simon approved. v435 (commit 1a2f8f5, Simon: "Take all") put it in lion's same-answer group in big cats: "king of the jungle is a name for the lion: one answer". LIBRARY-RULES 6 also says nicknames go in the member's synonym group. v556 took it out, and it is now in no theme (not exported). The batch does not mention the v435 decision.
   Fix: link king of the jungle 7766 in big_cats again (typicality as before) and put it back in lion's group: [215, 7754, 7755, 7760, 7756, 7766].

2. v558, fish body parts, milt 8857. The reason in batch558-changes.txt ("For Simon" 1) says it is flagged adult "like anal fin". anal fin 8840 is flagged `offensive`, not adult. The flag itself is supported (testicle 14367 and testes 14409 are adult).
   Fix: change the comparison in the changes and the commit record to "like testicle and testes (adult)".

3. v558 and v560 notices. Each notice says "0 links out", but each batch drops a root link from the export: fish_body_parts "milt" (8857) in v558 and biting_bugs "crab louse" (9163) in v560 (the changes files list "gone 1"; links 102423 -> 102422 and 102418 -> 102417). The "Removed" row line is right.
   Fix: in batch558-notice.txt and batch560-notice.txt say "1 link out (the word is flagged adult and leaves the export)".

#### B. Questions for Simon

1. v556, mammals: only part of the job is done. The reason is "mammals lacked the words a player names first", but pig 150, sheep 151, goat 154 and rabbit 1443 are still not linked. A player names them as early as cow and horse. Julia capped the batch at about 8 additions a theme.
   Options: (a) leave it; (b) a later batch links pig, sheep, rabbit and goat in mammals at typicality 1.
   Recommendation: (b). The theme already has 35 easy words, so its difficulty does not change.

2. v559 (with v565), mollusks: bivalve 8893, gastropod 8894 and cephalopod 8895 move from mollusks to animal categories. This reverses v452 (standing approval, reviewer's recommendation). v452 said of animal categories: "Not in it: ... the mollusk classes cephalopod, bivalve, gastropod (in mollusks)". Julia's batch does not mention v452. The three are in no theme from v559 to v564 and come back to the export in v565, so their rows leave and return. v565's reason for linking them ("well known here; it was not linked") is also not accurate.
   Options: (a) accept the move (the class names are not kinds beside clam, snail and squid; v435 took the bare category words out of their kinds themes in the same way); (b) restore v452: keep them in mollusks and drop them from v565.
   Recommendation: (a), but merge v559 and v565 together (or send their notices together) so the game does not see the rows go and come back.

3. v558 and v560, adult flags on biology words: milt 8857 (fish semen) and crab louse 9163 (pubic louse) are flagged adult as "a sexual word". Both are correct members of their themes. Related words: testicle and testes are adult; roe 8852, ovary 14368, head louse 9161 and body louse 9162 are not. Before Julia's branch, HIV 14963 was held back with firstLevel 31, not flagged adult (v578, outside this range, flags it adult).
   Options: (a) keep both flags; (b) unflag one or both (they are biology, not sexual content).
   Recommendation: (a). Both are rare (familiarity 4-5, typicality 4-5), so the game loses almost nothing. milt matches testicle and testes. crab louse is the borderline one.

### 2. Review of Julia's v561-v565 (Animals: domestic animals, habitats, traits, prehistoric life, animal words)

Checked against the branch library (v592) with parseProject, and against main (4a17741) and the earlier batch notes (de23cae).
Every entry these batches touch has status `rev`. The notices agree with the changes. No new link was removed earlier.

#### Verdicts
- v561 (serpent out of pets, hairball out of cat behaviors, war horse and bomb disposal dog adult): question for Simon (B5). The rest is fine.
- v562 (woodland animals get rabbit, porcupine, skunk, bat): merge as is.
- v563 (new theme predators; serpent, hoopoe, pangolin out; bushbaby and slow loris in): merge with fixes (A2, A3). The removals and the two tree-dwelling additions are fine.
- v564 (Lonesome George out of extinct animals): question for Simon (B6). It reverses v435.
- v565 (new theme bird sounds; animal categories; five words flagged adult): merge with fixes (A1), plus questions B1-B4, B7, B8.

#### A. Clear fixes

1. v565, bird_sounds (new theme): `lang` is false. Its parent animal_sounds is `lang: true`, and so are vehicle, eating, impact, water and machine sounds and onomatopoeia. Animal and bird noises are spelled differently in each language. Flags do not pass down from the parent (LIBRARY-RULES 3, step 2). Fix: set `lang: true` on bird_sounds. The theme is then locked by default, like animal sounds.

2. v563, predators (new theme): orca 1304 is linked (t2) but killer whale 1305 (fam 1, the more common name) is not. A player who says "killer whale" gets nothing. The library groups the two as one answer in sea_mammals, ocean_giants and black_and_white_animals. Fix: link killer whale 1305 at t2 and add the group [1304, 1305] to predators.

3. v563, predators: cougar 220 is linked (t3) but its same-animal names puma 221 and mountain lion 222 are not. big_cats groups all three as [220, 222, 221]. Fix: link puma 221 and mountain lion 222 at t3 and add the group [220, 222, 221].

4. v563, predators: two answers a player names first are missing. fox 996 (fam 1) hunts rabbits and mice. snake 1135 [animal] (fam 1) is a predator in every species. The batch says it looked up the first answers, but neither is linked. Neither is held back by a rule: fox sits in scavengers beside hyena, dingo and wolverine, and those three are in predators as well. Fix: link fox 996 at t2 and snake 1135 at t2. Small error in the batch notes: they leave out leopard seal "for overlap with seal", but seal is not in predators.

#### B. Questions for Simon

1. v565, cloaca 8403 flagged adult in three bird and animal body-part themes ("like anal fin").
   - anal fin 8840 is flagged `offensive`, not adult. anus 14630 and rectum 3261 are also `offensive`, under the medical-words rule. `adult` is for a sense about drugs, sex or violence.
   - vent [bird] 8370 is the same opening. It shares a same-answer group with cloaca in bird_body_parts ([8370, 8403]) and has no flag.
   - Options: (a) `offensive` on cloaca instead of adult, like anus; (b) no flag, because cloaca is a fam-5 zoology word nobody laughs at; (c) keep adult as it is.
   - Recommendation: (a). Leave vent [bird] unflagged: the word itself is harmless.

2. v565, mongrel 10532 flagged adult because it is "also an insult".
   - The rules flag insults `offensive` (mild insults: idiot, moron). adult is about the sense, and the sense linked here is a mixed-breed dog. mongrel is also used as a slur for people of mixed race.
   - mutt 1438 is unflagged in domestic animals and pets.
   - Options: (a) `offensive` instead of adult; (b) no flag, because the dog sense comes first (like cow); (c) keep adult.
   - Recommendation: (a). mongrel's same-answer group with crossbreed in hybrid_animals stays.

3. v565, murder [crows] 10240 flagged adult. The reason is "the crows sense is harmless, but the word is violent".
   - adult is set for the sense only (LIBRARY-RULES 4). A complaint about the word itself would be an `offensive` question. The death-word rule leaves harmless phrases unflagged (death cap, dead end, sudden death).
   - Other collective nouns stay unflagged: wake [vultures], unkindness [ravens].
   - Options: (a) remove the flag; (b) keep adult.
   - Recommendation: (a). murder [crime] 28571 is a separate entry and is unaffected.

4. v565, bestial 10447 and cannibal 10499 flagged adult.
   - cannibal fits the grim-word practice, though bloodsucker, necrophage and carrion eater in the same theme stay unflagged.
   - Part of bestial's reason is word-based ("the root of bestiality"). By the rules that points to `offensive`.
   - Recommendation: accept both as adult. Either flag keeps the word out of the game.

5. v561, bomb disposal dog 9468 flagged adult ("a bomb word").
   - bomb disposal 33214 and bomb squad 33227 (emergency workers) are unflagged, and so is bomb disposal truck 49028 (emergency vehicles). sniffer dog 9459 is unflagged in the same theme. Only bomb [weapon] 4456 is adult.
   - war horse 9464 is fine under the war-words rule.
   - Options: (a) remove the flag (it is a safety job, not a weapon); (b) also flag bomb disposal, bomb squad and bomb disposal truck adult.
   - Recommendation: (a).
   - Also: the reasons for war horse, bomb disposal dog and mongrel say "taken out of the game on request". I found no such request in either repo. Ask Julia whose request it was.

6. v564, Lonesome George 8611 out of extinct animals.
   - v435 (on main) took him out of turtles and tortoises and kept him in extinct animals on purpose: "he stays in Galápagos animals and extinct animals".
   - Julia's reason is sound: he was one tortoise, not a kind, and Pinta Island tortoise 10068 is in the theme. But the batch reverses an earlier approved decision.
   - Note: Lonesome George (fam 4) is better known than Pinta Island tortoise (fam 5).
   - Recommendation: accept the removal.

7. v565, animal_categories: bird was left out "for overlap with bird of prey".
   - The same batch puts bivalve, gastropod and cephalopod beside mollusk.
   - songbird, waterfowl, corvid and ratite are already in the theme beside bird of prey.
   - With fish now in, bird is the only one of the five vertebrate classes missing, and it is the first answer.
   - Recommendation: link bird 27973 at t1. A kind beside its general word is allowed in a kinds theme.

8. v565, bird_sounds: cuckoo 1088 [migrant bird] is the bird's entry, not its call. animal_sounds and onomatopoeia already link it this way. Recommendation: leave it as it is. A separate entry for the call would be a different gloss with the same text, for little gain.

9. Minor and half-done, after v563's colour and shell removals:
   - toucan 1079 (t5) stays in black and white animals. It is black with a large orange beak and a yellow throat, a lot like the reason hoopoe was taken out.
   - beetle 1350 (t5) stays in animals with shells. A beetle has wing cases, not a shell, which matches the reason pangolin was taken out.
   - Recommendation: unlink both, or accept them as t5 edge cases. Low priority.

#### Fine as they are
- serpent out of pets and hibernating animals: it stays grouped with snake wherever it is still linked.
- hairball out of cat behaviors.
- war horse adult.
- woodland animals' four additions.
- hoopoe and pangolin out.
- bushbaby and slow loris in tree-dwelling animals.
- crustacean 70301: new entry with fam, status rev, split points crus-ta-cean, no family pairs open.
- fish, bivalve, gastropod and cephalopod in animal categories: these three were left with no theme by v559, so they come back here.
- bird_sounds members and ratings, apart from A1, B8.
- predators' other 32 members.

### 3. Review of Julia's batches v566-v575 (Places & Geography)

Checked against LIBRARY-RULES 4, 5 and 6, the library at v592 (Julia's branch) and v555 (main 4a17741), and earlier batch notes. Status, notices and theme sizes agree with the changes in every batch. No theme drops below 4 usable words.

#### Verdicts

- v566 fashion capitals (new, 5): merge as is.
- v567 wine regions flagged adult: question for Simon (already held for his decision; see B1, the same alcohol question).
- v568 Gallipoli, Iwo Jima, Omaha Beach, Juno Beach adult: question for Simon (B3, Gallipoli only). The other three are fine.
- v569 Anne Frank House, Imperial War Museum adult: question for Simon (B2).
- v570 war, attack and red-light landmarks adult: question for Simon (B2, the memorials and the cemetery). Ground Zero, Atomic Bomb Dome, Valley of the Fallen, Anzac Cove, Port Arthur and Kabukicho are fine.
- v571 Leningrad, Sin City adult: merge as is. Leningrad matches Stalingrad (adult, old city names). Sin City is about gambling and vice, and gambling is adult.
- v572 farm, park answers; four restaurant alcohol words adult: question for Simon (B1, B5). The farm and park links are right.
- v573 airport, beach, ski resort answers: merge as is. One small optional group (B6).
- v574 cemetery adult: merge with fixes (A1).
- v575 hammer and sickle adult: question for Simon (B4).

#### A. Clear fixes

1. v574, parts of a town: cemetery 38479. The batch flags it adult as "a death word". The rules say adult is for drugs, sex and violence. A death topic gets firstLevel 31 instead (LIBRARY-RULES 4: "31 in every mode for a sense that touches religion, politics, death or alcohol"). cemetery already had firstLevel 31. An earlier batch made it sensitive, not adult ("monk, monastery and cemetery (sensitive)"). The same words elsewhere are not adult: graveyard 39611, grave [tomb] 21739, coffin 21740, tombstone 21744, gravestone 21745, funeral 21759 (no flag), and tomb 6868, mausoleum 2506 (firstLevel 31 only). Fix: set cemetery 38479 adult true -> false and keep firstLevel [31,31,31]. It goes back into parts of a town from level 31.

#### B. Questions for Simon

1. Alcohol words flagged adult (v572; also v567 wine regions, which you already hold). wine list 20025, corkage 20038, bar tab 13886 and sommelier [wine] 20029 are flagged adult "taken out of the game on request". I found no such request in the rules or the history. The rules say alcohol is not adult: it gets firstLevel 31 (LIBRARY-RULES 4 and 7, settled 2026-11-20, v418/I31). Other alcohol words stay unflagged: pub 2496, bartender 33000, brewery 57702, distillery 57703, vineyard 48928, happy hour 13895. Also sommelier [hotel] 48349 (hotel staff) stays unflagged, though it is the same job as sommelier [wine]: two roots for one sense.
   - a) Follow the rule: adult false and firstLevel [31,31,31] on the four words. Decide wine regions the same way.
   - b) Keep adult, if you did ask to take alcohol out. Then the rule in LIBRARY-RULES 4 needs changing, and the other alcohol words need the same pass.
   - Either way, merge sommelier [hotel] 48349 into sommelier [wine] 20029 (it then takes hotel staff and the same flags).
   - Recommendation: a), and the merge.

2. Memorials, war museums and cemeteries flagged adult (v569, v570). Adult is for violence, which covers war. Death and remembrance get firstLevel 31. The batches flag both kinds adult:
   - Memorials and a cemetery: Arlington Cemetery 37718, Vietnam Memorial 37728, Cenotaph [Whitehall] 70279, Hiroshima Peace Park 37597, Anne Frank House 37313. Comparable words stay unflagged: cenotaph [memorial] 21751 and memorial 55745 (in ANZAC Day), Lincoln Memorial 2377, Jefferson Memorial 37717. Memorial Day 5135 and USS Arizona 47538 have firstLevel 31 only. You placed Cenotaph [Whitehall] in London landmarks in v540, unflagged and with no firstLevel.
   - Anne Frank House: Anne Frank 21669 herself (famous women in history) has no flag and no firstLevel. The brief's line "Holocaust-type is offensive" would mean offensive, not adult, if it is flagged at all.
   - Imperial War Museum 37326: no other museum is flagged. HMS Belfast 57392, a warship museum in the same London landmarks, stays unflagged and has no firstLevel.
   - a) Keep all adult. Then also flag HMS Belfast, and decide Anne Frank and cenotaph [memorial] the same way.
   - b) Memorials, cemeteries and museums get firstLevel [31,31,31] only, not adult: Arlington Cemetery, Vietnam Memorial, Cenotaph [Whitehall], Hiroshima Peace Park, Anne Frank House, Imperial War Museum. Most already have 31. Cenotaph [Whitehall] and Imperial War Museum need it added. Sites of attacks and bombs stay adult: Ground Zero, Atomic Bomb Dome, Pearl Harbor.
   - Recommendation: b). It matches cemetery (A1) and the rule that death gets firstLevel 31.

3. Gallipoli 20655 (v568). One entry is linked as the battle (famous battles, WWI battles) and as the place (peninsulas, Turkish landmarks, Ottoman Empire, ANZAC Day). The adult flag takes the place out of all of them. The library splits such names elsewhere: Normandy [region] 6829 / Normandy [battle] 68201, Midway [island] 57220 / Midway [battle] 21332, Hastings [NZ city] / Hastings [battle], Waterloo [station] / Waterloo [battle].
   - a) Keep it as it is.
   - b) Split it: Gallipoli [battle], adult, in famous battles, WWI battles and ANZAC Day; Gallipoli [peninsula], not adult, in peninsulas, Turkish landmarks and Ottoman Empire.
   - Recommendation: b). Iwo Jima, Omaha Beach and Juno Beach are known almost only for their battles, so the flag fits them. That matches Julia's choice to leave Okinawa, Guadalcanal, Tarawa and Saipan unflagged.

4. hammer and sickle 2558 (v575), flagged adult as "the symbol of a dictatorship". It is not drugs, sex or violence. It already had firstLevel 31 (politics; an earlier batch made it sensitive). Comparable words: swastika 34517 is offensive, Stalinism 33507 is offensive, communism 33427 and Soviet Union 21437 are not flagged.
   - a) Offensive instead of adult: some players object to the symbol itself, like swastika.
   - b) No flag; firstLevel 31 only, like communism.
   - c) Keep adult.
   - Recommendation: a). Either a) or b) fits the rules better than adult.

5. farm (v572) gets cow, pig, sheep and chicken, "well known here; it was not linked". horse 153, goat 154, hen 165, rooster 1449 and donkey 158 are just as well known on a farm. They are in farm animals but not in farm. duck 155 went into park, not farm. This is not wrong, but it is half done.
   - a) Leave it.
   - b) A follow-up links horse and goat (typicality 1) in farm. That makes 6 additions, under the limit of about 8.
   - Recommendation: b).

6. airport (v573): suitcase 23183 now sits beside luggage [airport] 47150. A player would give either as the same answer.
   - a) Leave it. The library already has similar ungrouped pairs: swimsuit/bikini in beach, snow/powder in ski trip, grass/lawn in garden.
   - b) Group suitcase = luggage in airport.
   - Recommendation: b). It is small and the overlap rule asks for it. The other new pairs (swimsuit/bikini in beach, snow/powder [snow] in ski resort, grass/lawn in park) follow existing practice and can stay.

### 4. Review of Julia's v576-v583 (Science & Tech)

Checked against her library at v592 (J) and the v555 library on main (4a17741). Every claim below was looked up in the library.

#### Verdicts

- v576 (chemistry: mustard gas, tear gas adult; polystyrene = styrofoam): merge as is.
- v577 (physics: nuclear weapon words adult): merge as is (Simon accepted the flags; nuclear words keeps 30+ usable words).
- v578 (biology: HIV, herpes, papillomavirus adult): question for Simon (B1).
- v579 (math: square in geometry; groups in big numbers and math operations): merge with fixes (A1).
- v580 (measurement: foot = ft): merge with fixes (A2).
- v581 (science history: branches of math, branches of physics, inventions, flags): question for Simon (B2, B3, B4); the rest is fine.
- v582 (computers: groups in keyboard keys, inside a computer, internet words): merge with fixes (A3-A5). The five groups it made are right; the same reason left similar pairs open.
- v583 (gadgets: RoboCop, Terminator adult): merge as is (the flags wait for Simon, I42). One older error in the same theme: A6.

#### A. Clear fixes

1. v579, math operations, sum [math] (41435). The batch adds sum to the group add = plus = addition = summation. LIBRARY-RULES 5 says by name: "Not a group: a word and its result ... (sum / addition)". A sum is the result of adding, not an operation. Fix: take sum out of the group and unlink it from math_operations (it stays in math terms). Leaving it linked but ungrouped is no good either: sum and summation (62522) are one word family in one theme.

2. v580, imperial units, ft (41871). The batch groups ft with foot [unit] (41734). An abbreviation is an alias, not a separate root (LIBRARY-RULES 3 step 8 and 5, Aliases). The same theme already does it that way: lb is an abbreviation alias of pound (19959 -> 19958) and oz of ounce (19957 -> 41762). Fix: make ft 41871 an `abbreviation` alias of foot [unit] 41734 in place (id kept, familiarity 2, no region), drop its imperial_units link and the group. ft has no other link.

3. v582, keyboard keys: enter = return was grouped as the PC and Mac names of one key, but alt (58273) and option [key] (58288) are the same pair (the Mac Option key is the Alt key) and stay separate answers. Also F1 [key] (46690) sits beside function key (58283, shown "function"): a word and a more specific form of it. Fix: group alt = option; group function key = F1 (or unlink F1).

4. v582, inside a computer and computer parts: PCIe slot (62146) is a kind of expansion slot (42235); both are in internal_components and computer_parts, ungrouped. Fix: group expansion slot = PCIe slot in both themes (or unlink PCIe slot, familiarity 4, typicality 5).

5. v582, internet words: feed [internet] (42421) and newsfeed (42430) are the same thing, ungrouped, beside the new link = hyperlink and URL = web address groups. Fix: group feed = newsfeed. (Older, for the same pass: feed [online] 35066 in social media words and feed [internet] 42421 are two roots for one sense; merge one into the other.)

6. v583, robots (an older error, already in v555, in the theme v583 read word by word): the group Optimus (49411) = Optimus Prime (49396) joins two different robots. Optimus [robot] sits with the real robots (Asimo, Atlas, Sophia, Spot: ids 49409-49413), so it is Tesla's humanoid robot; Optimus Prime is the Transformers character. Fix: remove the group. (If Optimus was meant as a short name of Optimus Prime, it should be his alias instead, and Tesla's robot is then missing a gloss.)

#### B. Questions for Simon

1. v578: HIV, herpes, papillomavirus (and its alias HPV) flagged adult as "sexually transmitted". Your v439 decision treated HIV as a deadly disease: firstLevel 31, like cancer, Ebola and anthrax, not adult. The adult flag is for drugs, sexual content and violence; a virus name is none of these. Herpes is also the cold-sore virus (cold sore 3432 stays unflagged in illnesses), and HPV is the vaccine given to 12-year-olds at school. The flags take HIV out of infections, viruses and viral illnesses.
   Options: (a) keep all three adult; (b) undo the three flags, HIV keeps firstLevel 31; (c) undo, and give herpes and papillomavirus firstLevel 31 like HIV.
   Recommendation: (b), or (c) if you want them held back.

2. v581: wine cask (58237, Australian inventions) flagged adult for alcohol. LIBRARY-RULES 4 says alcohol is not adult: alcoholic drinks get firstLevel 31 (your v418/v419). This is the same question as the wine regions theme (v567, I42) and the alcohol words of v572 and v585.
   Options: (a) adult, as Julia did; (b) firstLevel 31, by the rule.
   Recommendation: decide it with I42. Until then (b), because that is the rule as it stands.

3. v581: guillotine flagged adult as an execution device. That fits the "flag, do not remove" rule (violence). But gallows (21304), the same kind of thing, stays unflagged in pirate punishments (an adult theme) and Wild West town (not adult), and noose (47557) only has firstLevel 31 in knots.
   Options: (a) also flag gallows adult; (b) leave gallows as it is.
   Recommendation: (a), for the same reason as guillotine.

4. v581: ratings of the new themes. Both are pop 3, ident 3 (theme difficulty 3.0). Their sibling branches of biology is pop 2, ident 2. Algebra, geometry, arithmetic and calculus make the theme as clear and as popular as the biology one.
   Options: (a) keep 3/3; (b) branches of math 2/2, branches of physics 3/3 (cosmology and electromagnetism are harder).
   Recommendation: (b). Optional: branches of math has no hard word (spread 5/2/0); number theory or set theory would add one, but needs new entries.

The rest of v581 is fine: both new themes are under science fields, have 7 real members with no name leak, ratings set, acoustics (70302) is a new entry with its split acous-tics already in the library and no family-kin (only compounds such as acoustic guitar). computer, internet and car fit inventions. totalisator (gambling) and Trinity test (atomic bomb) follow the rules. The four cruel experiments (Stanford prison, Milgram, Little Albert, Harlow's monkeys) were at 31 and are now adult; famous experiments keeps 29 usable words.

#### Notes

- v576: polystyrene = styrofoam matches the other plastics groups (acrylic = plexiglass, polycarbonate = Lexan) and man-made materials, which had the group already. Other chemical weapons are fine: napalm is only in modern weapons (an adult theme), nitroglycerin and dynamite are not weapons.
- v577: Manhattan Project leaves only nuclear words: World War II terms is an adult theme already.
- Notices: every notice says "0 links out" although flagged words leave the export (v578 removes 5 root links, v581 10). The removed rows are listed, so the game can still see it, but the line reads as if nothing left.

### 5. Review of Julia's v584-v592 (Arts & Entertainment), 2026-12-04

Automated: `npm run check -- data/wordlist-en.project.json --diff <v583>` on the branch: no new errors or warnings; every added or changed entry is `rev`. New long words have break points (sky-walk-er, chew-bac-ca, the four houses; flintstone was already there).

#### Verdicts

- v584 instruments (same-answer groups): merge with fixes (A1: the groups are half done).
- v585 music styles (drug and alcohol flags): question for Simon (B1), with fixes A2, A3.
- v586 recording studio (booth group): merge as is.
- v587 dance (mapouka, war dance adult): merge with fixes (A4). mapouka adult is fine (f5; twerk and lap dance were deleted in v431).
- v588 art (photo, glue): merge as is (A6 optional kin).
- v589 theater (four adult flags, ovation group): question for Simon on Kinky Boots (B2); the rest is fine.
- v590 film and TV: genre flags and the two groups are fine (war movie adult matches war horse). Franchise themes: existence deferred; facts in B4. Scary movie genres keeps 5 usable words (horror, thriller, found footage, creature feature, kaiju).
- v591 literature: merge with fixes (A5); Deadpool goes with the v583 decision (B3); Hogwarts houses deferred, facts in B4.
- v592 circus (trapeze groups): merge as is.

#### A. Clear fixes

1. v584, the instrument groups are half done. The reason is "a word and its more specific form", but other members of the same kind stay outside the group:
   - pacific_instruments: garamut 51523 joined slit drum 51394 = log drum 61859. lali 51522 (Fiji), toere 51520 (Tahiti) and tokere 51532 (Cook Islands) are slit drums too. Fix: add all three to the group (6 members).
   - japanese_instruments: taiko 10662 = wadaiko 51472 = Japanese drum 61856. odaiko 51475, tsuri-daiko 51482, uchiwa-daiko 51487 and okedo 51483 are taiko. Fix: add them (7 members). tsuzumi and kakko can stay out (not taiko).
   - andean_instruments: panpipes 10565 = zampona 10672 = siku 51537. antara 51545 and rondador 51546 are panpipes. Fix: add both. quenacho 51547 is a large quena: add it to Andean flute 61860 = quena 10671.
   - chinese_instruments: guqin 51446 is also called "Chinese zither", xiao 51447 is a Chinese flute, ruan/liuqin/yueqin are Chinese lutes. Leave these out: pipa, guzheng and dizi are what the English names usually mean.
2. v585, hip_hop_words: dope [slang] 10974 (adjective, "excellent") flagged adult as "the same word as dope [drug]". The rules flag drug words in the drug meaning only (pot, ice, snow, weed, speed: "the other meanings stay unflagged"), and adult is set "for this sense only". Fix: adult false.
3. v585, song_types: drinking song 10936 flagged adult for alcohol. LIBRARY-RULES 4: alcohol is not adult; it gets firstLevel 31. beer 874 is firstLevel 31, not adult; beer hall 55762 and beer tent 55761 are unflagged. Fix: adult false, firstLevel [31, 31, 31]. Wassail Song 55607 (a drinking song) gets the same. If Simon accepts the v567 line (alcohol adult, "on request"), this goes with that decision instead.
4. v587, african_dances: war dance 61991 is now adult, but it is in one same-answer group with warrior dance 52042, which is not flagged. A group must not be half flagged. Fix (recommended): unflag war dance. It is a dance, not a war word; haka 11804 (a war dance), sword dance 11803 and warrior dance are all unflagged. Other option: flag warrior dance too.
5. v591, children_s_book_characters: Peter Pan 70321 has no tm. Captain Hook 6782 and Tinker Bell 22490 are tm, and Harry Potter in the same batch got tm. Fix: tm true.
6. Kin, small and optional (look-alikes in other themes): photo 23291 (linked by v588) with photography 5857 and photographer 4135; Tweety 70306 with tweet [bird sound] 10192; Snoopy 70304 with snoop 29372.

#### B. Questions for Simon

1. v585: drug-named music genres. psychedelic rock 51634 (f2, t2), acid rock 51635, stoner rock 51642 and acid house 51667 are now adult because acid, LSD and stoners are drug words.
   - Options: (a) keep, and finish the work: psytrance 51674 (psychedelic trance) and psychedelia 10811 (music genres) are still unflagged; (b) unflag all four. The entries are music genres, and the offensive rule flags drug words "in the drug meaning only".
   - Recommend (b). psychedelic rock = acid rock is one group, so the two must take the same answer.
2. v589: Kinky Boots 52427 is flagged adult only because "its title is a sexual word". The rules never flag a name for a word inside it, unless the whole name is the word. The show is a mainstream musical about a drag performer. Rent, Cabaret, Chicago and Sweeney Todd stay unflagged. Recommend: unflag Kinky Boots. Keep Avenue Q and The Book of Mormon adult (both are explicit shows) and Grand Guignol adult.
3. v591: Deadpool 52820 was flagged adult as "the hero of R-rated violent films". This is the same kind of call as RoboCop and Terminator (v583), which Simon is deciding later. Wolverine 70292 and Hellboy 52841 stay unflagged. Recommend: decide it together with v583. final girl adult (beside slasher) is fine.
4. Franchise themes (whether they should exist is deferred). Facts, if they stay:
   - Sizes are fine: cartoon characters 18, Star Wars characters 12, Hogwarts houses 4. Hogwarts houses is a complete set and its note lists the members exactly. Types (proper), tm and familiarity look right.
   - Difficulty spread (LIBRARY-RULES 3.7): every member is easy; at most Yogi Bear, Wile E. Coyote, Boba Fett and Kylo Ren are middle, and nothing is hard.
   - Obvious members left out: Road Runner (Wile E. Coyote is in without him; only roadrunner [bird] 9731 exists), Goofy, Tom and Jerry as characters, Shrek 40103 (exists, unlinked); Rey and Emperor Palpatine.
   - firstLevel: v523 held kids' book characters, video game characters and the other character themes to level 41 ("Hold them to 41"). Recommend the same for cartoon characters and Star Wars characters if they stay, as Julia asks. Hogwarts houses is not a character theme.
5. Notices, minor. The flag batches (v585, v587, v589, v590, v591) say "0 links out" in the headline while they list the entries that leave the export. The group-only batches (v584, v586, v592) say nothing changed, but the clash column of the export did change. Recommend a headline such as "6 entries leave the export (flagged adult)" before sending.

Not in this range: cemetery, Anne Frank House and Imperial War Museum (other branches).
