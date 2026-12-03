"""Build public/js/content.js from the published Vol 1 PDF (the text authority).

Run:  python3 build_content.py
Reads ~/Downloads/imani/HBDYWI vol 1.pdf. Wording is copied verbatim; only the
input fields (what the reader types into) are defined here, in FIELDS below.
"""
import fitz, json, re, os, sys

SRC = os.path.expanduser('~/Downloads/imani/HBDYWI vol 1.pdf')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public', 'js', 'content.js')

# first PDF page (1-based) of each day; day 15 and 19 carry misprinted running heads
STARTS = [13, 27, 45, 63, 75, 89, 109, 127, 141, 159, 175, 191, 207, 221, 235,
          251, 263, 281, 301, 317, 333, 345, 363, 381, 392]
NUM = ("ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN FOURTEEN "
       "FIFTEEN SIXTEEN SEVENTEEN EIGHTEEN NINETEEN TWENTY TWENTY-ONE TWENTY-TWO "
       "TWENTY-THREE TWENTY-FOUR").split()

SECTION = re.compile(r"^(REFLECTION|ACTION ASSIGNMENT|PRAYER JOURNAL|BEAT PROCRASTINATION NOTE|TODAY.S ANCHOR|SCRIPTURE)\b")
PART = re.compile(r"^(Part (One|Two|Three|Four|Five)|Step \d+):\s*")
PROMPT = re.compile(r"^(Today.s (?:action|Action|deliverable|Deliverable)|Evidence of (?:progress|Progress)|What I (?:discovered|Discovered)|My (?:next|Next) (?:action|Action)|Obstacle addressed|Next step):\s*(.*)$", re.S)


def clean(s):
    s = s.replace(' ', ' ')
    lines = [l.strip() for l in s.split('\n')]
    out = ''
    for l in lines:
        if not l:
            continue
        if out.endswith(('–', '-')) and not out.endswith(' -'):
            out += l
        else:
            out += (' ' if out else '') + l
    return re.sub(r'\s+', ' ', out).strip()


def is_header(text):
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    if not lines:
        return True
    if SECTION.match(lines[0]):
        return False
    for l in lines:
        if re.fullmatch(r'\d+', l):
            continue
        if re.search(r'[a-z]', l):
            return False
        if len(l) > 60:
            return False
    return True


def titlecase(t):
    small = {'a', 'an', 'the', 'and', 'of', 'on', 'to', 'for', 'with', 'in'}
    words = t.lower().split()
    out = []
    for i, w in enumerate(words):
        if i and w in small and w != 'it':
            out.append(w)
        else:
            out.append(w[:1].upper() + w[1:])
    s = ' '.join(out)
    return s.replace("It's", "It's").replace("I'm", "I'm")


HEADS = {'HOW BAD DO YOU WANT IT?', 'THE CONSEQUENCES OF OBEDIENCE', 'EXPECT TO WIN'}


def day_blocks(doc, a, b):
    """paragraph blocks of pages a..b-1 (1-based), headers removed, page-split paragraphs merged"""
    paras = []
    for pno in range(a - 1, b - 1):
        for blk in doc[pno].get_text('blocks', sort=True):
            if blk[6] != 0:
                continue
            raw = blk[4]
            if is_header(raw):
                if paras and paras[-1]['t'].startswith('ACTION ASSIGNMENT') and '—' in paras[-1]['t'] \
                        and not re.search(r'\d', raw) and not raw.strip().startswith('DAY ') \
                        and clean(raw) not in HEADS:
                    paras[-1]['t'] += ' ' + clean(raw)
                continue
            t = clean(raw)
            if not t:
                continue
            if paras and paras[-1]['page'] != pno and not re.search(r'[.?!:”"’)]$', paras[-1]['t']) \
                    and (t[:1].islower() or t[:1].isdigit() and not re.match(r'\d+\. ', t)):
                paras[-1]['t'] += ' ' + t
                paras[-1]['page'] = pno
                continue
            paras.append({'t': t, 'page': pno})
    return [p['t'] for p in paras]


