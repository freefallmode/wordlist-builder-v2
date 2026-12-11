// An edit made by hand in the app is a review. The status `rev` means "reviewed: by hand, or by a library batch Simon approved" (DESIGN.md, section 3),
// and the gate asks for it on every entry a change adds or changes (tools/checks-core.mjs diffRules, gate step i). A batch script sets it on the
// entries it touches; the app's screens set it here on the entries an edit changes, so a project file saved from the app can pass the gate
// (ISSUES I44: until 2026-12-11 no edit in the app set it, and 46,456 of the 63,978 entries of v656 were still `gen`).
// A word ADDED in the app keeps its own status (`new` by hand, `gen` from Generate): an added word is not a reviewed one, and the gate refuses it
// until someone edits it or sets rev in the entry window.
import { entryLine } from './store.js';

export const markRev = es => { let n = 0; for (const e of es || []) if (e && e.status !== 'rev') { e.status = 'rev'; n++; } return n; };

// What the gate compares: the entry as the project file holds it, whatever the order of its keys, without the status itself.
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
export const entrySig = e => { const o = JSON.parse(entryLine(e)); delete o.status; return canon(o); };

// The entries of a list that an edit changes: call watch(list) before the edit and the function it returns after it.
// For an edit made through a model function that touches more than the entry in hand (kin lists, the aliases of a deleted root, forms used).
export function watch(es) {
  const was = new Map(); for (const e of es || []) if (e && !was.has(e)) was.set(e, entrySig(e));
  return () => [...was].filter(([e, s]) => entrySig(e) !== s).map(([e]) => e);
}

// The entries deleting `e` may change: its aliases (one becomes the root), its kin and the entries that have it as kin, and the entries that show it as their form.
export const nearEntry = (P, e) => P.entries.filter(x => x !== e && (x.aliasOf === e.id || (x.kin || []).includes(e.id) || (e.kin || []).includes(x.id) || Object.values(x.use || {}).includes(e.id)));
