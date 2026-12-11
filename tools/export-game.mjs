// Writes the game file (export format 4) from the working library: node tools/export-game.mjs [preset] [out] [--strict] [--lib <file>]
// Default: the game's preset (js/export.js GAME_PRESET, Word Safari slim since 2026-11-29: the family filters, no Zipf, the three size cuts; also named "game"), to data/export/wordlist-game-family.json in this repository (from any directory; an explicit out is relative to the current directory).
// The game's preset goes to that file however it is named (no argument, "game" or its own name); any other preset needs an out, so data/export holds the game's file alone (ISSUES T52).
// --lib <file>: export that library file instead of data/wordlist-en.project.json (e.g. a draft, with its own split points; the frequency list is still this repository's).
// --strict (in any position): exit 1 when the case lint finds issues, before anything is written.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseProject } from '../js/store.js';
import { reindex } from '../js/model.js';
import { buildExport, PRESETS, GAME_PRESET, exportName, lintLine, reportLists } from '../js/export.js';
import { parseFreq, setFreq } from '../js/freq.js';
import { caseLint } from '../js/caselint.js';
let args = process.argv.slice(2), libArg = null;
{ const i = args.indexOf('--lib'); if (i >= 0) { libArg = args[i + 1]; if (!libArg || libArg.startsWith('--')) { console.error('--lib needs a file'); process.exit(2); } args = args.filter((_, j) => j !== i && j !== i + 1); } }
const flags = args.filter(a => a.startsWith('--')), pos = args.filter(a => !a.startsWith('--'));
const bad = flags.filter(a => a !== '--strict');
if (bad.length) { console.error('Unknown option ' + bad.join(', ') + '. Options: --strict, --lib <file>'); process.exit(2); }
const preset = !pos[0] || pos[0] === 'game' ? GAME_PRESET : pos[0];
if (PRESETS[preset] && preset !== GAME_PRESET && !pos[1]) { console.error(`The preset "${preset}" is not the game's, so it needs an output file: node tools/export-game.mjs "${preset}" <out>. Only the game's preset has a default file (data/export/${exportName({}, 'family')}).`); process.exit(2); }
const out = pos[1] || fileURLToPath(new URL('../data/export/' + exportName({}, 'family'), import.meta.url));   // the game's file keeps its name wordlist-game-family.json
if (!PRESETS[preset]) { console.error('No preset ' + preset + '. Presets: ' + Object.keys(PRESETS).join(', ')); process.exit(2); }
const P = parseProject(fs.readFileSync(libArg ? path.resolve(libArg) : new URL('../data/wordlist-en.project.json', import.meta.url), 'utf8')); reindex(P);
setFreq(parseFreq(fs.readFileSync(new URL('../data/freq-en.txt', import.meta.url), 'utf8')));
if (!Object.keys(P.breaks || {}).length) console.warn('Warning: the library has no split points (breaks); the export has none.');   // the split points are in the library since v537
const { file, report } = buildExport(P, PRESETS[preset]);   // the preset as it is: Word Safari has no Zipf since library v520 (the game's generator g29 does not read it)
const c = caseLint(P), text = JSON.stringify(file);   // every kind counts
const show = () => { console.log(`${out}: ${(Buffer.byteLength(text) / 1e6).toFixed(1)} MB, library v${P.lib.version}, ${report.themesOut} themes, ${report.entriesOut} entries`); for (const n of report.notes) console.log(' ', n); for (const l of reportLists(report, PRESETS[preset].minWords ?? P.settings.minWords ?? 4, 20)) { console.log('  ' + l.title + ' (' + l.why + ')'); for (const x of l.lines) console.log('    ' + x); } console.log('  ' + lintLine(c.length)); };
if (flags.includes('--strict') && c.length) { show(); console.error('--strict: case lint found issues; nothing written.'); process.exit(1); }
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, text);
show();
