# Alias and synonym-group review: judgement calls (library v545)

Simon asked on 2026-11-30: "Check aliases and synonyms over the whole library. Do as much as you can without input from me".
Six agents read every alias and every synonym group: 298 findings. The 102 sure fixes are in library v545
(`tools/gen/batch545.mjs`, data `batch545-fixes.json`). The 193 below change meaning, rating or the root, so they wait for you.

**How to answer:** "apply all of B except 12, 15", "apply E", or a number with your own fix. "Proposed" is the reviewer's suggestion.
Numbers are stable for this file. Ids are entry ids in v545.

**Applied in v546 (Simon 2026-11-30, "Apply your picks"):** A 1-3, 146, 147, 172, 191, 192. 193 (JPG into JPEG) left out: the two are one group answer already, and the merge would leave image file formats a word short (theme-gap). Everything else is still open.

**Applied in v547 (Simon 2026-11-30, "apply your ✓s"):** every ✓. Changed on the way: 75 dumper, 76 tie bar, 87 tilting and 89 draining board move to the root of their own sense (site dumper, tie clip, joust, drainboard) instead of becoming roots; 78 ticket inspector takes in the root inspector [ticket]; 111 barrier island leaves (not barrier reef island); 116 New Castile leaves too; 168 archaeologist becomes the root (archeologist untagged). Not applied, the checks or rules refuse them: 20 and 63 kind (two UK display words), 39 gyros (shown as a form), 59 purty and 60 bark (a US-tagged spelling must be the root), 104 swag and 154 magic (family pairs need the group), 180 danse macabre (typed a proper name), 187 danke schoen (rule 8 plain spelling); 83 knitted jumper, 103 Midi and 171 trainers are kept (shown texts). Still open: 23, 52, 57, 173.

**v548 (Simon 2026-11-30, "do"):** 52 frying pan and 57 brace position are the roots; 23 stays as v545 left it; 173 (pelmet, valance) was held, then split in v552: valance [bed] and valance [window] (pelmet its UK word).

Points worth your eye first:
- **A** (3): stag do, hen party and slots are not adult while their roots and sister aliases are. I would apply all three.
- **29 and 30 (loo roll, toilet roll):** a swap of which UK word the game shows. v545 already did the same swap for wholemeal flour, and made bare wholemeal (23) a synonym; the reviewer suggested abbreviation at fam 3 instead.
- **G and H merges:** duplicate roots (telephone booth and phone booth, JPG and JPEG, plexiglass and Plexiglas, acrylic twice). Each merge needs a batch with kin and split checks; I would do them all.
- **F:** the reviewers apply the rule "a group is one answer" strictly. Several are judgement calls about the game (131 Eid, 132 peso). 146 and 147 (Clara Schumann, Fanny Mendelssohn) are different people from Robert and Felix: I would apply both.


