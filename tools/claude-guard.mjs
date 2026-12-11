// Claude Code PreToolUse hook (.claude/settings.json). Reads the hook's JSON on stdin; exit 2 with a reason on stderr blocks the tool call.
//   Edit / Write / MultiEdit / NotebookEdit: blocks edits to the library and every other data/*.json, and to the game export (anything under
//     data/export/). The path is read as the file system has it: a link, an 8.3 short name (data\WORDLI~1.JSO), other letter case, a stream name
//     (file::$DATA) and a trailing dot are all the same file (canon, protectedFile; ISSUES T39).
//   Bash / PowerShell:
//     - a command that writes one of those files itself (writes, below): a redirection, sed -i, tee, cp, mv, rm, Set-Content, Out-File, an option
//       that names an output file, [IO.File]::WriteAllText, and code given on the command line or in a here-document (node -e, python -c) that
//       names the file and calls a write. What it cannot see: what a script file does when it runs. The gate judges that at the commit.
//     - a `git commit` that skips the pre-commit gate (--no-verify or an abbreviation of it, -n, a core.hooksPath override, a GIT_CONFIG_* environment,
//       an alias that does one of these), always: whatever is staged, untracked or changed by the same command line (ISSUES T38);
//     - a `git merge`, `git pull` or `git push` that skips its hook the same way (pre-merge-commit, pre-push), always;
//     - a command that changes core.hooksPath to anything but .githooks, always;
//     - a `git commit` in a clone of this project where the gate hook is not installed (core.hooksPath is not .githooks).
// Anything else, and an input that is not JSON, is allowed (exit 0). An error of the guard itself blocks the call (exit 2): a call it could not
// judge is not let through. .claude/settings.json names this file by ${CLAUDE_PROJECT_DIR} and sets onFailure "block", so it also runs, and a
// failure to start it also blocks, when the session's working folder is not the project root (ISSUES T40).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BY = 'Blocked by tools/claude-guard.mjs: ';
const LIB_REASON = BY + 'the library and the game export are never edited by hand. Library changes go through a tools/gen/batchNNN.mjs script (dry run, then --apply, rerun to 0 changes), approved by Simon; the export is regenerated with node tools/export-game.mjs. See CLAUDE.md.';
const SHELL_REASON = w => BY + `this command writes the library or the game export from the shell (${w}). They are never edited by hand: library changes go through a tools/gen/batchNNN.mjs script, approved by Simon, and the export is regenerated with node tools/export-game.mjs. If the command only reads them, name the output file elsewhere, or put the code in a script file (Write tool). See CLAUDE.md.`;
const COMMIT_REASON = BY + 'this git commit skips the pre-commit library gate (--no-verify, -n, a core.hooksPath override, a GIT_CONFIG environment or an alias that does so). The gate is quick when nothing it checks has changed: commit without skipping the hook. See CLAUDE.md.';
const FAIL_REASON = e => BY + `the guard itself failed (${e && e.message || e}), so this call was not checked and is not let through. Say so to Simon; the fault is in tools/claude-guard.mjs.`;
const PUSH_REASON = BY + 'this git merge, pull or push skips the library gate (--no-verify, a core.hooksPath override or a GIT_CONFIG environment). The pre-merge-commit and pre-push hooks run node tools/gate.mjs: run the command without skipping them. See CLAUDE.md.';
const HOOKS_REASON = BY + 'this command changes core.hooksPath, which switches the library gate off. Its only value in this repository is .githooks (git config core.hooksPath .githooks). See CLAUDE.md.';
const INSTALL_REASON = BY + 'the library gate is not installed in this clone (core.hooksPath is not .githooks), so this commit would not be checked. Run once: git config core.hooksPath .githooks';
const block = r => { process.stderr.write(r + '\n'); process.exit(2); };

// ---------- reading a command line ----------

