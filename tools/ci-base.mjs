// The commit the CI gate compares with (.github/workflows/library-gate.yml; ISSUES T50). Prints it on stdout for `node tools/gate.mjs --base`;
// what it chose goes to stderr, and a weaker base than wanted is a GitHub warning (::warning::).
//   A pull request: its base commit (PR_BASE).
//   A push: the head of the last run of this workflow that passed on the branch (LAST_PASSED, which the workflow asks GitHub for). The range then also
//     covers a push whose run was skipped ([skip ci]) or failed: the next push's own "before" starts after it, so the checks that compare with
//     the base (new by identity, the diff rules, the version, approvals) never saw it. Else what the branch had before the push (PUSH_BEFORE).
//     After a force push that commit is no longer in the clone, so it is fetched by its id; the gate then compares with the merge base.
//   A candidate that is HEAD or ahead of it (a run started again later) is passed over: it would leave nothing to check.
//   Neither found: HEAD~1 with a warning, since those checks then cover the last commit only; for a first commit the empty tree (everything counts as new).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const zero = s => !s || /^0+$/.test(s);

// has(sha): the commit is in the clone. fetch(sha): try to get it from the remote. ahead(sha): HEAD is that commit or an ancestor of it.
// parent(): HEAD's first parent, or null.
export function ciBase({ event, prBase, pushBefore, lastPassed }, { has, fetch, ahead, parent }) {
  const get = sha => { if (has(sha)) return true; fetch(sha); return has(sha); };
  const cands = event === 'pull_request' ? [[prBase, "the pull request's base"]] : [[lastPassed, 'the last commit this gate passed on'], [pushBefore, 'what the branch had before the push']];
  const lost = [];
  for (const [sha, how] of cands) {
    if (zero(sha)) continue;
    if (!get(sha)) { lost.push(`${how} (${sha.slice(0, 7)}) cannot be fetched`); continue; }
    if (event !== 'pull_request' && ahead(sha)) continue;
    return { base: sha, how };
  }
  const p = parent(), why = lost.length ? lost.join('; ') : 'no earlier commit is known for this run';
  if (p) return { base: p, how: 'the commit before the last one', warn: `${why}: the gate compares with HEAD~1, so its checks against the base (new by identity, diff rules, version, approvals) cover the last commit only` };
  return { base: EMPTY_TREE, how: 'nothing, this is the first commit: everything counts as new' };
}

const isMain = () => { try { return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  const ok = a => { try { execFileSync('git', a, { stdio: 'ignore' }); return true; } catch { return false; } };
  const out = a => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const E = process.env;
  const r = ciBase({ event: E.EVENT, prBase: E.PR_BASE, pushBefore: E.PUSH_BEFORE, lastPassed: E.LAST_PASSED }, {
    has: sha => ok(['cat-file', '-e', sha + '^{commit}']),
    fetch: sha => { ok(['fetch', '--no-tags', '--quiet', 'origin', sha]); },
    ahead: sha => ok(['merge-base', '--is-ancestor', 'HEAD', sha]),
    parent: () => out(['rev-parse', '--verify', '-q', 'HEAD~1^{commit}']),
  });
  console.error(`base: ${r.base} (${r.how})`);
  if (r.warn) console.error('::warning title=library gate::' + r.warn);
  console.log(r.base);
}