def parse_day(n, paras):
    # chapter title + subtitle from opener
    i = paras.index('SCRIPTURE')
    day = {'n': n, 'scripture': [], 'reflection': None, 'assignment': None,
           'prayer': [], 'note': [], 'anchor': '', 'footnote': []}
    head = [p for p in paras[:i] if not p.startswith('DAY ')]
    day['subtitle'] = head[0] if head and n == 1 else ''
    j = i + 1
    VERSE = re.compile(r'^[1-3]?\s?[A-Z][a-z]+ \d+:\d[\d–\-, ]*\s*\((NIV|KJV|AMP|NKJV|ESV|NLT|MSG|NASB)\)')
    while j < len(paras) and not SECTION.match(paras[j]):
        p = paras[j]
        last = day['scripture'][-1] if day['scripture'] else ''
        if VERSE.match(p) or p.startswith(('Additional Scripture', 'Textual note')):
            day['scripture'].append(p)
        elif last and ((VERSE.match(last) and not last.rstrip().endswith(('”', '"', '’'))) or
                       (last.startswith('Additional') and not last.rstrip().endswith('.'))):
            day['scripture'][-1] += ' ' + p
        else:
            break
        j += 1
    # workbook = from REFLECTION heading
    k = next(x for x in range(len(paras)) if paras[x].startswith('REFLECTION'))
    sec, cur = None, None
    secs = []
    for p in paras[k:]:
        m = SECTION.match(p)
        if m:
            cur = {'kind': m.group(1).replace('’', "'"), 'head': p, 'paras': []}
            secs.append(cur)
            continue
        cur['paras'].append(p)
    for s in secs:
        kind = s['kind']
        if kind == 'REFLECTION':
            day['reflection'] = parse_reflection(n, s)
        elif kind == 'ACTION ASSIGNMENT':
            day['assignment'] = parse_assignment(n, s)
        elif kind == 'PRAYER JOURNAL':
            day['prayer'] = s['paras']
        elif kind == 'BEAT PROCRASTINATION NOTE':
            day['note'] = s['paras']
        elif kind.startswith('TODAY'):
            anchor, foot = [], []
            for p in s['paras']:
                if p.startswith(('Relationship-type concepts', 'Congratulations', 'I look forward', '— Imani')):
                    foot.append(p)
                elif foot:
                    foot.append(p)
                else:
                    anchor.append(p)
            day['anchor'] = ' '.join(anchor)
            day['footnote'] = foot
    return day


def parse_reflection(n, s):
    head = s['head']
    label = head.split('—', 1)[1].strip().title() if '—' in head else ''
    intro, items = [], []
    for p in s['paras']:
        m = re.match(r'^(\d+)\.\s+(.*)$', p)
        if m:
            body = m.group(2)
            # "1. Who's Already Connected to You?" as a short heading
            if len(body) < 70 and body.endswith('?') and n >= 7:
                items.append({'title': body, 'text': []})
            elif len(body) < 50 and n >= 7:
                items.append({'title': body, 'text': []})
            else:
                items.append({'title': '', 'text': [body]})
        elif items and items[-1]['title'] and not items[-1]['text']:
            items[-1]['text'].append(p)
        elif items:
            items[-1]['text'].append(p)
        else:
            intro.append(p)
    if not items:
        # unnumbered: a short question-title first line (Days 11-15) becomes the title
        if intro and len(intro[0]) < 70 and intro[0].endswith('?') and len(intro) > 1:
            items = [{'title': intro[0], 'text': intro[1:]}]
        else:
            items = [{'title': '', 'text': intro}]
        intro = []
    return {'label': label, 'intro': intro, 'items': items}


def parse_assignment(n, s):
    head = s['head']
    paras = list(s['paras'])
    if '—' in head:
        title = head.split('—', 1)[1].strip()
    else:
        title = paras.pop(0)
    title = titlecase(title) if title.isupper() else title
    intro, parts = [], []
    for p in paras:
        m = PART.match(p)
        if m:
            parts.append({'label': m.group(1), 'heading': p[m.end():].strip(), 'paras': []})
        elif parts:
            parts[-1]['paras'].append(p)
        else:
            intro.append(p)
    return {'title': title, 'intro': intro, 'parts': parts}


