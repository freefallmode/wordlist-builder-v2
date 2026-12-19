"""One row per theme, grouped by level, for Google Sheets or Excel.

Usage: python themes_table.py levels.json OUT_BASENAME
Writes OUT_BASENAME.xlsx (a bold summary row per level, its theme rows grouped under it so they
collapse and expand), OUT_BASENAME-averages.xlsx (sheets Level averages, Words per theme, Theme reuse, Theme word sets, then the same Themes by level; per-level
averages: all levels, 1-500, 501-1800 and each block of 100) and OUT_BASENAME.csv (the theme
rows only, no grouping).

Columns: Level, Theme, Parent theme, Words, Split words, one count column per special bubble type,
Special notes. Text keeps the game's original case.
Special bubble counts:
  - Levels 1-500 place special bubbles on set words: each theme row counts its words of that type
    (Behind chain = words behind the chain separator), and the level row totals them.
  - Levels 501-1800 only switch a type on and give a min-max count; the game picks the words at
    load. The level row shows the range (e.g. "3-4"; "yes" for the chain separator) and the theme
    rows are left blank for those types.
"""
import csv, json, sys
from collections import Counter
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

src, base = sys.argv[1], sys.argv[2]
levels = json.load(open(src, encoding='utf-8'))

# (column header, levels.json random_specials key, prefix of the per-word 'special' note)
TYPES = [('Behind chain', 'chain separator', 'behind chain'), ('Cryptic', 'cryptic', 'cryptic'),
         ('Backward', 'backward', 'backward'), ('Frozen', 'frozen', 'frozen'), ('Burst', 'burst', 'burst'),
         ('Linked', 'linked', 'linked'), ('Key lock', 'key lock', 'locked'), ('Cracked', 'cracked', 'cracked'),
         ('Screw lock', 'screw lock', 'screw lock')]
HEAD = ['Level', 'Theme', 'Parent theme', 'Words', 'Split words'] + [t[0] for t in TYPES] + ['Special notes']


def theme_counts(t):
    return [sum(1 for x in t['words'] if any(s.startswith(p) for s in x.get('special', []))) for _, _, p in TYPES]


def theme_row(lv, t):
    notes = []
    for x in t['words']:
        notes += [f"{x['word']}: {s}" for s in x.get('special', [])]
        if x.get('icon'):
            notes.append(f"{x['word']}: picture ({x['icon']})")
    counts = theme_counts(t)
    rnd = lv.get('random_specials', {})
    counts = ['' if key in rnd else c for c, (_, key, _) in zip(counts, TYPES)]
    return ([lv['level'], t['theme'], t['parent'] or '', ', '.join(x['word'] for x in t['words']),
             sum(1 for x in t['words'] if x.get('split'))] + counts + ['; '.join(notes)])


def level_row(lv):
    rnd = lv.get('random_specials', {})
    totals = [sum(c) for c in zip(*(theme_counts(t) for t in lv['themes']))]
    cells = []
    for total, (_, key, _) in zip(totals, TYPES):
        if key in rnd:
            r = rnd[key]
            cells.append('yes' if r is None else (str(r[0]) if r[0] == r[1] else f'{r[0]}-{r[1]}'))
        else:
            cells.append(total)
    note = f"~{lv['start_moves_est']} moves"
    if lv['chain_separator']:
        note += ', chain separator'
    if rnd:
        note += '; special bubbles placed on random words when the level loads'
    return [lv['level'], f"{lv['themes_count']} themes", '', '', lv['split_words']] + cells + [note]


def safe(v):
    # keep Sheets from reading text as a formula
    return "'" + v if isinstance(v, str) and v and v[0] in '=+-@' else v


wb = Workbook()
ws = wb.active
ws.title = 'Themes by level'
ws.append(HEAD)
for c in ws[1]:
    c.font = Font(bold=True)
    c.alignment = Alignment(wrap_text=True, vertical='top')
