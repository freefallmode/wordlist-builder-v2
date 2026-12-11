// A pure function of one string, remembered. The Checks ask the same question about the same text many times (a word is tokenised once per
// theme it is in and once per check that reads it): one run asked nameToks 380,000 times for 70,000 different texts (ISSUES E10).
// The result is shared, so a caller must not change it. The table is emptied when it is full, so it cannot grow without end in a long session.
export const memo = (fn, max = 200000) => {
  const m = new Map();
  return s => { let v = m.get(s); if (v === undefined && !m.has(s)) { if (m.size >= max) m.clear(); m.set(s, v = fn(s)); } return v; };
};
// Plain ASCII: lower case is all the folding such a text needs (no accent to strip, no compatibility form), and nearly every text is one.
export const ASCII = /^[\x00-\x7f]*$/;
