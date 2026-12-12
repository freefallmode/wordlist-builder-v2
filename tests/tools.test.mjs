// The tests that start the project's tools as programs (the export tools, the server, the guard, the batch script): they wait for other
// processes, so they run in a file of their own beside tests/core.test.mjs (ISSUES E13). Nothing here changes a list the checks share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { addEntry, reindex, deleteEntry } from '../js/model.js';
import { serializeProject, parseProject } from '../js/store.js';
import { buildExport, GAME_PRESET } from '../js/export.js';
import { setKin } from '../js/model.js';
import { tree, project, withDialects } from './helpers.mjs';

test('the export-contract CLI runs when it is reached through a link (ISSUES T36: it printed nothing and exited 0)', async () => {
  const { tmpdir } = await import('node:os'), { join } = await import('node:path'), { spawnSync } = await import('node:child_process'), { mkdtempSync, symlinkSync, unlinkSync, rmdirSync } = await import('node:fs');
  const d = mkdtempSync(join(tmpdir(), 'wlb-link-')), link = join(d, 'repo');
  symlinkSync(fileURLToPath(new URL('..', import.meta.url)), link, 'junction');   // a junction on Windows, a symlink elsewhere
  try {
    const r = spawnSync(process.execPath, [join(link, 'tools', 'export-contract.mjs')], { encoding: 'utf8' });
    assert.match(r.stdout, /^export contract \(GAME-CONTRACT\.md\)/);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { try { unlinkSync(link); } catch { rmdirSync(link); } rmdirSync(d); }   // the link only, never what it points to
});

test('export-game --strict exits 1 before writing; without it (or with a clean library) the file is written', async () => {
  const { mkdtempSync, mkdirSync, cpSync, writeFileSync, existsSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'wb-exp-')), out = join(d, 'o', 'x.json');
  try {
    cpSync(new URL('../js', import.meta.url), join(d, 'js'), { recursive: true }); mkdirSync(join(d, 'tools')); mkdirSync(join(d, 'data'));
    cpSync(new URL('../tools/export-game.mjs', import.meta.url), join(d, 'tools', 'export-game.mjs')); writeFileSync(join(d, 'data', 'freq-en.txt'), '77 the\n');
    const P = project(); addEntry(P, 'zembla onion', { fam: 3, typ: { fruits: 3 }, show: { fruits: 'Zembla' } }); reindex(P);
    writeFileSync(join(d, 'data', 'wordlist-en.project.json'), serializeProject(P));
    const run = (...a) => spawnSync(process.execPath, [join(d, 'tools', 'export-game.mjs'), 'full', out, ...a], { encoding: 'utf8' });
    let r = run('--strict'); assert.equal(r.status, 1); assert.match(r.stdout, /case lint: 1 issue/); assert.ok(!existsSync(out), 'strict failure writes nothing');
    r = run(); assert.equal(r.status, 0); assert.ok(existsSync(out)); rmSync(out);
    P.entries[0].show = {}; writeFileSync(join(d, 'data', 'wordlist-en.project.json'), serializeProject(P));
    r = run('--strict'); assert.equal(r.status, 0); assert.ok(existsSync(out));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T46: export-contract --diff fails on a warning new by identity, with the count per kind inside the baseline', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const lib = (first, second) => { const P = project(); for (const t of P.themes) { t.pop = 2; t.ident = 2; } for (const w of ['fig', 'plum', 'pear', 'kiwi', 'lime', second]) addEntry(P, w, { fam: 1, typ: { fruits: 1 } });
    addEntry(P, first, { fam: 3, type: 'org', typ: { citrus: 2 } }); for (const w of ['lemon', 'orange', 'pomelo', 'citron']) addEntry(P, w, { fam: 1, typ: { citrus: 1 } });
    P.entries.sort((a, b) => (b.type === 'org') - (a.type === 'org')); return buildExport(withDialects(P, 'fruits')).file; };
  const d = mkdtempSync(join(tmpdir(), 'wb-con-'));
  try {
    const tool = fileURLToPath(new URL('../tools/export-contract.mjs', import.meta.url)), f = n => join(d, n);
    writeFileSync(f('base.json'), JSON.stringify(lib('Jaguar', 'jaguar'))); writeFileSync(f('next.json'), JSON.stringify(lib('Lotus', 'lotus')));
    const bl = extra => { writeFileSync(f('bl.json'), JSON.stringify({ warn: {}, contract: { 'contract-dup-root': 1 }, ...extra })); return f('bl.json'); };
    const run = (...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8' });
    let r = run(f('next.json'), '--baseline', bl({})); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /contract-dup-root 1\/1/);   // by the count alone it passes
    r = run(f('next.json'), '--baseline', bl({}), '--diff', f('base.json')); assert.equal(r.status, 1, r.stdout);
    assert.match(r.stdout, /new by identity against the other export: 1/); assert.match(r.stdout, /key: warn\|contract-dup-root\|entry lotus/);
    r = run(f('next.json'), '--baseline', bl({ accept: ['warn|contract-dup-root|entry lotus'] }), '--diff', f('base.json')); assert.equal(r.status, 0, r.stdout);
    r = run(f('next.json'), '--baseline', bl({}), '--diff', f('next.json')); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /new by identity against the other export: 0/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T52, T53: the export tool writes the game file for the game preset alone; the legacy tools refuse the files kept by hand', async () => {
  const { mkdtempSync, mkdirSync, cpSync, writeFileSync, existsSync, rmSync, readdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { spawnSync } = await import('node:child_process');
  const d = mkdtempSync(join(tmpdir(), 'wb-tools-'));
  try {
    cpSync(new URL('../js', import.meta.url), join(d, 'js'), { recursive: true }); mkdirSync(join(d, 'tools')); mkdirSync(join(d, 'data'));
    for (const t of ['export-game.mjs', 'apply-words.mjs', 'convert-tree.mjs']) cpSync(new URL('../tools/' + t, import.meta.url), join(d, 'tools', t));
    cpSync(new URL('../data/old-themes.txt', import.meta.url), join(d, 'data', 'old-themes.txt'));
    writeFileSync(join(d, 'data', 'freq-en.txt'), '77 the\n'); writeFileSync(join(d, 'data', 'themes.txt'), 'kept by hand\n');
    const P = project(); for (const w of ['fig', 'plum', 'pear']) addEntry(P, w, { fam: 1, typ: { fruits: 1 } }); reindex(P);
    const lib = join(d, 'data', 'wordlist-en.project.json'), text = serializeProject(P); writeFileSync(lib, text);
    const run = (tool, ...a) => spawnSync(process.execPath, [join(d, 'tools', tool), ...a], { encoding: 'utf8', cwd: d });
    // T52: "game", no argument and the preset's own name all write the game's file; another preset needs an output file
    for (const a of [['game'], [], [GAME_PRESET]]) {
      const r = run('export-game.mjs', ...a); assert.equal(r.status, 0, r.stderr);
      assert.deepEqual(readdirSync(join(d, 'data', 'export')), ['wordlist-game-family.json'], 'preset ' + JSON.stringify(a)); rmSync(join(d, 'data', 'export'), { recursive: true });
    }
    { const r = run('export-game.mjs', 'full'); assert.equal(r.status, 2); assert.match(r.stderr, /needs an output file/); assert.ok(!existsSync(join(d, 'data', 'export'))); }
    assert.equal(run('export-game.mjs', 'full', join(d, 'o', 'full.json')).status, 0); assert.ok(existsSync(join(d, 'o', 'full.json')));
    // T53: apply-words takes a scratch copy only
    writeFileSync(join(d, 'm.mjs'), "export const DATA = { fruits: [['quince', 2, 2, {}]] };");
    { const r = run('apply-words.mjs', join(d, 'm.mjs')); assert.equal(r.status, 2); assert.match(r.stderr, /usage: /); }
    for (const name of [lib, join(d, 'tools', '..', 'data', 'wordlist-en.project.json'), ...(process.platform === 'win32' ? [join(d, 'DATA', 'Wordlist-EN.project.json')] : [])]) {
      const r = run('apply-words.mjs', join(d, 'm.mjs'), name); assert.equal(r.status, 2, name); assert.match(r.stderr, /does not write the working library/);
    }
    assert.equal(readFileSync(lib, 'utf8'), text, 'the working library is as it was');
    cpSync(lib, join(d, 'scratch.json'));
    assert.equal(run('apply-words.mjs', join(d, 'm.mjs'), join(d, 'scratch.json')).status, 0);
    assert.ok(parseProject(readFileSync(join(d, 'scratch.json'), 'utf8')).entries.some(e => e.text === 'quince'));
    // T53: convert-tree needs an output file, and not the one kept by hand
    { const r = run('convert-tree.mjs'); assert.equal(r.status, 2); assert.match(r.stderr, /usage: /); }
    { const r = run('convert-tree.mjs', join('data', 'themes.txt')); assert.equal(r.status, 2); assert.match(r.stderr, /does not write data\/themes\.txt/); }
    assert.equal(readFileSync(join(d, 'data', 'themes.txt'), 'utf8'), 'kept by hand\n');
    assert.equal(run('convert-tree.mjs', join(d, 'tree.txt')).status, 0); assert.ok(readFileSync(join(d, 'tree.txt'), 'utf8').length > 1000);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('T54: the server gives no dot folder under another name, nothing outside its folder, and answers only to its own name', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { execFileSync } = await import('node:child_process');
  const { resolveFile, allowedHost } = await import('../serve.mjs');
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'wb-serve-'))), root = join(d, 'site'), st = async p => { const r = await resolveFile(root, p); return r.status || 200; };
  try {
    mkdirSync(join(root, '.hidden-folder'), { recursive: true }); mkdirSync(join(root, 'js')); mkdirSync(join(d, 'outside'));
    writeFileSync(join(root, '.hidden-folder', 'secret.txt'), 's'); writeFileSync(join(root, 'index.html'), 'i'); writeFileSync(join(root, 'js', 'app.js'), 'a'); writeFileSync(join(d, 'outside', 'o.txt'), 'o');
    assert.deepEqual([await st('/'), await st('/index.html'), await st('/js/app.js'), await st('/none.txt')], [200, 200, 200, 404]);
    assert.deepEqual([await st('/.hidden-folder/secret.txt'), await st('/%2ehidden-folder/secret.txt'), await st('/js/../.hidden-folder/secret.txt'), await st('/..%2foutside/o.txt'), await st('/%zz')], [403, 403, 403, 403, 400]);
    // a link to the dot folder and one out of the folder: the URL has no dot, the file has
    let links = true; try { symlinkSync(join(root, '.hidden-folder'), join(root, 'pub'), 'junction'); symlinkSync(join(d, 'outside'), join(root, 'out'), 'junction'); } catch { links = false; }
    if (links) assert.deepEqual([await st('/pub/secret.txt'), await st('/out/o.txt')], [403, 403]);
    // the 8.3 short name Windows gives the dot folder (HIDDEN~1), where the volume makes them
    if (process.platform === 'win32') {
      const short = (/(\S+~\d\S*)\s+\.hidden-folder/i.exec(execFileSync('cmd', ['/d', '/c', 'dir', '/x', '/a', root], { encoding: 'utf8' })) || [])[1];
      if (short) assert.equal(await st(`/${short}/secret.txt`), 403, short);
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
  const names = ['192.168.1.20', 'fe80::1', 'deskpc', 'deskpc.local'];
  for (const h of ['localhost', 'localhost:8100', 'LOCALHOST:8141', '127.0.0.1:8100', '[::1]:8100', 'app.localhost:8100', 'localhost.:8100']) assert.ok(allowedHost(h, false, names), h);
  for (const h of [undefined, '', 'evil.example', 'evil.example:8100', '192.168.1.20:8100', 'deskpc:8100', 'localhost.evil.example', '127.0.0.1.evil.example:8100', 'a b']) assert.ok(!allowedHost(h, false, names), 'refused: ' + h);
  for (const h of ['192.168.1.20:8100', 'deskpc:8100', 'DeskPC.local:8100', '[fe80::1]:8100', 'localhost:8100']) assert.ok(allowedHost(h, true, names), 'with --lan: ' + h);
  for (const h of ['evil.example:8100', '192.168.1.21:8100']) assert.ok(!allowedHost(h, true, names), 'refused with --lan: ' + h);
});

test('dev server listens on 127.0.0.1 only unless --lan', async t => {
  // Two ports the system gives, not fixed ones: two runs of the tests at once (two gates) no longer meet on 18141 and 18142 (ISSUES T58).
  const { createServer } = await import('node:net');
  const freePort = () => new Promise((ok, no) => { const srv = createServer(); srv.once('error', no); srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => ok(p)); }); });
  const P1 = await freePort(), P2 = await freePort();
  const up = (extra, port) => new Promise((ok, no) => { const c = spawn(process.execPath, ['serve.mjs', String(port), ...extra], { cwd: new URL('..', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }); c.stdout.once('data', () => ok(c)); c.once('error', no); setTimeout(() => no(new Error('server did not start')), 5000).unref(); });
  const reach = (host, port) => new Promise(ok => { const s = connect(port, host); s.once('connect', () => { s.destroy(); ok(true); }); s.once('error', () => ok(false)); });
  const lanIp = Object.values(networkInterfaces()).flat().find(i => i.family === 'IPv4' && !i.internal)?.address;
  if (!lanIp) t.diagnostic('this machine has no external IPv4 address: the LAN half of this test did not run');
  let c = await up([], P1);
  // over HTTP: its own name gets the page, another Host (a page that pointed its domain here) gets nothing, a dot folder is refused (ISSUES T54)
  const { request } = await import('node:http');
  const get = (port, path, host) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port, path, headers: host ? { host } : {} }, res => { res.resume(); res.on('end', () => ok(res.statusCode)); }); r.on('error', no); r.end(); });
  try {
    assert.equal(await reach('127.0.0.1', P1), true); if (lanIp) assert.equal(await reach(lanIp, P1), false);
    assert.deepEqual([await get(P1, '/'), await get(P1, '/js/model.js', 'localhost:' + P1), await get(P1, '/', 'evil.example:' + P1), await get(P1, '/.githooks/pre-commit'), await get(P1, '/no-such-file')], [200, 200, 403, 403, 404]);
    if (lanIp) assert.equal(await get(P1, '/', lanIp + ':' + P1), 403, 'the LAN address is not a name of a server that listens on 127.0.0.1 only');
  } finally { c.kill(); }
  c = await up(['--lan'], P2);
  try { assert.equal(await reach('127.0.0.1', P2), true); if (lanIp) { assert.equal(await reach(lanIp, P2), true); assert.equal(await get(P2, '/', lanIp + ':' + P2), 200, 'with --lan the address is one of its names'); } } finally { c.kill(); }
});

