// What the test files share: a small theme tree, a library made from it, and two words that make a theme's dialect bits.
import { newProject, addEntry, reindex } from '../js/model.js';
import { parseOutline } from '../js/outline.js';

export const tree = `Things:
  fruits
    citrus
  colors [adult]
    shades of blue [complete] -- navy, sky
    wild [region:US,UK] [from:31]
`;
export function project() {
  const P = newProject();
  P.themes = parseOutline(tree).themes;
  return P;
}
export const withDialects = (P, tid) => { addEntry(P, 'zzuk', { fam: 1, typ: { [tid]: 1 }, region: ['UK'] }); addEntry(P, 'zzus', { fam: 1, typ: { [tid]: 1 }, region: ['US'] }); reindex(P); return P; };
