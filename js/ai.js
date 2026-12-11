// Claude, called straight from the browser with the user's own API key (kept for the session unless "remember" is ticked).
// Replies use structured outputs, so they are always valid JSON of the shape in the schema.
import { POS, TYPES, REGIONS, FLAG_HELP, pathOf, descendants, eff, themeLocked } from './model.js';

export const MODELS = [['claude-opus-5-5', 'Claude Opus 5.5'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5'], ['claude-haiku-5-5', 'Claude Haiku 5.5']];
const PRICE = { 'claude-opus-5-5': [4, 20, 0.2], 'claude-sonnet-5-5': [2, 10, 0.1], 'claude-haiku-5-5': [0.1, 0.5, 0.01], 'claude-fable-5-2': [8, 40, 0.2] };   // $ per million tokens: in, out, cache read (platform.claude.com/docs/en/about-claude/pricing, 2026-11-15; fable-5-2 from the API reference, 2026-11-19)
const HAIKU_LONG = 100000;   // Haiku 5.5 prompts over 100K tokens cost 5x ($0.50 / $2.50 per million, not $0.10 / $0.50)

let sessionKey = '';
export function setKey(k, remember) {
  sessionKey = k.trim();
  try { remember ? localStorage.setItem('wlb2-key', sessionKey) : localStorage.removeItem('wlb2-key'); } catch { /* private window */ }
}
export function getKey() {
  if (!sessionKey) { try { sessionKey = localStorage.getItem('wlb2-key') || ''; } catch { /* ignore */ } }
  return sessionKey;
}

// The model is an app setting (the same for every library), so it lives in the browser, not in the project.
export function getModel() {
  try { const m = localStorage.getItem('wlb2-model'); if (m && MODELS.some(x => x[0] === m)) return m; } catch { /* ignore */ }
  return MODELS[0][0];
}
export function setModel(m) { try { localStorage.setItem('wlb2-model', m); } catch { /* ignore */ } }

// `model` is the model that served the reply (response.model, which is the fallback model after a refusal fallback), `asked` the one requested: a served model with no listed price is
// priced as the one asked for. The usage `iterations` entries are not split out: a reply that ran on a fallback model after a decline is priced whole at the serving model's rates.
export const cost = (model, u, asked = model) => {
  const p = PRICE[model] || PRICE[asked] || PRICE['claude-opus-5-5'];
  const prompt = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
  const k = (PRICE[model] ? model : asked) === 'claude-haiku-5-5' && prompt > HAIKU_LONG ? 5 : 1;
  return k * ((u.input_tokens || 0) * p[0] + (u.cache_creation_input_tokens || 0) * p[0] * 1.25 + (u.cache_read_input_tokens || 0) * p[2] + (u.output_tokens || 0) * p[1]) / 1e6;
};

export async function claude({ model, system, prompt, schema, maxTokens = 12000, effort = 'medium', signal }) {
  const key = getKey();
  if (!key) throw Error('Add your Anthropic API key in Settings first.');
  const body = { model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }], output_config: { format: { type: 'json_schema', schema } } };
  if (system) body.system = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
  const headers = { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
  body.output_config.effort = effort;
  if (model !== 'claude-haiku-5-5') {                // Haiku 5.5 has no server-side fallback
    body.fallbacks = 'default';                      // if a safety classifier declines, retry on another model instead of failing
    headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body), signal });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Error((j.error && j.error.message) || 'HTTP ' + r.status);
  if (j.stop_reason === 'refusal') throw Error('Claude declined this request.');
  if (j.stop_reason === 'max_tokens') throw Error('The reply was cut off. Ask for fewer words.');
  const text = j.content.filter(c => c.type === 'text').map(c => c.text).join('');
  return { data: JSON.parse(text), cost: j.usage ? cost(j.model || model, j.usage, model) : 0 };
}

// ---------- word generation ----------