test('apply-words merge goes through deleteEntry: ids leave groups, use and kin; show, use, nameOkIn carry over', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os'), { join } = await import('node:path'), { execFileSync } = await import('node:child_process');
  const P = project();
  const keep = addEntry(P, 'jam', { fam: 1, typ: { fruits: 1 } }), dup = addEntry(P, 'jam', { fam: 1, typ: { citrus: 1 } });
  const other = addEntry(P, 'lime', { fam: 1, typ: { citrus: 1 } }), kinW = addEntry(P, 'jammy', { fam: 1, typ: { fruits: 1 } });
  dup.show = { citrus: 'Jam' }; dup.nameOkIn = ['citrus'];
  P.themes.find(t => t.id === 'citrus').groups = [[dup.id, other.id]];
  other.use = { citrus: dup.id };
  setKin(P, dup, kinW);
  reindex(P);
  const dir = mkdtempSync(join(tmpdir(), 'aw-'));
  try {
    writeFileSync(join(dir, 'lib.json'), serializeProject(P));
    writeFileSync(join(dir, 'm.mjs'), "export const FIXES = [{ merge: ['jam', ['fruits', 'citrus'], 'spread'] }];");
    execFileSync(process.execPath, [fileURLToPath(new URL('../tools/apply-words.mjs', import.meta.url)), join(dir, 'm.mjs'), join(dir, 'lib.json')], { stdio: 'pipe' });
    const Q = parseProject(readFileSync(join(dir, 'lib.json'), 'utf8')); reindex(Q);
    const k = Q.entries.find(e => e.id === keep.id);
    assert.ok(!Q.entries.some(e => e.id === dup.id));
    assert.deepEqual(Q.themes.find(t => t.id === 'citrus').groups, [[keep.id, other.id]]);
    assert.equal(Q.entries.find(e => e.id === other.id).use?.citrus, undefined);
    assert.equal(k.show.citrus, 'Jam');
    assert.deepEqual(k.nameOkIn, ['citrus']);
    assert.deepEqual(k.kin, [kinW.id]);
    assert.deepEqual(Q.entries.find(e => e.id === kinW.id).kin, [keep.id]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the guard as a hook: blocks a hand edit of the library, a push that skips its hook and a hooksPath change; lets the rest through', async () => {
  const { spawnSync } = await import('node:child_process');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), cwd = fileURLToPath(new URL('..', import.meta.url));
  const run = h => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd, ...h }), encoding: 'utf8' });
  const bash = command => run({ tool_name: 'Bash', tool_input: { command } });
  assert.equal(run({ tool_name: 'Edit', tool_input: { file_path: 'data/wordlist-en.project.json' } }).status, 2);
  assert.equal(run({ tool_name: 'Write', tool_input: { file_path: 'README.md' } }).status, 0);
  { const r = bash('git push --no-verify origin main'); assert.equal(r.status, 2); assert.match(r.stderr, /skips the library gate/); }
  { const r = bash('git config core.hooksPath /tmp/none'); assert.equal(r.status, 2); assert.match(r.stderr, /core\.hooksPath/); }
  assert.equal(bash('git status').status, 0);
  assert.equal(bash('ls').status, 0);
  assert.equal(spawnSync(process.execPath, [guard], { input: 'not json', encoding: 'utf8' }).status, 0);
});