ws.freeze_panes = 'A2'
ws.sheet_properties.outlinePr.summaryBelow = False   # the level row sits above its group
bold = Font(bold=True)
fill = PatternFill('solid', fgColor='E8EEF7')
n = 0
with open(base + '.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f)
    w.writerow(HEAD)
    for lv in levels:
        ws.append(level_row(lv))
        for c in ws[ws.max_row]:
            c.font, c.fill = bold, fill
        for t in lv['themes']:
            r = theme_row(lv, t)
            ws.append(r)
            ws.row_dimensions[ws.max_row].outline_level = 1
            w.writerow([safe(v) for v in r])
            n += 1
widths = [7, 28, 20, 55, 8] + [8] * len(TYPES) + [60]
for i, width in enumerate(widths):
    ws.column_dimensions[ws.cell(1, i + 1).column_letter].width = width
wb.save(base + '.xlsx')

# Second file: summary sheets first, then the data sheets.
#   Level averages | Words per theme | Theme word sets | Themes by level
avg = wb.create_sheet('Level averages', 0)
avg.append(['Levels', 'Levels in range', 'Themes per level (mean)', 'Themes (median)',
            'Levels with split words', 'Split words per level, where any (mean)',
            'Split words where any (median)', 'Split words per level, all levels (mean)']
           + [h for name, _, _ in TYPES for h in (f'{name}: levels with any',
                                                 f'{name}: bubbles per level, where any (mean)')])
for c in avg[1]:
    c.font = bold


def type_counts(l):
    """Per type: the number of bubbles in the level, the midpoint of the random range for
    levels 501+, None when the level has the type but no count (random chain separator), 0 when none."""
    rnd = l.get('random_specials', {})
    totals = [sum(c) for c in zip(*(theme_counts(t) for t in l['themes']))]
    out = []
    for total, (_, key, _) in zip(totals, TYPES):
        if key in rnd:
            r = rnd[key]
            out.append(None if r is None else (r[0] + r[1]) / 2)
        else:
            out.append(total)
    return out


def stats(name, lv):
    t = [l['themes_count'] for l in lv]
    s = [l['split_words'] for l in lv]
    nz = [x for x in s if x]
    med = lambda xs: sorted(xs)[len(xs) // 2] if len(xs) % 2 else sum(sorted(xs)[len(xs) // 2 - 1:len(xs) // 2 + 1]) / 2
    row = [name, len(lv), round(sum(t) / len(t), 2), med(t), len(nz),
           round(sum(nz) / len(nz), 2), med(nz), round(sum(s) / len(s), 2)]
    per = list(zip(*(type_counts(l) for l in lv)))
    for col in per:
        has = [x for x in col if x != 0]
        nums = [x for x in has if x is not None]
        row += [len(has), round(sum(nums) / len(nums), 2) if nums else '']
    avg.append(row)


stats('All 1-1800', levels)
stats('1-500', levels[:500])
stats('501-1800', levels[500:])
for b in range(0, len(levels), 100):
    stats(f'{b + 1}-{b + 100}', levels[b:b + 100])
avg.insert_rows(5)
avg.append([])
avg.append(['Special-bubble means: levels 501+ place bubbles on random words; their count is taken as '
            'the middle of the level\'s min-max range. Random chain separators have no count, so they '
            'count in "levels with any" but not in the mean.'])
for i, width in enumerate([12, 10, 14, 10, 14, 18, 14, 18] + [12, 16] * len(TYPES)):
    avg.column_dimensions[avg.cell(1, i + 1).column_letter].width = width
for c in avg[1]:
    c.alignment = Alignment(wrap_text=True, vertical='top')
avg.freeze_panes = 'B2'

# Theme words sheet: every theme name once (case-insensitive), with all the words it uses across levels.
pools = {}
for lv in levels:
    for t in lv['themes']:
        key = ' '.join(t['theme'].lower().split())
        p = pools.setdefault(key, {'name': t['theme'], 'levels': [], 'words': {}})
        p['levels'].append(lv['level'])
        for x in t['words']:
            p['words'].setdefault(' '.join(x['word'].lower().split()), x['word'])
tw = wb.create_sheet('Theme word sets', 1)
tw.append(['Theme', 'Words', 'Levels used', 'First level', 'All words'])
for c in tw[1]:
    c.font = bold
for key in sorted(pools):
    p = pools[key]
    tw.append([safe(p['name']), len(p['words']), len(p['levels']), p['levels'][0],
               safe(', '.join(sorted(p['words'].values(), key=str.lower)))])
tw.freeze_panes = 'B2'
tw.auto_filter.ref = f'A1:E{len(pools) + 1}'
for col, width in zip('ABCDE', (30, 8, 8, 8, 120)):
    tw.column_dimensions[col].width = width

# Words per theme: every theme slot in a level has 4 words, so the spread is in the word sets.
ws_ = wb.create_sheet('Words per theme', 1)
ws_.append(['Every theme in a level has exactly 4 words. These stats count each theme\'s whole word '
            'set across all the levels it appears in (sheet Theme word sets).'])
ws_.append([])
ws_.append(['Themes counted', 'Themes', 'Min words', 'Max words', 'Mean', 'Median'])
for c in ws_[3]:
    c.font = bold
sizes = {k: len(p['words']) for k, p in pools.items()}
groups = [('All themes', list(sizes)),
          ('Themes in more than one level', [k for k in pools if len(pools[k]['levels']) > 1]),
          ('Themes whose words change', [k for k in pools if sizes[k] > 4])]
for name, keys in groups:
    xs = sorted(sizes[k] for k in keys)
    mid = len(xs) // 2
    ws_.append([name, len(xs), xs[0], xs[-1], round(sum(xs) / len(xs), 2),
                xs[mid] if len(xs) % 2 else (xs[mid - 1] + xs[mid]) / 2])
ws_.append([])
ws_.append(['Words in the set', 'Themes'])
for c in ws_[ws_.max_row]:
    c.font = bold
for size, count in sorted(Counter(sizes.values()).items()):
    ws_.append([size, count])
for col, width in zip('ABCDEF', (30, 10, 10, 10, 10, 10)):
    ws_.column_dimensions[col].width = width

# Theme reuse: how often a theme comes back within the first N levels.
ru = wb.create_sheet('Theme reuse', 2)
ru.append(['A theme counts as the same when its name matches ignoring case. "Same 4 words" = a repeat '
           'whose four words match an earlier appearance of that theme exactly.'])
ru.append([])
ru.append(['Levels', 'Themes shown', 'Different themes', 'Repeat appearances', 'Repeats, % of shown',
           'Repeats with the same 4 words', 'Themes used more than once', 'Most used'])
for c in ru[3]:
    c.font = bold
ordered = sorted(levels, key=lambda l: l['level'])
last = ordered[-1]['level']
for n in (10, 20, 50, 100, 500, last):
    seen, count = {}, Counter()
    shown = rep = same = 0
    for lv in ordered:
        if lv['level'] > n:
            break
        for t in lv['themes']:
            key = ' '.join(t['theme'].lower().split())
            four = '|'.join(sorted(' '.join(x['word'].lower().split()) for x in t['words']))
            shown += 1
            count[key] += 1
            if key in seen:
                rep += 1
                same += four in seen[key]
                seen[key].add(four)
            else:
                seen[key] = {four}
    top = sorted(count.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
    ru.append([f'1-{n}' if n != last else f'All (1-{n})', shown, len(count), rep, round(100 * rep / shown, 1),
               same, sum(1 for v in count.values() if v > 1),
               safe(', '.join(f'{pools[k]["name"]} {v}' for k, v in top))])
for col, width in zip('ABCDEFGH', (14, 12, 14, 16, 16, 16, 16, 50)):
    ru.column_dimensions[col].width = width
wb.save(base + '-averages.xlsx')
print(len(levels), 'levels,', n, 'theme rows')
