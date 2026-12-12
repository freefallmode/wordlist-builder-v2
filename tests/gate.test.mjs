// The gate, run on a small repository made for the test. The slowest test by far, so it has a file of its own and runs beside the others (ISSUES E13).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseOutline } from '../js/outline.js';
import { newProject, addEntry, reindex, deleteEntry } from '../js/model.js';
import { serializeProject, parseProject } from '../js/store.js';
import { tree, project } from './helpers.mjs';

// The gate had no test (ISSUES T56). It is run here as it runs for a commit and for a push, on a small repository made for the test: this
// project's js/ and tools/ as they are, a library of two themes, and in place of this file a test file of one line, so the gate's own step a
// does not start these tests again. The two check scripts of step d are tied to the real library's entry ids and are stood in for.
test('T56: the gate itself, on a small repository: what passes, what fails at which step, what needs approval; for a push, a commit and the working tree', async t => {
  const T0 = Date.now(), times = []; let last = T0; const lap = what => { times.push(`${what} ${((Date.now() - last) / 1000).toFixed(1)} s`); last = Date.now(); };
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync: read, readdirSync, rmSync, cpSync, appendFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join, dirname } = await import('node:path'); const { spawnSync, execFile } = await import('node:child_process');
  const { stampSave } = await import('../js/store.js');
  const REPO = fileURLToPath(new URL('..', import.meta.url)), d = mkdtempSync(join(tmpdir(), 'wb-gate-'));
  const LIB = 'data/wordlist-en.project.json', EXP = 'data/export/wordlist-game-family.json', BL = 'tools/checks-baseline.json';
  const env = { ...process.env }; for (const k of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GITHUB_ACTIONS']) delete env[k];   // the gate's npm test is a run of its own; a hook's git variables would point at this repository
  const put = (f, text) => { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), text); };
  const git = (...a) => { const r = spawnSync('git', ['-c', 'user.name=gate test', '-c', 'user.email=gate-test@example.invalid', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=' + join(d, 'no-hooks'), ...a], { cwd: d, env, encoding: 'utf8' }); assert.equal(r.status, 0, 'git ' + a.join(' ') + ': ' + r.stderr); return r.stdout; };
  const exportNow = () => { const r = spawnSync(process.execPath, ['tools/export-game.mjs'], { cwd: d, env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
  let onCI = false;   // one gate is run as GitHub Actions runs it: its failed steps are annotations of the run (ISSUES T62)
  const gate = (...a) => new Promise(res => execFile(process.execPath, [join(d, 'tools', 'gate.mjs'), ...a], { cwd: d, env: onCI ? { ...env, GITHUB_ACTIONS: 'true' } : env, encoding: 'utf8', maxBuffer: 1 << 26 }, (err, out, errOut) => res({ status: err ? err.code : 0, out: out + errOut })));
  // a change to the library as a batch makes it: the entries, the version, the export (each can be left out, to make the fault)
  const lib = (fn, { bump = true, exp = true } = {}) => { const Q = parseProject(read(join(d, LIB), 'utf8')); reindex(Q); fn(Q); reindex(Q); if (bump) stampSave(Q); put(LIB, serializeProject(Q)); if (exp) exportNow(); };
  const peach = status => Q => addEntry(Q, 'peach', { fam: 1, typ: { fruits: 1 }, status });
  const PASS = /gate: PASS: 9 passed, 0 failed, 0 warnings/;
  try {
    cpSync(join(REPO, 'js'), join(d, 'js'), { recursive: true });
    for (const f of readdirSync(join(REPO, 'tools')).filter(f => f.endsWith('.mjs'))) put('tools/' + f, read(join(REPO, 'tools', f)));
    put('package.json', read(join(REPO, 'package.json')));
    for (const f of ['tools/gen/style-case.mjs', 'tools/gen/propword-exceptions.mjs']) put(f, "console.log('0 changes');\n");
    put('tests/core.test.mjs', "import test from 'node:test';\ntest('stand-in', () => {});\n");
    // stand-ins for the batch scripts: an old one with its own copy of the code, and two that read the shared code (ISSUES G11)
    put('tools/gen/batch-lib.mjs', 'export const changes = 0;\n'); put('tools/gen/batch1.mjs', "console.log('7 changes');\n");
    for (const n of [2, 3]) put(`tools/gen/batch${n}.mjs`, "import { changes } from './batch-lib.mjs';\nconsole.log(changes + ' changes');\n");
    put('README.md', 'a small repository for the gate test\n');
    put('data/freq-en.txt', '60 red blue green\n50 gold pink grey gray date\n45 fig plum pear kiwi lime peach\n');
    put(BL, JSON.stringify({ warn: {}, contract: {}, accept: [] }));
    const P = newProject(); P.themes = parseOutline('Things:\n  fruits\n  colors\n').themes; for (const t of P.themes) { t.pop = 2; t.ident = 2; }
    for (const w of ['fig', 'plum', 'pear', 'kiwi', 'lime', 'date']) addEntry(P, w, { fam: 1, typ: { fruits: 1 }, status: 'rev' });
    for (const w of ['red', 'blue', 'green', 'pink', 'gold']) addEntry(P, w, { fam: 1, typ: { colors: 1 }, status: 'rev' });
    const gray = addEntry(P, 'gray', { fam: 1, typ: { colors: 1 }, status: 'rev', region: ['US'] });   // the export needs both dialects
    addEntry(P, 'grey', { fam: 1, status: 'rev', region: ['UK'], aliasOf: gray.id, aliasKind: 'spelling' });
    const blind = addEntry(P, 'venetian blind', { fam: 2, typ: { colors: 2 }, status: 'rev' });   // venetian is written with a capital: a key of LOWER_OK keeps the warning off (ISSUES I45)
    put('js/caselint-words.js', read(join(REPO, 'js/caselint-words.js'), 'utf8').replace('export const LOWER_OK = new Set([', 'export const LOWER_OK = new Set([\n  ' + blind.id + ', // venetian blind (the gate test)'));
    reindex(P); stampSave(P); put(LIB, serializeProject(P)); exportNow();
    git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'start'); lap('the repository');

    // one commit each, on a branch of its own off the start: the gate is asked as the pre-push hook and CI ask it (--base, --head)
    const CASES = [
      ['a note only: nothing to check', () => put('README.md', 'changed\n'), 0, [/1 changed file, none under data\/, no code or tests; nothing to check\./]],
      ['a library change as a batch makes it: every step runs and passes', () => lib(peach('rev')), 0, [/2 relevant/, PASS, /library version bumped \(.*\n\s+v2 -> v3/, ...'abcdefhij'.split('').map(id => new RegExp(`\\[PASS\\] ${id}\\. `))]],
      // five faults in one commit: an entry added without status rev and linked to a theme that does not exist, no new version, the old export,
      // a check script with changes left; and a raised baseline, which is allowed but shown for approval
      ['a commit with five faults: each step that should fail does', () => { lib(Q => { peach('gen')(Q).typ.orchard = 1; }, { bump: false, exp: false }); put('tools/gen/style-case.mjs', "console.log('2 changes');\n"); put(BL, JSON.stringify({ warn: { long: 3 }, contract: {}, accept: [] })); }, 1,
        [/\[FAIL\] b\. [^\n]*\n[^]*?error bad-theme: 1/, /\[FAIL\] d\. [^\n]*\n\s+style-case\.mjs 2 changes/, /\[FAIL\] e\. committed export is current/, /\[FAIL\] f\. [^\n]*\n[^\n]*must bump lib\.version/, /\[FAIL\] i\. [^\n]*\n[^]*?"peach" was added but has status "gen"/,
          /\[WARN\] j\. [^\n]*\n\s+!! needs Simon's approval: tools\/checks-baseline\.json warn\.long: 0 -> 3/, /\[PASS\] a\. npm test/, /gate: FAIL: \d passed, \d failed \([a-j, ]+\), 1 warning/]],
      // the word leaves the library and its key stays; and a key is added that matches nothing (ISSUES I45)
      ['an allow-list key left behind, and one added that matches nothing: step b fails on both', () => { lib(Q => deleteEntry(Q, Q.entries.find(e => e.text === 'venetian blind'))); put('js/family-allow.js', read(join(d, 'js/family-allow.js'), 'utf8').replace('export const FAMILY_OK = new Set([', "export const FAMILY_OK = new Set([\n  '900001|900002', // no such entries")); }, 1,
        [new RegExp(`\\[FAIL\\] b\\. [^\\n]*\\n[^]*?2 allow-list keys match nothing[^]*?js/family-allow\\.js FAMILY_OK: '900001\\|900002'\\n\\s+- js/caselint-words\\.js LOWER_OK: \\d+\\n`), /\[WARN\] j\. [^\n]*\n\s+!! needs Simon's approval: js\/family-allow\.js FAMILY_OK: 1 key added/, /gate: FAIL: \d passed, 1 failed \(b\), 1 warning/]],
      // the shared code of the batches changes and no batch script does: the latest script that reads it is rerun, the others are not (ISSUES G11)
      ['the shared batch code changes: the latest batch script that reads it is rerun', () => put('tools/gen/batch-lib.mjs', 'export const changes = 4;\n'), 0,
        [/1 relevant \(tools\/gen\/batch-lib\.mjs\)/, /\[WARN\] g\. [^\n]*\n\s+batch3\.mjs: 4 changes\n/, /gate: PASS: \d passed, 0 failed, 1 warning/]],
      ['a failing test: the tests only, and they fail', () => put('tests/core.test.mjs', "import test from 'node:test';\nimport assert from 'node:assert';\ntest('stand-in', () => assert.equal(1, 2));\n"), 1, [/no validation, export or gate code: the tests only \(tests\/core\.test\.mjs\)/, /gate: FAIL: 0 passed, 1 failed \(a\)/]],
    ];
    CASES.forEach(([name, change], i) => { git('checkout', '-q', '-b', 'c' + i, 'main'); change(); git('add', '-A'); git('commit', '-q', '-m', name); });
    git('checkout', '-q', 'main');
    // as the pre-commit hook asks (--staged): what is staged is judged. Here the export alone was changed (ISSUES T44).
    { const X = JSON.parse(read(join(d, EXP), 'utf8')); X.entries.text[0] = 'figg'; put(EXP, JSON.stringify(X)); git('add', '-A'); } lap('four commits and a staged change');
    const [staged, ...got] = await Promise.all([gate('--staged'), ...CASES.map((c, i) => { onCI = i === 2; try { return gate('--base', 'main', '--head', 'c' + i); } finally { onCI = false; } })]); lap('five gates at once');
    git('reset', '-q', '--hard');
    // a base that is no commit, or an option the gate does not know, stops it with exit 2 before anything runs
    { const g = await gate('--base', 'no-such-ref-zzq'); assert.equal(g.status, 2, g.out); assert.match(g.out, /gate: no commit no-such-ref-zzq/); }
    { const g = await gate('--what'); assert.equal(g.status, 2, g.out); assert.match(g.out, /Usage: node tools\/gate\.mjs/); }
    // the commit with five faults ran as on CI: one annotation for each failed step, on one line, and none anywhere else
    assert.deepEqual(got[2].out.split('\n').filter(l => l.startsWith('::error ')).map(l => l.match(/^::error title=library gate, step (\w)::/)?.[1]), ['b', 'd', 'e', 'f', 'i']);
    assert.match(got[2].out, /^::error title=library gate, step b::Checks [^\n]*%0A[^\n]*error bad-theme: 1/m); assert.ok(!got.some((g, i) => i !== 2 && /^::error /m.test(g.out)) && !/^::error /m.test(staged.out));
    CASES.forEach(([name, , status, res], i) => { assert.equal(got[i].status, status, name + ':\n' + got[i].out); for (const re of res) assert.match(got[i].out, re, name); });
    assert.equal(staged.status, 1, staged.out); assert.match(staged.out, /gate: index vs HEAD \(base [0-9a-f]{7}\): 1 changed files, 1 relevant/); assert.match(staged.out, /gate: FAIL: 7 passed, 2 failed \(e, f\)/); assert.match(staged.out, /the library is unchanged but data\/export\/wordlist-game-family\.json changed/);
    // as npm run gate asks: the working tree, with a file git does not know yet
    put('js/new-note.js', '// not imported by anything\n'); appendFileSync(join(d, 'js/validate.js'), '\n// a comment\n');
    { const g = await gate(); assert.equal(g.status, 0, g.out); assert.match(g.out, /gate: working tree vs HEAD \(base [0-9a-f]{7}\): 2 changed files, 1 relevant \(js\/validate\.js\)/); assert.match(g.out, PASS); lap('working tree'); }
  } finally { rmSync(d, { recursive: true, force: true, maxRetries: 5 }); t.diagnostic(times.join(', ')); }
});
