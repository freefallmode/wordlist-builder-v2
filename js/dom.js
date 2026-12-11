// Small DOM helpers: element builder, dialogs, toasts.

// h('div.cls#id', { onclick, title }, child, 'text', ...) -> element. Falsy children are skipped; arrays are flattened.
const sels = new Map();   // each selector is parsed once: [tag, classes, id]
const parse = sel => {
  const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i), ps = m[2].match(/[.#][\w-]+/g) || [];
  const r = [m[1] || 'div', ps.filter(p => p[0] === '.').map(p => p.slice(1)).join(' '), ps.filter(p => p[0] === '#').map(p => p.slice(1)).pop()];
  sels.set(sel, r); return r;
};
export function h(sel, attrs, ...kids) {
  const [tag, cls, id] = sels.get(sel) || parse(sel);
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (id) el.id = id;
  if (attrs != null && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.classList.add(...String(v).split(/\s+/).filter(Boolean));   // adds to the classes from the selector
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'selected' || k === 'disabled' || k === 'indeterminate') el[k] = v;
    else if (k === 'data') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = c => { if (Array.isArray(c)) c.forEach(add); else if (c !== false && c != null) el.append(c instanceof Node ? c : document.createTextNode(String(c))); };
  kids.forEach(add);
  return el;
}
// sig() takes h()'s arguments and returns a string, equal for two calls whenever h() would build the same elements, attributes and text (handlers aside): a cheap test of whether a table row needs building again.
// Nested sig() results are elements, other strings text (data never holds the control characters used as markers).
const kidSig = k => { let s = ''; for (const c of k) s += Array.isArray(c) ? kidSig(c) : c === false || c == null ? '' : typeof c === 'string' && c[0] === '\u0001' ? c : '\u0002' + c; return s; };
export function sig(sel, attrs, ...kids) {
  if (attrs != null && (typeof attrs !== 'object' || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  let s = '\u0001' + sel;
  for (const k in attrs) { const v = attrs[k]; if (v !== false && v != null && typeof v !== 'function') s += '\u0003' + k + '=' + (typeof v === 'object' ? JSON.stringify(v) : v); }
  return s + '\u0004' + kidSig(kids) + '\u0005';
}
export const $ = (s, r = document) => r.querySelector(s);

export function select(values, current, attrs = {}) {
  const s = h('select', attrs);
  for (const v of values) { const [val, label] = Array.isArray(v) ? v : [v, v || '(none)']; s.append(h('option', { value: val }, label)); }
  s.value = current;
  return s;
}
export const check = (label, checked, attrs = {}) => h('label.chk', {}, h('input', { type: 'checkbox', checked, ...attrs }), ' ', label);
export const field = (label, control, hint) => h('label.field', {}, h('span.lab', label), control, hint && h('span.hint', hint));

// Modal dialog. `body` is a node; `buttons` is [{ label, primary, action: () => result | false | Promise }]. Returns when closed.
// An action returning false keeps the dialog open.
export function dialog(title, body, buttons = [{ label: 'Close' }], { wide = false } = {}) {
  return new Promise(resolve => {
    const d = h('dialog' + (wide ? '.wide' : ''));
    const st = h('div.st');
    const close = v => { d.close(); d.remove(); resolve(v); };
    // While an action is in hand every button is off (a second click, or another button, started a second action over the first), and Esc does not
    // close the window under it (ISSUES B50). An action gets (st, signal); a button marked `stoppable` turns into "Stop" while its action runs, and
    // Stop or Esc aborts the signal: the action ends with "Stopped." and the window stays open.
    let running = null;   // { ctl, stoppable } of the action in hand
    const btns = buttons.map(b => h('button' + (b.primary ? '.primary' : ''), {
      type: 'button',
      onclick: async ev => {
        const el = ev.currentTarget;
        if (running) { if (running.el === el && running.stoppable) { running.ctl.abort(); st.textContent = 'Stopping…'; } return; }
        const ctl = new AbortController();
        running = { ctl, stoppable: !!b.stoppable, el };
        for (const x of btns) x.disabled = true;
        if (b.stoppable) { el.disabled = false; el.textContent = 'Stop'; }
        try { const r = b.action ? await b.action(st, ctl.signal) : true; if (r !== false) close(r === undefined ? true : r); }
        catch (e) { st.textContent = ctl.signal.aborted ? 'Stopped.' : e.message; st.classList.toggle('err', !ctl.signal.aborted); }
        finally { running = null; el.textContent = b.label; for (const x of btns) x.disabled = false; }
      },
    }, b.label));
    d.append(h('h2', title), h('div.dbody', body), st, h('div.dbtns', btns));
    d.addEventListener('cancel', ev => {
      ev.preventDefault();
      if (running) { if (running.stoppable) { running.ctl.abort(); st.textContent = 'Stopping…'; } return; }   // the action in hand ends first
      close(false);
    });
    document.body.append(d);
    d.showModal();
  });
}

let toastTimer;
export function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), err ? 6000 : 2500);
}

export const debounce = (fn, ms) => { let t, a; const d = (...x) => { a = x; clearTimeout(t); t = setTimeout(() => { t = 0; fn(...a); }, ms); }; d.flush = () => { if (t) { clearTimeout(t); t = 0; fn(...a); } }; return d; };
export const plural = (n, w) => `${n.toLocaleString()} ${n === 1 ? w : w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + 's'}`;
export const fmtBytes = n => n > 1e6 ? (n / 1e6).toFixed(2) + ' MB' : (n / 1e3).toFixed(0) + ' KB';