test('T38: the guard blocks a commit that skips its hook whatever has changed, and a commit in a clone with no gate installed', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process');
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), repo = fileURLToPath(new URL('..', import.meta.url));
  const bash = (command, cwd) => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' });
  // the test of "data/ has changes" is gone: no staged, untracked or later change can slip past it
  for (const c of ['git commit --no-verify -m x', 'git commit -n -m x', 'git add tools/checks-baseline.json && git commit -nm x', 'node tools/gen/batch1.mjs --apply && git commit -anm x']) {
    const r = bash(c, repo); assert.equal(r.status, 2, c); assert.match(r.stderr, /skips the pre-commit library gate/);
  }
  // a clone of this project (it has the gate and its hook) without core.hooksPath: a commit there would not be checked
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wlb-guard-'));
  try {
    const git = a => execFileSync('git', a, { cwd: tmp, stdio: ['ignore', 'pipe', 'ignore'] });
    git(['init', '-q']);
    assert.equal(bash('git commit -m x', tmp).status, 0, 'another repository has no gate to install');
    fs.mkdirSync(path.join(tmp, '.githooks')); fs.mkdirSync(path.join(tmp, 'tools'));
    fs.writeFileSync(path.join(tmp, '.githooks', 'pre-commit'), '#!/bin/sh\n'); fs.writeFileSync(path.join(tmp, 'tools', 'gate.mjs'), '');
    { const r = bash('git commit -m x', tmp); assert.equal(r.status, 2); assert.match(r.stderr, /not installed in this clone/); }
    assert.equal(bash('git status', tmp).status, 0);
    git(['config', 'core.hooksPath', '.githooks']);
    assert.equal(bash('git commit -m x', tmp).status, 0);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('T39: the guard knows the library and the export under another name, and a shell command that writes them', async () => {
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const { writes, canon, protectedFile } = await import('../tools/claude-guard.mjs');
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), repo = fileURLToPath(new URL('..', import.meta.url));
  const edit = (file_path, tool_name = 'Edit') => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name, tool_input: { file_path } }), encoding: 'utf8' }).status;
  const win = process.platform === 'win32', short = 'data/WORDLI~1.JSO';
  for (const f of ['data/wordlist-en.project.json', 'DATA/Wordlist-EN.Project.json', 'data\\wordlist-en.project.json', 'tools/../data/wordlist-en.project.json', 'data/other.json',
    'data/export/wordlist-game-family.json', 'data/export/sub/deep/x.json', ...(win ? ['data/wordlist-en.project.json::$DATA', 'data/wordlist-en.project.json.'] : []),
    ...(win && fs.existsSync(new URL('../' + short, import.meta.url)) ? [short] : [])]) assert.equal(edit(f), 2, 'blocked: ' + f);
  assert.equal(edit('data/export/x.json', 'Write'), 2);
  for (const f of ['data/themes.txt', 'tools/gen/x.json', 'README.md', 'tests/data.json']) assert.equal(edit(f), 0, 'free: ' + f);
  assert.ok(protectedFile(canon('x/../data/export/a/b.json', repo)));
  const L = 'data/wordlist-en.project.json', X = 'data/export/wordlist-game-family.json';
  for (const c of [
    `sed -i 's/a/b/' ${L}`, `sed --in-place -e s/a/b/ ./${L}`, `perl -pi -e 's/a/b/' ${L}`, `echo x > ${L}`, `echo x >>${X}`, `node tools/export-game.mjs 2> ${X}`, `cat a.json | tee ${L}`,
    `cp /tmp/x.json ${L}`, 'cp x.json data/', 'cp anything data/export/', `mv ${L} /tmp/`, `rm ${X}`, 'rm -rf data', 'rm data/*.json', 'rm data/export/*', `truncate -s 0 ${L}`, `dd if=/dev/zero of=${L}`,
    'cd data && sed -i s/a/b/ wordlist-en.project.json', 'cd data; rm *.json', 'cd data/export && echo x > new.json', 'echo x > data/export/sub/deep.json', "find data -name '*.json' -delete",
    `node -e "require('fs').writeFileSync('${L}', '{}')"`, `node -e "fs.writeFileSync(path.join('data','export','x.json'),'1')"`, `python -c "open('${L}','w').write('x')"`,
    `node --input-type=module <<'EOF'\nimport fs from 'node:fs';\nfs.writeFileSync('${L}', 'x');\nEOF`,
    `bash -c "sed -i s/a/b/ ${L}"`, `sh -c 'echo x > ${X}'`, `powershell -Command "Set-Content ${L} 'x'"`, 'cmd /c del data\\wordlist-en.project.json', `env A=1 rm ${L}`,
    'Set-Content -Path data\\wordlist-en.project.json -Value $x', '$x | Out-File data\\export\\a.json', 'Get-Content a.json | Set-Content data\\wordlist-en.project.json',
    'Remove-Item data\\export -Recurse -Force', 'Copy-Item $env:TEMP\\x.json data\\wordlist-en.project.json', 'Move-Item data\\wordlist-en.project.json $env:TEMP',
    '[System.IO.File]::WriteAllText("data\\wordlist-en.project.json", $t)', "[IO.File]::Delete('data\\export\\wordlist-game-family.json')",
    `node tools/gen/batch1.mjs --out ${L}`, `node x.mjs --out=${L}`, `curl -o ${X} https://example.invalid/x`, `sed -i s/a/b/ "$S/clone/${L}"`, `cd "$S/clone" && sed -i s/a/b/ ${L}`,
    ...(win ? ['sed -i s/a/b/ DATA/Wordlist-EN.Project.JSON'] : []),
  ]) assert.ok(writes(c, repo), 'writes: ' + c);
  for (const c of [
    `grep -n rm ${L}`, `grep -c . ${L} > /dev/null`, `npm run check -- "$S/draft.json" --diff ${L}`, 'node tools/export-game.mjs', 'node tools/export-game.mjs > /dev/null 2>&1', `node tools/export-contract.mjs ${X}`,
    `cp ${L} "$S/before.json"`, `cp ${L} /tmp/before.json`, `git add ${L} ${X}`, 'git checkout -q js/export.js data/export', 'git diff --stat -- data/', `wc -c ${L}`, 'ls -la data data/export',
    'node tools/gen/batch1.mjs --out "$S/draft.json"', 'node tools/gen/batch1.mjs --apply', 'npm run gate 2>&1 | tee "$S/gate.txt"', "sed -i 's/a/b/' tests/core.test.mjs", `sed -n 1,5p ${L}`,
    'rm -rf "$S/clone"', 'rm data/themes.bak', 'echo x > data/notes.txt', 'cd data && wc -l themes.txt', `node -e "console.log(JSON.parse(require('fs').readFileSync('${L}','utf8')).lib.version)"`,
    `git commit -F - <<'EOF'\nB1: rename a theme; ${X} regenerated\nEOF`, `cat ${L} | node tools/x.mjs > "$S/out.txt"`, 'Get-Content data\\wordlist-en.project.json -TotalCount 3',
    'Copy-Item data\\wordlist-en.project.json $env:TEMP\\x.json', 'Select-String -Path data\\wordlist-en.project.json -Pattern rm', `sed -i s/a/b/ README.md && grep x ${L}`,
    `echo "sed -i x ${L}"`, `git commit -m "the guard blocks sed -i on ${L}"`, 'rm tools/gen/data.json',
  ]) assert.equal(writes(c, repo), null, 'does not write: ' + c);
  // as the hook
  const bash = command => spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' });
  { const r = bash(`sed -i s/a/b/ ${L}`); assert.equal(r.status, 2); assert.match(r.stderr, /writes the library or the game export from the shell \(sed /); }
  assert.equal(spawnSync(process.execPath, [guard], { input: JSON.stringify({ cwd: repo, tool_name: 'PowerShell', tool_input: { command: 'Set-Content data\\export\\a.json x' } }), encoding: 'utf8' }).status, 2);
  assert.equal(bash(`grep -c . ${L}`).status, 0);
});