const bool = { type: 'boolean' };
const str = { type: 'string' };
const strs = { type: 'array', items: str };
const int = { type: 'integer' };
const aliasSchema = { type: 'object', additionalProperties: false, required: ['text', 'gloss', 'kind', 'region', 'familiarity', 'typicality'],
  properties: { text: str, gloss: str, kind: { type: 'string', enum: ['synonym', 'regional', 'spelling'] }, region: { type: 'array', items: { type: 'string', enum: REGIONS } }, familiarity: int, typicality: int } };
const entrySchema = { type: 'object', additionalProperties: false,
  required: ['text', 'gloss', 'pos', 'type', 'familiarity', 'typicality', 'adult', 'level31', 'tm', 'offensive', 'region', 'aliases'],
  properties: { text: str, gloss: str, pos: { type: 'string', enum: POS }, type: { type: 'string', enum: TYPES }, familiarity: int, typicality: int,
    adult: bool, level31: bool, tm: bool, offensive: bool, region: { type: 'array', items: { type: 'string', enum: REGIONS } }, aliases: { type: 'array', items: aliasSchema } } };
export const WORDS_SCHEMA = { type: 'object', additionalProperties: false, required: ['entries'], properties: { entries: { type: 'array', items: entrySchema } } };

export const GAME = `You build the word lists for a themed word-sorting game. A level shows words from 8 to 12 themes, four words per theme, mixed together; the player sorts each word into its theme (and the theme's name is revealed when it is complete). Players are typical adult English readers, and the game has three difficulty modes (easy, medium and hard), so every theme needs words across the whole range of how well known they are.

Every word you list must belong to the theme unambiguously: a thoughtful player must not be able to argue that it fits a different, ordinary theme better. Prefer words that are specific to the theme.

Entries. An entry is ONE meaning of ONE written form. Write the text as it is normally written: proper nouns capitalized (Paris, Mercury the planet), acronyms in capitals (NASA), common words lowercase, American spelling. Two meanings of a word are two entries; if the text has any other meaning, give a short gloss in a few words to tell the meanings apart (for example "ass" with gloss "donkey"; "Apple" with gloss "tech company"); otherwise leave the gloss empty. Single words, or names and compounds of up to four words (up to 20 letters); never longer phrases unless the theme is about phrases.
Write the entry in the sense this theme means, and gloss and rate that sense (Maltese the dog in dog breeds, not the language).
Capitals follow the dictionaries for the sense; where they disagree or say "often capitalized", write it lowercase (cheddar, brie). A proper word inside a phrase keeps its capital (French fries); style and movement names are lowercase unless the word is only a name (baroque, Victorian).
Diacritics: keep them when a major English dictionary prints them (jalapeño, Gruyère), and then add the plain form as a "spelling" alias with no region (jalapeno).

pos: noun, verb, adjective, adverb, other (prepositions, numbers, interjections and so on). Proper nouns are nouns.
type: common (ordinary word), person (a named person or character), place, org (company, brand, team, group), title (book, film, song, game, artwork), proper (other proper name), acronym, phrase (ordinary idiom or set phrase only, never a name; the type must always say what the entry really is, and is never changed to get past the word limit). Given names are person. A brand is org with tm, a named product proper with tm; a company name has no tm.

familiarity, how widely known the word itself is among players, 1 to 5. Be honest and conservative; rate by what a typical adult actually knows, not by how common the thing is in the world. 1 = every child and adult knows it (apple, dog). 2 = nearly every adult (plum, otter). 3 = many adults but not all (quince, ocelot). 4 = people with the interest, job or region (kumquat, quokka). 5 = few people (pulasan, a rare specialist term). Do not rate an obscure word as easy. For names (people, places, organisations, titles, acronyms) do not use how often the name appears in text: ask whether a typical adult would know who or what it is (Cleopatra 2, Tutankhamun 3, Hatshepsut 4), and when unsure pick the harder rating.
typicality: how typical the word is OF THIS THEME (typicality), 1 to 5: 1 = among the first words anyone names for the theme, 3 = an ordinary member, 5 = a real member but peripheral. It is not how well known the word is: a tomato in "fruits" is a 5 even though everyone knows it.

Flags (true only when it really applies to this meaning of the word):
- tm: ${FLAG_HELP.tm}
- adult: ${FLAG_HELP.adult}
- level31 (first level 31; was the sensitive flag): ${FLAG_HELP.late}
- offensive: ${FLAG_HELP.offensive} Never list a word whose meaning here is crude, vulgar or a slur; mild insults are fine but offensive. A phrase is offensive when the word keeps its offending meaning (wicked witch), not when the phrase names something harmless (witch hazel); a name only when the whole name is the word.
Themes carry the same adult, offensive and trademark flags (and a first level, 31 for religion, politics, death, alcohol), plus a language-specific flag and a foreign-language flag (the theme's words are mostly not English).
- ${FLAG_HELP.lang}
Theme flags are inherited by its words' links, so a word does not need a flag only because its theme has one.
region: only if the word is mainly known in particular regions, using the codes (US, CA, UK, IE, AU, NZ, ZA, IN, TR); otherwise empty.

Aliases. Add aliases only when there is a real, commonly used alternative that fits the same theme: a strict synonym, a regional word (sidewalk US, pavement UK; give region), or a spelling variant (color / colour, kind "spelling", region UK). Each alias gets its own honest familiarity and typicality: a rarer alias should have a higher number. Never list the same concept as separate top-level entries. kind "synonym" is only for a strict substitute that a player would accept as the same answer in every theme (besan / gram flour); a near match (sofa / couch) is not an alias. A "spelling" alias is the same word spelt another way (satnav is not a spelling of GPS); a "regional" alias always has its region. Leave aliases empty when there are none.


Overlap. Never list two words for the same thing in a theme, or a word and a more specific form of it (cola and Coca-Cola, pasta and pasta sauce). Keep the generic word. In a theme of a general category (soft drinks), a brand and its generic word are one answer, so list one of them; in a theme of examples or kinds (fizzy drinks), brands and generic names may be separate members. If a theme has four or more subtypes of one thing, they belong in their own sub-theme; with fewer, list only the best-known. A member is one of the theme's things, never a mixture, collection or the whole category (not "mixed nuts" in nuts, "assorted sweets" in sweets, "fruit salad" in fruits), and never the bare category word in a theme of its kinds (not "road" in road types, "aircraft" in aircraft types). A longer entry that merely contains a member's word is not a member because of that; check it against the theme on its own. A part, product, food, person, place or event built on a member is a different thing (not "oil well" in fossil fuels, "chicken wings" or "duck breast" in poultry, "candle maker" in candle words, "elephant seal" in animals with tusks, "engagement party" in life events). When a player would take two entries as the same answer (pruning shears and shears, user interface and interface, stand mixer and mixer, spinning top and top), list only the shorter.

Word families. Never list two forms of the same word in a theme (vote and votes, ski and skiing): list the one the theme uses. Of words that share a root but are different words (gamer and gaming, joy and joyful, pup and puppy, host and hostess), list only the one that fits the theme best. A player should never be able to pair two members just because they look alike. Wordplay themes, where the spelling or form is the point, are the exception.

Theme names. Follow the entry case rule (capital only for proper names and their adjectives) and the spelling of the root entry, diacritics included. Keep the name as short as possible, because screen space in the game is tight: aim for 24 characters at most, never over 30. Drop words the members make obvious (snakes, not types of snakes), prefer the shorter everyday word, and use a widely known abbreviation (US, TV, UK); shorten only while the name still says clearly what the members share. The name describes its members by itself, outside the tree, and contains no member's word. Never propose a theme that repeats an existing one under another name (bike races / cycling races).
Complete themes are a finite set: list EVERY member exactly and correctly, nothing else, however many that is: one entry per member, named as in the note; another name for a member is an alias, never a second entry.`;