## A. Sure, but a kind of fix the batch did not apply (adult flag)

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 1 | stag do 25126 | 5181 |  | root bachelor party and stag night are adult; this same-sense alias is not | adult |
| 2 | hen party 25127 | 5184 |  | root bachelorette party, hen night and hen do are adult; this one is not | adult |
| 3 | slots 45195 | 5662 |  | root slot machine, fruit machine and pokies are adult (gambling); slots is not | adult |
| 4 | afrobeats 51692 | 10891 |  | Afrobeats (2010s West African pop) is a different genre from afrobeat (Fela Kuti's 1970s style), not a plural | make it its own root (or drop it) |

## B. Alias kind (mostly: a second dialect word is a synonym, not the display alias)

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 5 | roach 1357 | 1356 |  | a clipping of cockroach | kind abbreviation |
| 6 | jumpers 23352 | 4873 |  | plural (of the alias jumper) marked synonym | kind form, region none |
| 7 | model railways 5908 | 2908 |  | plural of model railway marked synonym | kind form |
| 8 | confidante 3965 | 3964 |  | the feminine form, not a spelling | kind form |
| 9 | Union Flag 2532 | 2531 |  | official name, not a dialect word: Union Jack is the UK word too | kind synonym |
| 10 | settee 335 | 333 |  | sofa is already the UK word; settee is a UK variant (rule: none of a dialect when the root is that dialect's word). fam 3 is high | kind synonym, fam 2 |
| 11 | dale 1901 | 1900 |  | valley is the UK word; dale is a northern-English/poetic variant | kind synonym |
| 12 | afters 976 | 614 |  | root pudding (dessert course) is already the UK word; afters is informal UK synonym | kind synonym |
| 13 | frock 4870 | 4869 |  | dress is the UK word; frock is a dated variant | kind synonym |
| 14 | Zimmer frame 15208 | 15207 |  | walking frame (root) is itself the UK word (US: walker); Zimmer frame is a UK synonym/brand | kind synonym |
| 15 | green onion 423 | 422 |  | scallion is already a US word; second US display word | kind synonym |
| 16 | grade crossing 2878 | 2879 |  | railroad crossing is the US word; grade crossing a US synonym | kind synonym |
| 17 | tag 2584 | 2581 |  | license plate is the US word; tag is US slang | kind synonym |
| 18 | twister 1995 | 1994 |  | tornado is the US word; twister informal US synonym | kind synonym |
| 19 | rattler 1158 | 1157 |  | rattlesnake is the US word; rattler informal US synonym | kind synonym |
| 20 | staffroom 4542 | 4543 |  | a spelling of 4541 staff room, marked synonym | kind spelling |
| 21 | yoğurt 62335 | 522 |  | Turkish spelling, not an English spelling variant; fam 1 is not honest for UK/US adults | kind translation, fam 4 |
| 22 | Ski-Doo 3140 | 3139 |  | a brand used generically in Canada, not a dialect word | kind synonym |
| 23 | wholemeal 64810 | 62548 |  | Bare short form is the regional UK display alias and rated fam 4; wholemeal is well known in the UK. Should be an abbreviation (short form) at fam 3. | kind abbreviation, fam 3 |
| 24 | converted rice 18683 | 18682 |  | Parboiled rice is the usual US word too; converted rice is a US variant (from a brand), not the US display alias. | kind synonym |
| 25 | casket 21741 | 21740 |  | Coffin is everyday US English too; casket is a US variant (often a different shape), not the US display word. | kind synonym |
| 26 | towards 26473 | 26472 |  | Towards is the UK variant of toward, like forwards/upwards (37932, 37941: spelling UK), not a grammatical form. | kind spelling, region UK |
| 27 | skimmed milk 17959 | 64699 |  | A different word form used in the UK rather than a spelling; regional fits better. | kind regional |
| 28 | choc chip 18138 | 18137 |  | A clipped short form, not the UK word: UK players say chocolate chip too. As regional UK it replaces the root for UK players. | kind abbreviation |
| 29 | loo roll 23144 | 23138 |  | The UK display alias is the colloquial loo roll (fam 3) while the standard UK word toilet roll (65858, fam 1) is a synonym. Swap kinds. | kind synonym |
| 30 | toilet roll 65858 | 23138 |  | Standard UK everyday word; should be the UK regional alias instead of loo roll. | kind regional |
| 31 | sleeping policeman 38429 | 38427 |  | Colloquial; UK everyday word is speed bump/speed hump. Should not be the UK display alias. | kind synonym |
| 32 | bricky 32969 | 32956 |  | Slang, not the dialect's standard word (UK says bricklayer). | kind synonym |
| 33 | flares 24328 | 24327 |  | Bell-bottoms is also standard in the UK; flares is a UK variant rather than the UK replacement word. | kind synonym |
| 34 | nought 29187 | 29418 |  | UK says zero as much as nought; as regional UK it would replace zero for UK players. Also fam 3 is high for UK adults. | kind synonym, fam 2 |
| 35 | DPhil 34952 | 34934 |  | Not an abbreviation of PhD; Oxford's own name for the degree. | kind synonym |
| 36 | alight [train] 48187 | 48186 |  | formal synonym used in announcements, not the UK everyday word for disembark | kind synonym |
| 37 | tripper 48162 | 48161 |  | UK says day tripper (the root); tripper is a short form, not the UK display word | kind abbreviation |
| 38 | tavla 46264 | 46263 |  | the Turkish name of the game (tawla is the Arabic one): a translation, not a spelling | kind translation |
| 39 | gyros 53313 | 19019 |  | gyros is the Greek singular name (common in UK), not an English plural | kind translation |
| 40 | nicoise 67872 | 53273 |  | Not a spelling of 'salade niçoise': it is a short form (and plain); kind should be abbreviation | kind abbreviation |
| 41 | steel-toes 65833 | 24455 |  | Clipped short form of 'steel-toe boots' (like lace-ups 65832, marked abbreviation), not a synonym | kind abbreviation |
| 42 | glass paper 66609 | 4802 |  | UK says 'sandpaper' too; as the UK display (regional) alias the game would show 'glass paper' to UK players. A UK-specific variant only | kind synonym |
| 43 | sitting room 66222 | 24071 |  | 'Living room' is the standard UK word as well; 'sitting room' is a UK variant, not the dialect's display word | kind synonym |
| 44 | strongroom 66239 | 33919 |  | UK banks have 'vaults' too; strongroom is a UK variant, not the dialect's everyday word (fam 4 vs root 2) | kind synonym |
| 45 | backcloth 66709 | 12279 |  | UK theatre and everyday speech say 'backdrop'; backcloth is a rarer UK variant (fam 4), not the display word | kind synonym |
| 46 | draughtboard 66326 | 38905 |  | Root is linked in patterns and square things, where the UK word is 'chequerboard' (no entry exists), not 'draughtboard'; draughtboard fits only the game-board sense | kind synonym |
| 47 | squared paper 66621 | 25581 |  | UK uses 'graph paper' as well; squared paper is a UK variant rather than the dialect's only word | kind synonym |
| 48 | physician 67397 | 3448 |  | Not a strict synonym: in UK usage a physician is a specialist in internal medicine (not a surgeon or GP); 'doctor' also means PhD. Near-synonym, should be its own entry (group where needed) or stay only with Simon's OK | make it its own root (or drop it) |

## C. Region tags

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 49 | buffers 2890 | 47691 |  | plural form tagged UK | region none |
| 50 | cell 65783 | 7325 |  | 'cell' for a phone is US usage, untagged (mobile is the UK side) | region US |
| 51 | caesarean 3551 | 3550 |  | UK spelling of cesarean (3549), untagged | region UK |
| 52 | frying pan 19807 | 19808 |  | Frying pan is everyday US English as well as UK; not a UK-only word. | kind synonym, region none |
| 53 | specs 24784 | 24782 |  | Informal 'specs' is used in the US too; not UK-only. | region none |
| 54 | Battenburg 20271 | 20270 |  | Root Battenberg cake is itself UK (region UK); a UK-tagged spelling alias of a UK root breaks 'none of a dialect when the root is that dialect's word'. | region none |
| 55 | cracker 25248 | 25231 |  | 'Crackers' for firecrackers is mainly Indian English. | region IN |
| 56 | school coach 46903 | 2655 |  | UK says school bus too; school coach is not the UK word for a yellow school bus | delete the alias |
| 57 | brace position 47337 | 47338 |  | brace position is the standard term in the US as well (FAA); not a UK regional word (arguably the better root) | kind synonym, region none |
| 58 | cachous 59461 | 18265 |  | cachous for silver cake balls is Australian/NZ usage; UK says dragées or silver balls | region AU/NZ |
| 59 | purty 39443 | 39442 |  | US (Southern) dialect spelling, untagged | region US |
| 60 | bark [ship] 59142 | 59138 |  | bark is the US spelling of barque | region US |
| 61 | prang [crash] 67220 | 2641 |  | Also standard Australian/NZ slang | region UK/AU/NZ |

## D. Familiarity

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 62 | binman 4126 | 4125 |  | fam 3 vs 23988 bin man fam 2 (same word); likewise 4130 garbageman 3 vs 23989 garbage man 2 | fam 2 |
| 63 | candyfloss 66188 | 628 |  | fam 1, easier than candy floss 629 (fam 2) and root (2); it is a spelling of 629 | kind spelling, fam 2 |
| 64 | taxi rank 13899 | 67180 |  | fam 4 too hard; most UK adults know it | fam 3 |
| 65 | secretary 64797 | 4708 |  | fam 3 rates the common word; the desk sense is specialist | fam 4 |
| 66 | iron curtain 12292 | 12291 |  | fam 3 rates the political sense; the theatre sense is specialist | fam 4 |
| 67 | Thai jasmine 18688 | 62895 |  | Fam 1 is too easy for 'Thai jasmine' (rice) as a name. | fam 3 |
| 68 | Demons [AFL club] 46400 | 46399 |  | fam 3 for an AFL club nickname; root fam 4 (other club nicknames are 4) | fam 4 |
| 69 | rapeseed 40098 | 40099 |  | rapeseed is an everyday UK word (fields, rapeseed oil); fam 4 too high, should not be rarer than canola | fam 3 |
| 70 | snow globes 45886 | 25685 |  | plural easier (1) than its root (2) | fam 2 |
| 71 | farebox 60628 | 46920 |  | farebox is the common US spelling; fam 5 vs root 3 too high | fam 3 |
| 72 | breve [double whole note] 65923 | 11177 |  | Musical term known mainly to musicians; fam 3 is too easy for a general adult | fam 4 |

## E. Aliases that may not be the same thing as their root

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 73 | allotment 1874 | 1875 |  | an allotment is an individual rented plot, not a shared community garden | make it its own root (or drop it) |
| 74 | coley 1261 | 1258 |  | coley is saithe (Pollachius virens), a different fish from pollack (P. pollachius) | make it its own root (or drop it) |
| 75 | dumper 3107 | 3105 |  | a UK dumper is the small site dumper, not a dump truck | make it its own root (or drop it) |
| 76 | tie bar 4981 | 4979 |  | tie bar (clip) and tie pin (pierces the tie) are different items, not a dialect pair | make it its own root (or drop it) |
| 77 | buffet car 2884 | 2883 |  | buffet car is counter service; a dining car has table service | make it its own root (or drop it) |
| 78 | ticket inspector 2892 | 2862 |  | a ticket inspector checks tickets; not the train's conductor/guard | make it its own root (or drop it) |
| 79 | holiday home 3004 | 3002 |  | a holiday home is an owned second home (vacation home), not a rental | make it its own root (or drop it) |
| 80 | cotton wool 3778 | 39052 |  | cotton wool is the material; UK says cotton wool ball for the ball | text "cotton wool ball" |
| 81 | mountain cat 63744 | 9804 |  | 'mountain cat' is used for bobcat, lynx, cougar; not a strict synonym of Andean cat | delete the alias |
| 82 | holiday at home 2966 | 2965 |  | a loose phrase, not a fixed UK term (UK says staycation too) | delete the alias |
| 83 | knitted jumper 25746 | 4873 |  | a loose description, not a name; adds nothing beside jumper | delete the alias |
| 84 | life preserver 2829 | 2827 |  | often a ring buoy; second US alias beside life vest | kind synonym |
| 85 | devilled 66182 | 17986 |  | An adjective (devilled kidneys, devilled ham), not a name for deviled eggs. | delete the alias |
| 86 | logging [cutting trees] 30236 | 30135 |  | Logging is the activity (verb 'log'), not a form of log [wood] the piece of timber. | make it its own root (or drop it) |
| 87 | tilting 20914 | 20905 |  | Tilting is the act of jousting (verb tilt), not a form of tilt [jousting barrier]. | make it its own root (or drop it) |
| 88 | wowed 32787 | 26539 |  | Wowed is the verb 'to wow', not a form of the interjection wow. | delete the alias |
| 89 | draining board 24008 | 24007 |  | A draining board is the grooved surface beside the sink, not a dish rack (UK says dish rack/plate rack). | make it its own root (or drop it) |
| 90 | gaffer tape 23803 | 23802 |  | Gaffer tape is a different cloth tape (used in the US too); UK also says duct tape. | delete the alias |
| 91 | ear defenders 24463 | 57995 |  | Ear defenders are earmuffs, one kind of hearing protection, not the general term. | make it its own root (or drop it) |
| 92 | bootlace 25536 | 25521 |  | A bootlace is a lace for boots; UK English says shoelace for shoelace. | delete the alias |
| 93 | turn-up 24963 | 24951 |  | Turn-up is only the trouser cuff; root cuff [clothing] covers sleeve cuffs too. | kind synonym |
| 94 | washing powder 23895 | 23882 |  | Washing powder is one kind of laundry detergent; UK says detergent too (and root is also in cleaning products). | kind synonym |
| 95 | removals 24246 | 24247 |  | Removals is the business/activity; the people are removal men. Not the UK word for movers. | text "removal men" |
| 96 | cocoa tree 30015 | 16749 |  | Root cacao is in superfoods/crops as the bean/product; cocoa tree names only the plant. | delete the alias |
| 97 | top up [fuel] 46770 | 46769 |  | UK says fill up too; top up means adding a little, not filling | delete the alias |
| 98 | BEV 49248 | 49247 |  | battery electric vehicle is a subtype of electric vehicle (EV also covers plug-in hybrids) | delete the alias |
| 99 | answerphone 50002 | 4620 |  | answerphone is the answering machine (device); voicemail is the network service | kind synonym |
| 100 | bin chicken 51194 | 1116 |  | Aussie slang for the Australian white ibis only, not ibises in general | delete the alias |
| 101 | Gog 55029 | 55028 |  | Gog alone is one of the pair, not Gog and Magog (same for 55030 Magog) | delete the alias |
| 102 | Magog 55030 | 55028 |  | one of the pair, not the pair | delete the alias |
| 103 | Midi [Languedoc waterway] 65678 | 36923 |  | 'Midi' means the south of France, not the canal; not a strict synonym of Canal du Midi | delete the alias |

## F. Synonym-group members that may not be one answer

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 104 | swag [bedroll] 32142 | 32131 | outback | the bedroll grouped with swagman = swaggie (the man who carries it) | leave the group |
| 105 | dominoes 5732 | 67289 | rainy_day_fun | board game = chess = dominoes: dominoes is a tile game, a different answer from chess | leave the group |
| 106 | Kansas City ribs 17885 | 50091 | barbecue_foods | ribs + 5 kinds (spare, baby back, pork, beef, Kansas City): different cuts; rule says 4+ subtypes become a sub-theme or the weaker kinds go | leave the group |
| 107 | clouded leopard 224 | 217 | big_cats | clouded leopard (and Sunda clouded leopard) is a separate genus, not a leopard; it should be its own pair, not in the leopard group | leave the group |
| 108 | Sunda clouded leopard 7765 | 217 | big_cats | as clouded leopard: regroup with clouded leopard | leave the group |
| 109 | smidgen 19978 | 19954 | recipe_amounts | dash = pinch = smidgen are distinct recipe measures (1/8, 1/16, 1/32 tsp) in a theme of amounts | leave the group |
| 110 | anti-poaching 32277 | 32266 | conservation_words | poaching and anti-poaching are opposites (rule: not a group) | leave the group |
| 111 | barrier reef island 31016 | 30993 | island_types | barrier island (sand) = barrier reef island = reef island (coral) mixes two island types; reef island and barrier reef island could pair, barrier island apart | leave the group |
| 112 | freezing rain 31299 | 31296 | snow_and_ice | verglas is the ice glaze that freezing rain leaves: a word and its result | leave the group |
| 113 | Inca Trail 32160 | 20433 | andes | the empire and the trek are different things (a longer name built on a member) | leave the group |
| 114 | Tongariro Crossing 48696 | 37638 | new_zealand_landmarks | the mountain/park and the walk are different things | leave the group |
| 115 | Far North Queensland 36260 | 36239 | australian_states_and_regions | a region and its part (rule: not a group) | leave the group |
| 116 | Castile and León 36354 | 36342 | spanish_regions | Castile = Castile and León = Old Castile = New Castile joins different regions (New Castile is roughly Castilla-La Mancha, a separate member) | leave the group |
| 117 | mail slot 35174 | 38221 | post_office | mailbox [postbox] (street box) and mail slot (door letterbox) are different things | leave the group |
| 118 | bartering 57485 | 34135 | street_market | haggling (bargaining over price) and bartering (swapping goods) are different | leave the group |
| 119 | sun visor [car] 46846 | 46845 | car_accessories | the windscreen sunshade (accessory) and the built-in sun visor flap are different things | leave the group |
| 120 | snakeboard 48065 | 48069 | scooters_and_skates | a wave board is a caster board; a snakeboard (two footplates on a bar) is a different board | leave the group |
| 121 | deck chair 30738 | 25810 | beach_vacation | sun lounger and deck chair are different seats (elsewhere deck chair = steamer chair, chaise longue = sun lounger) | leave the group |
| 122 | Lyft 47027 | 47026 | taxis_of_the_world | rideshare = Uber = Lyft joins two different companies in a theme of examples (rule: brands are separate members there) | leave the group |
| 123 | Al-Aqsa Mosque 37369 | 2489 | middle_eastern_buildings | mosque + 4 named mosques (Blue, Al-Aqsa, Sheikh Zayed, Umayyad): different buildings, 4+ subtypes | leave the group |
| 124 | rib [bone] 3247 | 14244 | torso | rib cage and one rib: whole and part (rule: not a group) | leave the group |
| 125 | neck wallet 48847 | 48761 | travel_accessories | money belt and neck wallet are different items with the same use | leave the group |
| 126 | joint [drug] 50267 | 15480 | illegal_drugs | a joint is a rolled cigarette of the drug, not the drug itself | leave the group |
| 127 | kith 3971 | 3950 | family_and_friends | kith means friends and neighbours, not kin; grouped with kin = kinfolk = next of kin | leave the group |
| 128 | BFF 3923 | 3922 | words_for_friend | words_for_friend is a theme of synonyms, which takes no groups (rule); its three groups (best friend = BFF; pals = chum = friend; buddy = bosom buddy) should go | leave the group |
| 129 | steam engine 2853 | 2850 | industrial_revolution | group locomotive = engine = steam engine = steam locomotive: the (stationary) steam engine is a different thing from the locomotive | leave the group |
| 130 | Scottish Gaelic 59441 | 7532 | celtic_languages | Scottish Gaelic and Irish are different Celtic languages, grouped as one answer (with ambiguous 'Gaelic') | leave the group |
| 131 | Eid al-Adha 5159 | 5116 | religious_festivals | Eid al-Adha and Eid al-Fitr are two different festivals (Eid = Eid al-Adha = Eid al-Fitr) | leave the group |
| 132 | Argentine peso 61161 | 306 | latin_american_currencies | Mexican peso and Argentine peso are different currencies (peso = Mexican peso = Argentine peso) | leave the group |
| 133 | boatswain mate 21279 | 21278 | navy_words | a boatswain's mate is the bosun's assistant, a different rank (also naval_people) | leave the group |
| 134 | gown [graduation] 34965 | 34964 | graduation_words | cap = cap and gown = gown = academic dress = mortarboard mixes the cap and the gown; split into cap = mortarboard and gown = academic dress | leave the group |
| 135 | LED strip 23494 | 23495 | lights_and_lamps | a strip light (fluorescent tube) is not an LED strip | leave the group |
| 136 | step [stairs] 55309 | 24068 | staircase_parts | a step is part of the stairs, not the same answer | leave the group |
| 137 | salwar kameez 24439 | 24337 | indian_clothing | salwar is the trousers; salwar kameez is the whole outfit (part/whole) | leave the group |
| 138 | flower [plant] 28286 | 25100 | valentine_s_day | a bouquet is a bunch of flowers, not a flower | leave the group |
| 139 | Seollal 55668 | 5129 | lunar_new_year | Spring Festival (China), Tet (Vietnam) and Seollal (Korea) are each country's own festival; grouping makes them one answer | leave the group |
| 140 | Holika 55682 | 55680 | holi | Holika is the demoness; Holika Dahan is the bonfire ritual | leave the group |
| 141 | vernal 25317 | 25306 | season_words | vernal means 'of spring'; it is grouped with equinox = vernal equinox = autumnal equinox; belongs with spring = springtime if anywhere (like estival, hibernal) | leave the group |
| 142 | muleta 44951 | 44945 | bullfighting_words | the muleta is the small red cloth of the last act, a different cape from the capote | leave the group |
| 143 | Pai Gow poker 45197 | 5682 | casino_games | pai gow is a tile game; Pai Gow poker a different card game | leave the group |
| 144 | Super Leaf 61799 | 61798 | power_ups_and_pickups | the Super Leaf gives the Raccoon suit; the Tanooki Suit is a separate item | leave the group |
| 145 | Tour de France Femmes 60672 | 44295 | cycling_races | a different race whose name contains the other (rule: a longer entry built on a member is a different thing) | leave the group |
| 146 | Clara Schumann 51908 | 11406 | romantic_composers | Robert and Clara Schumann are different composers; better gloss 'Schumann' as Robert (or retext) and let both play | leave the group |
| 147 | Fanny Mendelssohn 51909 | 11407 | romantic_composers | Felix and Fanny Mendelssohn are different composers | leave the group |
| 148 | Lady Macbeth 52777 | 52765 | shakespeare_characters | Macbeth and Lady Macbeth are different characters (also characters_in_tragedies) | leave the group |
| 149 | Hacivat 22684 | 12382 | turkish_folklore | Karagöz = Karagöz and Hacivat = Hacivat joins two different characters and the pair | leave the group |
| 150 | William John Wills 54152 | 54150 | australian_explorers | Burke and Wills = Burke = Wills joins two different people and the expedition | leave the group |
| 151 | Teller [magician] 52937 | 52961 | famous_magicians | Teller is one half of Penn and Teller (part/whole) | leave the group |
| 152 | Lorenzo de Medici 22957 | 22859 | renaissance | the Medici family vs one member | leave the group |
| 153 | Amun [god] 21937 | 21927 | egyptian_gods | Ra and Amun are distinct gods; Amun-Ra is their fusion (Ra = Amun-Ra = Amun) | leave the group |
| 154 | magic [sorcery] 22404 | 6980 | wizard_words | magic = sorcery (the practice) joined with wizard = sorcerer = mage (the person); split into two groups | leave the group |
| 155 | lithium-ion battery 49598 | 49626 | battery_types | lithium (primary, non-rechargeable) and lithium-ion (rechargeable) are different battery types | leave the group |
| 156 | light purple 38625 | 7665 | shades_of_purple | purple = dark purple = light purple: dark and light are opposite shades in one answer | leave the group |
| 157 | pale orange 38649 | 2 | shades_of_orange | orange = bright orange = pale orange: different shades in one answer | leave the group |
| 158 | dark gray 38685 | 7672 | shades_of_gray | gray = light gray = dark gray: opposite shades in one answer | leave the group |
| 159 | bleu ciel 57760 | 59389 | colors_in_french | bleu marine (navy) and bleu ciel (sky blue) are different colours | leave the group |
| 160 | stonefish 8913 | 66441 | blank_fish | rockfish and stonefish are different fish (and different blank words) | leave the group |
| 161 | no cap 27221 | 27222 | gen_z_slang | cap (a lie) and no cap (no lie) are opposites; rule: an opposite is not a group, keep one | leave the group |
| 162 | mustache 14292 | 3190 | things_that_grow | hair = beard = mustache: beard and mustache are different things | leave the group |
| 163 | jump rope 5936 | 48700 | long_things | a climbing rope and a jump rope are different things | leave the group |
| 164 | hang glider 39772 | 2736 | things_that_fly | a glider (sailplane) and a hang glider are different aircraft | leave the group |
| 165 | helicopter blade 39796 | 2712 | things_that_spin | a part of the helicopter, not the helicopter | leave the group |
| 166 | hand fan 5005 | 4742 | keeping_cool | fan [electric fan] = ceiling fan = hand fan: a hand fan is not an electric fan | leave the group |
| 167 | bow tie 4946 | 4945 | striped_things | a tie and a bow tie are different things | leave the group |

## G. Roots: duplicates and which spelling is the root

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 168 | archaeologist 6856 | 6857 |  | archaeologist is the usual US spelling too (theme is 'archaeology'); rule: usual one is root, other untagged | region none |
| 169 | seagrass 1339 | 1291 |  | seagrass is the more usual spelling; root 'sea grass' carries the odd gloss [seagrass]. Swap root, drop gloss | fam 3 |
| 170 | anesthesiologist 15297 | 15296 |  | root anaesthetist is the UK spelling/word; root should be the US/neutral word with anaesthetist (UK) as alias | see note |
| 171 | trainers [shoes] 27367 | 44007 |  | Same text and sense as 24621 trainers [sneakers] (UK regional of sneakers 24620); running shoes is also said in the UK. One alias family should hold 'trainers'. | delete the alias |
| 172 | telephone booth 38363 | 35146 |  | Root telephone booth (street furniture) is the same sense as root 35146 phone booth (phone words); two roots for one sense, with UK aliases phone box / telephone box each. Merge: telephone booth becomes a synonym alias of 35146, links move. | alias of 35146, kind synonym |
| 173 | pelmet 23504 | 16038 |  | Root valance is used in both bedding (bed valance) and window coverings; pelmet is only the window sense. The root mixes two senses. | see note |
| 174 | U-lock 67997 | 25718 |  | Root 'D-lock' is the UK word and U-lock the US one; rule: the root is the US or neutral word. Swap (U-lock root, D-lock regional UK) or tag root UK | region US |

## H. Text, gloss, trademark and merges

| # | entry | root | theme | problem | proposed |
|---|---|---|---|---|---|
| 175 | wholegrains 16531 | 3857 |  | a UK spelling alias in the plural; the UK spelling of whole grain is wholegrain | text "wholegrain" |
| 176 | glace cherry 17283 | 67163 |  | UK dictionaries print glacé cherry | text "glacé cherry" |
| 177 | perspex 39007 | 39006 |  | Trademark, written Perspex; needs tm. | text "Perspex" |
| 178 | jiffy bag 29579 | 67167 |  | Trademark, usually written Jiffy bag; needs tm. | text "Jiffy bag" |
| 179 | mozzie 66206 | 1345 |  | Gloss 'skeeter' is another slang word, not a sense label; also mozzie is a clipped form (abbreviation) rather than the AU standard word. | kind abbreviation, no gloss |
| 180 | Danse Macabre [artwork] 20973 | 20972 |  | The motif is written lowercase (danse macabre); the gloss 'artwork' does not fit the root dance of death (a motif). | text "danse macabre", no gloss |
| 181 | reverse charges 35155 | 35156 |  | A verb phrase; the UK noun is reverse-charge call. | text "reverse-charge call" |
| 182 | redirect mail 24265 | 24264 |  | A verb phrase; the UK noun is mail redirection. | text "mail redirection" |
| 183 | beer mats 45898 | 23115 |  | plural under a singular root; and a beer mat is a cardboard pub coaster, UK also says coaster | kind synonym, text "beer mat" |
| 184 | jackass [black-footed] 63736 | 8243 |  | the bird's name is jackass penguin; jackass alone is the donkey/insult; gloss black-footed is cryptic | text "jackass penguin", no gloss |
| 185 | Slip n Slide 58941 | 58940 |  | brand is written Slip 'N Slide (trademark, should carry tm) | text "Slip 'N Slide" |
| 186 | Niña 47527 | 47526 |  | diacritics rule 8: the root should be Niña and Nina the plain spelling alias (swap) | see note |
| 187 | danke schon 67566 | 26764 |  | Plain form drops the umlaut to a different German word ('schon' = already); the standard plain form is 'danke schoen' | text "danke schoen" |
| 188 | break [mid-lesson pause] 66197 | 4492 |  | Gloss wrong: break is the pause between lessons (playtime), not mid-lesson | gloss "school break" |
| 189 | San Sebastian 68430 | 12776 |  | Plain form of the film festival takes the bare city name; San Sebastián [city] 56949 shares the text, so the alias needs a gloss (and the city may want its own plain alias) | gloss "film festival" |
| 190 | liquids [form] 68738 | 40460 |  | Gloss 'form' is not a sense label; use the root's sense | gloss "state of matter" |
| 191 | acrylic [plastic] 40558 | 38986 |  | two roots for one sense: acrylic [plastic] 40558 (plastics) and acrylic [material] 38986 (man_made_materials, see_through_materials); merge (duplicate / sense-twin) | alias of 38986 |
| 192 | plexiglass 39006 | 29575 |  | plexiglass (generic spelling) and Plexiglas (brand, entry text lowercase 'plexiglas') are two roots for one thing; one should be a spelling alias; also check the brand's capital | alias of 29575 |
| 193 | JPG 42487 | 42486 |  | JPG and JPEG are the same format as two roots; JPG should be an abbreviation/spelling alias of JPEG | alias of 42486 |