test('T40: the hook names the guard from the project folder and a guard that cannot run blocks the call', async () => {
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os');
  const S = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8')), pre = S.hooks.PreToolUse;
  for (const t of ['Edit', 'Write', 'NotebookEdit', 'Bash', 'PowerShell']) assert.ok(pre.some(x => x.matcher.split('|').includes(t)), 'guarded: ' + t);
  for (const x of pre) for (const h of x.hooks) {
    assert.equal(h.command, 'node "${CLAUDE_PROJECT_DIR}/tools/claude-guard.mjs"', 'not a path relative to the working folder');
    assert.equal(h.onFailure, 'block', 'a guard that cannot start must not let the call through');
  }
  // run from elsewhere, for a session whose working folder is a sub-folder
  const guard = fileURLToPath(new URL('../tools/claude-guard.mjs', import.meta.url)), sub = fileURLToPath(new URL('../tools/gen/', import.meta.url));
  const run = input => spawnSync(process.execPath, [guard], { input, encoding: 'utf8', cwd: os.tmpdir() });
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Edit', tool_input: { file_path: '../../data/wordlist-en.project.json' } })).status, 2);
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Bash', tool_input: { command: 'sed -i s/a/b/ ../../data/wordlist-en.project.json' } })).status, 2);
  assert.equal(run(JSON.stringify({ cwd: sub, tool_name: 'Bash', tool_input: { command: 'true || git push --no-verify' } })).status, 2);
  // an error inside the guard: the call was not judged, so it does not pass
  { const r = run('null'); assert.equal(r.status, 2); assert.match(r.stderr, /the guard itself failed/); }
});

