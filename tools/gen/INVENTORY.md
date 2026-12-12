# tools/gen inventory

What is left in tools/gen after the second archive pass of 2026-11-30 (library v552, ISSUES U8), and why: 113 tracked files, 1.9 MB. Everything else is in git history (see the last two sections). Earlier versions of this file: `git show de23cae:tools/gen/INVENTORY.md` (after the first pass), `git show bc6e646:tools/gen/INVENTORY.md` (the full audit of v366, a row for every file).

Rule for what stays: a file stays when a live doc, script, `js/` or `tools/*.mjs` file tells the reader to run, read or copy it, or a live script reads it. A mention in a historical sentence ("v413 moved ...") is not a reason to keep a file.

## Library batches (templates)

| files | why |
|---|---|
| batch-lib.mjs | the shared code of the batch scripts from v657 on (ISSUES G11): the latest batch script reads it, the gate reruns that script when it changes |
| batch548.mjs to batch552.mjs, with their -changes.txt, -review.txt and -notice.txt; batch549-fixes.json and batch551-data.json (read by their scripts) | the latest batches: CLAUDE.md and LIBRARY-RULES.md say to copy the shape of the latest one, and `tools/gen/batch*-changes.txt` is where to grep for Simon's earlier decisions (older ones: `git grep -i '<word>' de23cae -- 'tools/gen/batch*-changes.txt'`) |

A new batch adds `batchNNN.mjs` and its companion files here. Archive the older ones from time to time, the same way.

## Pipeline scripts (live; read only `js/` and `data/`)

| script | use |
|---|---|
| style-case, propword-exceptions | the two idempotent checks the gate runs after every library change (tools/gate.mjs step d; both must report 0 changes) |
| find-word | shows existing entries of a text (LIBRARY-RULES section 3, BRIEF-depth3, BRIEF-rest) |
| lint-show | case-lint issues (js/export.js `lintLine`, CAPITAL-RULE and the creation briefs) |
| plaincheck | accented roots with no plain spelling alias, the older gaps (LIBRARY-RULES rule 8; js/model.js and tools/checks-core.mjs point at it). Run from the repo root: `node tools/gen/plaincheck.mjs <out.txt>` |
| brk-offensive | line-break points that leave an offensive piece, written to brk/offensive-fix.txt (LIBRARY-RULES section 5) |
| offensive-list-make | rebuilds js/offensive-words.js from the source lists given as arguments (LIBRARY-RULES section 5, DESIGN-entries 3.8) |
| rec-make / rec-apply | recognisability review of names; state in rec/done.json; tools/apply-words.mjs points at both |
| ident-make / ident-apply, regtag-make / regtag-apply | scripts of BRIEF-ident and BRIEF-regtag |
| list-depth, list-topup | list a depth-3 / rest chunk, thin themes (DESIGN.md 12, BRIEF-depth3, BRIEF-rest, BRIEF-topup) |
| audit-make / audit-apply, recon-make / recon-apply | single unlabelled entries in unrelated roots, and same-text groups for reconcile (DESIGN.md 12, recon/BRIEF.md, recon/AUDIT-BRIEF.md); audit-make reads recon/audited-ids.json |
| near-dups2, near-fix | near-duplicate pairs in a theme, fold reviewed pairs into aliases (DESIGN.md 12) |
| syn3-make / syn3-apply | synonym groups; the depth3 and topup briefs point at them for later runs (they create syn3/ on a run) |
| stats | library summary (DESIGN.md 12) |
| animals.mjs, food-drink.mjs | worked examples of generated word modules, named by BRIEF-depth3 and tools/apply-words.mjs |

## Briefs

Current: BRIEF-depth3, BRIEF-rest, BRIEF-topup, BRIEF-rec, BRIEF-ident, BRIEF-regtag, CAPITAL-RULE, brk/BRIEF-brk, recon/BRIEF, recon/AUDIT-BRIEF.

## Open reviews and records

- review-aliases.md: the alias and synonym-group judgement calls (v545-v547); the rest still wait for Simon.
- review-shown.md: the shown-text and name-word allowance judgement calls (v549); closed, applied in v550-v551.
- review-bwj-themes.md: new theme ideas from Bubble Word Jam; closed: group A and the 8 hard pools of group B were made at v529; the rest of B and C were not picked (ideas only).
- words-evidence-2026-11-20.txt: dictionary evidence for settled case calls; LIBRARY-RULES section 7 points at it from a settled point.

## State and lists

- rec/done.json (read by rec-make, rec-apply and tools/apply-words.mjs), recon/audited-ids.json (read by audit-make), regtag/done.json (read by regtag-make and regtag-apply).
- brk/in-N.txt and out-N.txt (the v315 break-point pass; tools/brk-merge.mjs reads `in-N` by default; new work uses `todo-N`).
- leak/.gitignore (ignores the untracked `.scratch-*` files still on disk in leak/; kept so they do not show up as new files).
- tools/gen/.tmp/ is untracked scratch (old library snapshots); not part of the repository, left as it is (G2, Simon).

## Archived 2026-11-30 (U8): restore with `git checkout de23cae -- <path>`

776 tracked files, 21.0 MB (the list is in the commit that records the deletion; any path also reads with `git show de23cae:tools/gen/<path>`).

- Applied library batches v375 to v547: batchNNN.mjs (173) with their -changes.txt (173, 6.2 MB), -review.txt (146), -review-tail.txt (72), -notice.txt (90) and data files (-actions-N, -themes-N, -kin-N, -fixes, -ops, -roots, -unset, -unlink, -extra .json; -pairs, -sections, -notes .txt; batch433-scan.mjs).
- Finished passes, with their inputs and answers: kin400/ (the v400 kin pass: brief, chunks, decisions, overrides), offensive/ and offensive-make.mjs (the v432 full pass), julia/ and julia409-* (Julia's branch replayed at v409) with julia-integration-report.md, famscan.mjs and famscan397.tsv (I22), plaincheck395-397.txt, names406-*.tsv, evidence392-*.txt, regional-linked-aliases.tsv (v412-v413), underrated-72.txt (W11).
- Finished reviews and plans: review-members.md (applied v538-v542), review-julia-v460-v473, -v476-v491, -v494-v510 (fix batches v474, v492, v511), review-lang-themes.md (v521-v522), review-checks-correctness.md and review-checks-coverage.md (the v411 check reviews), plan-dead-death.md (v530), plan-people-kinds.md (v523), word-family-spec-draft.md (adopted; DESIGN-entries 3.7 holds the rule), BRIEF-tidy-group.md (TIDY-UP step 3, done).
- Notices and messages sent to the game: notice-v433-v439, notice-v440-v454, notice-v456-v458, notice-game-preset-slim, reply-ws-v454, ws-questions-2026-11-20.md (answered; GAME-CONTRACT.md holds the result).

## Archived 2026-11-17 (G1): restore with `git checkout bc6e646 -- <path>`

1,393 tracked files, 25.6 MB: the applied generation batches (d3-*, d45-*, t-N, r-*, easy-N and the level-2 root batches), about 190 one-off scripts of finished passes, their inputs, answers and logs by directory, 32 superseded or finished-pass briefs, and the accidentally tracked scratch files (G5). Detail: `git show de23cae:tools/gen/INVENTORY.md`.