# ---------------------------------------------------------------------------
# Input fields. A field: {k: key, t: type, label?, ph?, ...}
#   t: text (expandable textarea) | line | list (n inputs) | table (rows x cols)
#      | rows (reader-added rows, max) | people (prayer support) | progress
# Where a field list is keyed by part index ('p0', 'p1'...) or 'intro'/'reflection'.
# Defaults: every reflection item -> one text; every part -> one text; an
# assignment with no parts -> one text after the intro.
PROGRESS = 'progress'
FIELDS = {
    1: {
        'p0': [{'t': 'text', 'k': 'assignment', 'label': 'My assignment',
                'ph': 'One clear statement of what I am committing to work on…'}],
        'p1': [{'t': 'table', 'k': 'cost', 'label': 'What Will This Require of Me?',
                'rows': ['Invest', 'Change', 'Learn', 'Sacrifice'],
                'cols': ['Requirement', 'Practical preparation step'], 'extra': True}],
        'p2': [{'t': 'people', 'k': 'support', 'max': 3}],
        'p3': [{'t': 'text', 'k': 'needs', 'label': 'Where I most need God’s wisdom, strength, discipline or direction'},
               {'t': 'text', 'k': 'request', 'label': 'My first prayer request',
                'help': 'Kept private. Nothing is shared automatically.'}],
    },
    2: {
        'p0': [{'t': 'text', 'k': 'focus', 'label': 'My prayer focus'}],
        'p1': [{'t': 'line', 'k': 'setAside', 'label': 'What I will set aside'},
               {'t': 'line', 'k': 'begin', 'label': 'When I will begin'},
               {'t': 'line', 'k': 'finish', 'label': 'When I will finish'},
               {'t': 'text', 'k': 'useTime', 'label': 'How I plan to use the time'}],
        'p2': [{'t': 'rows', 'k': 'env', 'label': 'Likely interruptions', 'cols': ['What may interrupt my fast', 'How I will prepare'], 'max': 8}],
    },
    3: {'intro': [{'t': 'rows', 'k': 'team', 'label': 'My prayer team check-in',
                   'cols': ['Prayer partner', 'Checked in / confirmed?'], 'max': 3,
                   'fromPeople': [1, 'support']}]},
    4: {'intro': [{'t': 'text', 'k': 'q1', 'label': '1. What am I trying to accomplish?'},
                  {'t': 'text', 'k': 'q2', 'label': '2. Why is this important to me?'},
                  {'t': 'text', 'k': 'q3', 'label': '3. Who or what will benefit?'},
                  {'t': 'text', 'k': 'q4', 'label': '4. What will it look like when accomplished?'},
                  {'t': 'text', 'k': 'vision', 'label': 'My vision is to…', 'big': True, 'shared': 'vision'},
                  {'t': 'text', 'k': 'consult', 'label': 'Who to consult privately, and what to develop before sharing'}]},
    5: {'intro': [{'t': 'ref', 'from': [4, 'vision'], 'label': 'My vision (Day Four)'},
                  {'t': 'text', 'k': 'q1', 'label': 'What will need ongoing attention after my vision becomes a reality?'},
                  {'t': 'text', 'k': 'q2', 'label': 'What responsibilities can I eventually share with others?'},
                  {'t': 'text', 'k': 'q3', 'label': 'What would need to be in place for this work to continue if I were no longer personally available?'}]},
    6: {
        'p0': [{'t': 'text', 'k': 'board', 'label': 'My vision board: what I put on it and where it lives'}],
        'p1': [{'t': 'ref', 'from': [4, 'vision'], 'label': 'My vision (Day Four)'},
               {'t': 'text', 'k': 'describe', 'label': 'What I see', 'big': True}],
        'p2': [{'t': 'table', 'k': 'components', 'rows': ['People', 'Resources', 'Knowledge', 'Activities', 'Preparation'],
                'cols': ['Major components']}],
        'p3': [{'t': 'text', 'k': 'have', 'label': 'What do I already have?'},
               {'t': 'text', 'k': 'missing', 'label': 'What am I missing?'},
               {'t': 'list', 'k': 'steps', 'label': 'What can I begin doing? My three steps, in order', 'n': 3, 'shared': 'steps'}],
    },
    7: {
        'p0': [{'t': 'table', 'k': 'areas', 'rows': ['Area 1', 'Area 2', 'Area 3'],
                'cols': ['Where another person’s contribution could help', 'Type of person or expertise needed']}],
        'p1': [{'t': 'table', 'k': 'partners', 'rows': ['Area 1', 'Area 2', 'Area 3'],
                'cols': ['Name, or where I might meet them', 'Kind of relationship']}],
        'p2': [{'t': 'line', 'k': 'who', 'label': 'The connection I chose'},
               {'t': 'text', 'k': 'step', 'label': 'My intentional step, and what I learned about them'}],
    },
    8: {
        'p0': [{'t': 'table', 'k': 'compare', 'rows': ['Already supported', 'Still needs attention'], 'cols': ['Components']}],
        'p1': [{'t': 'text', 'k': 'onboard', 'label': 'Areas that deserve closer attention'}],
        'p2': [{'t': 'rows', 'k': 'decide', 'label': 'Keep · Adjust · Reposition · Release', 'max': 10,
                'cols': ['Item', 'Response', 'Why'], 'choice': {1: ['Keep', 'Adjust', 'Reposition', 'Release']}}],
        'p3': [{'t': 'text', 'k': 'adjust', 'label': 'My one wise adjustment'}],
    },
    9: {
        'p0': [{'t': 'text', 'k': 'foundation', 'label': 'Examining the foundation'}],
        'p1': [{'t': 'ref', 'from': [6, 'steps'], 'label': 'My three starting steps (Day Six)'},
               {'t': 'text', 'k': 'action', 'label': 'The one action I will begin today'}],
        'p2': [{'t': 'line', 'k': 'when', 'label': 'When I will begin'}, {'t': 'line', 'k': 'what', 'label': 'What I intend to complete'}],
        'p3': [{'t': 'line', 'k': 'evidence', 'label': 'What I will be able to point to afterward'}],
        'p4': [{'t': PROGRESS, 'k': 'record'}],
    },
}
# Days 10-21 share the pattern: each Step gets a text field; the progress-record
# step gets the four prompts (labels taken from the book where printed).
GENERIC_PROGRESS_LABELS = ["Today's Action", 'Evidence of Progress', 'What I Discovered', 'My Next Action']
EXTRA = {
    18: {'p1': [{'t': 'table', 'k': 'columns', 'rows': [''], 'cols': ['My Responsibility', 'What I Must Entrust to God'], 'tall': True}]},
    20: {'p1': [{'t': 'text', 'k': 'done', 'label': 'What I completed today'}]},
    22: {
        'p0': [{'t': 'text', 'k': 'review', 'label': 'What needs to be added, clarified, reorganized or adjusted'}],
        'p1': [{'t': 'rows', 'k': 'phases', 'label': 'Major project phases', 'cols': ['Phase'], 'max': 12}],
        'p2': [{'t': 'rows', 'k': 'tasks', 'label': 'Tasks by phase', 'cols': ['Phase', 'Task'], 'max': 60}],
        'p3': [{'t': 'rows', 'k': 'tracker', 'label': 'Project action tracker', 'max': 80,
                'cols': ['Task', 'Phase', 'Who', 'Start', 'Due', 'Status'],
                'choice': {5: ['Not started', 'In progress', 'Waiting', 'Done']}, 'dates': [3, 4]}],
        'p4': [{'t': 'rows', 'k': 'milestones', 'label': 'Milestones', 'cols': ['Milestone', 'Target date'], 'max': 12, 'dates': [1]},
               {'t': 'text', 'k': 'priorities', 'label': 'Immediate priorities'}],
        'p5': [{'t': 'table', 'k': 'resources', 'rows': ['People', 'Finances', 'Materials', 'Equipment', 'Information'],
                'cols': ['Already available', 'Need to obtain']},
               {'t': 'text', 'k': 'roles', 'label': 'Responsibilities and how we’ll communicate'}],
        'p6': [{'t': 'line', 'k': 'cadence', 'label': 'How often I will review my plan'}],
    },
    23: {'intro': [{'t': 'text', 'k': 'move', 'label': 'My significant move'}]},
    24: {'intro': [{'t': 'list', 'k': 'three', 'label': 'Recognize your progress: three meaningful accomplishments, decisions or areas of growth', 'n': 3},
                   {'t': 'text', 'k': 'celebrate', 'label': 'How I will celebrate'},
                   {'t': 'text', 'k': 'continue', 'label': 'How I will continue'}]},
}
FIELDS.update({k: v for k, v in EXTRA.items()})


