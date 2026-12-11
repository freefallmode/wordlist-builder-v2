// Data-check of a draft library against the rules the commit gate uses (tools/gate.mjs step b), while working.
// Run: npm run check -- [file] [--kind <k>] [--diff <otherFile>] [--export] [--json]
//   file       library to check (default data/wordlist-en.project.json), e.g. a scratch copy written by a batch script's --out
//   --kind k   list all issues of one kind
//   --diff f   show only issues new in file compared with f (matched by kind + theme/entry id, as the gate does), and the rules of record on
//              the diff (gate step i): every entry added or changed has status rev; an accented root keeps its plain alias (rule 8); a new
//              root has its kin judged (step 13) and every new long word has its break line (step 15)
//   --export   also run the strict export on the file (tools/export-game.mjs --strict --lib, to a temporary file) and the export contract on it
//              (tools/export-contract.mjs, GAME-CONTRACT.md; gate step h); with --diff the other file is exported too and a contract warning new
//              by identity fails, as in the gate
//   --json     machine-readable output
// Allow-list keys that match nothing (ISSUES I45; the allow lists of js/ and the baseline's accept list): on the library itself (no file named)
// every such key fails; with --diff those that matched in the other file fail (the change took away what the key was for), as in the gate;
// for a named file with no --diff the count is shown and nothing fails (the lists belong to the real library).
// Exit 0: no errors, no warning kind over tools/checks-baseline.json, no dead allow-list key, and with --diff no new error or warning and no
// diff-rule problem (and, with --export, the strict export and the export contract pass); 1 otherwise; 2 usage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { HERE, LIB, BASELINE, loadAndCheck, readBaseline, readAccept, summarize, newIssues, where, diffRules, diffRuleLines, deadKeys, unusedLine } from './checks-core.mjs';
import { checkContract, contractSummary, contractReport, readContractBaseline, newContractIssues, contractReadable, contractKey } from './export-contract.mjs';
import { plainText } from '../js/model.js';

const argv = process.argv.slice(2);
// Leave only when the output has been written. On Linux a pipe is written in the background and process.exit() at once cuts a long output short
// (on Windows the write waits): `--json` on a library with many issues is such an output (ISSUES T63).
const exitWhenWritten = code => new Promise(() => { let n = 2; const go = () => { if (!--n) process.exit(code); }; process.stdout.write('', go); process.stderr.write('', go); });
const usage = m => { console.error((m ? m + '\n' : '') + 'Usage: npm run check -- [file] [--kind <k>] [--diff <otherFile>] [--export] [--json]'); process.exit(2); };
let file = null, kind = null, diff = null, doExport = false, json = false;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--kind') { kind = argv[++i]; if (!kind) usage('--kind needs a kind'); }
  else if (a === '--diff') { diff = argv[++i]; if (!diff) usage('--diff needs a file'); }
  else if (a === '--export') doExport = true;
  else if (a === '--json') json = true;
  else if (a.startsWith('--')) usage('Unknown option ' + a);
  else if (file === null) file = a;
  else usage('One file only');
}
const named = file !== null;
file = path.resolve(file || path.join(HERE, LIB));
if (diff) diff = path.resolve(diff);
for (const f of [file, diff].filter(Boolean)) if (!fs.existsSync(f)) usage('No such file: ' + f);

const [cur, other] = await Promise.all([loadAndCheck(file), diff ? loadAndCheck(diff) : null]);
const baseline = readBaseline(), sum = summarize(cur.issues, baseline);
const fresh = other ? newIssues(cur.issues, other.issues, false, readAccept()) : null;   // errors and warnings new in the file
const dlines = other ? diffRuleLines(diffRules(other.P, cur.P, plainText, { issues: cur.issues })) : [];
const pick = list => kind ? list.filter(i => i.kind === kind) : list;
const dead = other ? deadKeys(cur.unused, other.unused) : named ? [] : cur.unused;   // allow-list keys that match nothing and count as a fault here
const deadText = () => dead.length ? `${dead.length} allow-list key${dead.length === 1 ? ' matches' : 's match'} nothing ${other ? 'here and did in the other file' : 'in the library'} (take the line out):\n${dead.slice(0, 60).map(u => '  ' + unusedLine(u)).join('\n')}${dead.length > 60 ? '\n  .. and ' + (dead.length - 60) + ' more (--json for all)' : ''}`
  : named && !other && cur.unused.length ? `allow-list keys that match nothing in this file: ${cur.unused.length} (not judged without --diff)` : 'allow-list keys: every one matches something' + (other ? ' it matched in the other file' : '') + '.';