export function wordsPrompt(P, t, n, spread, extra) {
  const path = pathOf(P, t.id).join(' > ');
  const have = (P.ix.byTheme.get(t.id) || []).filter(e => !e.aliasOf).map(e => e.text + (e.gloss ? ` (${e.gloss})` : ''));
  const kids = descendants(P, t.id).slice(0, 12).map(k => k.name);
  const lines = [`Theme: ${t.name}`, `Place in the tree: ${path}`];
  if (t.note) lines.push(`Note: ${t.note}`);
  const lang = eff(P, t.id).lang;
  if (lang) lines.push('This theme is language-specific (spelling, sound, slang or wordplay): every word you list must satisfy its rule exactly.');
  if (t.tkind === 'compound' && /^compound-(end|start):./.test(t.rule || '')) lines.push(`This is a compound theme (rule ${t.rule}): every member is a FULL TERM people say as a unit (break room, firefly), written in full as the entry text. The game shows the player only the short word. Rate familiarity, typicality, pos, type and the flags for the full term, never for the bare word. Skip loose phrases that are only an ordinary word plus the shared word.`);
  else if (!t.group && !lang) lines.push('If the theme collects kinds of one thing, a member that is only a modifier (green, herbal, solid, igneous) is written as the full term (green tea, solid line, igneous rock), and the ratings describe the full term. A word that already means the thing on its own (pine, tote, Pacific, merino, Gala, axe) stays as it is, and so do closed compounds (buttermilk, redwood), hyphenated terms (A-road, post-rock) and phrases with the theme word first (island chain, massage gun). The test: seen alone in the theme, would the short word still identify the kind? If not (town car, toy train), keep the full term as the text.');
  if (t.tkind === 'people') lines.push('This is a people theme: every member is a real person, written as people usually name them (Einstein, Marie Curie, the Beatles members by name); type person. No fictional characters, no job or role words.');
  if (t.tkind === 'name') lines.push('This is a names theme: every member is a given name or surname as a word (Olivia, Jack, Smith), not a particular person.');
  if (themeLocked(P, t) || t.familyOk) lines.push('Here the form of the word is part of the theme, so two words of one family may both be members when the theme calls for it.');
  if (t.complete) lines.push('COMPLETE theme: the note lists the exact members; list each one once, as the note names it, with no extras.');
  if (kids.length) lines.push(`Sub-themes exist (${kids.join(', ')}); words here should be typical of this theme itself, not copies of what the sub-themes will hold.`);
  if (have.length) lines.push(`Already in the theme (do not repeat): ${have.slice(0, 150).join(', ')}`);
  if (t.complete) lines.push('Return the whole set.');
  else lines.push(`Return about ${n} words. ${spread}`);
  if (extra) lines.push(`Extra instructions: ${extra}`);
  return lines.join('\n');
}