// Text no flag can hide in: here-document bodies and PowerShell here-strings are taken out (an apostrophe in one opened a quote that swallowed the
// commands after it), and a line continued with a backslash or a backtick is joined (the newline used to end the command before its --no-verify).
const prep = s => s
  .replace(/@(["'])[ \t]*\r?\n[\s\S]*?\r?\n[ \t]*\1@/g, ' HERE ')
  .replace(/(?<!<)<<(?!<)-?[ \t]*(["']?)([A-Za-z_]\w*)\1([^\n]*)\r?\n[\s\S]*?\r?\n[ \t]*\2(?![\w-])/g, ' HERE $3\n')
  .replace(/[\\`]\r?\n/g, ' ');

// Words of a command line, split into simple commands at ; & | && || ( ) { } and newlines. Quotes are honoured roughly; open: a quote was never closed.
// redir: an output redirection outside quotes (> >> 2> &> >|) becomes the word REDIR, the file after it the next word; 2>&1 is no file and is dropped.
const REDIR = '\u0000>';
function commands(s, redir = false) {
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
    if (redir && c === '>') {
      if (/^\d*$/.test(w)) { w = ''; has = false; } else endWord();                 // 2> : the number is the stream, not a word
      while (s[i + 1] === '>') i++;
      if (s[i + 1] === '&' && /[\d-]/.test(s[i + 2] || '')) { i++; while (/[\d-]/.test(s[i + 1] || '')) i++; continue; }
      if (s[i + 1] === '|' || s[i + 1] === '&') i++;
      cur.push(REDIR); continue;
    }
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

// ---------- the files nobody edits by hand ----------

const TOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // this file is <project>/tools/claude-guard.mjs
// A path as the file system has it, lower case with forward slashes. Links and 8.3 short names are resolved for the part that exists; a stream
// name (file::$DATA) and trailing dots and spaces go, as Windows drops them; /c/x is C:/x, as Git Bash writes it.
export function canon(p, base = process.cwd()) {
  const abs = path.resolve(base, String(p).replace(/\\/g, '/').replace(/^\/([A-Za-z])\//, '$1:/')), root = path.parse(abs).root;   // a backslash separates on every system: stricter
  const segs = abs.slice(root.length).split(/[\\/]+/).map(x => process.platform === 'win32' ? x.replace(/:.*$/, '').replace(/[. ]+$/, '') : x).filter(Boolean);
  let cur = path.join(root, ...segs); const tail = [];
  for (;;) { try { cur = fs.realpathSync.native(cur); break; } catch { const up = path.dirname(cur); if (up === cur) break; tail.unshift(path.basename(cur)); cur = up; } }
  return path.join(cur, ...tail).replace(/\\/g, '/').toLowerCase();
}
// The library (and any other data/*.json) and everything under data/export, at any depth. p: from canon.
export const protectedFile = p => /\/data\/[^/]+\.json$/.test(p) || /\/data\/export\/[^/]/.test(p);
// A folder that holds them: removing or moving it takes them along.
const holdsProtected = p => /\/data(\/export)?$/.test(p) || p === canon(TOP);
// The same judged on the text alone, for a word with a variable in it or when the folder is not known ($S/clone/data/export/x.json).
const NAMED = /wordlist-en\.project\.json|wordli~\d|(^|[\\/])data[\\/]+export[\\/]+[^\\/]|(^|[\\/])data[\\/]+[^\\/]+\.json$/i;
// The same inside code: path.join('data', 'export', f) names the folder too.
const NAMED_CODE = /wordlist-en\.project|wordli~\d|\bdata\b[\\/'"`,\s+)]*\bexport\b|\bdata[\\/]+[\w*.-]*\.json/i;
const WRITE_CALL = /writeFile|appendFile|createWriteStream|copyFile|openSync|\brename|unlink|\brm(Sync)?\s*\(|rmdir|truncate|open\s*\([^)]*['"][rb]*[wax+]|write_text|write_bytes|\.write\s*\(|shutil|os\.(remove|rename|replace)|file_put_contents|File\.(write|delete|rename)|WriteAll|AppendAll|Set-Content|Add-Content|Out-File/i;
const codeWrites = code => NAMED_CODE.test(code) && WRITE_CALL.test(code);

let realFiles = null;   // the protected files there are, for a word with * or ? in it
function protectedNow() {
  if (realFiles) return realFiles;
  const out = [], data = path.join(TOP, 'data');
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { out.push(canon(f)); walk(f); } else out.push(canon(f)); } };
  try { for (const e of fs.readdirSync(data, { withFileTypes: true })) if (e.isFile() && /\.json$/i.test(e.name)) out.push(canon(path.join(data, e.name))); out.push(canon(data), canon(path.join(data, 'export'))); walk(path.join(data, 'export')); } catch {}
  return realFiles = out;
}
// Does the word name a protected file (or, with dirs, a folder that holds them)? vcwd: the folder the command runs in, null when not known.
function names(word, vcwd, dirs = false) {
  if (!word || word === REDIR) return false;
  if (vcwd == null || /[$%`]/.test(word)) return NAMED.test(word) || (dirs && /(^|[\\/])data([\\/]+export)?[\\/]*$/i.test(word));
  if (/[*?\[]/.test(word)) {
    const rx = new RegExp('^' + canon(word, vcwd).replace(/[.+^$(){}|\\]/g, '\\$&').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\u0001/g, '.*').replace(/\?/g, '[^/]') + '$');
    return protectedNow().some(f => rx.test(f) && (protectedFile(f) || (dirs && holdsProtected(f))));
  }
  const p = canon(word, vcwd);
  return protectedFile(p) || (dirs && holdsProtected(p));
}

const INTERP = new Set(['node', 'nodejs', 'deno', 'bun', 'python', 'python3', 'py', 'perl', 'ruby', 'php']);
const SH = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const CD = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl']);
const RM = new Set(['rm', 'del', 'erase', 'rd', 'rmdir', 'unlink', 'shred', 'remove-item', 'ri']);
const MV = new Set(['mv', 'move', 'ren', 'rename', 'move-item', 'mi', 'rename-item', 'rni']);
const CP = new Set(['cp', 'copy', 'xcopy', 'robocopy', 'install', 'ln', 'rsync', 'scp', 'copy-item', 'cpi', 'mklink', 'new-item', 'ni']);
const PUT = new Set(['tee', 'tee-object', 'set-content', 'add-content', 'ac', 'out-file', 'clear-content', 'clc', 'truncate', 'touch', 'export-csv', 'dos2unix', 'unix2dos', 'sponge', 'patch']);
const OUT_OPT = new Set(['-o', '--output', '--out', '--outfile', '--output-document', '--output-file', '-outfile', '-filepath', '-destination', '-destinationpath', '-literalpath', '--target-directory', '-t']);
const startOf = words => { let k = 0; while (k < words.length - 1 && (/^[A-Za-z_]\w*=/.test(words[k]) || SHELLS.has(name(words[k])) || (k > 0 && /^(-|\/[A-Za-z]$)/.test(words[k])))) k++; return k; };

// Does a command line write the library or the export itself? Returns what it found (a few words), or null. cwd: where it runs.
export function writes(cmd, cwd = process.cwd(), depth = 0) {
  const raw = String(cmd);
  // code fed to an interpreter through a here-document: node <<'EOF' ... EOF, or cat <<EOF | python
  for (const m of raw.matchAll(/(?:^|[\n;&|(])([^\n;&|(]*?)<<-?[ \t]*(["']?)([A-Za-z_]\w*)\2([^\n]*)\r?\n([\s\S]*?)\r?\n[ \t]*\3(?![\w-])/g)) {
    const head = m[1].trim().split(/\s+/), who = [name(head[startOf(head)] || ''), name((/\|\s*(\S+)/.exec(m[4]) || [])[1] || '')];
    if (who.some(n => INTERP.has(n)) && codeWrites(m[5])) return 'code in a here-document';
    if (who.some(n => SH.has(n)) && depth < 3) { const r = writes(m[5], cwd, depth + 1); if (r) return r; }
  }
  const hereCode = [...raw.matchAll(/@(["'])[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*\1@/g)].some(m => codeWrites(m[2]));   // a PowerShell here-string
  const text = prep(raw), { cmds } = commands(text, true);
  for (const m of text.matchAll(/\[(?:System\.)?IO\.File\]::(WriteAll\w*|AppendAll\w*|Delete|Move|Copy|Create\w*|OpenWrite|Replace)\s*\(([^)]*)\)/gi)) if (NAMED_CODE.test(m[2])) return '[IO.File]::' + m[1];
  let vcwd = cwd;
  for (const words of cmds) {
    if (depth < 3 && words.some(w => SHELLS.has(name(w)))) for (const w of words) if (/\s/.test(w)) { const r = writes(w, vcwd, depth + 1); if (r) return r; }
    const k = startOf(words), n = name(words[k] || ''), args = words.slice(k + 1);
    for (let j = 0; j < words.length - 1; j++) if (words[j] === REDIR && names(words[j + 1], vcwd)) return '> ' + words[j + 1];
    const plain = args.filter((a, j) => a !== REDIR && args[j - 1] !== REDIR && !a.startsWith('-'));
    if (CD.has(n)) { const t = plain[0]; vcwd = t && vcwd != null && !/[$%`*?~]/.test(t) && t !== '-' ? path.resolve(vcwd, t.replace(/^\/([A-Za-z])\//, '$1:/')) : null; continue; }
    for (let j = 0; j < args.length; j++) {   // an option that names an output file, of any command
      const o = args[j].toLowerCase(), eq = /^(--?[a-z-]+)[=:](.+)$/i.exec(args[j]);
      if (OUT_OPT.has(o) && names(args[j + 1], vcwd, true)) return `${n} ${args[j]} ${args[j + 1]}`;
      if (eq && OUT_OPT.has(eq[1].toLowerCase()) && names(eq[2], vcwd, true)) return `${n} ${args[j]}`;
      if (n === 'dd' && /^of=/i.test(args[j]) && names(args[j].slice(3), vcwd)) return 'dd ' + args[j];
    }
    const hit = (list, dirs) => list.find(a => names(a, vcwd, dirs));
    let h = null;
    if (RM.has(n) || MV.has(n)) h = hit(plain, true);
    else if (PUT.has(n)) h = hit(plain, false);
    else if (CP.has(n)) {   // the last name is where it goes; a folder that holds the files counts when a .json goes into data/ or anything into data/export
      const dest = plain[plain.length - 1], into = dest && vcwd != null && !/[$%`*?\[]/.test(dest) ? canon(dest, vcwd) : String(dest || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
      if (plain.length > 1 && (names(dest, vcwd) || /(^|\/)data\/export$/.test(into) || (/(^|\/)data$/.test(into) && plain.slice(0, -1).some(a => /\.json$/i.test(a) || /[*?]/.test(a))))) h = dest;
      if (!h && (n === 'new-item' || n === 'ni' || n === 'mklink')) h = hit(plain, false);
    }
    else if (n === 'sed' || n === 'gsed') { if (args.some(a => /^-[A-Za-hj-z]*i/.test(a) || a.startsWith('--in-place'))) h = hit(args.some(a => /^-[a-z]*[ef]$/.test(a) || a.startsWith('--expression') || a.startsWith('--file')) ? plain : plain.slice(1), false); }
    else if (n === 'perl') { if (args.some(a => /^-[A-Za-z0-9]*i/.test(a))) h = hit(plain.filter(a => !/\s/.test(a)), false); }
    else if (n === 'awk' || n === 'gawk') { if (args.some((a, j) => a === '-i' && args[j + 1] === 'inplace')) h = hit(plain, false); }
    else if (n === 'find') { if (args.some(a => /^-(delete|exec|execdir|ok)$/.test(a))) h = hit(plain, true); }
    if (h) return `${n} ${h}`;
    if (INTERP.has(n) && args.some(a => /[\s(;=]/.test(a) && codeWrites(a))) return n + ' with code that names the file and writes';
    if (hereCode && (INTERP.has(n) || n === 'iex' || n === 'invoke-expression')) return n + ' with code in a here-string';
  }
  return null;
}

// ---------- the repository ----------

const gitOut = (cwd, a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
// A clone of this project: it has the gate and its hook. (Another repository the session happens to be in has no gate to install.)
function isProject(cwd) {
  try { const top = gitOut(cwd, ['rev-parse', '--show-toplevel']); return fs.existsSync(path.join(top, '.githooks', 'pre-commit')) && fs.existsSync(path.join(top, 'tools', 'gate.mjs')); } catch { return false; }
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
    if (protectedFile(canon(String(f), h.cwd || process.cwd()))) block(LIB_REASON);
    return;
  }
  if (tool === 'Bash' || tool === 'PowerShell') {
    const cmd = String(inp.command || ''), cwd = h.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
    if (/data|wordli/i.test(cmd) || /\/data(\/|$)/.test(canon(cwd))) { const w = writes(cmd, cwd); if (w) block(SHELL_REASON(w)); }
    if (!/\bgit\b/i.test(cmd)) return;
    const a = analyse(cmd, aliasIn(cwd));
    if (a.hooksPath) block(HOOKS_REASON);
    if (a.skipOther) block(PUSH_REASON);
    if (a.skipCommit) block(COMMIT_REASON);
    if (a.commits && isProject(cwd) && !hookInstalled(cwd)) block(INSTALL_REASON);
  }
}

// Run as the hook (not imported by the tests). Both paths resolved through links, as in tools/export-contract.mjs.
const isMain = () => { try { return fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (isMain()) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => raw += d);
  process.stdin.on('end', () => {
    let h; try { h = JSON.parse(raw); } catch { process.exit(0); }   // not a hook input: nothing to judge
    try { main(h); } catch (e) { block(FAIL_REASON(e)); }           // a call the guard could not judge is not let through
    process.exit(0);
  });
}