def attach_fields(day):
    n = day['n']
    spec = FIELDS.get(n, {})
    # reflection: one field per item
    for i, it in enumerate(day['reflection']['items']):
        it['fields'] = [{'t': 'text', 'k': f'r{i+1}', 'label': 'My reflection'}]
    a = day['assignment']
    a['fields'] = spec.get('intro', [])
    for i, p in enumerate(a['parts']):
        key = f'p{i}'
        if key in spec:
            p['fields'] = spec[key]
            continue
        # progress-record step: pull printed prompt labels
        prompts, rest = [], []
        for para in p['paras']:
            m = PROMPT.match(para)
            if m:
                prompts.append({'label': m.group(1), 'help': m.group(2)})
            else:
                rest.append(para)
        if prompts or 'Progress Record' in p['heading']:
            if prompts:
                p['paras'] = rest
            p['fields'] = [{'t': PROGRESS, 'k': f'rec{i}', 'prompts': prompts or [{'label': l, 'help': ''} for l in GENERIC_PROGRESS_LABELS]}]
        else:
            p['fields'] = [{'t': 'text', 'k': f'p{i}', 'label': 'My response'}]
    if not a['parts'] and not a['fields']:
        a['fields'] = [{'t': 'text', 'k': 'assignment', 'label': 'My response'}]
    # day 9 progress prompts printed in Step 5 text: keep text, use them as labels
    if n == 9:
        p = a['parts'][4]
        prompts, rest = [], []
        for para in p['paras']:
            m = PROMPT.match(para)
            (prompts.append({'label': m.group(1), 'help': m.group(2)}) if m else rest.append(para))
        p['paras'] = rest
        p['fields'][0]['prompts'] = prompts
    if n == 24:
        # the three activities are printed as one-line paragraphs; keep them as intro text
        pass


