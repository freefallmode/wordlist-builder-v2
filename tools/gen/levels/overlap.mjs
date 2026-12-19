// Words that could match two themes on one level (Simon, 2026-12-19: players report it). Reads a level dump from the game session (_JF's format:
// `L<n> ...: [<theme id> "<name>" <rating>: word, word, ...] ... {notes}`) and, for each shown word, finds every library entry with that text (any sense,
// roots and aliases) and every theme those entries, their roots and their roots' aliases are linked to. A word linked to another theme on the same level
// is reported, with its typicality there.
// Run: node tools/gen/levels/overlap.mjs <dump> [--lib <project.json>]  -> stdout
import fs from 'node:fs';
const R = 'C:/Simon/Dev/wordlist-builder-v2/';
const { parseProject } = await import('file:///' + R + 'js/store.js');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const P = parseProject(fs.readFileSync(arg('--lib') || R + 'data/wordlist-en.project.json', 'utf8'));
const byId = new Map(P.entries.map(e => [e.id, e])), kids = new Map();
for (const e of P.entries) if (e.aliasOf) { if (!kids.has(e.aliasOf)) kids.set(e.aliasOf, []); kids.get(e.aliasOf).push(e); }
const byText = new Map();
const addText = (s, e) => { s = s.toLowerCase(); if (!byText.has(s)) byText.set(s, new Set()); byText.get(s).add(e); };
// the family export leaves adult and offensive entries out (dime bag), so they cannot make a trap there
for (const e of P.entries) { const r = e.aliasOf ? byId.get(e.aliasOf) : e; if (r?.adult || r?.offensive || e.adult || e.offensive) continue; addText(e.text, e); for (const s of Object.values(e.show || {})) addText(s, e); }
const tname = new Map(P.themes.map(t => [t.id, t.name]));
// themes a shown text can stand for: links of every entry with that text, through its root and the root's aliases
// how: "same word" (the shown entry's own sense is linked there), "short text" (another entry shows this text there, e.g. clownfish as "clown"),
// "other sense" (another entry with this text, e.g. chest the box)
const linksOf = (text, tid) => {
  const out = new Map(), low = text.toLowerCase(), set = (t, y, how, via) => { if (!out.has(t) || out.get(t).y > y) out.set(t, { y, how, via }); };
  const ents = [...(byText.get(low) || [])];
  const mine = ents.find(e => { const r = e.aliasOf ? byId.get(e.aliasOf) : e; return [r, ...(kids.get(r.id) || [])].some(x => x.typ?.[tid]); });
  const mineRoot = mine && (mine.aliasOf ? byId.get(mine.aliasOf) : mine);
  for (const e of ents) {
    const root = e.aliasOf ? byId.get(e.aliasOf) : e;
    // only where the entry would read as this very text in the other theme (its short text there, else its own text): a player sees the same word
    for (const x of [root, ...(kids.get(root.id) || [])]) for (const [t, y] of Object.entries(x.typ || {})) {
      const shown = (root.show?.[t] || x.show?.[t] || x.text).toLowerCase(); if (shown !== low && x.text.toLowerCase() !== low) continue;
      const viaShow = x.text.toLowerCase() !== low;
      set(t, y, viaShow ? 'short text' : root === mineRoot ? 'same word' : 'other sense', x.text);
    }
  }
  return out;
};
let mode = '', levels = 0; const hits = [];
for (const line of fs.readFileSync(process.argv[2], 'utf8').split('\n')) {
  const m = line.match(/^== (\w+)/); if (m) { mode = m[1]; continue; }
  const L = line.match(/^L(\d+) /); if (!L) continue; levels++;
  const themes = [...line.matchAll(/\[(\S+) "([^"]+)" [\d.]+: ([^\]]*)\]/g)].map(b => ({ id: b[1], name: b[2], words: b[3].split(', ').map(w => w.replace(/\*$/, '')) }));
  const onLevel = new Set(themes.map(t => t.id));
  for (const t of themes) for (const w of t.words) {
    const other = [...linksOf(w, t.id)].filter(([tid]) => tid !== t.id && onLevel.has(tid));
    for (const [tid, o] of other) hits.push({ mode, level: +L[1], word: w, shownIn: t.name, alsoIn: tname.get(tid), typ: o.y, how: o.how, via: o.via, showsThere: themes.find(x => x.id === tid).words });
  }
}
console.log(`${levels} levels; ${hits.length} words linked to another theme on the same level`);
const by = {}; for (const h of hits) by[h.how] = (by[h.how] || 0) + 1; console.log(JSON.stringify(by));
for (const h of hits) console.log(`${h.mode} L${h.level} [${h.how}]: "${h.word}" shown in ${h.shownIn}; ${h.alsoIn} (typ ${h.typ}${h.how !== "same word" ? ", as " + h.via : ""}) shows ${h.showsThere.join(", ")}`);