test('G10: the latest batch script stops when an option has no value (--out as the last argument was a dry run that looked like a written draft)', async () => {
  const { spawnSync } = await import('node:child_process'), { readdirSync } = await import('node:fs');
  const dir = new URL('../tools/gen/', import.meta.url);
  const latest = readdirSync(dir).map(f => /^batch(\d+)\.mjs$/.exec(f)).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
  assert.ok(latest, 'tools/gen has a batch script');
  // from v657 on a batch script is its own changes on top of tools/gen/batch-lib.mjs, which holds what every script used to copy (ISSUES G11)
  const own = readFileSync(new URL(latest[0], dir), 'utf8'), src = readFileSync(new URL('batch-lib.mjs', dir), 'utf8');
  assert.match(own, /^import \{ openBatch \} from '\.\/batch-lib\.mjs';$/m, latest[0] + ' reads the shared code'); assert.match(own, new RegExp(`openBatch\\(\\{ version: ${+latest[1]}, title: '`)); assert.match(own, /\nB\.finish\(\);\n$/);
  assert.ok(own.split('\n').length < 150 && !/serializeProject|buildExport|validate\(/.test(own), latest[0] + ' holds no copy of the shared code');
  for (const args of [['--out'], ['--review', '--changes', 'x.txt']]) {
    const r = spawnSync(process.execPath, [fileURLToPath(new URL(latest[0], dir)), ...args], { encoding: 'utf8' });
    assert.equal(r.status, 2, latest[0] + ' ' + args.join(' ') + ': ' + (r.stderr || r.stdout).slice(0, 200)); assert.match(r.stderr, /needs a value/);
  }
  // the next batch copies this shape: new issues by identity as the gate finds them, and no entry taken out of P.entries by hand
  assert.match(src, /newIssues\(mAfter, mBefore\)/);
  // a run that changes nothing leaves the tracked review, the record of the run that made the change (ISSUES G9); no file that is gone is read (U9)
  assert.match(src, /if \(REVIEW \|\| n\) fs\.writeFileSync\(REVIEW \|\| FILE\('-review\.txt'\), reviewText\);/); assert.ok(!/breaks-en\.txt/.test(src)); assert.ok(!/P\.entries = P\.entries\.filter\(x => x !== /.test(src), 'an entry is deleted with deleteEntry');
});

test('T63: a tool that prints and then leaves waits until its output is written (on Linux a pipe is written in the background, and process.exit() at once cut the JSON of the gate\'s Checks child short)', () => {
  for (const f of ['gate.mjs', 'check-lib.mjs', 'export-contract.mjs']) {
    const src = readFileSync(new URL('../tools/' + f, import.meta.url), 'utf8');
    // the only exits left are the one that waits and those after one short line on stderr (a wrong option, no such commit)
    const bare = src.split('\n').filter(l => /process\.exit\(/.test(l) && !/^\s*\/\//.test(l) && !/console\.error\(/.test(l) && !/process\.stdout\.write\('', go\)/.test(l));
    assert.deepEqual(bare, [], f);
    assert.match(src, /if \(!--n\) process\.exit\([^)]+\); \}; process\.stdout\.write\('', go\); process\.stderr\.write\('', go\)/, f);
  }
});
