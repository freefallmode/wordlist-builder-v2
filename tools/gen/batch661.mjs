// Library batch v661 (Simon, 2026-12-17: "unpin color theme from Level 1"): colors loses its must level (level 1 of Easy, set in v554:
// "Set the colors theme to always be in level 1 easy"). It stays a starter theme rated 1, so the easiest levels can still pick it. Base: library v660. Rerun: 0 changes.
// Run: node tools/gen/batch661.mjs [--apply | --out <path>] [--lib <path>] [--changes <path>] [--review <path>]
import { openBatch } from './batch-lib.mjs';
const B = openBatch({ version: 661, title: 'colors no longer pinned to level 1 of Easy' });
const { sec, setT, T } = B;

sec('colors: no must levels (was [[1], [], []] since v554)');
if (T('colors').name !== 'colors') throw Error('colors is not the colors theme');
if (T('colors').mustLevels) setT('colors', 'mustLevels', null, 'unpinned from level 1 of Easy (Simon v661: "unpin color theme from Level 1"); written as no must levels'); // saved, the field is gone: the rerun leaves it
B.finish();
