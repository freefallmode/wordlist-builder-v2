// Claude Code PreToolUse hook (.claude/settings.json). Reads the hook's JSON on stdin; exit 2 with a reason on stderr blocks the tool call.
//   Edit / Write / NotebookEdit: blocks edits to the library (data/wordlist-en.project.json) and to the game export (data/export/*).
//   Bash / PowerShell (analyse, below):
//     - a `git commit` that skips the pre-commit gate (--no-verify or an abbreviation of it, -n, a core.hooksPath override, a GIT_CONFIG_* environment,
//       an alias that does one of these) while data/ has staged changes (or unstaged ones, which -a or pathspecs would commit);
//     - a `git merge`, `git pull` or `git push` that skips its hook the same way (pre-merge-commit, pre-push), always;
//     - a command that changes core.hooksPath to anything but .githooks, always;
//     - a `git commit` while data/ has changes and the gate hook is not installed in this clone (core.hooksPath is not .githooks).
// Anything else, and a hook input it cannot parse, is allowed (exit 0).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BY = 'Blocked by tools/claude-guard.mjs: ';
const LIB_REASON = BY + 'the library and the game export are never edited by hand. Library changes go through a tools/gen/batchNNN.mjs script (dry run, then --apply, rerun to 0 changes), approved by Simon; the export is regenerated with node tools/export-game.mjs. See CLAUDE.md.';
const COMMIT_REASON = BY + 'this git commit skips the pre-commit library gate (--no-verify, -n, a core.hooksPath override, a GIT_CONFIG environment or an alias that does so) while data/ has changes. Run npm run gate and commit without skipping the hook. See CLAUDE.md.';
const PUSH_REASON = BY + 'this git merge, pull or push skips the library gate (--no-verify, a core.hooksPath override or a GIT_CONFIG environment). The pre-merge-commit and pre-push hooks run node tools/gate.mjs: run the command without skipping them. See CLAUDE.md.';
const HOOKS_REASON = BY + 'this command changes core.hooksPath, which switches the library gate off. Its only value in this repository is .githooks (git config core.hooksPath .githooks). See CLAUDE.md.';
const INSTALL_REASON = BY + 'data/ has changes and the library gate is not installed in this clone (core.hooksPath is not .githooks), so this commit would not be checked. Run once: git config core.hooksPath .githooks';
const block = r => { process.stderr.write(r + '\n'); process.exit(2); };

// ---------- reading a command line ----------

