"""Layout-variation checks: the same rows printed in many layouts must all be read (nothing lost).
Runs the reader the way the app does (pickPages, guessCols, extract), without OCR. About a minute."""
import sys, os, itertools, json
from playwright.sync_api import sync_playwright
BASE = 'http://localhost:8765/'
passed = failed = 0
def check(ok, name, detail=''):
    global passed, failed
    if ok: passed += 1; print('  ok   ', name)
    else: failed += 1; print('  FAIL ', name, '->', detail)

TRUTH = [  # name, value, unit, ref, kind
    ('Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0', 'num'),
    ('Glucose', '92', 'mg/dL', '70 - 99', 'num'),
    ('Creatinine', '1.1', 'mg/dL', '0.7 - 1.3', 'num'),
    ('URINE GLOBULIN', 'ABSENT', '', 'ABSENT', 'word'),
    ('LEUKOCYTES', 'PRESENT', '', 'ABSENT', 'word'),
    ('PUS CELLS', '4-5', '/HPF', '0-4', 'count'),
    ('RBCs', 'NIL', '/HPF', 'NIL', 'word'),
    ('CASTS', 'ABSENT', '', 'ABSENT', 'word'),
]
JS = """(args) => {
  const P = args.P, pk = LabParse.pickPages(P), g = LabParse.guessCols(P, pk.sel), out = LabParse.extract(P, null, pk.sel, g && g.cols);
  return out.tests.map(t => ({ n: t.name, v: t.value, u: t.unit, r: t.ref, a: t.aside || '' }));
}"""
def build(layout, ocr, typos):
    rows = []; y = 10; X = (10, 150, 220, 300, 400)
    def cell(x, t): return {'x': x, 'x2': x + len(t) * 5, 'text': t}
    def add(cells): 
        nonlocal y; rows.append({'y': y, 'h': 8, 'cells': cells}); y += 14
    if layout['title']: add([cell(10, 'URINE ROUTINE EXAMINATION')])
    if layout['header']:
        h = [cell(X[0], 'Parameter'), cell(X[1], 'Results'), cell(X[2], 'Units'), cell(X[3], 'Reference')] + ([cell(X[4], 'Method')] if layout['method'] else [])
        add(h)
    for i, (n, v, u, r, kind) in enumerate(TRUTH):
        nn, vv = n, v
        if typos and ocr:
            if n == 'URINE GLOBULIN': vv = 'ABASENT'
            if n == 'LEUKOCYTES': vv = 'PRESETN'
            if n == 'Haemoglobin': nn = 'Haemoglobln'
            if n == 'CASTS': nn = 'CA5T5'
        meth = 'Microscopy' if kind == 'count' else 'Strip'
        if layout['merged']:
            add([cell(10, ' '.join(x for x in (nn, vv, u, r, meth if layout['method'] else '') if x))]); continue
        if layout['wrap'] and kind == 'count':
            add([cell(X[0], nn), cell(X[1], vv)]); add([cell(X[0], u), cell(X[3], r)] + ([cell(X[4], meth)] if layout['method'] else [])); continue
        cs = [cell(X[0], nn), cell(X[1], vv)]
        if u: cs.append(cell(X[2], u))
        cs.append(cell(X[3], r))
        if layout['method']: cs.append(cell(X[4], meth))
        add(cs)
    pg = {'page': 1, 'rows': rows}
    if ocr: pg['ocr'] = {'conf': 90, 'low': 0, 'words': 40}
    return [pg]

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto(BASE + 'index.html'); pg.wait_for_function('window.LabParse')
    keys = ['title', 'header', 'method', 'wrap', 'merged']
    ran = 0; bad = []
    for combo in itertools.product([True, False], repeat=len(keys)):
        layout = dict(zip(keys, combo))
        if layout['merged'] and layout['wrap']: continue
        for ocr in (False, True):
            for typos in ((False, True) if ocr else (False,)):
                P = build(layout, ocr, typos); got = pg.evaluate(JS, {'P': P}); ran += 1
                names = [t['n'].lower() for t in got if not t['a']]
                lost = [n for (n, v, u, r, k) in TRUTH if not any(n.lower()[:5] in g or g[:5] in n.lower() for g in names)]
                # a count printed as a span keeps its value
                pus = [t for t in got if t['n'].upper().startswith('PUS') and not t['a']]
                wrong = [] if not pus or pus[0]['v'].replace(' ', '') == '4-5' else ['PUS value ' + pus[0]['v']]
                if typos:
                    for (n, v, u, r, k) in TRUTH:
                        if n in ('URINE GLOBULIN', 'LEUKOCYTES', 'CASTS'):
                            m = [t for t in got if not t['a'] and n.lower()[:5] in t['n'].lower()]
                            if m and m[0]['v'] != v: wrong.append('%s read as %s' % (n, m[0]['v']))
                if not typos:
                    for (n, v, u, r, k) in TRUTH:
                        m = [t for t in got if not t['a'] and (n.lower()[:5] in t['n'].lower())]
                        if not m: continue
                        t = m[0]; nv = t['v'].replace(' ', '')
                        if nv != v.replace(' ', '') or (u and t['u'].lower() != u.lower()) or (r and r.replace(' ', '') not in t['r'].replace(' ', '') and r.lower() != t['r'].lower()):
                            wrong.append('%s: %s|%s|%s' % (n, t['v'], t['u'], t['r']))
                if lost or wrong: bad.append((layout, ocr, typos, lost, wrong))
    check(not bad, '%d layout variations: every printed row is read' % ran, '; '.join('%s ocr=%s typos=%s lost=%s %s' % (','.join(k for k, v in l.items() if v), o, t, ls, w) for l, o, t, ls, w in bad[:int(os.environ.get('SHOW', 6))]) + (' (+%d more)' % (len(bad) - 6) if len(bad) > 6 else ''))
    b.close()
print('\n%d passed, %d failed' % (passed, failed)); sys.exit(1 if failed else 0)
