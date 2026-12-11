// Entries that contain an offensive word but are not offensive, so the offensive-word check (js/validate.js) does not report them:
// a phrase that names something harmless (witch hazel, devil ray, volume knob), DESIGN-entries.md 3.8.
// Key: the entry id. Add a line only with Simon's approval, with the text as a comment.
// A key that keeps nothing off the list any more (its entry or theme is gone, or the check no longer reports it) fails `npm run check` and
// the gate: take the line out in the change that makes it so (ISSUES I45).
export const OFFENSIVE_OK = new Set([
  57190,   // Lesbos (Greek islands): read as the plural of "lesbo" (Simon, 2026-11-22)
  1198,   // thorny devil: harmless phrase, names a lizard (batch 432)
  1883,   // water butt: harmless phrase, rain barrel (batch 432)
  2767,   // flaps: aircraft flaps; harmless meaning comes first (batch 432)
  5580,   // tent pegging: equestrian sport; pegging means tent peg (batch 432)
  5660,   // craps: dice game; craps not read as crap (batch 432)
  8802,   // devil ray: harmless phrase (brief example) (batch 432)
  10038,   // giant beaver: phrase names an extinct animal (batch 432)
  10173,   // beaver dam: phrase names an animal home (batch 432)
  14954,   // skin prick test: medical test; prick means pin-prick (batch 432)
  15452,   // cigarette butt: harmless phrase, cigarette end (batch 432)
  15613,   // devil's claw: names a plant remedy (batch 432)
  15688,   // witch hazel: harmless phrase (brief example) (batch 432)
  15754,   // bloody show: medical term; bloody literal not a swear (batch 432)
  15771,   // heel prick: newborn blood test; prick means pin-prick (batch 432)
  24916,   // fingering weight: knitting yarn weight (batch 432)
  30763,   // prick out: gardening verb; prick means pierce (batch 432)
  30893,   // dust devil: harmless phrase (brief example) (batch 432)
  35267,   // volume knob: harmless phrase (brief example) (batch 432)
  41083,   // focus knob: harmless phrase, microscope part (batch 432)
  41100,   // adjustment knob: harmless phrase, microscope part (batch 432)
  41372,   // beaver moon: names a full moon (batch 432)
  45199,   // craps table: casino table; craps not read as crap (batch 432)
  46860,   // mud flaps: harmless phrase, car part (batch 432)
  47882,   // spoke nipple: bicycle part; nipple not anatomical (batch 432)
  48517,   // pegging loop: tent part; pegging means tent peg (batch 432)
  51582,   // tone knob: harmless phrase, guitar part (batch 432)
  55485,   // beaver hat: names a hat made of beaver fur (batch 432)
  59559,   // arroz negro: Spanish: black rice (brief example) (batch 432)
  59744,   // wali wa nazi: Swahili: coconut rice (brief example) (batch 432)
  60228,   // devil's club: names a plant (batch 432)
  60293,   // devil's coach horse: names a beetle (batch 432)
  40581,   // meths: methylated spirits; read as the plural of meth (batch 432)
  // dead and death: dead means stopped, exact or worn out, or a living thing named for death (Simon, 2026-11-28, v530: "flag the death sense only")
  46731,   // dead end
  47475,   // dead calm
  47609,   // dead ahead
  39523,   // dead weight
  68658,   // dead battery
  23284,   // dead batteries
  35153,   // dead zone (phone signal)
  50193,   // dead zone (game stick)
  35281,   // dead air
  35176,   // dead letter
  25735,   // dead latch
  30148,   // dead leaves
  25440,   // dead of night
  26708,   // dead metaphor
  33839,   // dead drop
  61156,   // dead letter box
  6756,   // dead reckoning
  34037,   // dead presidents
  34091,   // dead cat bounce
  50877,   // play dead
  42883,   // dead ball
  42921,   // dead ball line
  44262,   // sudden death
  8525,   // death adder: names a snake
  30322,   // death cap: names a fungus
  9005,   // death watch beetle: names a beetle
  8968,   // dead man's fingers: names a seaweed
  16022,   // dead to the world: fast asleep (Simon, v530: allow)
  49666,   // Death Star: names a fictional object, like the exempt names (Simon, v530: allow)
  39713,   // corpse flower: names a plant (Simon, v530)
  63331,   // corpse (resting position): a yoga pose (Simon, v530)
]);
