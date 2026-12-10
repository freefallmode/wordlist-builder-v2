// The pre-push hook's work (.githooks/pre-push): the library gate on every branch being pushed, against what the remote already has.
// This is where commits made without a commit hook are caught before they leave the clone: a fast-forward merge, cherry-pick, revert, rebase, git am
// (ISSUES T41). git gives the remote's name as the first argument and one line per ref on stdin: <local ref> <local sha> <remote ref> <remote sha>.
// Exit 1 blocks the push.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const remote = process.argv[2] || 'origin', GATE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'gate.mjs');
const tryGit = a => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const zero = s => /^0+$/.test(s), have = sha => tryGit(['cat-file', '-e', sha + '^{commit}']) !== null;
// The commit to compare with: what the remote branch has; for a new branch (or a remote commit this clone has not fetched) the remote's main.
export function baseFor(rsha, remoteName, has = have, ref = r => tryGit(['rev-parse', '--verify', '-q', r + '^{commit}'])) {
  if (!zero(rsha) && has(rsha)) return { base: rsha, how: `what ${remoteName} has` };
  for (const r of [`refs/remotes/${remoteName}/main`, `refs/remotes/${remoteName}/HEAD`]) { const s = ref(r); if (s) return { base: s, how: r.replace('refs/remotes/', '') }; }
  return null;
}

const isMain = () => { try { return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  for (const line of fs.readFileSync(0, 'utf8').split('\n')) {
    const [lref, lsha, rref, rsha] = line.trim().split(/\s+/);
    if (!rsha || zero(lsha) || !rref.startsWith('refs/heads/')) continue;   // nothing, a branch being deleted, a tag or another kind of ref
    const b = baseFor(rsha, remote);
    if (!b) { console.error(`pre-push: ${rref} is new and this clone has no ${remote}/main to compare with: not checked.`); continue; }
    console.error(`pre-push: library gate for ${lref} -> ${remote} ${rref}, against ${b.how}`);
    const r = spawnSync(process.execPath, [GATE, '--base', b.base, '--head', lsha], { stdio: ['ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) { console.error(`pre-push: the library gate failed (exit ${r.status}); push blocked. Fix the issues above (see CLAUDE.md).`); process.exit(1); }
  }
  process.exit(0);
}