let exp = null;
if (doExport) {
  const tmp = path.join(os.tmpdir(), `wlb-check-${process.pid}.json`);
  const r = spawnSync(process.execPath, [path.join(HERE, 'tools/export-game.mjs'), 'game', tmp, '--strict', '--lib', file], { encoding: 'utf8', maxBuffer: 256 << 20 });
  let con = null;
  if (fs.existsSync(tmp)) {
    const issues = checkContract(JSON.parse(fs.readFileSync(tmp, 'utf8'))), sm = contractSummary(issues, readContractBaseline(path.join(HERE, BASELINE))), lines = contractReport(sm);
    let fresh = [];
    if (diff) {   // the other library's export, made the same way (not strict: it is only compared with)
      const tmp2 = path.join(os.tmpdir(), `wlb-check-${process.pid}-other.json`);
      spawnSync(process.execPath, [path.join(HERE, 'tools/export-game.mjs'), 'game', tmp2, '--lib', diff], { encoding: 'utf8', maxBuffer: 256 << 20 });
      const base = fs.existsSync(tmp2) ? checkContract(JSON.parse(fs.readFileSync(tmp2, 'utf8'))) : null;
      try { fs.rmSync(tmp2, { force: true }); } catch {}
      if (base && contractReadable(base)) { fresh = newContractIssues(issues, base, readAccept()); lines.push(`new by identity against the other file's export: ${fresh.length}`, ...fresh.slice(0, 40).map(i => `  [new warn] ${i.kind}: ${i.at ? i.at + ': ' : ''}${i.msg}  (key: ${contractKey(i)})`)); }
      else lines.push('not compared by identity: the other file gave no export this checker can read');
    }
    con = { ok: !sm.errors.length && !sm.over.length && !fresh.length, lines };
  }
  try { fs.rmSync(tmp, { force: true }); } catch {}
  exp = { ok: r.status === 0, out: ((r.stdout || '') + (r.stderr || '')).trim(), contract: con };
}
const ok = !sum.errors.length && !sum.over.length && (!fresh || !fresh.length) && !dlines.length && !dead.length && (!exp || exp.ok && exp.contract?.ok);

if (json) {
  console.log(JSON.stringify({
    file, version: cur.version, ok, errors: sum.errors, warnings: sum.warn, info: sum.info,
    issues: kind ? cur.issues.filter(i => i.kind === kind) : undefined,
    diff: other ? { against: diff, version: other.version, new: pick(fresh), gone: pick(newIssues(other.issues, cur.issues)), rules: dlines } : undefined,
    unusedKeys: { count: cur.unused.length, dead: dead.map(unusedLine) },
    export: exp || undefined,
  }, null, 1));
  await exitWhenWritten(ok ? 0 : 1);
}

const line = i => `[${i.sev}] ${i.kind}: ${i.msg}${where(i) ? '  (' + where(i) + ')' : ''}`;
console.log(`${file}: library v${cur.version}${other ? `; compared with ${diff} (v${other.version})` : ''}`);
if (other) {
  const show = pick(fresh);
  console.log(show.length ? `${show.length} issue${show.length === 1 ? '' : 's'} new in the file${kind ? ' of kind ' + kind : ' (errors and warnings)'}:` : `No new ${kind ? kind + ' issues' : 'errors or warnings'} compared with the other file.`);
  for (const i of show) console.log('  ' + line(i));
  const gone = pick(newIssues(other.issues, cur.issues));
  if (gone.length) console.log(`(${gone.length} issue${gone.length === 1 ? '' : 's'} of the other file are gone here.)`);
  console.log(dlines.length ? `${dlines.length} diff-rule problem${dlines.length === 1 ? '' : 's'} (status rev, rule 8, kin, break lines):\n${dlines.map(l => '  ' + l).join('\n')}` : 'diff rules: every added or changed entry has status rev; no accented root lost its plain alias; new roots have kin judged and break lines.');
  console.log(`counts: ${sum.errors.length} errors; ${sum.over.length ? 'over baseline: ' + sum.over.map(w => `${w.kind} by ${w.over}`).join(', ') : 'all warning kinds within the baseline'}`);
} else if (kind) {
  const l = cur.issues.filter(i => i.kind === kind);
  console.log(`${l.length} ${kind} issue${l.length === 1 ? '' : 's'}:`);
  for (const i of l) console.log('  ' + line(i));
} else {
  console.log(`errors: ${sum.errors.length}`);
  for (const i of sum.errors) console.log('  ' + line(i));
  console.log('warnings (count / baseline):');
  for (const w of sum.warn) console.log(`  ${w.kind.padEnd(18)} ${String(w.n).padStart(3)} / ${w.max}  ${w.status === 'OVER' ? 'OVER by ' + w.over : w.status === 'below' ? 'OK (below baseline: lower it)' : 'OK'}`);
  const inf = Object.entries(sum.info).map(([k, n]) => `${k} ${n}`).join(', ');
  console.log(`info (not gated): ${inf || 'none'}`);
  const byKind = new Map();
  for (const i of cur.issues) if (i.sev === 'warn') (byKind.get(i.kind) || byKind.set(i.kind, []).get(i.kind)).push(i);
  for (const [k, l] of byKind) { console.log(`${k} (first ${Math.min(3, l.length)} of ${l.length}; --kind ${k} for all):`); for (const i of l.slice(0, 3)) console.log('  ' + where(i).padEnd(18) + ' ' + i.msg); }
}
if (!kind || dead.length) console.log(deadText());
if (exp) console.log(`strict export: ${exp.ok ? 'PASS' : 'FAIL'}\n${exp.out.split(/\r?\n/).slice(exp.ok ? 0 : -15, exp.ok ? 1 : undefined).map(l => '  ' + l.slice(0, 220)).join('\n')}`);
if (exp?.contract) console.log(`export contract (GAME-CONTRACT.md): ${exp.contract.ok ? 'PASS' : 'FAIL'}\n${exp.contract.lines.map(l => '  ' + l.slice(0, 220)).join('\n')}`);
console.log(ok ? 'check: OK' : `check: FAIL (${[sum.errors.length && sum.errors.length + ' errors', sum.over.length && 'over baseline: ' + sum.over.map(w => w.kind).join(', '), fresh?.length && fresh.length + ' new issues', dlines.length && dlines.length + ' diff-rule problems', dead.length && dead.length + ' dead allow-list keys', exp && !exp.ok && 'export', exp?.contract && !exp.contract.ok && 'export contract'].filter(Boolean).join('; ')})`);
await exitWhenWritten(ok ? 0 : 1);
