// The Checks, run beside the page. One run reads the whole library and takes seconds; on the page's own thread the window froze for that long
// (ISSUES E11). The Checks window (js/dialogs.js showValidation) starts this file as a module worker, hands it the library as the project file's
// text and gets the list of issues back. The library is read from that text as the tools read the saved file, so the list is the one the gate
// would give for it. If the browser cannot start the worker, the window runs the Checks on the page as before.
import { parseProject } from './store.js';
import { reindex } from './model.js';
import { validate } from './validate.js';
import { loadFreq } from './freq.js';

// text: the project file's text. freq: the address of the frequency list, or '' to check without it (the page had none loaded).
export async function runChecks({ text, freq = '' }) {
  const P = parseProject(text); reindex(P);
  if (freq) await loadFreq(freq);
  return validate(P);
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ev => {
    try { self.postMessage({ issues: await runChecks(ev.data) }); }
    catch (e) { self.postMessage({ error: e?.message || String(e) }); }
  };
}