def main():
    doc = fitz.open(SRC)
    days = []
    for n in range(1, 25):
        paras = day_blocks(doc, STARTS[n - 1], STARTS[n])
        d = parse_day(n, paras)
        # title: from the opener page
        op = [clean(b[4]) for b in doc[STARTS[n - 1] - 1].get_text('blocks', sort=True)]
        k = op.index('SCRIPTURE')
        title_bits = [t for t in op[:k] if t and not t.startswith('DAY ') and not re.search(r'\d$', t)]
        if n == 1:
            d['title'] = 'How Bad Do You Want It?'
            d['subtitle'] = title_bits[-1]
        else:
            d['title'] = titlecase(' '.join(title_bits))
        attach_fields(d)
        days.append(d)
    data = {
        'volume': {'id': 'v1', 'number': 1, 'name': 'Volume One', 'title': 'The Work Starts Here',
                   'subtitle': 'A 24-Day Journey to Start Making Moves', 'author': 'Imani Green',
                   'source': 'How Bad Do You Want It? Volume One (published text)'},
        'days': days,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        f.write('/* generated by build_content.py from the published Vol 1 text. Do not edit by hand. */\n')
        f.write('window.HB_CONTENT = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    print('wrote', OUT, os.path.getsize(OUT), 'bytes')
    if '-v' in sys.argv:
        for d in days:
            a = d['assignment']
            print(f"\nDAY {d['n']}: {d['title']} | {d.get('subtitle','')}")
            print('  scripture:', [s[:60] for s in d['scripture']])
            print('  refl:', d['reflection']['label'], len(d['reflection']['intro']), [(it['title'][:40], len(it['text'])) for it in d['reflection']['items']])
            print('  assign:', a['title'], '| intro', len(a['intro']), '| fields', [f.get('k') for f in a['fields']])
            for p in a['parts']:
                print('    ', p['label'], p['heading'][:50], len(p['paras']), [f['t'] for f in p['fields']])
            print('  prayer', len(d['prayer']), 'note', len(d['note']), 'anchor', d['anchor'][:50], 'foot', d['footnote'])


if __name__ == '__main__':
    main()