// Text no flag can hide in: here-document bodies and PowerShell here-strings are taken out (an apostrophe in one opened a quote that swallowed the
// commands after it), and a line continued with a backslash or a backtick is joined (the newline used to end the command before its --no-verify).
const prep = s => s
  .replace(/@(["'])[ \t]*\r?\n[\s\S]*?\r?\n[ \t]*\1@/g, ' HERE ')
  .replace(/(?<!<)<<(?!<)-?[ \t]*(["']?)([A-Za-z_]\w*)\1([^\n]*)\r?\n[\s\S]*?\r?\n[ \t]*\2(?![\w-])/g, ' HERE $3\n')
  .replace(/[\\`]\r?\n/g, ' ');

// Words of a command line, split into simple commands at ; & | && || ( ) { } and newlines. Quotes are honoured roughly; open: a quote was never closed.
function commands(s) {
  const out = []; let cur = [], w = '', q = null, has = false;
  const endWord = () => { if (has) cur.push(w); w = ''; has = false; };
  const endCmd = () => { endWord(); if (cur.length) out.push(cur); cur = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (q === '"' && (c === '\\' || c === '`') && s[i + 1] === '"') { w += '"'; i++; continue; }   // an escaped quote inside double quotes (bash \", PowerShell `")
      if (c === q) q = null; else w += c; continue;
    }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (/\s/.test(c)) { if (c === '\n') endCmd(); else endWord(); continue; }
    if (c === ';' || c === '&' || c === '|' || c === '(' || c === ')' || c === '{' || c === '}') { endCmd(); continue; }
    w += c; has = true;
  }
  endCmd(); return { cmds: out, open: q !== null };
}

const name = w => w.replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase();
// A command whose quoted argument is itself a command line (sh -c "git commit -n", cmd /c, powershell -Command, eval, wrappers in front of them)
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'cmd', 'powershell', 'pwsh', 'eval', 'wsl', 'busybox', 'env', 'xargs', 'sudo', 'nohup', 'time', 'command', 'exec', 'iex', 'invoke-expression']);
const HOOKED = new Set(['commit', 'merge', 'pull', 'push']);   // the commands a hook of .githooks gates
// git accepts any unambiguous abbreviation of a long option: --no-veri is --no-verify
const noVerify = o => o.length >= 6 && '--no-verify'.startsWith(o);
const githooks = v => /^(\.[\\/])?\.githooks[\\/]?$/.test(String(v).trim());
const COMMIT_LONG_ARG = /^--(message|file|author|date|template|reuse-message|reedit-message|fixup|squash|cleanup|trailer|pathspec-from-file)$/;
// git never lets an alias replace one of its own commands, so these are not looked up as aliases
const BUILTIN = new Set(('add am apply archive bisect blame branch bundle cat-file check-attr check-ignore checkout checkout-index cherry cherry-pick clean clone commit commit-tree config count-objects ' +
  'describe diff diff-files diff-index diff-tree difftool fetch for-each-ref format-patch fsck gc grep hash-object help init log ls-files ls-remote ls-tree maintenance merge merge-base mergetool mv ' +
  'name-rev notes prune pull push range-diff read-tree rebase reflog remote repack reset restore rev-list rev-parse revert rm shortlog show show-ref sparse-checkout stash status submodule switch ' +
  'symbolic-ref tag update-index update-ref var verify-commit version whatchanged worktree write-tree').split(' '));

// What a command line does to the gate: { skipCommit: a git commit that skips the pre-commit hook, skipOther: a merge, pull or push that skips its hook,
// hooksPath: it changes core.hooksPath away from .githooks, commits: it runs git commit }. aliasOf(name) gives a git alias's value, or null.
export function analyse(cmd, aliasOf = () => null, depth = 0) {
  const R = { skipCommit: false, skipOther: false, hooksPath: false, commits: false };
  const take = r => { for (const k in R) R[k] ||= r[k]; }, skip = sub => { if (sub === 'commit') R.skipCommit = true; else R.skipOther = true; };
  const text = prep(String(cmd)), { cmds, open } = commands(text);
  const envCfg = /\bGIT_CONFIG_(COUNT|KEY_\d+|VALUE_\d+|PARAMETERS|GLOBAL|SYSTEM)\b/.test(text);   // git configuration through the environment: hooksPath or an alias could be set there
  for (const words of cmds) {
    if (depth < 3 && words.some(w => SHELLS.has(name(w)))) for (const w of words) if (/\s/.test(w) && /\bgit\b/i.test(w)) take(analyse(w, aliasOf, depth + 1));
    let i = words.findIndex(w => name(w) === 'git'); if (i < 0) continue;
    let override = false; const aliases = {}; i++;
    for (; i < words.length && words[i].startsWith('-'); i++) {   // git's own options before the subcommand
      const o = words[i]; let kv = null;
      if (o === '-c') kv = words[++i] || '';
      else if (/^-c.+/.test(o)) kv = o.slice(2);
      else if (/^--config-env=(core\.hookspath|alias\.)/i.test(o)) override = true;
      else if (o === '-C' || o === '--git-dir' || o === '--work-tree' || o === '--namespace') i++;
      const m = kv === null ? null : /^([^=]+)=([\s\S]*)$/.exec(kv);
      if (m && m[1].toLowerCase() === 'core.hookspath') { if (!githooks(m[2])) override = true; }
      else if (m && /^alias\./i.test(m[1])) aliases[m[1].slice(6).toLowerCase()] = m[2];
    }
    const sub = words[i], rest = words.slice(i + 1); if (sub === undefined) continue;
    if (!BUILTIN.has(sub)) {   // an alias: read what it stands for (git -c alias.ci="commit --no-verify" ci, or one stored in the configuration)
      const v = aliases[sub.toLowerCase()] ?? aliasOf(sub);
      if (v && depth < 3) { const q = rest.map(x => /[\s"']/.test(x) ? JSON.stringify(x) : x).join(' '); take(analyse(v.startsWith('!') ? `${v.slice(1)} ${q}` : `git ${override ? '-c core.hooksPath=overridden ' : ''}${v} ${q}`, aliasOf, depth + 1)); }
      continue;
    }
    if (sub === 'config') {   // setting or unsetting core.hooksPath (reading it is fine)
      const ki = rest.findIndex(x => /^core\.hookspath$/i.test(x)); if (ki < 0) continue;
      const value = rest.slice(ki + 1).find(x => !x.startsWith('-'));
      const unset = rest[0] === 'unset' || rest.some(x => /^--unset(-all)?$/.test(x)), get = rest[0] === 'get' || rest.some(x => /^--get(-all|-regexp)?$/.test(x));
      if (unset || (!get && value !== undefined && !githooks(value))) R.hooksPath = true;
      continue;
    }
    if (!HOOKED.has(sub)) continue;
    if (sub === 'commit') R.commits = true;
    if (override || envCfg) { skip(sub); continue; }
    for (let j = 0; j < rest.length; j++) {
      const o = rest[j];
      if (o === '--') break;
      if (noVerify(o)) { skip(sub); break; }
      if (sub !== 'commit') continue;   // -n is --no-stat for merge and pull, --dry-run for push
      if (o.startsWith('--')) { if (COMMIT_LONG_ARG.test(o)) j++; continue; }
      if (o.startsWith('-') && o.length > 1) {
        for (let k = 1; k < o.length; k++) {
          const c = o[k];
          if (c === 'n') { skip(sub); break; }
          if (c === 'u' || c === 'S') break;                                    // -uno, -S<keyid>: the rest of the word is the value (never the next word)
          if ('mFcCt'.includes(c)) { if (k === o.length - 1) j++; break; }     // the rest of the word, or the next word, is the value
        }
      }
    }
  }
  // A quote left open: the words above cannot be trusted. Block on the look of it.
  if (open && !R.skipCommit && !R.skipOther) { const m = /\b(commit|merge|pull|push)\b/.exec(text); if (m && (/--no-v/.test(text) || /\bcommit\b[^\n]*\s-[A-Za-z]*n/.test(text) || /core\.hookspath/i.test(text))) skip(m[1]); }
  return R;
}

// ---------- the repository ----------

const gitOut = (cwd, a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
function dataChanged(cwd) {
  try {
    const top = gitOut(cwd, ['rev-parse', '--show-toplevel']);
    return !!(gitOut(cwd, ['-C', top, 'diff', '--cached', '--name-only', '--', 'data/']) || gitOut(cwd, ['-C', top, 'diff', '--name-only', '--', 'data/']));
  } catch { return false; }
}
// The gate hook is installed when core.hooksPath points at this repository's .githooks. Unsure (no git, not a repository): treated as installed.
function hookInstalled(cwd) {
  let top; try { top = gitOut(cwd, ['rev-parse', '--show-toplevel']); } catch { return true; }
  let v = ''; try { v = gitOut(cwd, ['config', '--get', 'core.hooksPath']); } catch { return false; }
  const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
  return same(path.resolve(top, v), path.join(top, '.githooks')) && fs.existsSync(path.join(top, '.githooks', 'pre-commit'));
}
const aliasIn = cwd => n => { if (!/^[\w-]+$/.test(n)) return null; try { return gitOut(cwd, ['config', '--get', 'alias.' + n]) || null; } catch { return null; } };

function main(h) {
  const tool = h.tool_name || '', inp = h.tool_input || {};
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) {
    const f = inp.file_path || inp.notebook_path; if (!f) return;
    const p = path.resolve(h.cwd || process.cwd(), String(f)).replace(/\\/g, '/').toLowerCase();
    if (p.endsWith('/data/wordlist-en.project.json') || /\/data\/export\/[^/]+$/.test(p)) block(LIB_REASON);
    return;
  }
  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(inp.command || ''); if (!/\bgit\b/i.test(cmd)) return;
    const cwd = h.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd(), a = analyse(cmd, aliasIn(cwd));
    if (a.hooksPath) block(HOOKS_REASON);
    if (a.skipOther) block(PUSH_REASON);
    if ((a.skipCommit || a.commits) && dataChanged(cwd)) { if (a.skipCommit) block(COMMIT_REASON); if (!hookInstalled(cwd)) block(INSTALL_REASON); }
  }
}

// Run as the hook (not imported by the tests). Both paths resolved through links, as in tools/export-contract.mjs.
const isMain = () => { try { return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => raw += d);
  process.stdin.on('end', () => { try { main(JSON.parse(raw)); } catch { /* unsure: allow */ } process.exit(0); });
}