export const SPREADS = {
  // By word difficulty: the harder of a word's familiarity and its typicality in this theme (the game's band). Simon, 2026-11-20.
  even: "Spread them across the difficulty range, where a word's difficulty is the harder of its familiarity and its typicality in this theme: roughly a third easy (both 1 to 2), a third in the middle (the harder is 3), and a third hard (the harder is 4 to 5), but only words that really belong.",
  easy: 'Give the easiest words first: mostly words whose familiarity and typicality in this theme are both 1 to 2.',
  hard: 'Give harder words that still clearly belong: mostly words whose familiarity or typicality in this theme is 3 to 5, skipping the obvious ones already listed.',
};

export async function generateWords(P, t, { n = 20, spread = 'even', extra = '', model, signal }) {
  const r = await claude({ model, system: GAME, prompt: wordsPrompt(P, t, n, SPREADS[spread] || SPREADS.even, extra), schema: WORDS_SCHEMA, maxTokens: t.complete ? 16000 : 12000, signal });
  return { entries: r.data.entries, cost: r.cost };
}

// ---------- theme difficulty ----------


// Identifiability is a second, separate judgement (tools/gen/BRIEF-ident.md): how easily a player works out the theme from four of its members, whatever the difficulty of those words. Rate it for every theme a generation creates (`ident` in a THEMES block).
export const IDENT_SCALE = 'Identifiability, 1 to 5: how easily a player works out the theme from four of its members, assuming the words shown are easy ones. 1 = obvious (colors, farm animals); 2 = clear and specific (musical instruments, chess pieces); 3 = needs a moment (a loose property such as things that are round, a compound word theme); 4 = hard: broad or a trick (things made of metal, hidden words, starts-with and rhyme themes); 5 = obscure (unusual letter patterns, rules a player would not think to test). Judge the theme alone; popularity and appeal are separate.';

