"""Browser test for the stand-alone lab binder. Serves the repo root on its own, so it also proves nothing outside this folder is needed.
Run: python3 tests/test_labs.py   (needs playwright and chromium)"""
import os, re, sys, threading, http.server, functools, zipfile, tempfile
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); FX = os.path.join(HERE, 'fixtures')
passed = failed = 0
def open_tab(pg, name):
    pg.click('[data-tab="%s"]' % name); pg.wait_for_timeout(250)


def check(ok, name, detail=''):
    global passed, failed
    if ok: passed += 1; print('  ok   ', name)
    else: failed += 1; print('  FAIL ', name, ('-> ' + detail) if detail else '')

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/' % srv.server_address[1]

def newpage(b, **kw):
    ctx = b.new_context(viewport={'width': 1200, 'height': 900}, **kw); pg = ctx.new_page()
    pg.errs = []; pg.reqs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('dialog', lambda d: d.accept()); pg.on('request', lambda r: pg.reqs.append(r.url))
    pg.goto(BASE + 'index.html'); pg.wait_for_selector('#lab-file', state='attached')
    return pg
ROWJS = "() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => '|' + [...r.querySelectorAll('input[type=text]')].map(i => i.value).join('|'))"
def open_report(pg, name):
    pg.goto(BASE + 'index.html'); pg.wait_for_selector('#lab-file', state='attached')
    pg.set_input_files('#lab-file', os.path.join(FX, name))
    pg.wait_for_selector('#lab-walk-ok, #lab-go, #lab-save', timeout=20000); pg.wait_for_timeout(500)
FLAGS = {'n': 0}
def verify_rows(pg):
    """a number from a picture that the reader is unsure of has to be confirmed by hand: take the first reading each time"""
    while pg.locator('[data-vok], [data-dok], [data-bok][data-bv="1"]').count():
        pg.locator('[data-vok], [data-dok], [data-bok][data-bv="1"]').first.click(); pg.wait_for_timeout(120); FLAGS['n'] += 1
def confirm_all(pg):
    got = []
    while pg.locator('#lab-walk-ok').count():
        verify_rows(pg)
        got += pg.evaluate(ROWJS)
        pg.click('#lab-tick-btn'); pg.wait_for_timeout(150); pg.click('#lab-walk-ok'); pg.wait_for_timeout(450)
    pg.wait_for_selector('#lab-save'); return got
def load(pg, name):
    """open a report and confirm every results page; returns every row seen. Scans (no text) go to the plain list."""
    open_report(pg, name)
    if pg.locator('#lab-walk-ok').count(): return confirm_all(pg)
    return pg.evaluate("() => [...document.querySelectorAll('#lab-rows .lab-row')].map(r => '|' + [...r.querySelectorAll('input[data-f]')].map(i => i.value).join('|'))")
def to_pagecheck(pg, name):
    open_report(pg, name)
    if pg.locator('#lab-pagecheck').count(): pg.click('#lab-pagecheck')
    pg.wait_for_selector('#lab-go'); pg.wait_for_timeout(800)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = newpage(b)
    print('Reading')
    ra = load(pg, 'style_a_table.pdf')
    check(len(ra) >= 12, 'style A: rows extracted', str(len(ra)))
    check(pg.input_value('#lab-date') == '2026-03-12', 'style A: date read')
    check(any('|HbA1c|' in r for r in ra), 'style A: HbA1c present')
    check(len(load(pg, 'style_b_flags.pdf')) >= 6, 'style B: rows extracted')
    rc = load(pg, 'style_c_plain.pdf'); check(len(rc) >= 6 and pg.input_value('#lab-date') == '2026-03-05', 'style C: rows from both pages and date')
    rd = load(pg, 'style_d_scan.pdf'); check(len(rd) == 0 and ('no readable text' in pg.inner_text('main') or 'could not be read automatically' in pg.inner_text('main')), 'style D: a scan too small to read says so and adds no values')

    print('Guess screen')
    to_pagecheck(pg, 'style_e_summary_first.pdf')
    gt = pg.inner_text('#lab-guess')
    check('Tata 1mg' in gt and '12 Mar 2026' in gt and '4–5' in gt, 'names the lab, date and result pages', gt[:160].replace('\n', ' '))
    check(all(w in gt for w in ('Test name', 'Result', 'Unit', 'Range')), 'shows the column layout')
    check(pg.locator('.lab-band').count() >= 4, 'columns are drawn on the page')
    check(pg.locator('#lab-sample tbody tr').count() >= 5, 'shows the first rows read this way')
    check('Complete blood count' in gt and 'Lipid profile' in gt and 'Page 1: text only' in gt, 'says what is on each page')
    check('Titled' in gt and 'Doctor Summary' in gt, 'a page with a big Summary title is recognised as a summary even with numbers on it')
    n0 = pg.locator('#lab-sample tbody tr').count()
    pg.select_option('[data-kind="4"]', 'text'); pg.wait_for_timeout(400)
    check('you set this' in pg.inner_text('#lab-guess') and pg.locator('#lab-sample tbody tr').count() < n0, 'marking a page as summary skips it')
    pg.select_option('[data-kind="4"]', 'results'); pg.wait_for_timeout(400)
    check(pg.locator('#lab-sample tbody tr').count() == n0, 'marking it as results brings the rows back')
    pg.click('[data-showpg="4"]'); pg.wait_for_timeout(500)
    check('Page 4 of 5' in pg.inner_text('#lab-thispage') and 'Complete blood count' in pg.inner_text('#lab-thispage'), 'the page card follows the page being viewed', pg.inner_text('#lab-thispage')[:120].replace('\n', ' '))
    check(pg.locator('.lab-pagelist li.cur').count() == 1 and 'Page 4' in pg.inner_text('.lab-pagelist li.cur'), 'the page list highlights the current page')
    pg.click('#lab-prev'); pg.wait_for_timeout(500)
    check('Page 3 of 5' in pg.inner_text('#lab-thispage') and 'nothing is read' in pg.inner_text('#lab-thispage'), 'page 3 shows its own reading (summary text)')
    pg.click('[data-mark="text"]'); pg.wait_for_timeout(700)
    tp = pg.inner_text('#lab-thispage')
    check('Page 4 of 5' in tp and 'Page 3 marked as a summary and skipped' in tp, 'marking shows a confirmation and moves to the next page', tp[:140].replace('\n', ' '))
    pg.click('#lab-prev'); pg.wait_for_timeout(500)
    check('set by you' in pg.inner_text('#lab-thispage').lower() and pg.get_attribute('#lab-wrap', 'data-kind') == 'text', 'a page you marked shows as set by you and is dimmed')
    pg.click('[data-showpg="4"]'); pg.wait_for_timeout(300)
    n1 = pg.locator('#lab-sample tbody tr').count()
    pg.click('[data-mark="text"]'); pg.wait_for_timeout(600)
    check(pg.locator('#lab-sample tbody tr').count() < n1, 'marking the results page as summary removes its rows')
    pg.click('[data-showpg="4"]'); pg.wait_for_timeout(300); pg.click('[data-mark="results"]'); pg.wait_for_timeout(600)
    check(pg.locator('#lab-sample tbody tr').count() == n1, 'marking it as results brings them back')
    pg.click('[data-showpg="4"]'); pg.wait_for_timeout(300)
    pg.click('[data-role="unit"]'); bx = pg.locator('#lab-canvas').bounding_box(); pg.mouse.click(bx['x'] + bx['width'] * 0.8, bx['y'] + 200); pg.wait_for_timeout(400)
    check('as you set it' in pg.inner_text('#lab-guess'), 'tapping the page sets a column')
    pg.click('#lab-dumpbtn'); pg.wait_for_timeout(300)
    check(pg.evaluate("() => document.getElementById('lab-dump').value").startswith('Layout'), 'layout dump available')
    open_report(pg, 'style_e_summary_first.pdf')
    check(pg.locator('[data-step]').count() == 2 and 'Check page 4' in pg.inner_text('#lab-walk-h'), 'checking starts straight away on the first results page (summary pages left out)')
    pg.click('#lab-skip'); pg.wait_for_timeout(500)
    check('Check page 5' in pg.inner_text('#lab-walk-h') and 'skipped' in pg.inner_text('#lab-walk-left'), 'a page can be skipped from the check screen and the next one opens')
    re_ = load(pg, 'style_e_summary_first.pdf')
    check(len(re_) >= 12, 'summary-first report: all results found across the pages', str(len(re_)))
    pg.context.close()

    print('Review, save, keep')
    pg = newpage(b)
    open_report(pg, 'style_a_table.pdf')
    check('Check page' in pg.inner_text('#lab-walk-h'), 'checking starts on the first results page')
    check(pg.locator('.lab-vt thead').count() == 1 and pg.locator('.lab-vt-row').count() >= 9, 'one compact table with the column headings shown once')
    check('Known test' not in pg.inner_text('#lab-walk-left') and pg.locator('.lab-vt-panel').count() >= 2, 'no per-row explanations; rows grouped under panel bars')
    check('Ground' not in pg.inner_text('#lab-walk-left') and pg.locator('.lab-vt-row').count() == 9, 'a footer address line is not mistaken for a test')
    check(pg.locator('[data-sex]').count() == 0 and pg.locator('#lab-sex').count() == 0, 'no sex question: ranges come only from the report')
    check(not any(w in pg.inner_text('.lab-vt-row >> nth=0 >> [data-st]').lower() for w in ('in range', 'out of range', 'normal', 'abnormal')), 'sex-dependent range with no sex stated is not judged')
    ratio = "() => { const h = document.getElementById('lab-hl'), c = document.getElementById('lab-canvas'); return [(h.offsetTop + h.offsetHeight / 2) / c.offsetHeight, c.offsetWidth]; }"
    pg.click('.lab-vt-row >> nth=0 >> td >> nth=1'); pg.wait_for_timeout(600)
    r0 = pg.evaluate(ratio)
    for _ in range(3):
        pg.click('#lab-zin'); pg.click('.lab-vt-row >> nth=5 >> td >> nth=1'); pg.click('#lab-zout'); pg.click('.lab-vt-row >> nth=3 >> td >> nth=1')
    pg.click('.lab-vt-row >> nth=0 >> td >> nth=1'); pg.wait_for_timeout(900)
    r1 = pg.evaluate(ratio)
    check(abs(r0[0] - r1[0]) < 0.003 and abs(r0[1] - r1[1]) < 2, 'after rapid zooming and row clicks the highlight is still on the same row', str((r0, r1)))
    check(pg.is_disabled('#lab-walk-ok'), 'the page cannot be confirmed until every row is ticked')
    pg.click('.lab-vt-row >> nth=2'); pg.wait_for_timeout(400)
    check(pg.evaluate("() => { const h = document.getElementById('lab-hl'); return !!h && h.offsetWidth > 0; }"), 'row click highlights the page')
    st0 = pg.inner_text('.lab-vt-row >> nth=0 >> [data-st]').strip()
    pg.fill('.lab-vt-row >> nth=0 >> input[data-f=value]', '14.0')
    check(pg.inner_text('.lab-vt-row >> nth=0 >> [data-st]').strip() == st0 and pg.is_checked('.lab-vt-row >> nth=0 >> input[data-f=ok]'), 'editing a value ticks the row and never changes the status (it is only what the report marks)')
    pg.fill('.lab-panel-in >> nth=0', 'My test panel'); pg.press('.lab-panel-in >> nth=0', 'Tab'); pg.wait_for_timeout(300)
    check(pg.locator('.lab-panel-in').first.input_value() == 'My test panel', 'a panel can be renamed')
    pg.click('#lab-tick-all'); pg.wait_for_timeout(300)
    check(not pg.is_disabled('#lab-walk-ok') and '9 of 9' in pg.inner_text('#lab-count'), 'ticking the whole table enables the confirm button')
    pg.click('#lab-walk-ok'); pg.wait_for_timeout(500)
    check('confirmed' in pg.inner_text('#lab-walk-left') or pg.locator('#lab-save').count() == 1, 'confirming a page shows a message and moves on')
    confirm_all(pg)
    check('All pages checked' in pg.inner_text('#lab-walk-h') and 'My test panel' in pg.inner_text('#lab-walk-left'), 'the final step lists everything by panel')
    pg.click('#lab-save'); pg.wait_for_timeout(600)
    open_tab(pg, 'values')
    check('My test panel' in pg.inner_text('main'), 'the saved list is grouped by the panel you set')
    pg.reload(); pg.wait_for_selector('.lab-reports li:not(.lab-month)')
    pg.click('[data-del] >> nth=0'); pg.wait_for_timeout(400)
    gm = load(pg, 'style_g_method.pdf')
    check(any('Spectrophotometry' in r for r in gm) and any('DHSS' in r for r in gm) and any('Microscopy' in r for r in gm) and any('BCG' in r for r in gm), 'the Method column is read', str([r for r in gm][:3]))
    pg.click('#lab-save'); pg.wait_for_timeout(600)
    open_tab(pg, 'values')
    check('Spectrophotometry' in pg.inner_text('main'), 'the method is kept and shown with each value')
    check(pg.locator('.lab-reports li:not(.lab-month)').count() == 1 and 'worth raising' not in pg.inner_text('main').lower(), 'saved: report listed; a report that marks nothing shows nothing as flagged')
    check(pg.locator('#lab-unmarked').count() == 1 and 'no mark on the report' in pg.inner_text('#lab-unmarked summary'), 'values with no mark are not hidden: they are listed under the summary with their printed range')
    pg.reload(); pg.wait_for_selector('.lab-reports li:not(.lab-month)', timeout=8000)
    check(pg.locator('.lab-reports li:not(.lab-month)').count() == 1 and pg.locator('[data-view]').count() == 1, 'still there after reload (kept in the browser, with its file)')
    pg.click('[data-del] >> nth=0'); pg.wait_for_timeout(500)
    check(pg.locator('.lp-hero').count() == 1 and pg.locator('.lab-reports li').count() == 0, 'removing a report clears it')
    open_report(pg, 'style_f_echo.pdf')
    check('Echocardiogram' in pg.inner_text('#lab-guess') and pg.locator('#lab-note').count() == 1, 'echo report recognised as a written report')
    gt = pg.inner_text('#lab-guess')
    check('Each result row reads' not in gt and 'looks like summary' not in gt and 'written report' in gt.lower() and pg.locator('#lab-colfix .lab-eg').count() == 0, 'a written report shows no column or table wording', gt[:300])
    check(pg.locator('#lab-notebox .lw-fd dt').count() >= 1, 'before keeping, the title and sections that will be kept are shown', pg.inner_text('#lab-notebox')[:200])
    pg.fill('#lab-note-date', '2026-03-14'); pg.click('#lab-note'); pg.wait_for_selector('.lw-fd', timeout=8000)
    check(pg.locator('.lw-fd dt').count() >= 1, 'keeping a written report opens it so the findings can be reviewed', pg.inner_text('main')[:200])
    pg.reload(); pg.wait_for_selector('.lab-reports li:not(.lab-month)', timeout=8000)
    check('written report' in pg.inner_text('.lab-reports'), 'written report kept without values')
    pg.context.close()

    print('Notes and guideline text')
    pn = newpage(b); open_report(pn, 'style_h_notes.pdf')
    LIVE = "() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row:not(.off)')].map(r => r.querySelector('[data-f=name]').value)"
    OFFS = "() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row.off')].map(r => r.querySelector('[data-f=name]').value)"
    live, offs = pn.evaluate(LIVE), pn.evaluate(OFFS)
    check(live == ['Haemoglobin', 'Erythrocyte Sedimentation Rate', 'Cholesterol - Total', 'Triglycerides', 'Cholesterol - HDL', 'Gamma Glutamyl Transferase'], 'only the real tests are read; note lines are not', str(live))
    check(len(offs) >= 7 and all(not n.startswith('High') for n in live + offs), 'sentence and guideline lines are set aside (kept off, not deleted)', str(offs))
    check('Results page 1 of 1' in pn.inner_text('main'), 'a page that holds only guideline text is skipped automatically')
    chol = pn.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].filter(r => r.querySelector('[data-f=name]').value === 'Cholesterol - Total').map(r => r.querySelector('[data-f=ref]').value + '||' + r.querySelector('[data-st]').innerText)[0]")
    check(chol and 'High: >= 240' in chol and 'HIGH' in chol.upper(), 'a range line printed on its own row joins the test above it, and the status is read', str(chol))
    check('set aside' in pn.inner_text('.lab-selfcheck') and 'look like results' in pn.inner_text('.lab-selfcheck'), 'the page reports its own check before the person starts')
    why = pn.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row.off [data-warn]')].map(e => e.title).filter(Boolean).length")
    check(why == len(offs), 'every set-aside row says why', '%s of %s' % (why, len(offs)))
    pn.click('#lab-walk-left .lab-vt-row.off .lab-x'); pn.wait_for_timeout(300)
    check(len(pn.evaluate(LIVE)) == 7, 'a set-aside row can be switched back on')
    pn.click('#lab-pagecheck'); pn.wait_for_selector('#lab-reportbtn'); pn.click('#lab-reportbtn'); pn.wait_for_timeout(500)
    rep = pn.input_value('#lab-dump')
    check('structure only' in rep and 'Row shapes' in rep and 'Haemoglobin' not in rep and '13.4' not in rep and '242' not in rep and '02/04/2026' not in rep, 'the reading report holds shapes only, no names, dates or values', rep[:200])
    check(not pn.errs, 'no script errors on the notes report', str(pn.errs[:2]))

    print('Reading report')
    pr = newpage(b); open_report(pr, 'style_h_notes.pdf')
    hb = pr.locator('#lab-walk-left .lab-vt-row', has=pr.locator('[data-f=name][value="Haemoglobin"]')); hb.locator('[data-f=value]').fill('13.9')
    tg = pr.locator('#lab-walk-left .lab-vt-row', has=pr.locator('[data-f=name][value="Triglycerides"]')); tg.locator('[data-drop]').click()
    pr.locator('#lab-walk-left .lab-vt-row.off').first.locator('.lab-x').click()
    confirm_all(pr); pr.wait_for_selector('#lab-rr')
    pr.fill('#lab-lab', 'Test Lab'); pr.click('#lab-rr'); pr.wait_for_selector('#lab-rr-text')
    t = pr.input_value('#lab-rr-text')
    check(all(x in t for x in ('READING REPORT', 'SUMMARY', 'BY SECTION', 'Corrected', 'you removed it', 'you put it back', 'Set aside by the page and left aside')), 'the report shows what was right, corrected, removed, put back and set aside', t[:300])
    check('HAEMATOLOGY' in t.upper() and 'LIPID PROFILE' in t.upper() and 'right' in t, 'the report is organised by the sections printed on the report')
    check('13.4' not in t and '13.9' not in t and '\u201c242\u201d' not in t, 'by default the report holds no values', t[t.find('Corrected'):t.find('Corrected') + 160])
    check('Nothing has been sent' in t, 'it says plainly that nothing is sent')
    pr.fill('#lab-rr-text', t.replace('Anything you want to tell us (optional):', 'Anything you want to tell us (optional): my own note')); pr.check('#lab-rr-full'); pr.wait_for_timeout(300)
    check('my own note' not in pr.input_value('#lab-rr-text') and '13.4' in pr.input_value('#lab-rr-text') and '13.9' in pr.input_value('#lab-rr-text'), 'including actual text asks first, then replaces the edits and shows the real values')
    pr.uncheck('#lab-rr-full'); pr.wait_for_timeout(300)
    pr.fill('#lab-rr-text', pr.input_value('#lab-rr-text').replace('Anything you want to tell us (optional):', 'Anything you want to tell us (optional): my own note'))
    with pr.expect_download() as dlr: pr.click('#lab-rr-dl')
    rp = os.path.join(tempfile.gettempdir(), '_rr.txt'); dlr.value.save_as(rp)
    check(open(rp, encoding='utf-8').read() == pr.input_value('#lab-rr-text') and 'my own note' in open(rp, encoding='utf-8').read(), 'the download is exactly what is in the box, including the person edits')
    pr.click('#lab-rr-back'); pr.wait_for_selector('#lab-save'); check(pr.locator('#lab-save').count() == 1, 'Back returns to the review screen')
    pr.click('#lab-save'); pr.wait_for_timeout(900)
    check(pr.locator('[data-rr]').count() == 1, 'a saved report keeps its reading report')
    pr.click('[data-rr]'); pr.wait_for_selector('#lab-rr-text'); check('SUMMARY' in pr.input_value('#lab-rr-text'), 'it can be opened again from the list')
    pr.click('#lab-rr-back'); pr.wait_for_selector('.lab-reports')
    with pr.expect_download() as dlk: pr.click('#lab-kylt-save')
    kz = os.path.join(tempfile.gettempdir(), '_rr.kylt'); dlk.value.save_as(kz)
    lj = zipfile.ZipFile(kz).read('labs.json').decode('utf-8')
    check('"a":' not in lj and 'my own note' not in lj and 'READING REPORT' not in lj, 'the reading report never travels inside the .kylt bundle')
    check(not pr.errs, 'no script errors in the reading report', str(pr.errs[:2]))

    print('Spaced units and band lines')
    pu = newpage(b); open_report(pu, 'style_i_spaced.pdf')
    names = pu.evaluate(LIVE)
    check('PDW' in names and 'MPV' in names, 'PDW and MPV with a spaced unit (f L) are read', str(names))
    check(not any(n.startswith(('High', 'Borderline', 'Near')) for n in names + pu.evaluate(OFFS)), 'range lines are never read as tests, in either layout', str(names))
    refs = pu.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row:not(.off)')].map(r => r.querySelector('[data-f=name]').value + '||' + r.querySelector('[data-f=ref]').value)")
    chol = [x for x in refs if x.startswith('Cholesterol - Total') or x.startswith('Cholesterol - HDL')]
    check(all('>=' in x for x in chol) and len(chol) == 2, 'the High: >/= line joins its test (Total and HDL, narrow and wide layouts)', str(chol))
    check(not [x for x in pu.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row [data-warn]')].map(e => e.title)") if 'differs from the usual' in x], 'no false unit warnings for 10^3/ uL or f L')
    absn = pu.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('[data-f=name]').value).filter(n => /Absolute/.test(n))")
    check(absn == ['Absolute Basophil Count'], 'an absolute count is its own test, not the percentage one', str(absn))
    txt = pu.evaluate("() => Object.fromEntries([...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => [r.querySelector('[data-f=name]').value, r.querySelector('[data-f=value]').value + '|' + r.querySelector('[data-st]').innerText.trim()]))")
    check(all(k in txt for k in ('Colour', 'Appearance', 'Odour', 'Urobilinogen')), 'results printed as words (Colour, Appearance, Odour, Urobilinogen) are read', str(list(txt)))
    check(all(txt.get(k, '').endswith('\u2014') for k in ('Colour', 'Appearance', 'Urobilinogen')), 'a word result with no mark on the report gets no status, whatever it says', str(txt))
    check(not pu.errs, 'no script errors on the spaced-unit report', str(pu.errs[:2]))

    print('Date not found')
    pt = newpage(b); pt.goto(BASE + 'index.html'); pt.wait_for_selector('#lab-file', state='attached')
    pt.set_input_files('#lab-file', os.path.join(FX, 'style_r_picture_textlayer.pdf')); pt.wait_for_selector('.lab-vt-row', timeout=60000); pt.wait_for_timeout(600)
    check(pt.locator('.lab-rangerow').count() >= 1 and '11.2 - 14.4' in pt.inner_text('.lab-rangerow >> nth=0'), 'a misread printed range has its own check card with the likely readings', pt.inner_text('#lab-walk-left')[:300])
    pt.click('.lab-rangerow >> nth=0 >> [data-rfix] >> nth=0'); pt.wait_for_timeout(300)
    check(pt.input_value('.lab-vt-row >> nth=0 >> input[data-f=ref]') == '11.2 - 14.4' and pt.locator('.lab-rangerow').count() == 0, 'picking the range reading puts it in the row and closes the range card')
    ck = pt.evaluate("() => [...document.querySelectorAll('.lab-vt-row')].map(r => r.querySelector('[data-f=ok]').disabled)")
    check(not ck[0], 'a row held only on reading confidence can be ticked directly', str(ck))
    n0 = pt.locator('.lab-doubtrow').count(); pt.click('.lab-vt-row >> nth=0 >> input[data-f=ok]'); pt.wait_for_timeout(400)
    check(pt.locator('.lab-doubtrow').count() == n0 - 1 and pt.is_checked('.lab-vt-row >> nth=0 >> input[data-f=ok]'), 'ticking it confirms it as read (no changes needed) and its warning goes', str(n0))
    check('Reading confidence is low' in pt.inner_text('.lab-doubtrow >> nth=0'), 'a scan with a hidden text layer is held to the same checks as a picture', pt.inner_text('#lab-walk-left')[:300])
    pt.close()
    # an unconfirmed range and a doubtful value on the same page hold the page until both are settled
    pg2 = newpage(b); pg2.goto(BASE + 'index.html'); pg2.wait_for_selector('#lab-file', state='attached')
    pg2.set_input_files('#lab-file', os.path.join(FX, 'style_r_picture_textlayer.pdf')); pg2.wait_for_selector('.lab-vt-row', timeout=60000); pg2.wait_for_timeout(600)
    both = pg2.locator('.lab-rangerow').count() >= 1 and pg2.locator('.lab-doubtrow').count() >= 1
    pg2.click('#lab-tick-btn'); pg2.wait_for_timeout(300)
    check(both and pg2.is_disabled('#lab-walk-ok'), 'with a range and a value both in doubt, ticking everything does not let the page be confirmed')
    pg2.click('.lab-rangerow >> nth=0 >> [data-rfix] >> nth=0'); pg2.wait_for_timeout(300)
    check(pg2.locator('.lab-rangerow').count() == 0 and (pg2.locator('.lab-doubtrow').count() == 0 or pg2.is_disabled('#lab-walk-ok')), 'settling only the range still leaves the value in doubt holding the page', str(pg2.locator('.lab-doubtrow').count()))
    while pg2.locator('[data-vok], [data-dok]').count():
        pg2.locator('[data-vok], [data-dok]').first.click(); pg2.wait_for_timeout(150)
    pg2.click('#lab-tick-btn'); pg2.wait_for_timeout(300)
    check(not pg2.is_disabled('#lab-walk-ok'), 'once both are settled and ticked the page can be confirmed')
    pg2.close()
    px = newpage(b); px.goto(BASE + 'index.html'); px.wait_for_selector('#lab-file', state='attached')
    px.set_input_files('#lab-file', os.path.join(FX, 'style_s_wrong_layer.pdf')); px.wait_for_selector('.lab-vt-row', timeout=120000); px.wait_for_timeout(800)
    vt = px.locator('.lab-vfrow').all_inner_texts()
    check(len(vt) == 1 and '727.4' in vt[0] and '121.4' in vt[0], 'a number in a scan\'s hidden text layer is read again from the picture, and a different reading is offered for checking', str(vt))
    px.click('.lab-step-end'); px.wait_for_selector('#lab-save', timeout=5000)
    check(px.is_visible('#lab-save'), 'the Save step at the top of the page takes you to the last step')
    px.close()
    # resilience: damaged stored data and a failing step never stop the page
    pr = newpage(b); pr.goto(BASE + 'index.html'); pr.wait_for_selector('#lab-file', state='attached')
    errs = []; pr.on('pageerror', lambda e: errs.append(str(e)))
    pr.evaluate("() => LabBinder.saveMeta({ labs: { reports: [null, 5, { id: 'x1', date: '2025-01-01' }], results: 'oops', pins: [1, 'a'] } })"); pr.wait_for_timeout(300)
    pr.reload(); pr.wait_for_selector('#lab-file', state='attached'); pr.wait_for_timeout(800)
    check(not errs and pr.is_visible('#lab-file') or pr.locator('#lab-file').count() == 1, 'damaged stored data: the page still opens', str(errs))
    ok = pr.evaluate("() => { try { var o = LabParse.extract([{ page: 1, rows: [{ y: 1, h: 8, cells: [{ x: 1, x2: 40, text: 'Hb' }, { x: 100, x2: 120, text: '12.1' }, { x: 200, x2: 220, text: 'g/dL' }, { x: 300, x2: 340, text: '12 - 15' }] }] }], null, [1], null); return o.tests.length; } catch (e) { return 'threw ' + e; } }")
    check(ok != None and not str(ok).startswith('threw'), 'extract never throws on a thin page', str(ok))
    pr.close()
    pb = newpage(b); pb.goto(BASE + 'index.html'); pb.wait_for_selector('#lab-file', state='attached')
    pb.set_input_files('#lab-file', os.path.join(FX, 'style_q_bold.pdf')); pb.wait_for_selector('#lab-walk-ok', timeout=60000)
    st = pb.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('input[type=text]').value + ':' + (/FLAG/.test(r.innerText) ? 'F' : '-'))")
    check([x for x in st if x.endswith(':F')] == ['HCT:F', 'Neutrophils:F', 'Lymphocytes:F'], 'values printed in bold when the others are not count as highlighted by the report', str(st))
    check(pb.locator('.lab-boldrow').count() == 0, 'a bold value that sits outside its printed range is kept as highlighted without asking')
    pb.close()
    pb = newpage(b); pb.goto(BASE + 'index.html'); pb.wait_for_selector('#lab-file', state='attached')
    pb.set_input_files('#lab-file', os.path.join(FX, 'style_u_bold_inrange.pdf')); pb.wait_for_selector('#lab-walk-ok', timeout=60000); pb.wait_for_timeout(500)
    check(pb.locator('.lab-boldrow').count() == 1, 'a bold value that sits inside its printed range is put to the person; one that sits outside is not', str(pb.locator('.lab-boldrow').count()))
    pb.click('#lab-tick-btn'); pb.wait_for_timeout(300)
    check(pb.is_disabled('#lab-walk-ok'), 'the page cannot be confirmed until that is answered')
    pb.locator('[data-bok][data-bv="0"]').first.click(); pb.wait_for_timeout(300)
    st2 = pb.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('input[type=text]').value + ':' + (/FLAG/.test(r.innerText) ? 'F' : '-'))")
    check([x for x in st2 if x.endswith(':F')] == ['Neutrophils:F'] and pb.locator('.lab-boldrow').count() == 0, 'answering "Not highlighted" removes that highlight and its card, the other stays', str(st2))
    pb.close()
    pd = newpage(b); open_report(pd, 'style_j_nodate.pdf'); confirm_all(pd); pd.wait_for_selector('#lab-rr'); pd.click('#lab-rr'); pd.wait_for_selector('#lab-rr-text')
    dt = pd.input_value('#lab-rr-text'); pd.check('#lab-rr-full'); dt2 = pd.input_value('#lab-rr-text')
    check('not found' in dt and 'look like they carry a date' in dt and 'MMM' in dt, 'when the date is not found the report shows the shape of the date-looking lines', dt[dt.find('Report date'):dt.find('Report date') + 420])
    check(all(w not in x for x in (dt, dt2) for w in ('Ravi', 'Sharma', '1985', 'Fourth', 'September')), 'those lines carry no names, years or words from the report, even with the actual-text option on')
    check(not pd.errs, 'no script errors when the date is not found', str(pd.errs[:2]))

    print('Where the date came from')
    pf = newpage(b); pf.goto(BASE + 'index.html'); pf.wait_for_selector('#lab-keep-file', state='attached')
    buf = open(os.path.join(FX, 'style_j_nodate.pdf'), 'rb').read()
    pf.set_input_files('#lab-keep-file', [{'name': 'report_2026-05-06.pdf', 'mimeType': 'application/pdf', 'buffer': buf}, {'name': 'plain.pdf', 'mimeType': 'application/pdf', 'buffer': open(os.path.join(FX, 'style_k_cover_date.pdf'), 'rb').read()}])
    pf.wait_for_selector('.lab-staged li'); pf.wait_for_timeout(400)
    dd = pf.evaluate("() => [...document.querySelectorAll('[data-sd]')].map(i => i.value)"); st = pf.inner_text('.lab-staged')
    check(dd == ['', '2026-09-02'], 'a date in the file name is never used; a date on a cover page is found in the text', str(dd))
    check('No date found in the report' in st and 'read from the report text' in st, 'the form says where each date came from, or asks for one', st[:300])
    pf.fill('[data-sd="0"]', '2026-05-06')
    pf.click('#lab-keep-go'); pf.wait_for_selector('.lab-reports li')
    pf.locator('.lab-reports li', has_text='6 May 2026').locator('[data-read]').click(); pf.wait_for_selector('#lab-walk-ok', timeout=15000); confirm_all(pf); pf.wait_for_selector('#lab-rr'); pf.click('#lab-rr'); pf.wait_for_selector('#lab-rr-text')
    rt = pf.input_value('#lab-rr-text')
    check('came from the file name' not in rt and 'you typed it' in rt, 'the reading report says the date was typed, never from the file name', rt[300:700])
    pf.click('#lab-rr-back'); pf.wait_for_selector('#lab-save'); pf.click('#lab-cancel'); pf.wait_for_selector('.lab-reports li')
    pf.locator('.lab-reports li', has_text='2 Sep 2026').locator('[data-read]').click(); pf.wait_for_selector('#lab-walk-ok', timeout=15000); confirm_all(pf); pf.wait_for_selector('#lab-rr'); pf.click('#lab-rr'); pf.wait_for_selector('#lab-rr-text')
    check('Report date: read correctly' in pf.input_value('#lab-rr-text'), 'a date read from the report text is reported as read correctly')
    pf.click('#lab-rr-back'); pf.wait_for_selector('#lab-save'); pf.click('#lab-cancel'); pf.wait_for_selector('.lab-reports li')
    pf.set_input_files('#lab-keep-file', os.path.join(FX, 'style_l_stacked_date.pdf')); pf.wait_for_selector('.lab-staged li'); pf.wait_for_timeout(400)
    check(pf.input_value('[data-sd="0"]') == '2026-07-22' and 'read from the report' in pf.inner_text('.lab-staged'), 'a date printed on the line below its label ("Sample collection date") is found in the report text', pf.input_value('[data-sd="0"]'))
    pf.click('#lab-keep-go'); pf.wait_for_selector('.lab-reports li')
    pf.locator('.lab-reports li', has_text='22 Jul 2026').locator('[data-read]').click(); pf.wait_for_selector('#lab-walk-ok', timeout=15000); confirm_all(pf); pf.wait_for_selector('#lab-rr'); pf.click('#lab-rr'); pf.wait_for_selector('#lab-rr-text')
    check('Report date: read correctly' in pf.input_value('#lab-rr-text'), 'the reading report agrees: date read correctly')
    pf.click('#lab-rr-back'); pf.wait_for_selector('#lab-save'); pf.click('#lab-cancel'); pf.wait_for_selector('.lab-reports li')
    pf.set_input_files('#lab-keep-file', os.path.join(FX, 'style_m_two_dates.pdf')); pf.wait_for_selector('.lab-staged li'); pf.wait_for_timeout(400)
    check(pf.input_value('[data-sd="0"]') == '2026-07-22', 'the collection date wins over a report-generated, reported or registered date, even when printed first or on the same line', pf.input_value('[data-sd="0"]'))
    pf.fill('[data-sd="0"]', '2026-07-23'); pf.click('#lab-keep-go'); pf.wait_for_selector('.lab-reports li')
    pf.locator('.lab-reports li', has_text='23 Jul 2026').locator('[data-read]').click(); pf.wait_for_selector('#lab-walk-ok', timeout=15000); confirm_all(pf); pf.wait_for_selector('#lab-rr'); pf.click('#lab-rr'); pf.wait_for_selector('#lab-rr-text')
    rt = pf.input_value('#lab-rr-text')
    check('different date (same month, 1 day apart)' in rt and 'took its date from a line shaped like' in rt and '22' not in rt.split('Report date')[1][:200] and '2026' not in rt.split('Report date')[1][:200], 'when the person changed the date the report says how it differed, and which line it came from, without showing either date', rt[rt.find('Report date'):rt.find('Report date') + 260])
    check(not pf.errs, 'no script errors on the date source checks', str(pf.errs[:2]))

    print('Stale entry date, navigation, footer')
    import json as _json, re as _re
    lp = os.path.join(tempfile.gettempdir(), '_legacy.kylt')
    with zipfile.ZipFile(lp, 'w') as zz:
        zz.writestr('manifest.json', _json.dumps({'type': 'kyh-labs', 'version': 1, 'files': {'old1': 'reports/old.pdf'}}))
        zz.writestr('labs.json', _json.dumps({'reports': [{'id': 'old1', 'date': '2026-10-23', 'lab': '', 'n': 0, 't': '', 'pg': 2}], 'results': []}))
        zz.write(os.path.join(FX, 'style_l_stacked_date.pdf'), 'reports/old.pdf')
    ps = newpage(b); ps.set_input_files('#lab-kylt-file', lp); ps.wait_for_selector('.lab-reports li:not(.lab-month)'); ps.wait_for_timeout(500)
    ps.locator('.lab-reports li', has_text='23 Oct 2026').locator('[data-read]').click(); ps.wait_for_selector('#lab-walk-ok', timeout=15000)
    check(ps.locator('.lab-crumb').count() == 1 and 'My lab reports' in ps.inner_text('.lab-crumb'), 'the check screen has a way back to the main page')
    confirm_all(ps); ps.wait_for_selector('#lab-date')
    check(ps.input_value('#lab-date') == '2026-07-22', 'an entry saved with an older date takes the date found in the report', ps.input_value('#lab-date'))
    check('22 Jul 2026' in ps.inner_text('#lab-datenote') and '23 Oct 2026' in ps.inner_text('#lab-datenote'), 'and says so, under the date field, with both dates', ps.inner_text('#lab-datenote') if ps.locator('#lab-datenote').count() else 'no note')
    ps.click('#lab-rr'); ps.wait_for_selector('#lab-rr-text'); rt2 = ps.input_value('#lab-rr-text')
    check('Report date: read correctly' in rt2 and 'differed from the date in the report' in rt2 and 'you changed it' not in rt2, 'the reading report does not blame the person for that', rt2[rt2.find('Report date'):rt2.find('Report date') + 300])
    check(ps.locator('.lab-crumb').count() == 1 and ps.locator('#lab-rr-home').count() == 1, 'the reading report has a way back to the main page, and back to the check')
    ps.click('#lab-rr-home'); ps.wait_for_selector('#lab-keep'); check(ps.locator('.lab-crumb').count() == 0, 'My lab reports returns to the main page')
    ps.locator('.lab-reports li', has_text='23 Oct 2026').locator('[data-read]').click(); ps.wait_for_selector('#lab-walk-ok', timeout=15000)
    ps.click('.lb-title'); ps.wait_for_selector('.lp-hero'); check(ps.locator('.lab-reports').count() == 0 and ps.locator('#lp-reports').count() == 1, 'the logo leads to the welcome page, which offers My reports'); ps.click('#nav-reports'); ps.wait_for_selector('#lab-keep'); ps.wait_for_selector('.lab-reports li:not(.lab-month)'); check(ps.locator('.lab-reports li:not(.lab-month)').count() == 1, 'the page title also leads back to the main page', str(ps.locator('.lab-reports li:not(.lab-month)').count()) + ' items: ' + ps.inner_text('.lab-reports')[:120])
    ps.locator('.lab-reports li', has_text='23 Oct 2026').locator('[data-read]').click(); ps.wait_for_selector('#lab-walk-ok', timeout=15000); confirm_all(ps); ps.click('#lab-save'); ps.wait_for_timeout(900)
    check(ps.locator('.lab-reports li:not(.lab-month)').count() == 1 and '22 Jul 2026' in ps.inner_text('.lab-reports'), 'saving keeps one entry, now with the date from the report')
    ps.click('[data-rr]'); ps.wait_for_selector('#lab-rr-text')
    check(ps.locator('#lab-rr-home').count() == 0 and 'Back to my reports' in ps.inner_text('#lab-rr-back') and ps.locator('.lab-crumb').count() == 1, 'a reading report opened from the list goes back to the list')
    ps.click('.lab-crumb-btn'); ps.wait_for_selector('#lab-keep')
    ps.wait_for_function("() => (document.getElementById('lab-ver-state') || {}).textContent")
    ver = ps.inner_text('#lab-ver'); jsv = _re.search(r"TOOL_VERSION = '([^']+)'", open(os.path.join(ROOT, 'js', 'labs.js'), encoding='utf-8').read()).group(1)
    idxv = set(_re.findall(r'(?:js/labs[a-z\-]*|js/data\.labs|labs)\.(?:js|css)\?v=([0-9.]+)', open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()))
    check('Version ' + jsv in ver and 'this is the latest' in ver, 'the footer shows the version and that it is the latest', ver)
    check(open(os.path.join(ROOT, 'version.txt')).read().strip() == jsv and idxv == {jsv}, 'version.txt, the script version and the ?v= strings agree', str(idxv) + jsv)
    ps.click('#lab-refresh'); ps.wait_for_url('**?r=*'); ps.wait_for_selector('.lab-reports li:not(.lab-month)')
    check(ps.locator('.lab-reports li:not(.lab-month)').count() == 1, 'Refresh reloads the page and the saved reports are still there')
    check(not [u for u in ps.reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')], 'the version check requests nothing from outside this folder')
    check(not ps.errs, 'no script errors on navigation and footer', str(ps.errs[:2]))

    print('Add reports with a date')
    ck = b.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True); pk = ck.new_page(); pk.errs = []; pk.reqs = []
    pk.on('pageerror', lambda e: pk.errs.append(str(e))); pk.on('request', lambda r: pk.reqs.append(r.url))
    pk.goto(BASE + 'index.html'); pk.wait_for_selector('#lab-keep-file', state='attached')
    check('open .kylt file' in pk.inner_text('#lab-keep').lower() and pk.get_attribute('#lab-kylt-file', 'accept') == '.kylt' and 'read lab report' in pk.inner_text('#lab-keep').lower() and pk.get_attribute('#lab-file', 'multiple') is not None, 'the home page starts with opening a .kylt file (filtered to .kylt), then reading a report (one PDF or several pictures)')
    pk.set_input_files('#lab-keep-file', [os.path.join(FX, 'style_a_table.pdf'), os.path.join(FX, 'style_f_echo.pdf'), os.path.join(FX, 'style_d_scan.pdf')]); pk.wait_for_selector('.lab-staged li'); pk.wait_for_timeout(300)
    dates = pk.evaluate("() => [...document.querySelectorAll('[data-sd]')].map(i => i.value)")
    check(len(dates) == 3 and dates[0] == '2026-03-12' and dates[1] == '2026-03-14', 'files are listed with the date found on each report', str(dates))
    heads = pk.evaluate("() => [...document.querySelectorAll('[data-sh]')].map(i => i.value)")
    check(len(heads) == 3 and heads[0] and heads[2] == '', 'section headings are found in text PDFs and left blank for a scan', str(heads))
    check('please type' in pk.inner_text('.lab-staged').lower() and dates[2] == '', 'a scan with no readable date asks for the date to be typed')
    pk.fill('[data-sd="2"]', ''); pk.click('#lab-keep-go'); pk.wait_for_timeout(300)
    check('date' in pk.inner_text('#lab-keep-msg').lower() and pk.locator('.lab-reports li').count() == 0, 'a report without a date is not added')
    pk.fill('[data-sd="2"]', '2026-01-05'); pk.fill('[data-sl="2"]', 'Home scan'); pk.click('#lab-keep-go'); pk.wait_for_timeout(900)
    check(pk.locator('.lab-reports li:not(.lab-month)').count() == 3 and pk.locator('[data-view]').count() == 3, 'all three are in the binder with their files')
    check('file only' in pk.inner_text('.lab-reports'), 'they are marked as file only (no values read)')
    check('Sections:' in pk.inner_text('.lab-reports'), 'the sections found in each file are shown in the list')
    ys = pk.evaluate("() => ['lab-keep','lab-keep','lab-binder'].map(i => document.getElementById(i).getBoundingClientRect().top)")
    check(ys[1] < ys[2], 'order on the page: the add-a-report bar, then your reports', str(ys))
    pk.fill('#vf-q', 'haemat'); pk.press('#vf-q', 'Enter'); pk.wait_for_timeout(400)
    check(pk.locator('.lab-reports li:not(.lab-month)').count() >= 1, 'a section heading can be searched for')
    pk.fill('#vf-q', ''); pk.press('#vf-q', 'Enter'); pk.wait_for_timeout(400)
    # read the values of a kept file
    row = pk.locator('.lab-reports li', has_text='12 Mar 2026'); row.locator('[data-read]').click(); pk.wait_for_selector('#lab-walk-ok', timeout=15000)
    confirm_all(pk); check(pk.input_value('#lab-date') == '2026-03-12', 'the date typed when adding the file is kept for reading')
    pk.click('#lab-save'); pk.wait_for_timeout(900)
    check(pk.locator('.lab-reports li:not(.lab-month)').count() == 3, 'reading a kept file updates its entry, it does not add a second one')
    check(pk.locator('.lab-reports li', has_text='12 Mar 2026').locator('[data-read]').inner_text() == 'Read again' and 'values' in pk.locator('.lab-reports li', has_text='12 Mar 2026').inner_text(), 'the entry now shows its values and offers Read again')
    check(pk.locator('.lab-reports li', has_text='12 Mar 2026').locator('[data-view]').count() == 1, 'the original file is still kept')
    pk.reload(); pk.wait_for_selector('.lab-reports li', timeout=8000)
    check(pk.locator('.lab-reports li:not(.lab-month)').count() == 3, 'they are still there after reload')
    with pk.expect_download() as dl2: pk.click('#lab-kylt-save')
    kp2 = os.path.join(tempfile.gettempdir(), '_labs_keep.kylt'); dl2.value.save_as(kp2); z2 = zipfile.ZipFile(kp2); import csv, io
    idx2 = list(csv.DictReader(io.StringIO(z2.read('index.csv').decode('utf-8'))))
    check(dl2.value.suggested_filename == 'lab-binder-2026-01-05_to_2026-03-14.kylt' and [r['date'] for r in idx2] == ['2026-01-05', '2026-03-12', '2026-03-14'] and sum(n.endswith('.pdf') for n in z2.namelist()) == 3, 'Save all gives a .kylt with every file and a date-ordered index', str([r['date'] for r in idx2]) + dl2.value.suggested_filename)
    check(idx2[0]['lab'] == 'Home scan', 'the lab typed on the form is kept')
    check(not [u for u in pk.reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')], 'nothing is requested from outside this folder (form)')
    check(not pk.errs, 'no script errors on the form', str(pk.errs[:2]))
    ck.close()

    print('Binder')
    ctx = b.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True); p2 = ctx.new_page(); p2.errs = []; p2.reqs = []
    p2.on('pageerror', lambda e: p2.errs.append(str(e))); p2.on('dialog', lambda d: d.accept()); p2.on('request', lambda r: p2.reqs.append(r.url))
    p2.goto(BASE + 'index.html')
    for f in ('style_a_table.pdf', 'style_c_plain.pdf'):
        p2.wait_for_selector('#lab-file', state='attached'); p2.set_input_files('#lab-file', os.path.join(FX, f))
        p2.wait_for_selector('#lab-walk-ok')
        confirm_all(p2); p2.click('#lab-save'); p2.wait_for_timeout(600)
    check(p2.locator('.lab-reports li:not(.lab-month)').count() == 2, 'lists both reports')
    check(p2.locator('[data-vd]').count() == 2 and p2.locator('#lab-ff, #lab-ft').count() == 0, 'one set of filters: the dates are the reports\' own dates, picked from a list')
    p2.locator('[data-vd]').first.check(); p2.wait_for_timeout(500)
    check(p2.locator('.lab-reports li:not(.lab-month)').count() == 1, 'filter by a report date')
    p2.locator('[data-vd]').first.uncheck(); p2.fill('#vf-q', 'lipid'); p2.press('#vf-q', 'Enter'); p2.wait_for_timeout(500)
    check(p2.locator('.lab-reports li:not(.lab-month)').count() == 1, 'filter by test name')
    p2.fill('#vf-q', ''); p2.press('#vf-q', 'Enter'); p2.wait_for_timeout(400)
    with p2.expect_download() as dl: p2.click('#lab-kylt-save')
    kp = os.path.join(tempfile.gettempdir(), '_labs_test.kylt'); dl.value.save_as(kp); names = zipfile.ZipFile(kp).namelist()
    check(dl.value.suggested_filename.endswith('.kylt') and sum(n.endswith('.pdf') for n in names) == 2 and 'labs.json' in names and 'values.csv' in names, '.kylt holds both PDFs, the values and a csv', str(names)[:140])
    zf = zipfile.ZipFile(kp); import csv, io, json, hashlib
    rows = list(csv.DictReader(io.StringIO(zf.read('index.csv').decode('utf-8')))) if 'index.csv' in zf.namelist() else []
    check(len(rows) == 2 and rows == sorted(rows, key=lambda r: r['date']), 'index.csv lists both reports, oldest first', str(rows)[:160])
    check(all(r['file'] in zf.namelist() and int(r['size_bytes']) == len(zf.read(r['file'])) and r['sha256'] == hashlib.sha256(zf.read(r['file'])).hexdigest() for r in rows), 'index.csv size and fingerprint match the files in the bundle')
    check(len(json.loads(zf.read('index.json'))) == 2 and all(int(r['values']) >= 0 for r in rows), 'index.json matches index.csv')
    check(p2.locator('.lr-cards .lr').count() >= 1, 'a short list is shown as cards, one per report')
    open_tab(p2, 'values'); p2.click('#lab-deck-open'); p2.wait_for_selector('#lab-dk-track')
    pos0 = p2.inner_text('#lab-dk-pos'); ncards = p2.locator('.lab-dk-c').count()
    check(ncards >= 3 and pos0.startswith('1 of %d' % ncards), 'the swipe view opens on the first test, one card per test', pos0)
    p2.click('[data-dk=next]'); p2.wait_for_timeout(700); pos1 = p2.inner_text('#lab-dk-pos')
    p2.evaluate("() => { const t = document.getElementById('lab-dk-track'); t.scrollTo({ left: 3 * t.clientWidth }); }"); p2.wait_for_timeout(700); pos2 = p2.inner_text('#lab-dk-pos')
    check(pos1.startswith('2 of') and pos2.startswith('4 of'), 'Next moves one test along, and swiping updates the position', pos1 + ' / ' + pos2)
    check(all(p2.locator('.lab-dk-c').nth(i).inner_text().strip() != '' for i in range(min(ncards, 3))) and 'in range' not in p2.inner_text('#lab-deck').lower() and 'out of range' not in p2.inner_text('#lab-deck').lower(), 'each card shows the value, date and the report\'s own range, with no reading of its own')
    p2.click('#lab-dk-pin'); pinned_now = p2.get_attribute('#lab-dk-pin', 'aria-pressed')
    p2.click('[data-dk-set=hl]'); p2.wait_for_timeout(400)
    nhl = p2.locator('.lab-dk-c').count(); check(p2.locator('.lab-dk-sg.on').inner_text() == 'Highlighted' and (nhl == 0 or p2.locator('.lab-dk-rep').count() == nhl), 'Highlighted shows only the values the reports highlight, each with its report', str(nhl))
    if nhl > 1:
        b4 = int(p2.inner_text('#lab-dk-pos').split()[0]); p2.click('[data-dk=next]'); p2.wait_for_timeout(600); check(p2.inner_text('#lab-dk-pos').startswith('%d of %d' % (b4 + 1, nhl)), 'swiping still works in the Highlighted view', p2.inner_text('#lab-dk-pos'))
    p2.click('[data-dk-set=all]'); p2.wait_for_timeout(400); check(p2.locator('.lab-dk-c').count() == ncards, 'All tests brings every test back')
    p2.click('[data-dk=close]'); p2.wait_for_timeout(300)
    open_tab(p2, 'values')
    if p2.locator('#lab-flagged [data-deck-k]').count():
        nm = p2.locator('#lab-flagged [data-deck-k]').first.inner_text().strip(); p2.locator('#lab-flagged [data-deck-k]').first.click(); p2.wait_for_selector('#lab-dk-track')
        check(p2.locator('.lab-dk-sg.on').inner_text() == 'Highlighted' and nm.lower() in p2.inner_text('.lab-dk-c >> nth=0').lower() or nm.lower() in p2.inner_text('#lab-deck').lower(), 'tapping a highlighted test opens Doctor\'s view on it, in the Highlighted view', nm)
        p2.click('[data-dk=close]'); p2.wait_for_timeout(300)
    check(p2.locator('.lw-deckcard .lab-deck-go').count() == 1, "Doctor's view is offered at the top of the page whatever tab you are on")
    p2.click('.lw-deckcard .lab-deck-go'); p2.wait_for_selector('#lab-dk-track'); p2.click('[data-dk=close]'); p2.wait_for_timeout(300)
    check(pinned_now == 'true' and p2.locator('#lab-deck').count() == 0, 'a test can be pinned from the swipe view, and Close returns to the list')
    open_tab(p2, 'reports')
    ctx2 = b.new_context(viewport={'width': 1200, 'height': 900}); p3 = ctx2.new_page(); p3.reqs = []; p3.on('request', lambda r: p3.reqs.append(r.url)); p3.goto(BASE + 'index.html'); p3.wait_for_selector('#lab-kylt-file', state='attached')
    p3.set_input_files('#lab-kylt-file', kp); p3.wait_for_timeout(1200)
    check(p3.locator('.lab-reports li:not(.lab-month)').count() == 2 and p3.locator('[data-view]').count() == 2, 'opening a .kylt on a fresh browser restores reports and files')
    check('learn' in json.loads(zf.read('labs.json')), 'the .kylt carries what you taught the reader (the lines you made into rows)')
    kz2 = os.path.join(tempfile.gettempdir(), '_labs_learn.kylt'); zin = zipfile.ZipFile(kp)
    with zipfile.ZipFile(kz2, 'w', zipfile.ZIP_DEFLATED) as zout:
        for it in zin.infolist():
            data = zin.read(it.filename)
            if it.filename == 'labs.json': d = json.loads(data); d['learn'] = [{'l': '', 'n': 'zorbin index', 'sh': 'TN'}, {'l': 3, 'n': 7}]; data = json.dumps(d).encode('utf-8')
            zout.writestr(it.filename, data)
    ctx3 = b.new_context(viewport={'width': 1200, 'height': 900}); p5 = ctx3.new_page(); p5.goto(BASE + 'index.html'); p5.wait_for_selector('#lab-kylt-file', state='attached')
    p5.set_input_files('#lab-kylt-file', kz2); p5.wait_for_timeout(1200)
    p5.set_input_files('#lab-file', os.path.join(FX, 'style_t_unread.pdf')); p5.wait_for_selector('#lab-walk-ok', timeout=60000)
    vals5 = p5.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('[data-f=name]').value)")
    check('Zorbin index' in vals5, 'what a .kylt carries is used on the next report (a taught line becomes a row; damaged entries are ignored)', str(vals5))
    bar0 = p2.inner_text('#lab-filebar') if p2.locator('#lab-filebar').count() else ''
    p2.set_input_files('#lab-kylt-file', kz2); p2.wait_for_timeout(1500)
    bar1 = p2.inner_text('#lab-filebar')
    check('Last saved' in bar0 and '_labs_learn.kylt' in bar1 and 'Last saved' not in bar1, 'opening a different .kylt does not show the earlier file\'s "last saved" line', bar0[:120] + ' // ' + bar1[:160])
    ctx3.close()
    outside = [u for u in p2.reqs + p3.reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]
    check(not outside, 'nothing is requested from outside this folder', str(outside[:3]))
    check(not p2.errs, 'no script errors', str(p2.errs[:2]))
    ctx.close(); ctx2.close()

    # ---- a doubtful OCR number gets no status; the same number from a text PDF is read as printed ----
    print('Doubtful OCR numbers')
    pd = b.new_page(); pd.goto(BASE + 'index.html'); pd.wait_for_selector('#lab-keep-file', state='attached')
    dv = pd.evaluate("""() => {
      const it = (s, x, y) => ({ str: s, transform: [1, 0, 0, 1, x, y], width: s.length * 5, height: 9 });
      const rows = LabParse.rowsFromItems([it('Test Name', 20, 700), it('Result', 220, 700), it('Unit', 300, 700), it('Bio. Ref. Interval', 380, 700), it('RBC Count', 20, 680), it('457', 220, 680), it('million/cu.mm', 300, 680), it('3.80 - 4.80', 380, 680)]);
      const run = (ocr) => { const pg = { page: 1, rows: rows }; if (ocr) pg.ocr = { conf: 90, low: 0, words: 8 }; const o = LabParse.extract([pg], null, [1], null); return o.tests.map(t => ({ n: t.name, v: t.value, s: t.status, d: t.doubt || '' })); };
      return { ocr: run(true), text: run(false) };
    }""")
    o1 = [t for t in dv['ocr'] if 'RBC' in t['n']]; o2 = [t for t in dv['text'] if 'RBC' in t['n']]
    check(o1 and o1[0]['v'] == '457' and o1[0]['d'] == '457' and o1[0]['s'] == '', 'OCR: 457 against 3.80-4.80 is kept as read, marked doubtful, with no status', str(o1))
    check(o2 and o2[0]['v'] == '457' and o2[0]['d'] == '' and o2[0]['s'] == '', 'a text PDF with the same numbers is taken as printed, and with no mark on the report there is no status', str(o2))
    dc = pd.evaluate("""() => {
      const it = (s, x, y) => ({ str: s, transform: [1, 0, 0, 1, x, y], width: s.length * 5, height: 9 });
      const rows = LabParse.rowsFromItems([it('Test', 20, 700), it('Result', 220, 700), it('Units', 300, 700), it('Ref. Range', 380, 700), it('Method', 460, 700), it('C-Reactive Protein (quantitative)', 20, 680), it('2584', 220, 680), it('#', 250, 680), it('mg/dL', 300, 680), it('0.00-0.50', 380, 680), it('Immuno', 460, 680)]);
      const o = LabParse.extract([{ page: 1, rows: rows, ocr: { conf: 90, low: 0, words: 9 } }], null, [1], null);
      return o.tests.map(t => ({ v: t.value, s: t.status, d: t.doubt || '' }));
    }""")
    sg = pd.evaluate("() => ['Mbbs Md (Pathology)', 'Dr. Satish Chandra, MD', 'Consultant Pathologist', 'Clinical Biochemistry', 'LIPID PROFILE'].map(l => LabParse.isPanelHeading ? LabParse.isPanelHeading(l) : null)")
    check(sg[0] is False and sg[1] is False and sg[2] is False and sg[4] is True, 'a doctor qualification or signature line is not taken as a section heading', str(sg))
    check(dc and dc[0]['v'] == '2584' and dc[0]['d'] == '2584' and dc[0]['s'] == 'abnormal', 'OCR: "2584 #" against 0.00-0.50: the # is the report\'s own mark (kept as Flagged), the number is doubtful and kept as read', str(dc))
    import base64
    b64 = base64.b64encode(open(os.path.join(FX, 'ocr_crp.png'), 'rb').read()).decode()
    cr_rows = pd.evaluate("""async (b64) => {
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const doc = await LabOcr.imageDoc(u.buffer, 'image/png'), pg = await doc.getPage(1), res = await LabOcr.pageItems(pg, () => {});
      return LabParse.rowsFromItems(res.items).map(r => r.cells.map(c => c.text).join('|'));
    }""", b64)
    check(any('25.84' in r and 'Reactive' in r for r in cr_rows), 'a CRP row with a red value and a # mark is read as 25.84 from a picture', str(cr_rows))
    ms = pd.evaluate("""() => ['H', 'High', 'L', 'LL', '#', '*', '\u2191', '', '5'].map(f => LabParse.statusFor('25.84', '0.00-0.50', null, f).status)""")
    check(ms == ['high', 'high', 'low', 'low', 'abnormal', 'abnormal', 'high', '', ''], 'the status is only the mark the report prints (H, L, arrows, # or *); a number far outside the printed range gets nothing by itself', str(ms))
    pd.close()

    # ---- a doubtful number is shown on the page with one click per reading, and can be typed over ----
    print('Correcting a doubtful number')
    cd = b.new_context(viewport={'width': 1300, 'height': 900}); pq = cd.new_page(); pq.on('dialog', lambda d: d.accept())
    pq.goto(BASE + 'index.html'); pq.wait_for_selector('#lab-file', state='attached')
    pq.evaluate("""() => { LabOcr.pageItems = async (pg) => {
      const H = pg.getViewport({ scale: 1 }).height, it = (s, x, y) => ({ str: s, transform: [1, 0, 0, 1, x, H - y], width: s.length * 6, height: 10, conf: 90 });
      const rows = [['Test Name', 'Result', 'Unit', 'Bio. Ref. Interval'], ['Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0'], ['RBC Count', '457', 'million/cu.mm', '3.80 - 4.80'], ['Total Leucocyte Count', '7.2', 'thou/cumm', '4.0-10.0'], ['Platelet Count', '250', 'thou/cumm', '150 - 410'], ['MCV', '88.4', 'fL', '83.0 - 101.0']];
      const items = [it('Collection Date : 12/03/2026', 30, 20)]; rows.forEach((r, k) => [30, 230, 330, 450].forEach((x, j) => items.push(it(r[j], x, 60 + k * 22))));
      return { items, conf: 90, low: 0, n: items.length };
    }; }""")
    pq.set_input_files('#lab-file', [{'name': 'p.png', 'mimeType': 'image/png', 'buffer': open(os.path.join(FX, 'ocr_part1.png'), 'rb').read()}])
    pq.wait_for_selector('.lab-vt-row', timeout=60000); pq.wait_for_timeout(500)
    check(pq.locator('.lab-doubtrow').count() == 1 and 'Reading confidence is low' in pq.inner_text('.lab-doubtrow') and '4.57' in pq.inner_text('.lab-doubtrow'), 'a doubtful number shows a visible line under its row with the possible readings (not only a tooltip)', pq.inner_text('.lab-doubtrow') if pq.locator('.lab-doubtrow').count() else 'none')
    before = pq.inner_text('.lab-vt-row:has(.lab-fixbtn) >> nth=0') if False else ''
    pq.locator('.lab-fixbtn', has_text='4.57').click(); pq.wait_for_timeout(300)
    vals = pq.evaluate("() => [...document.querySelectorAll('.lab-vt-row')].map(r => r.querySelector('[data-f=name]').value + '=' + r.querySelector('[data-f=value]').value)")
    check('RBC Count=4.57' in vals and pq.locator('.lab-doubtrow').count() == 0, 'one click puts the chosen reading in the Result box and clears the hint', str(vals))
    cd.close()

    # ---- what a real scanned report taught us: marks on numbers, date formats, OCR spelling, wrapped names, word results ----
    print('OCR spelling, wrapped names, word results, marks')
    pw = b.new_page(); pw.goto(BASE + 'index.html'); pw.wait_for_selector('#lab-keep-file', state='attached')
    R = pw.evaluate("""() => {
      const it = (s, x, y, w) => ({ str: s, transform: [1, 0, 0, 1, x, y], width: w || s.length * 5, height: 9 });
      const page = (lines, ocr) => { const items = []; lines.forEach((l, k) => l.forEach(([s, x, w]) => items.push(it(s, x, 700 - k * 20, w))));
        const rows = LabParse.rowsFromItems(items), pg = { page: 1, rows: rows }; if (ocr) pg.ocr = { conf: 80, low: 0, words: 9 };
        const pk = LabParse.pickPages([pg]), o = LabParse.extract([pg], null, pk.sel, null);
        return { sel: pk.sel, meta: o.meta, tests: o.tests.map(t => ({ n: t.name, a: t.analyte, v: t.value, u: t.unit, r: t.ref, f: t.flag, aside: t.aside || '' })) }; };
      const hdr = [['Test Name', 20, 50], ['Result', 220, 30], ['Unit', 300, 30], ['Bio. Ref. Interval', 380, 80]];
      const row = (n, v, u, r) => [[n, 20, n.length * 5], [v, 220, v.length * 5], [u, 300, u.length * 5], [r, 380, r.length * 5]];
      return {
        mark: page([hdr, row('C-Reactive Protein (quantitative)', '25.84', 'mg/dL', '0.00-0.50').map(c => c), [['#', 253, 5]]].map((l, i) => l)),
        crp: page([hdr, [['C-Reactive Protein (quantitative)', 20, 150], ['25.84', 220, 25], ['#', 247, 5], ['mg/dL', 300, 25], ['0.00-0.50', 380, 45]]]),
        date: page([[['Collection Date : 09/Dec/2026 17:37', 20, 150]], hdr, row('Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0')]),
        ocrname: page([hdr, row('IOIAL WBC COUNT', '7.2', 'thou/cumm', '4.0-10.0'), row('TYMPHOCYTES', '30', '%', '20-40'), row('Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0')], true),
        plainname: page([hdr, row('TYMPHOCYTES', '30', '%', '20-40'), row('Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0')], false),
        wrap: page([hdr, [['HEMOGLOBIN (COLORIMETRIC', 20, 120]], [['METHOD)', 20, 40], ['11.7', 220, 20], ['g/dL', 300, 20], ['13.0 - 17.0', 380, 55]], row('Platelet Count', '250', 'thou/cumm', '150 - 410')]),
        words: page([hdr, row('Haemoglobin', '13.5', 'g/dL', '13.0 - 17.0'), [['BACTERIA', 20, 40], ['ABSENT', 220, 30], ['ABSENT', 300, 30], ['ABSENT', 380, 30]], [['PROTEIN', 20, 35], ['ABSENT', 220, 30], ['ABSENT', 300, 30], ['Tetrabromophenol', 380, 80]], [['SUGAR', 20, 30], ['ABSENI', 220, 30], ['ABSENT', 300, 30], ['Strip/Benedict', 380, 70]]], true)
      };
    }""")
    cr = R['crp']; check(cr['sel'] == [1] and cr['tests'] and cr['tests'][0]['v'] == '25.84' and cr['tests'][0]['f'] == '#', 'a number with a # mark stuck to it still makes a results page and a row (the CRP page that was skipped)', str(cr))
    check(R['date']['meta']['date'] == '2026-12-09', 'a date written 09/Dec/2026 is read', str(R['date']['meta']))
    on = {t['n']: t['a'] for t in R['ocrname']['tests']}; pn = {t['n']: t['a'] for t in R['plainname']['tests']}
    check((on.get('IOIAL WBC COUNT') or on.get('TOTAL WBC COUNT')) and (on.get('TYMPHOCYTES') or on.get('LYMPHOCYTES')), 'on a page read by OCR, T/I/L confusions still match a known test (IOIAL WBC COUNT, TYMPHOCYTES)', str(on))
    check(not pn.get('TYMPHOCYTES'), 'a text PDF is not matched loosely: the same misspelling gets no test', str(pn))
    wr = [t for t in R['wrap']['tests'] if t['v'] == '11.7']
    check(wr and wr[0]['n'] == 'HEMOGLOBIN (COLORIMETRIC METHOD)', 'a name wrapped over two lines is joined', str(R['wrap']['tests']))
    wd = {t['n']: t for t in R['words']['tests']}
    check(all(k in wd and not wd[k]['aside'] for k in ('BACTERIA', 'PROTEIN', 'SUGAR')) and wd['PROTEIN']['u'] == '' and wd['PROTEIN']['r'] == 'ABSENT', 'word results (ABSENT, ABSENI) for tests we do not list are kept as results, with the expected word as the range', str(R['words']['tests']))
    pw.close()

    # ---- a number the reader was unsure of (or read two ways) must be confirmed by hand ----
    print('Forced check of unsure numbers')
    cv = b.new_context(viewport={'width': 1300, 'height': 900}); pv = cv.new_page(); pv.on('dialog', lambda d: d.accept())
    pv.goto(BASE + 'index.html'); pv.wait_for_selector('#lab-file', state='attached')
    pv.evaluate("""() => { LabOcr.pageItems = async (pg) => {
      const H = pg.getViewport({ scale: 1 }).height, it = (s, x, y, vf) => ({ str: s, transform: [1, 0, 0, 1, x, H - y], width: s.length * 6, height: 10, conf: 90, vf: vf || null });
      const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      const rows = [['Test Name', 'Result', 'Unit', 'Bio. Ref. Interval'], ['HAEMOGLOBIN', '77.7', 'gm%', '11.2 - 14.4', { alt: '11.7', conf: 91, crop: px }], ['Total Leucocyte Count', '7.2', 'thou/cumm', '4.0-10.0'], ['Platelet Count', '250', 'thou/cumm', '150 - 410', { alt: '', conf: 62, crop: px }], ['MCV', '88.4', 'fL', '83.0 - 101.0'], ['MCH', '28.4', 'pg', '27.0 - 32.0']];
      const items = [it('Collection Date : 12/03/2026', 30, 20)]; rows.forEach((r, k) => [30, 230, 330, 450].forEach((x, j) => items.push(it(r[j], x, 60 + k * 22, j === 1 ? r[4] : null))));
      return { items, conf: 90, low: 0, n: items.length };
    }; }""")
    pv.set_input_files('#lab-file', [{'name': 'p.png', 'mimeType': 'image/png', 'buffer': open(os.path.join(FX, 'ocr_part1.png'), 'rb').read()}])
    pv.wait_for_selector('.lab-vt-row', timeout=60000); pv.wait_for_timeout(500)
    check(pv.locator('.lab-vfrow').count() == 2 and 'second time' in pv.inner_text('.lab-vfrow >> nth=0') and 'not sure' in pv.inner_text('.lab-vfrow >> nth=1'), 'an unsure or double-read number gets a visible check line with the picture of the number', str(pv.locator('.lab-vfrow').count()))
    dis = pv.evaluate("() => [...document.querySelectorAll('.lab-vt-row')].map(r => r.querySelector('[data-f=ok]').disabled)")
    check(dis[0] and not dis[1] and dis[2] and not dis[3], 'those two rows cannot be ticked until checked', str(dis))
    pv.click('#lab-tick-all'); pv.wait_for_timeout(300)
    tk = pv.evaluate("() => [...document.querySelectorAll('.lab-vt-row')].map(r => r.querySelector('[data-f=ok]').checked)")
    check(tk == [False, True, False, True, True] and pv.is_disabled('#lab-walk-ok'), 'Tick all skips them and the page cannot be confirmed while they are unchecked', str(tk))
    pv.locator('[data-vok]', has_text='11.7').click(); pv.wait_for_timeout(300)
    v0 = pv.input_value('.lab-vt-row >> nth=0 >> input[data-f=value]'); t0 = pv.is_checked('.lab-vt-row >> nth=0 >> input[data-f=ok]')
    check(v0 == '11.7' and t0, 'choosing the second reading puts it in the Result box and ticks the row', v0)
    pv.fill('.lab-vt-row >> nth=2 >> input[data-f=value]', '251'); pv.wait_for_timeout(300)
    check(pv.is_checked('.lab-vt-row >> nth=2 >> input[data-f=ok]') and pv.locator('.lab-vfrow').count() == 0, 'typing the number yourself also counts as checking it')
    check(pv.is_enabled('#lab-walk-ok'), 'once every unsure number is checked, the page can be confirmed')
    cv.close()

    # ---- several pictures of one report ----
    print('Several pictures, one report')
    cm = b.new_context(viewport={'width': 1200, 'height': 900}); pm = cm.new_page(); merrs = []; pm.on('pageerror', lambda e: merrs.append(str(e))); pm.on('dialog', lambda d: d.accept())
    pm.goto(BASE + 'index.html'); pm.wait_for_selector('#lab-file', state='attached')
    pm.set_input_files('#lab-file', [{'name': 'part2.png', 'mimeType': 'image/png', 'buffer': open(os.path.join(FX, 'ocr_part2.png'), 'rb').read()}, {'name': 'part1.png', 'mimeType': 'image/png', 'buffer': open(os.path.join(FX, 'ocr_part1.png'), 'rb').read()}])
    pm.wait_for_selector('.lw-dlg-wide'); check('2 files' in pm.inner_text('.lw-dlg-wide') and pm.locator('.lw-opt').count() == 2, 'choosing several pictures asks: separate reports or pages of one report')
    pm.click('.lw-opt[data-i="1"]')
    pm.wait_for_selector('#lab-walk-ok', timeout=180000); pm.wait_for_timeout(500)
    got = confirm_all(pm); gt = '\n'.join(got)
    check(('Haemoglobin' in gt) and ('Cholesterol' in gt) and ('Triglycerides' in gt), 'two pictures are read as the two pages of one report (tests from both halves, in page order)', gt[:300])
    pm.click('#lab-save'); pm.wait_for_selector('.lab-reports li', timeout=15000)
    check(pm.locator('.lab-reports li:not(.lab-month)').count() == 1, 'saving adds ONE report to the reports list')
    check('2 pages' in pm.inner_text('.lab-reports') or 'values' in pm.inner_text('.lab-reports'), 'the saved report is listed with its values')
    check(not merrs, 'no script errors', str(merrs[:2]))
    cm.close()

    # ---- trends across dates, and tests the person pins ----
    print('Trends and pinned tests')
    ct = b.new_context(viewport={'width': 1300, 'height': 900}); pt = ct.new_page()
    pt.goto(BASE + 'index.html'); pt.wait_for_selector('#lab-file', state='attached')
    pt.evaluate("""() => LabBinder.saveMeta({ labs: { reports: [{ id: 'a1', date: '2026-09-02', lab: 'X', n: 2, t: '', pg: 1, h: '' }, { id: 'a2', date: '2026-10-22', lab: 'Y', n: 2, t: '', pg: 1, h: '' }],
      results: [{ r: 'a1', p: 'Cancer markers', k: 'ca125', n: 'CA-125', v: '30', u: 'U/mL', f: '0-35', s: '', d: '2026-09-02' }, { r: 'a2', p: 'Cancer markers', k: 'ca125', n: 'CA-125', v: '38', u: 'U/mL', f: '0-35', s: '', d: '2026-10-22' },
      { r: 'a1', p: 'Diabetes', k: 'hba1c', n: 'HbA1c', v: '5.7', u: '%', f: '4-5.6', s: 'high', d: '2026-09-02' }, { r: 'a2', p: 'Diabetes', k: 'hba1c', n: 'HbA1c', v: '5.7', u: '%', f: '4-5.6', s: 'high', d: '2026-10-22' }] } })""")
    pt.reload(); pt.wait_for_selector('.lab-tabs', timeout=8000); open_tab(pt, 'values')
    check('up from 30' in pt.text_content('#lab-moved') and 'HbA1c' not in pt.text_content('#lab-moved'), 'a test whose newest number differs from the earlier date is listed with "up from"; an unchanged one is not')
    check('HbA1c' in pt.inner_text('#lab-flagged') and 'CA-125' not in pt.inner_text('#lab-flagged'), 'the marked list still holds only the report\'s own marks')
    check('2 Sep 2026' in pt.inner_text('#lab-flagged'), 'each listed test shows its numbers by date')
    pt.locator('#lab-moved summary').click(); pt.locator('#lab-moved [data-pin]').first.click(); pt.wait_for_timeout(400)
    check(pt.locator('#lab-pinned').count() == 1 and 'CA-125' in pt.inner_text('#lab-pinned') and 'up from 30' in pt.inner_text('#lab-pinned'), 'pinning a test puts it at the top, whatever the marks, with its change')
    check(pt.evaluate("() => document.getElementById('lab-moved').open"), 'starring a test keeps the list open')
    pt.reload(); pt.wait_for_selector('.lab-tabs', timeout=8000); open_tab(pt, 'values')
    check('CA-125' in pt.inner_text('#lab-pinned'), 'the pin is remembered')
    with pt.expect_download() as dl: pt.click('#lab-csv')
    txt = open(dl.value.path(), encoding='utf-8-sig').read().split('\n')
    check(txt[0].endswith('status,pinned') and len(txt) == 5 and any(l.startswith('2026-10-22') and 'CA-125,38,U/mL,0-35' in l and l.endswith(',yes') for l in txt), 'Export values gives a CSV with one row per value, as stored, and the pinned flag', str(txt[:2]))
    check(dl.value.suggested_filename == 'lab-values-2026-10-22.csv', 'the CSV is named from the newest date')
    pt.select_option('#vf-status', 'high'); pt.wait_for_timeout(300)
    tx = pt.inner_text('main')
    cd = pt.inner_text('.lab-cards')
    check('Showing 1 of 2 tests' in tx and 'HbA1c' in cd and 'CA-125' not in cd, 'filter by the report\'s mark: only the High test is shown', '')
    pt.select_option('#vf-status', 'none'); pt.wait_for_timeout(300)
    tx = pt.inner_text('main')
    cd = pt.inner_text('.lab-cards')
    check('Showing 1 of 2 tests' in tx and 'CA-125' in cd and 'HbA1c' not in cd, 'filter "No mark" shows the test the report did not mark')
    pt.select_option('#vf-status', ''); pt.locator('[data-vd="2026-10-22"]').check(); pt.wait_for_timeout(300)
    tx = pt.inner_text('main')
    check('Showing 2 of 2 tests' in tx and pt.locator('#lab-moved').count() == 0, 'a date filter drops values before it, so the change against the earlier date is gone too')
    pt.fill('#vf-q', 'hba'); pt.press('#vf-q', 'Enter'); pt.wait_for_timeout(300)
    check('Showing 1 of 2 tests' in pt.inner_text('main'), 'test-name search narrows the list')
    with pt.expect_download() as dl2: pt.click('#lab-csv')
    t2 = open(dl2.value.path(), encoding='utf-8-sig').read().strip().split('\n')
    check(len(t2) == 2 and 'HbA1c' in t2[1], 'the CSV exports only the values shown', str(t2))
    pt.click('#vf-clear'); pt.wait_for_timeout(300)
    check('2 tests.' in pt.inner_text('#vf-count') and pt.locator('#lab-moved').count() == 1, 'Clear filters brings everything back')
    pt.select_option('#vf-panel', 'HbA1c'); pt.wait_for_timeout(300)
    check('Showing 1 of 2 tests' in pt.inner_text('main'), 'filter by panel')
    ct.close()
    # ---- bridge to KYH: latest report per KYH test ----
    print('RDW-CV and RDW-SD survive save and reload as two tests')
    cr = b.new_context(viewport={'width': 1300, 'height': 900}); prd = cr.new_page()
    prd.goto(BASE + 'index.html'); prd.wait_for_selector('#lab-file', state='attached')
    import datetime as _dt
    dr = (_dt.date.today() - _dt.timedelta(days=5)).isoformat()
    rr = [dict(id='rd1', date=dr, lab='Lab', n=2, t='Complete blood count', pg=1, h='')]
    rs = [dict(r='rd1', p='Complete blood count', k='rdw', n='RDW-CV', v='13.2', u='%', f='1-2', s='', d=dr), dict(r='rd1', p='Complete blood count', k='rdw_sd', n='RDW-SD', v='42.5', u='fL', f='1-2', s='', d=dr)]
    prd.evaluate("(d) => LabBinder.saveMeta({ labs: { reports: d.r, results: d.s } })", {'r': rr, 's': rs}); prd.reload(); prd.wait_for_selector('.lab-tabs', timeout=8000); open_tab(prd, 'latest')
    cbt = prd.evaluate("() => [...document.querySelectorAll('.lab-lc[data-test=\"CBC\"] .lab-rest li')].map(l => l.querySelector('.lab-rest-n').textContent + '=' + l.querySelector('b').textContent)")
    check(sorted(cbt) == ['RDW-SD=42.5', 'RDW=13.2'], 'RDW and RDW-SD are kept apart after reload, each with its own value', str(cbt))
    prd.close()
    print('Doctor\'s view: bold source and long written values')
    cq = b.new_context(viewport={'width': 390, 'height': 800}); pq = cq.new_page()
    pq.goto(BASE + 'index.html'); pq.wait_for_selector('#lab-file', state='attached')
    import datetime as _d2
    dq = (_d2.date.today() - _d2.timedelta(days=3)).isoformat()
    rq = [dict(id='q1', date=dq, lab='Lab', n=2, t='', pg=1, h='')]
    sq = [dict(r='q1', p='CBC', k='mcv', n='MCV', v='81.6', u='fL', f='83 - 101', s='abnormal', g='bold', d=dq), dict(r='q1', p='Urine', k='', n='Urine Culture', v='Few pus cells seen, No organisms', u='', f='', s='abnormal', d=dq)]
    pq.evaluate("(d) => LabBinder.saveMeta({ labs: { reports: d.r, results: d.s } })", {'r': rq, 's': sq}); pq.reload(); pq.wait_for_selector('.lab-tabs', timeout=8000)
    pq.click('.lw-deckcard .lab-deck-go'); pq.wait_for_selector('#lab-deck'); pq.click('[data-dk-set=hl]') if pq.locator('[data-dk-set=hl]').count() else None; pq.wait_for_timeout(300)
    htm = pq.inner_html('#lab-dk-track')
    check('bold print on the report' in htm and htm.count('lab-dk-src') == 1, 'a highlight that came from bold print says so on the card, and only there')
    check('lab-dk-vt' in htm, 'a long written result gets the smaller text size')
    pq.close()
    print('inkBold: digit shapes are not weight')
    pk = newpage(b)
    fb = pk.evaluate("""() => {
      var out = [];
      ['24px serif', '28px sans-serif', '30px monospace', '22px Arial, sans-serif'].forEach(function (font) {
        var vals = ['0.00', '0.00', '0.00', '1.007', '5.5', '0.20', '0.70', '0.00', '0.00', '0.00', '0.00', '0.00', '7.2'];
        var c = document.createElement('canvas'); c.width = 400; c.height = 44 * vals.length + 20; var x = c.getContext('2d', { willReadFrequently: true });
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.font = font; var ws = [];
        vals.forEach(function (v, i) { var y = 44 * i + 38; x.fillText(v, 20, y);
          var im = x.getImageData(0, y - 36, 300, 44).data, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
          for (var yy = 0; yy < 44; yy++) for (var xx = 0; xx < 300; xx++) if (im[(yy * 300 + xx) * 4] < 110) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, yy); y1 = Math.max(y1, yy); }
          ws.push({ text: v, bbox: { x0: x0, x1: x1 + 1, y0: y - 36 + y0, y1: y - 36 + y1 + 1 } }); });
        LabOcr.inkBold(ws, c); out.push(ws.filter(function (w) { return w.bold; }).length);
      }); return out; }""")
    check(fb == [0, 0, 0, 0], 'a page of regular print with many 0s and one 5.5 or 7.2 marks nothing as bold', str(fb))
    pk.close()
    print('Wrapped lipid band lines')
    pl = newpage(b)
    lp = pl.evaluate("""() => {
      const c = (x, t) => ({ x: x, x2: x + t.length * 5, text: t }), r = (y, cells) => ({ y: y, h: 9, cells: cells });
      const hdr = r(10, [c(10, 'Test Name'), c(150, 'Result'), c(220, 'Unit'), c(280, 'Bio. Ref. Interval')]);
      const mk = (rows) => LabParse.extract([{ page: 1, ocr: null, rows: [hdr].concat(rows) }], null, [1], null).tests.map(t => t.name + '|' + t.ref);
      const ldl = r(30, [c(10, 'LDL Cholesterol'), c(150, '153'), c(220, 'mg/dL'), c(280, 'Optimal: <100')]), hdl = r(70, [c(10, 'HDL Cholesterol'), c(150, '45'), c(220, 'mg/dL'), c(280, 'Low: <40')]);
      return [mk([ldl, r(40, [c(280, 'Above desirable: 100 - 129')]), r(50, [c(280, 'Borderline high: 130 - 159')]), r(60, [c(280, 'Very high: >= 190')]), hdl]),
              mk([ldl, r(40, [c(10, 'Above desirable:'), c(280, '100 - 129')]), hdl])]; }""")
    check(lp[0][0] == 'LDL Cholesterol|Optimal: <100 Above desirable: 100 - 129 Borderline high: 130 - 159 Very high: >= 190' and lp[0][1] == 'HDL Cholesterol|Low: <40', 'a lipid range printed over several lines keeps every line, including "Above desirable"', str(lp[0]))
    check(lp[1][0].startswith('LDL Cholesterol|Optimal: <100 Above desirable: 100 - 129') and len(lp[1]) == 2, 'a band label in the name column with its numbers in the range column is joined to the test above', str(lp[1]))
    pl.close()
    print('Bridge to KYH')
    cb = b.new_context(viewport={'width': 1300, 'height': 900}); pb = cb.new_page()
    pb.goto(BASE + 'index.html'); pb.wait_for_selector('#lab-file', state='attached')
    ages = pb.evaluate("""() => [['2026-12-18','2026-12-18'],['2026-12-11','2026-12-18'],['2026-11-20','2026-12-18'],['2026-10-01','2026-12-18'],['2026-07-01','2026-12-18'],['2026-01-01','2026-12-18'],['2025-03-01','2026-12-18'],['2020-01-01','2026-12-18'],['','2026-12-18'],['2027-01-05','2026-12-18']].map(x => LabBridge.ageOf(x[0], x[1]).label)""")
    check(ages == ['this week', 'this week', 'within a month', 'within 3 months', 'within 6 months', 'within a year', 'within 2 years', 'over 2 years ago', 'no date', 'date is in the future'], 'the age labels follow plain date arithmetic', str(ages))
    import datetime
    td = datetime.date.today(); ds = lambda n: (td - datetime.timedelta(days=n)).isoformat()
    def R(r, k, n, v, st, d, p='Complete blood count'): return dict(r=r, p=p, k=k, n=n, v=v, u='', f='1-2', s=st, d=d)
    res = [R('b1', 'hb', 'Haemoglobin', '13', '', ds(9)), R('b1', 'rdw', 'RDW', '14.6', 'abnormal', ds(9)), R('b1', 'wbc', 'WBC', '12.9', 'abnormal', ds(9)), R('b1', 'rdw', 'RDW', '14.6', 'high', ds(9)), R('b0', 'hb', 'Haemoglobin', '12', 'low', ds(100)),
           R('b2', 'tc', 'Total cholesterol', '242', 'high', ds(40), 'Lipid profile'), R('b3', 'ca125', 'CA-125', '5.2', '', ds(200), 'Cancer markers'), R('b3', 'cea', 'CEA', '2.1', '', ds(200), 'Cancer markers'), R('b3', 'pt', 'PT', '12', '', ds(200), 'Clotting')]
    reps = [dict(id=i, date=d, lab='Lab ' + i, n=1, t=t, pg=1, h='') for i, d, t in (('b0', ds(100), ''), ('b1', ds(9), 'Complete blood count'), ('b2', ds(40), ''), ('b3', ds(200), 'Cancer markers'), ('b4', ds(400), 'Echocardiogram'))]
    pb.evaluate("(d) => LabBinder.saveMeta({ labs: { reports: d.r, results: d.s } })", {'r': reps, 's': res}); pb.reload(); pb.wait_for_selector('.lab-tabs', timeout=8000); open_tab(pb, 'latest')
    rowt = lambda t: pb.inner_text('.lab-lc[data-test="%s"]' % t)
    cbc = rowt('CBC')
    check('within a month' in cbc and '9 days ago' in cbc and '2' in cbc and 'HIGHLIGHTED' in cbc.upper() and 'RDW' in cbc and 'Complete blood count' in cbc, 'CBC: newest date, "within a month", the report\'s two Flagged marks, the kylt panel name', cbc)
    check(pb.locator('.lab-lc[data-test="CBC"] .lab-mk').count() == 2 and pb.locator('.lab-lc[data-test="CBC"] .lab-mk .lab-bar').count() == 2 and '1 repeat' in cbc and cbc.index('RDW') < cbc.index('White blood cells'), 'CBC: each marked value is one row with a range bar; the repeated RDW is shown once, as High; High comes before Flagged')
    nrest = pb.locator('.lab-lc[data-test="CBC"] .lab-rest li').count(); nbar = pb.locator('.lab-lc[data-test="CBC"] .lab-rest li .lab-bar').count()
    check(nrest > 0 and nbar > 0 and nbar <= nrest, 'values the report did not mark High, Low or Flagged also get a bar against the printed range', str((nrest, nbar)))
    pr = pb.evaluate("""() => ['4.00-10.00', '0 \u2013 35', '<19.00', '>= 240', 'Low (desirable): < 200 High: >= 240', 'Deficiency:< 20, Insufficiency:20-29', '10-4', '0.00-0.50 Immuno -'].map(f => LabBridge.parseRange(f))""")
    check(pr[0] == {'lo': 4, 'hi': 10} and pr[1] == {'lo': 0, 'hi': 35} and pr[2] == {'lo': None, 'hi': 19} and pr[3] == {'lo': 240, 'hi': None} and pr[4] is None and pr[5] is None and pr[6] is None and pr[7] == {'lo': 0, 'hi': 0.5}, 'the printed range is read only when it is a plain a-b, <a or >a; wordier ranges are not guessed', str(pr))
    nm = pb.evaluate("""() => ['12.90 #', '22.00 *', '5.1 H', '25.84', '<0.5', 'Pale', '12 abc'].map(v => LabBridge.numOf(v))""")
    check(nm == [12.9, 22, 5.1, 25.84, 0.5, None, None], 'a value with the report\'s own mark printed after it still counts as a number; words do not', str(nm))
    check(pb.locator('.lab-guide-fold').count() == 0 and pb.locator('.lp-hero').count() == 0 and pb.locator('#nav-reports').is_visible() and 'my reports' in pb.inner_text('.lb-nav').lower() and pb.get_attribute('[data-nav=reports]', 'aria-current') == 'page', 'with reports, the header has Home, My reports (current) and Privacy; no folded "How this works"')
    pb.click('.lb-title'); pb.wait_for_selector('.lp-hero')
    check(pb.locator('#lp-data').count() == 1 and pb.locator('.lab-tabs').count() == 0 and pb.locator('#lp-back').count() == 0 and pb.locator('#lp-reports').count() == 1 and pb.get_attribute('[data-nav=home]', 'aria-current') == 'page', 'the logo opens the welcome page, with a primary Open my reports button and no back button')
    pb.click('#lp-reports'); pb.wait_for_selector('.lab-tabs')
    check(pb.locator('.lp-hero').count() == 0, 'Open my reports leads to the reports')
    pb.click('[data-nav=privacy]'); pb.wait_for_selector('#lp-data')
    check(pb.locator('.lp-hero').count() == 1, 'Privacy in the header opens the privacy section of the welcome page')
    pb.click('[data-nav=reports]'); pb.wait_for_selector('.lab-tabs')
    check('Highlighted' in pb.inner_text('.lab-legend') and 'without saying which way' in pb.inner_text('.lab-legend'), 'the page explains Flagged versus High/Low')
    check('3 values read' in cbc and 'Haemoglobin 13' in cbc and 'Haemoglobin 12' not in cbc, 'only the newest report counts: the older CBC (low) is not mixed in')
    check('within 3 months' in rowt('Lipid Profile') and 'HIGH' in rowt('Lipid Profile').upper(), 'Lipid Profile: within 3 months, the High mark')
    check('within a year' in rowt('CA-125') and ('highlights none of these' in rowt('CA-125') or 'nothing is highlighted' in rowt('CA-125').lower()), 'CA-125 shows with its date and "No marks" (the report printed none)')
    check('within 2 years' in rowt('Echocardiogram') and 'written report' in rowt('Echocardiogram').lower(), 'a written report counts as done for its KYH test, with no marks counted')
    check(pb.locator('.lab-lc[data-test="CBC"]').count() == 1 and pb.locator('.lab-lc[data-test="Vitamin D"]').count() == 0, 'tests with nothing on file are not listed as done')
    pb.locator('#lab-latest-other summary').click()
    ot = pb.text_content('#lab-latest-other')
    check('CEA' in ot and 'PT' in ot, 'values that match no KYH test are listed, not dropped (CEA, PT)')
    check('Vitamin D' in pb.text_content('#lab-latest-missing'), 'the KYH tests with nothing on file are listed')
    pb.select_option('#vf-panel', 'Lipid Profile'); pb.wait_for_timeout(300)
    check(pb.locator('.lab-lc').count() == 1, 'the filters apply to the latest-by-test table too')
    api = pb.evaluate("() => LabBridge.fromBrowser().then(b => b.rows.map(r => r.test))")
    check('CBC' in api and 'Lipid Profile' in api, 'LabBridge.fromBrowser() reads the binder for KYH to use', str(api))
    with pb.expect_download() as dj: pb.click('#lab-share-kyh')
    sj = json.load(open(dj.value.path(), encoding='utf-8'))
    check(sj['schema'] == 'kylt-bridge/1' and dj.value.suggested_filename.startswith('kylt-for-kyh-') and {x['test'] for x in sj['tests']} >= {'CBC', 'Lipid Profile', 'CA-125', 'Echocardiogram'}, 'Share with KYH saves a JSON with one entry per test', str(sj)[:200])
    flat = json.dumps(sj)
    check('Lab b1' not in flat and '"b1"' not in flat and 'Manipal' not in flat, 'the JSON holds no lab name and no report id')
    cbc = [x for x in sj['tests'] if x['test'] == 'CBC'][0]
    check(cbc['marks']['abnormal'] == 1 and cbc['marks']['high'] == 1 and cbc['n'] == 3 and [m['name'] for m in cbc['marked']] == ['RDW', 'White blood cells (TLC)'] and cbc['date'] == ds(9), 'CBC entry: date, the report\'s two marks and the marked names')
    cb.close()
    # ---- phone: compare one row at a time, no keyboard until Edit ----
    print('Phone check page')
    cx = b.new_context(**p.devices['iPhone 13']); ph = cx.new_page(); ph.errs = []; ph.on('pageerror', lambda e: ph.errs.append(str(e)))
    ph.goto(BASE + 'index.html'); ph.wait_for_selector('#lab-file', state='attached')
    ph.set_input_files('#lab-file', os.path.join(FX, 'style_a_table.pdf')); ph.wait_for_selector('#lab-walk-ok', timeout=20000); ph.wait_for_timeout(1200)
    check(ph.locator('#lab-insp').is_visible() and 'row 1 of' in ph.inner_text('#lab-insp').lower(), 'phone: a "this row" panel sits under the page and names the row being compared')
    check(ph.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row input[type=text]')].every(i => i.readOnly)"), 'phone: the list is read-only, so tapping never opens the keyboard')
    bb = ph.locator('#lab-canvas').bounding_box()
    ph.touchscreen.tap(min(bb['x'] + 120, 360), max(bb['y'], 0) + 60); ph.wait_for_timeout(700)
    check(ph.evaluate("() => !document.activeElement || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)"), 'phone: tapping the page selects a row and does not put anything into edit mode')
    before = ph.inner_text('#lab-insp .lab-insp-n')
    ph.click('#lab-insp [data-insp=ok]'); ph.wait_for_timeout(500)
    after = ph.inner_text('#lab-insp .lab-insp-n')
    check(ph.locator('#lab-walk-left .lab-vt-row.ok').count() == 1 and before != after and 'ticked' not in after, '"Matches the page" ticks the row and moves to the next one', before + ' -> ' + after)
    ph.click('#lab-insp [data-insp=edit]'); ph.wait_for_timeout(300)
    check(ph.evaluate("() => document.activeElement && document.activeElement.getAttribute('data-f') === 'value' && !document.activeElement.readOnly"), 'phone: Edit makes just that row editable and puts the cursor in the result')
    # large text on a small screen: the pinned page and card must never cover the row being edited
    cxl = b.new_context(**p.devices['iPhone 13']); pl = cxl.new_page(); pl.set_viewport_size({'width': 390, 'height': 520})
    pl.goto(BASE + 'index.html'); pl.wait_for_selector('#lab-file', state='attached')
    pl.add_style_tag(content='body { zoom: 1.35; }')
    pl.set_input_files('#lab-file', os.path.join(FX, 'style_a_table.pdf')); pl.wait_for_selector('#lab-walk-ok', timeout=20000); pl.wait_for_timeout(1200)
    pl.click('#lab-insp [data-insp=edit]'); pl.wait_for_timeout(700)
    geo = pl.evaluate("() => { const r = document.querySelector('.lab-split-walk .lab-right'), a = document.activeElement, ar = a && a.getBoundingClientRect(), rr = r.getBoundingClientRect(), pinned = getComputedStyle(r).position === 'sticky'; return { pinned, bottom: pinned ? rr.bottom : 0, top: ar ? ar.top : -1, h: rr.height, vh: innerHeight }; }")
    check(geo['top'] >= geo['bottom'] - 1 and geo['top'] < geo['vh'], 'large text on a phone: the row being edited is not hidden under the pinned page and card', str(geo))
    cut = pl.evaluate("() => [...document.querySelectorAll('.lab-vt-row input[data-f=value]')].filter(i => i.scrollWidth > i.clientWidth + 1).length")
    pic = pl.evaluate("() => { const w = document.getElementById('lab-wrap'); window.scrollTo(0, 600); const r = w.getBoundingClientRect(); return r.top >= -1 && r.top < 40 && r.height > 80; }")
    check(cut == 0, 'large text on a phone: no result is cut off in the list', str(cut))
    check(pic, 'large text on a phone: the page picture stays pinned while you scroll the list')
    sg = pl.evaluate("() => { const q = id => document.getElementById(id).getBoundingClientRect(); const a = q('lab-count'), t = q('lab-tick-btn'), bk = q('lab-walk-back'), ok = q('lab-walk-ok'); return { sameRow1: Math.abs((a.top + a.bottom) / 2 - (t.top + t.bottom) / 2) < 20, sameRow2: Math.abs((bk.top + bk.bottom) / 2 - (ok.top + ok.bottom) / 2) < 25, h: ok.bottom - a.top }; }")
    check(sg['sameRow1'] and sg['sameRow2'], 'phone: the sign-off is two rows (count + Tick all, then Back + Confirm)', str(sg))
    cxl.close()
    ph.click('#lab-insp [data-insp=next]'); ph.wait_for_timeout(300)
    check(ph.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row input[type=text]')].every(i => i.readOnly)"), 'phone: moving to another row ends editing')
    while ph.locator('#lab-walk-ok').count():
        verify_rows(ph); ph.click('#lab-tick-btn'); ph.wait_for_timeout(150); ph.click('#lab-walk-ok'); ph.wait_for_timeout(450)
    ph.wait_for_selector('#lab-save')
    sb = ph.locator('#lab-save').bounding_box(); vh = ph.viewport_size['height']
    sy = ph.evaluate('() => window.scrollY'); check(sb and sb['y'] >= 0 and sb['y'] + sb['height'] <= vh + 1 and sy == 0, 'phone: on the last step the Save button is on screen without scrolling down', str(sb) + ' vh=%s sy=%s' % (vh, sy))
    ph.mouse.wheel(0, 3000); ph.wait_for_timeout(300)
    sb = ph.locator('#lab-save').bounding_box()
    check(sb and sb['y'] + sb['height'] <= vh + 1 and sb['y'] >= 0, 'phone: and it stays on screen while the list is scrolled')
    check(not ph.errs, 'phone: no page errors', str(ph.errs))
    cx.close()
    dk = newpage(b); dk.set_input_files('#lab-file', os.path.join(FX, 'style_a_table.pdf')); dk.wait_for_selector('#lab-walk-ok', timeout=20000)
    check(not dk.locator('#lab-insp').is_visible() and dk.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row input[type=text]')].every(i => !i.readOnly)"), 'desktop: no phone panel, fields stay directly editable')
    # ---- Reset data ----
    print('Reset data')
    cr = b.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True); pz = cr.new_page(); msgs = []; answer = {'ok': False}
    pz.on('dialog', lambda d: (msgs.append(d.message), d.accept() if answer['ok'] else d.dismiss()))
    pz.goto(BASE + 'index.html'); pz.wait_for_selector('#lab-keep-file', state='attached')
    pz.set_input_files('#lab-keep-file', os.path.join(FX, 'style_a_table.pdf')); pz.wait_for_selector('.lab-staged li'); pz.click('#lab-keep-go'); pz.wait_for_selector('.lab-reports li')
    check(pz.locator('footer #lab-reset').count() == 1 and pz.locator('#lab-binder #lab-reset').count() == 0, 'Reset data is in the footer (whole app), not among the file buttons')
    pz.evaluate("() => { localStorage.setItem('otherapp_x', '1'); localStorage.setItem('kylt_nocount', '1'); localStorage.setItem('labs_state', 'x'); }")
    pz.click('#lab-reset'); pz.wait_for_timeout(300)
    check(msgs and 'NOT saved' in msgs[-1], 'before anything is saved, Reset warns that nothing has been saved to a .kylt', msgs[-1][:120] if msgs else '')
    check(pz.locator('.lab-reports li:not(.lab-month)').count() == 1, 'cancelling the warning keeps everything')
    with pz.expect_download() as dz: pz.click('#lab-kylt-save')
    pz.wait_for_timeout(500); answer['ok'] = True; pz.click('#lab-reset'); pz.wait_for_timeout(800)
    check('saved all of them' in msgs[-1], 'after saving every report to a .kylt, Reset says so', msgs[-1][:160])
    check(pz.locator('.lab-reports li').count() == 0 and pz.locator('#lab-binder').count() == 0, 'Reset data empties the page')
    dbs = pz.evaluate("async () => (await indexedDB.databases()).map(d => d.name)")
    check('labbinder_v1' not in dbs, 'the whole database is deleted from the browser, not only emptied', str(dbs))
    ls = pz.evaluate("() => [Object.keys(localStorage).sort(), sessionStorage.length]")
    check(ls == [['kylt_nocount', 'labs_state', 'otherapp_x'], 0], 'Reset removes only this app\'s keys: other apps\' keys (even labs_*) and the counter opt-out stay', str(ls))
    pz.reload(); pz.wait_for_selector('#lab-keep-file', state='attached'); pz.wait_for_timeout(500)
    check(pz.locator('.lab-reports li').count() == 0, 'they stay gone after reloading')
    answer['ok'] = True; pz.click('footer #lab-reset'); pz.wait_for_timeout(600)
    check('No reports are stored' in msgs[-1], 'Reset data is available on an empty page too, and says so', msgs[-1][:120])
    check(pz.locator('.lp-journey li').count() == 4 and pz.locator('.lp-card').count() == 3 and 'never guess' in pz.inner_text('.lp-promise') and pz.locator('details.lab-guide-fold').count() == 0 and pz.locator('#lab-keep').count() == 1, 'a first-time visitor sees the welcome page: four steps, three reasons, the promise, and the actions below')
    check(pz.locator('a[href="#lp-data"]').count() == 1 and pz.locator('#lp-data').count() == 1 and 'never sent anywhere' in pz.inner_text('#lp-data') and pz.locator('.lb-logo').get_attribute('src').startswith('assets/kylt-logo.png') and pz.evaluate("() => document.querySelector('.lb-logo').naturalWidth") > 0 and pz.evaluate("() => document.querySelector('link[rel=icon]').getAttribute('href')") == 'assets/favicon.png', 'the welcome page has a privacy button and section, and the KYLT logo and icon load')

    cr.close()

    # ---- the reports screen: .kylt status, the in-app file viewer, and a list that fits its size ----
    print('Reports screen: .kylt status, viewer, adaptive list')
    pq = newpage(b, accept_downloads=True)
    pq.set_input_files('#lab-keep-file', os.path.join(FX, 'style_a_table.pdf')); pq.wait_for_selector('.lab-staged li'); pq.click('#lab-keep-go'); pq.wait_for_selector('.lab-reports li')
    fb = pq.inner_text('#lab-filebar').lower()
    check('not saved to a file yet' in fb and 'save .kylt file' in fb and pq.locator('.lw-warn').count() == 1, 'before any save, the screen says the reports are not saved to a file yet')
    hd = pq.inner_text('.lw-head').lower()
    check('values' not in hd and 'reports \u00b7' not in hd and 'most recent report' in hd, 'counts of reports and values are not the headline')
    npg = len(pq.context.pages); pq.click('[data-view]'); pq.wait_for_selector('.lw-rep')
    check(len(pq.context.pages) == npg and pq.locator('.lw-viewer').count() == 0 and 'no values have been read' in pq.inner_text('#lw-r-values').lower() and pq.locator('#lw-r-read').count() == 1, 'Open shows the report on its own page (no pop-up, no new tab); a report with no values offers to read them')
    pq.click('[data-rt=file]'); pq.wait_for_selector('.lw-v-page', timeout=20000)
    check(pq.locator('.lw-viewer').count() == 0 and pq.locator('#lw-file').is_visible() and pq.locator('#lw-r-values').is_hidden() and pq.locator('.lw-v-page').count() >= 1, 'the Original file tab shows the pages inside the page, not in a pop-up')
    pq.click('[data-rt=values]'); pq.wait_for_timeout(150)
    check(pq.locator('#lw-r-values').is_visible() and pq.locator('#lw-file').is_hidden(), 'the Values tab brings the values back')
    pq.click('#lab-home'); pq.wait_for_selector('.lab-reports li')
    check(pq.locator('.lw-rep').count() == 0, 'the back link returns to the list')
    with pq.expect_download() as dq: pq.click('#lab-kylt-save')
    kp = os.path.join('/tmp', 'ocrt_q.kylt'); dq.value.save_as(kp); pq.wait_for_timeout(500)
    fb = pq.inner_text('#lab-filebar').lower()
    check(pq.locator('.lw-ok').count() == 1 and 'last saved' in fb and 'today at' in fb and 'save a new copy' in fb, 'after saving, the screen says Saved, when it was saved, and offers a new copy', fb[:160])
    pq.set_input_files('#lab-keep-file', os.path.join(FX, 'style_f_echo.pdf')); pq.wait_for_selector('.lab-staged li'); pq.fill('[data-sd="0"]', '2026-02-02'); pq.click('#lab-keep-go'); pq.wait_for_timeout(700)
    fb = pq.inner_text('#lab-filebar').lower()
    check(pq.locator('.lw-warn').count() == 1 and 'changes not saved' in fb and 'last saved' in fb, 'adding a report afterwards shows Changes not saved, keeping the last-saved time', fb[:160])
    pq.reload(); pq.wait_for_selector('.lab-tabs'); fb = pq.inner_text('#lab-filebar').lower()
    check('last saved' in fb and 'changes not saved' in fb, 'the file status survives a reload')
    pq.set_input_files('#lab-kylt-file', kp); pq.wait_for_timeout(1500)
    check(pq.locator('.lw-warn').count() == 1 and 'changes not saved' in pq.inner_text('#lab-filebar').lower(), 'opening an older file when this browser holds more is not shown as All saved')
    pz = newpage(b); pz.goto(BASE + 'index.html'); pz.wait_for_selector('#lab-kylt-file', state='attached'); pz.set_input_files('#lab-kylt-file', kp); pz.wait_for_selector('.lab-tabs', timeout=15000); pz.wait_for_timeout(800)
    check(pz.locator('.lw-ok').count() == 1, 'opening a file into an empty browser shows All saved', pz.inner_text('#lab-filebar')[:120])
    pz.close()
    p4 = newpage(b); p4.set_input_files('#lab-kylt-file', kp); p4.wait_for_selector('.lab-reports li'); p4.wait_for_timeout(500)
    fb = p4.inner_text('#lab-filebar').lower()
    check('opened' in fb and 'ocrt_q.kylt' in fb and p4.locator('.lw-ok').count() == 1, 'opening a .kylt on a fresh browser says which file and when, and that everything is saved', fb[:160])
    for pgx in (pq, p4): pgx.context.close()
    # opened a .kylt and changed nothing: it is not "unsaved"
    pn = newpage(b, accept_downloads=True)
    load(pn, 'style_a_table.pdf'); pn.click('#lab-save'); pn.wait_for_selector('.lab-reports li'); pn.wait_for_timeout(500)
    with pn.expect_download() as dn: pn.click('#lab-kylt-save')
    kp2 = '/tmp/ocrt_n.kylt'; dn.value.save_as(kp2); pn.wait_for_timeout(300)
    pn.goto(BASE + 'index.html'); pn.wait_for_selector('#lab-kylt-file', state='attached'); pn.click('.lb-title'); pn.click('[data-nav=reports]'); pn.wait_for_selector('#lab-kylt-file', state='attached')
    pn.set_input_files('#lab-kylt-file', kp2); pn.wait_for_timeout(1200)
    fb = pn.inner_text('#lab-filebar').lower()
    check(pn.locator('.lw-ok').count() == 1 and 'opened' in fb and 'ocrt_n.kylt' in fb and 'changes not saved' not in fb, 'opening a .kylt whose reports are already here, with no change, says all saved', fb[:200])
    check(pn.locator('.lab-reports li:not(.lab-month)').count() == 1, 'opening the same file again adds nothing twice')
    # the same report read twice (for example once from the PDF, once from a picture of it) is not added twice unless you say so
    load(pn, 'style_a_table.pdf'); pn.click('#lab-save'); pn.wait_for_selector('.lw-dlg', timeout=8000)
    check('already have this report' in pn.inner_text('.lw-dlg').lower(), 'saving the same date and values again asks first')
    pn.click('#lw-d-no'); pn.wait_for_selector('.lab-reports li'); pn.wait_for_timeout(300)
    check(pn.locator('.lab-reports li:not(.lab-month)').count() == 1 and 'not added' in pn.inner_text('#lab-msg').lower(), 'Do not add it keeps the single copy and says so')
    load(pn, 'style_a_table.pdf'); pn.click('#lab-save'); pn.wait_for_selector('.lw-dlg'); pn.click('#lw-d-yes'); pn.wait_for_selector('.lab-reports li'); pn.wait_for_timeout(500)
    check(pn.locator('.lab-reports li:not(.lab-month)').count() == 2, 'Add it anyway does add it')
    # a different report on the same date is not a duplicate
    load(pn, 'style_b_flags.pdf')
    pn.fill('#lab-date', '2026-03-12'); pn.click('#lab-save'); pn.wait_for_timeout(900)
    check(pn.locator('.lw-dlg').count() == 0, 'a different report on the same date is never flagged as a duplicate')
    pn.context.close()
    pv = newpage(b)
    pv.evaluate("() => LabBinder.saveMeta({labs: {reports: [{id: 'v1', date: '2026-12-09', lab: 'Manipal Hospital', n: 3, t: '', pg: 2, h: ''}], results: [{r: 'v1', p: 'Complete blood count', k: 'wbc', n: 'White blood cells (TLC)', v: '12.90 #', u: '10\u00b3/\u00b5L', f: '4.00-10.00', s: 'abnormal', d: '2026-12-09'}, {r: 'v1', p: 'Complete blood count', k: 'hb', n: 'Haemoglobin', v: '12.6', u: 'g/dL', f: '12.00-15.00', s: 'normal', d: '2026-12-09'}, {r: 'v1', p: 'Inflammation', k: 'esr', n: 'ESR', v: '22', u: 'mm/hr', f: '<19', s: 'high', d: '2026-12-09'}], pins: []}})")
    pv.reload(); pv.wait_for_selector('.lab-tabs'); pv.click('[data-view]'); pv.wait_for_selector('.lw-rep')
    vt = pv.inner_text('#lw-r-values')
    check('Highlighted on the report' in vt and 'ESR' in vt and 'Everything else' in vt and 'Haemoglobin' in vt and pv.locator('#lw-r-values .lab-bar').count() >= 2 and pv.locator('.lw-panel').count() == 1, 'the report page lists the values: marked ones first with bars, then the rest by panel', vt[:200])
    check(pv.locator('[data-rt=file]').count() == 0 and 'Manipal Hospital' in pv.inner_text('.lw-rep'), 'no Original file tab when no file is kept; lab and date are shown')
    pv.click('#lab-home'); pv.wait_for_selector('.lab-reports li'); pv.locator('.lr-main').first.click(); pv.wait_for_selector('.lw-rep')
    check(True, 'tapping the report text opens it too')
    pv.click('#lw-r-del'); pv.wait_for_timeout(600)
    check(pv.locator('.lab-reports li:not(.lab-month)').count() == 0 or pv.locator('.lp-hero').count() == 1, 'removing from the report page returns to the list without it')
    pv.context.close()
    pc = newpage(b)
    pf = pc.evaluate("() => [LabParse.panelFor('Non Thyroidal Illness / Secondary', 'ca125'), LabParse.panelFor('Cancer markers', 'ca125'), LabParse.panelFor('Complete Blood Count', 'hb'), LabParse.panelFor('', 'ca125'), LabParse.panelFor('Thyroid Profile Total', 'tsh')]")
    check(pf[0] == 'CA-125' and pf[1] == 'Cancer markers' and pf[2] == 'Complete Blood Count' and pf[3] == '' and pf[4] == 'Thyroid Profile Total', 'a note under the thyroid table does not become the panel of CA-125; matching headings are kept', str(pf))
    pc.evaluate("() => LabBinder.saveMeta({labs: {reports: [{id: 'c1', date: '2026-12-09', lab: 'X', n: 2, t: '', pg: 1, h: ''}], results: [{r: 'c1', p: 'Thyroid Profile Total', k: 'tsh', n: 'TSH', v: '2.1', u: 'uIU/mL', f: '0.4-4.0', s: 'normal', d: '2026-12-09'}, {r: 'c1', p: 'Non Thyroidal Illness / Secondary', k: 'ca125', n: 'CA-125', v: '5.20', u: 'U/ml', f: '0-35', s: 'normal', d: '2026-12-09'}], pins: []}})")
    pc.reload(); pc.wait_for_selector('.lab-tabs'); pc.click('[data-view]'); pc.wait_for_selector('.lw-rep')
    pn2 = pc.evaluate("() => [...document.querySelectorAll('.lw-panel > summary')].map(x => x.textContent.trim())")
    check('CA-125' in pn2 and not any('Non Thyroidal' in x for x in pn2), 'a report saved earlier is also listed with CA-125 under its own name', str(pn2))
    pc.context.close()
    # many files at once: asked what they are, read one at a time, never frozen, never silent
    pw = newpage(b)
    pw.set_input_files('#lab-file', [os.path.join(FX, n) for n in ('style_a_table.pdf', 'style_b_flags.pdf', 'style_f_echo.pdf')])
    pw.wait_for_selector('.lw-dlg-wide')
    check('3 files' in pw.inner_text('.lw-dlg-wide') and pw.locator('.lw-opt').count() == 1 and 'separate reports' in pw.inner_text('.lw-dlg-wide').lower(), 'three PDFs: asked, and only "separate reports" is offered (PDFs are never merged)')
    pw.click('.lw-opt[data-i="0"]'); pw.wait_for_selector('.lab-staged li', timeout=60000)
    check(pw.locator('.lab-staged li').count() == 3 and pw.locator('#lab-keep-go').is_visible(), 'they are listed one by one for their dates, with the Add button in view')
    check('3 files are listed below' in pw.inner_text('#lw-toast') and pw.locator('#lw-toast').is_visible(), 'progress and the result are announced in a banner that is always on screen')
    for i in range(3):
        if not pw.input_value('[data-sd="%d"]' % i): pw.fill('[data-sd="%d"]' % i, '2026-0%d-10' % (i + 1))
    pw.click('#lab-keep-go'); pw.wait_for_selector('.lab-reports li'); pw.wait_for_timeout(400)
    check(pw.locator('#lw-next').count() == 1 and 'not been read yet' in pw.inner_text('.lw-queue'), 'added reports that have not been read yet are announced, with Read the next one')
    pw.click('#lw-next'); pw.wait_for_selector('.lab-hero', timeout=60000)
    check(pw.locator('.lab-reports').count() == 0, 'Read the next one starts reading the first of them')
    pw.context.close()
    # PDFs with a text layer are never read as pictures just because a page is short
    pt = newpage(b)
    pt.evaluate("() => { window.__oc = 0; var f = LabOcr.pageItems; LabOcr.pageItems = function () { window.__oc++; return f.apply(this, arguments); }; }")
    pt.set_input_files('#lab-keep-file', [os.path.join(FX, n) for n in ('style_a_table.pdf', 'style_e_summary_first.pdf', 'style_k_cover_date.pdf', 'style_l_stacked_date.pdf')])
    pt.wait_for_selector('.lab-staged li', timeout=60000); pt.wait_for_function("() => document.querySelectorAll('.lab-staged li').length === 4", timeout=60000); pt.wait_for_timeout(400)
    check(pt.evaluate("() => window.__oc") == 0 and pt.locator('.lab-staged li').count() == 4, 'PDFs that have text (including ones with a short cover or summary page) are read as text, never sent to the picture reader', str(pt.evaluate("() => window.__oc")))
    pt.context.close()
    def many(n):
        rs, xs = [], []
        for i in range(n):
            d = '%04d-%02d-09' % (2026 - i // 9, 12 - i % 9); rid = 'r%d' % i
            rs.append({'id': rid, 'date': d, 'lab': 'Lab %d' % i, 'n': 1, 't': '', 'pg': 1, 'h': ''})
            xs.append({'r': rid, 'p': 'CBC', 'k': 'hb', 'n': 'Haemoglobin', 'v': '12.6', 'u': 'g/dL', 'f': '12.00-15.00', 's': 'normal', 'd': d})
        return {'r': rs, 's': xs}
    for n, cards, rows, years, many_dates in ((3, 3, 0, 0, 0), (9, 0, 9, 0, 1), (30, 0, 30, 4, 1)):
        px = newpage(b); px.evaluate("(d) => LabBinder.saveMeta({labs: {reports: d.r, results: d.s, pins: []}})", many(n)); px.reload(); px.wait_for_selector('.lab-tabs'); px.wait_for_timeout(300)
        got = (px.locator('.lr-cards .lr').count(), px.locator('.lr-rows .lr').count(), px.locator('details.lr-year').count(), px.locator('details.lab-vf-many').count())
        check(got == (cards, rows, years, many_dates), '%d reports: the list fits (cards %d, rows %d, year folds %d, date picker folded %d)' % (n, cards, rows, years, many_dates), str(got))
        px.context.close()
    # ---- pictures and scans are read by OCR, in the browser, from files inside this folder ----
    print('OCR (pictures and scans)')
    EXPECT = [('Haemoglobin', '12.1'), ('Total Leucocyte', '7.2'), ('Platelet', '145'), ('MCV', '78.4'), ('Cholesterol - Total', '214'), ('HDL', '38'), ('LDL', '142'), ('Triglycerides', '180'), ('HbA1c', '5.9')]
    for fname, mime, label in [('ocr_clean.png', 'image/png', 'a clean picture'), ('ocr_photo.jpg', 'image/jpeg', 'a tilted, unevenly lit photo'), ('ocr_scan.pdf', 'application/pdf', 'an image-only PDF')]:
        co = b.new_context(viewport={'width': 1200, 'height': 900}); po = co.new_page(); po.errs = []; po.reqs = []
        po.on('pageerror', lambda e, q=po: q.errs.append(str(e))); po.on('request', lambda r, q=po: q.reqs.append(r.url)); po.on('dialog', lambda d: d.accept())
        po.goto(BASE + 'index.html'); po.wait_for_selector('#lab-keep-file', state='attached')
        po.set_input_files('#lab-keep-file', [{'name': fname, 'mimeType': mime, 'buffer': open(os.path.join(FX, fname), 'rb').read()}])
        po.wait_for_selector('.lab-staged li', timeout=120000)
        dd = po.evaluate("() => [...document.querySelectorAll('[data-sd]')].map(i => i.value)")
        check(dd == ['2026-03-12'], label + ': the collection date is read from the picture', str(dd))
        check('OCR' in po.inner_text('.lab-staged'), label + ': the form says the date came from the picture and should be checked')
        po.click('#lab-keep-go'); po.wait_for_selector('.lab-reports li')
        po.locator('.lab-reports li', has_text='12 Mar 2026').locator('[data-read]').click(); po.wait_for_selector('#lab-walk-ok', timeout=120000); po.wait_for_timeout(500)
        got = confirm_all(po); txt = '\n'.join(got).lower()
        miss = [n + ' ' + v for n, v in EXPECT if not any(n.lower() in g.lower() and ('|' + v + '|') in g for g in got)]
        wrong = [g for g in got if any(n.lower() in g.lower() for n, v in EXPECT) and not any(n.lower() in g.lower() and ('|' + v + '|') in g for n, v in EXPECT) and re.search(r'\\|\\d{3,4}\\|', g) and re.search(r'high', g, re.I)]
        check(not wrong, label + ': a number the reader doubts is never given a High or Low status', str(wrong[:2]))
        check(len(miss) <= (0 if fname == 'ocr_clean.png' else 1), label + ': the tests and values are read', 'missing: ' + str(miss))
        po.click('#lab-rr'); po.wait_for_selector('#lab-rr-text'); rt = po.input_value('#lab-rr-text')
        check('Text came from a picture (OCR)' in rt and 'average confidence' in rt, label + ': the reading report says OCR was used, with confidence', rt[200:600])
        outside = [u for u in po.reqs if not u.startswith(BASE) and not u.startswith('blob:') and not u.startswith('data:')]
        check(not outside, label + ': OCR requests nothing from outside this folder', str(outside[:3]))
        check(not po.errs, label + ': no script errors', str(po.errs[:2]))
        co.close()

    # written reports: a culture report and an ultrasound report keep their own words and their date
    for fname, date, needle in [('style_n_culture.pdf', '2026-03-12', 'no growth after 48 hours'), ('style_o_ultrasound.pdf', '2026-03-14', 'no hydronephrosis'), ('style_p_us_short.pdf', None, 'post void residue - 135 cc')]:
        pw = newpage(b); pw.goto(BASE + 'index.html'); pw.wait_for_selector('#lab-keep-file', state='attached')
        pw.set_input_files('#lab-keep-file', os.path.join(FX, fname)); pw.wait_for_selector('.lab-staged li', timeout=60000)
        if date is None: pw.fill('[data-sd="0"]', '2026-03-14'); date = '2026-03-14'
        check(pw.input_value('[data-sd="0"]') == date, fname + ': the date is read', pw.input_value('[data-sd="0"]'))
        pw.click('#lab-keep-go'); pw.wait_for_selector('.lab-reports li'); pw.click('[data-view]'); pw.wait_for_selector('.lw-fd')
        if fname == 'style_o_ultrasound.pdf': check(pw.locator('.lw-fd-title').count() == 1, 'the printed title of a written report is kept and shown above its findings', pw.inner_text('.lw-fd')[:120])
        check(needle in pw.inner_text('.lw-fd').lower(), fname + ': the report\'s own words are shown on its page', pw.inner_text('.lw-fd')[:200])
        check('Read the values now' not in pw.inner_text('main'), fname + ': a written report is not offered to be read as values')
        pw.close()
    pu = newpage(b); pu.goto(BASE + 'index.html'); pu.wait_for_selector('#lab-file', state='attached')
    pu.set_input_files('#lab-file', os.path.join(FX, 'style_t_unread.pdf')); pu.wait_for_selector('#lab-walk-ok', timeout=60000)
    ur_txt = pu.inner_text('.lab-unread') if pu.locator('.lab-unread').count() else ''
    check('Zorbin index' in ur_txt, 'a line the reader left out is listed under the page, not dropped silently', ur_txt[:200])
    n0 = pu.locator('#lab-walk-left .lab-vt-row').count()
    pu.locator('.lab-ur-add').first.click(); pu.wait_for_selector('#lab-walk-left .lab-vt-row')
    vals = pu.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('[data-f=name]').value + '|' + r.querySelector('[data-f=value]').value)")
    check(pu.locator('#lab-walk-left .lab-vt-row').count() == n0 + 1 and any(v.startswith('Zorbin index|12') for v in vals), 'Make it a row adds the line as a row to check, split into name and result', str(vals))
    check('Zorbin index' not in (pu.inner_text('.lab-unread') if pu.locator('.lab-unread').count() else ''), 'a line made into a row leaves the unread list')
    pu.wait_for_timeout(600); pu.reload(); pu.wait_for_selector('#lab-file', state='attached')
    pu.set_input_files('#lab-file', os.path.join(FX, 'style_t_unread.pdf')); pu.wait_for_selector('#lab-walk-ok', timeout=60000)
    vals2 = pu.evaluate("() => [...document.querySelectorAll('#lab-walk-left .lab-vt-row')].map(r => r.querySelector('[data-f=name]').value)")
    check('Zorbin index' in vals2 and 'you added by hand before' in pu.inner_text('#lab-walk-left') and pu.locator('#lab-walk-left .lab-vt-row.ok').count() == 0, 'a line you made into a row before is offered as a row next time, not yet ticked', str(vals2))
    pu.close()
    pd = newpage(b); pd.goto(BASE + 'index.html'); pd.wait_for_function('window.LabParse')
    def cc(x, t): return {'x': x, 'x2': x + len(t) * 5, 'text': t}
    def rw(cells, y): return {'y': y, 'h': 8, 'cells': cells}
    pgs = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'Haemoglobin'), cc(150, '17.2'), cc(220, 'g/dL'), cc(280, '13.0 - 17.0')], 20), rw([cc(10, 'Creatinine'), cc(150, '1.1 H'), cc(220, 'mg/dL'), cc(280, '0.7 - 1.3')], 30), rw([cc(10, 'Glucose'), cc(150, '92'), cc(220, 'mg/dL'), cc(280, '70 - 99')], 40), rw([cc(10, 'HDL cholesterol'), cc(150, '45'), cc(220, 'mC/dl'), cc(280, '40 - 60')], 60), rw([cc(10, 'Urea'), cc(150, '71 H'), cc(220, 'mg/dL'), cc(280, '15 - 45')], 70), rw([cc(10, 'Sodium'), cc(150, '146 H'), cc(220, 'mmol/L'), cc(280, '135 - 145')], 80), rw([cc(10, 'Haemoglobin'), cc(150, '77.1'), cc(220, 'g/dL'), cc(280, '13.0 - 17.0')], 90), rw([cc(10, 'MCHC'), cc(150, '34.3'), cc(220, 'g/dL'), cc(280, '31.5 - 74.5')], 100), rw([cc(10, 'Glucose'), cc(150, '388'), cc(220, 'mg/dL'), cc(280, '70 - 99')], 110), rw([cc(10, 'Platelet Count'), cc(150, '250'), cc(220, 'thou/cumm'), cc(280, '150 - 410')], 120), rw([cc(10, 'RDW'), cc(150, '12.9'), cc(220, '%'), cc(280, '77.6 - 74')], 50)]}]
    res = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => [t.name, !!(t.doubt || t.rwhy)])", pgs)
    check(res == [['Haemoglobin', True], ['Creatinine', True], ['Glucose', False], ['HDL cholesterol', False], ['Urea', True], ['Sodium', True], ['Haemoglobin', True], ['MCHC', True], ['Glucose', True], ['Platelet Count', False], ['RDW', True]], 'picture-read number that disagrees with the report mark or range is held for checking', str(res))
    why = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.filter(t => t.dwhy).map(t => t.dwhy)", pgs)
    check(why and all('Reading confidence is low' in w and not re.search(r'range|outside|above|below|high|low number|normal', w.replace('Reading confidence is low', ''), re.I) for w in why), 'the message only says reading confidence is low: nothing about the value being in or out of range', str(why[:2]))
    pg2 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'HAEMOGLOBIN'), cc(150, '77.7'), cc(220, 'em%'), cc(280, '71.2 - 14.4')], 20), rw([cc(10, 'MCHC'), cc(150, '33.1'), cc(220, 'g/dL'), cc(280, '32 - 35')], 30)]}]
    al = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => t.ralts ? { r: t.ralts, v: (t.alts || {}).v || [] } : (t.alts || null))", pg2)
    check(al[0] and '11.2 - 14.4' in al[0]['r'] and al[0]['v'][0] == '11.7' and al[1] is None, 'a held number offers the other readings of the same digits (11.7, 11.2 - 14.4) as buttons, and a sure one offers none', str(al))
    pg3 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'IOIAL WBC COUNT'), cc(150, '6.22'), cc(220, 'thou/cumm'), cc(280, '4 - 10')], 20), rw([cc(10, 'HDL CHOLESTEROL'), cc(150, '45'), cc(220, 'mC/dl'), cc(280, '40 - 60')], 30), rw([cc(10, 'ALANINE TRANSAMINASE(SGPT)'), cc(150, '30'), cc(220, 'ru/r'), cc(280, '5 - 40')], 40), rw([cc(10, 'VOTUME'), cc(150, '20'), cc(220, 'ml'), cc(280, '')], 50), rw([cc(10, 'SU GAR'), cc(150, 'Absent'), cc(220, ''), cc(280, 'Absent')], 70), rw([cc(10, 'APPEARANCE'), cc(150, 'Clear'), cc(220, 'Clea'), cc(280, 'r')], 90)]}]
    ty = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => [t.name, t.unit, t.aside ? 'A' : ''].join('|'))", pg3)
    check(ty == ['TOTAL WBC COUNT|thou/cumm|', 'HDL CHOLESTEROL|mg/dL|', 'ALANINE TRANSAMINASE(SGPT)|IU/L|', 'VOLUME|ml|', 'SUGAR||', 'APPEARANCE||'], 'typing slips from a picture are put right where the right word is certain (names, units, split words)', str(ty))
    pg4 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'RDW-CV(CALCULATED)'), cc(150, '13.4'), cc(220, '%'), cc(280, '77.6 - 74')], 20), rw([cc(10, 'PLATELET COUNT'), cc(150, '363'), cc(220, 'thou/uL'), cc(280, '1s0 - 450')], 30), rw([cc(10, 'MCV'), cc(150, '85.7'), cc(220, 'fL'), cc(280, '80 - 100')], 40)]}]
    rr = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => t.ralts || null)", pg4)
    check(rr == [['11.6 - 14'], ['150 - 450'], None], 'a range read wrongly in several digits (77.6 - 74) or with letters for digits (1s0 - 450) is offered the likely reading', str(rr))
    pg5 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'URINE GLOBULIN'), cc(150, 'ABSENT'), cc(280, 'ABSENT')], 20), rw([cc(10, 'LEUKOCYTES'), cc(150, 'PRESENT'), cc(280, 'ABSENT')], 30), rw([cc(10, 'PUS CELLS'), cc(150, '4-5'), cc(220, '/HPF'), cc(280, '0-4')], 40), rw([cc(10, 'Epithelial cell'), cc(150, '3-4'), cc(220, 'HPF'), cc(280, '0-4')], 50), rw([cc(10, 'RBCs'), cc(150, 'NIL'), cc(220, '/HPF'), cc(280, 'NIL')], 60), rw([cc(10, 'HYALINE CAST'), cc(150, 'ABSENT'), cc(280, 'ABSENT')], 70)]}]
    ur = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => [t.name, t.value, t.unit, t.ref, t.aside ? 'A' : ''].join('|'))", pg5)
    check(ur == ['URINE GLOBULIN|ABSENT||ABSENT|', 'LEUKOCYTES|PRESENT||ABSENT|', 'PUS CELLS|4-5|/HPF|0-4|', 'Epithelial cell|3-4|/HPF|0-4|', 'RBCs|NIL|/HPF|NIL|', 'HYALINE CAST|ABSENT||ABSENT|'], 'urine rows read as words or counts per field (4-5 /HPF) are all kept, down to the last row', str(ur))
    pg6 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'LEUKOCYTES'), cc(150, 'PRESENT'), cc(280, 'ABSENT')], 20), rw([cc(10, 'PUS CELLS'), cc(150, '4 - 5')], 30), rw([cc(10, '/HPF'), cc(150, '0-4'), cc(220, 'Microscopy')], 38), rw([cc(10, 'CASTS'), cc(150, 'ABSENT'), cc(280, 'ABSENT')], 60)]}]
    ur2 = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => [t.name, t.value, t.unit, t.ref, t.aside ? 'A' : ''].join('|'))", pg6)
    check(ur2 == ['LEUKOCYTES|PRESENT||ABSENT|', 'PUS CELLS|4 - 5|/HPF|0-4|', 'CASTS|ABSENT||ABSENT|'], 'a unit line wrapped under its test (/HPF 0-4) is joined to the row above', str(ur2))
    pg7 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Lnvestigation Performed : Complete Btood Count')], 5), rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Reference')], 10), rw([cc(10, 'Haemoglobin'), cc(150, '13.5'), cc(220, 'g/dL'), cc(280, '13.0 - 17.0')], 20), rw([cc(10, 'MCV'), cc(150, '88'), cc(220, 'fL'), cc(280, '83 - 101')], 30)]}]
    pn = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => t.category)", pg7)
    check(pn and pn[0] == 'Complete Blood Count', 'a panel heading read from a picture loses the Investigation Performed label and its typing slips', str(pn))

    wr = lambda cells, y: {'y': y, 'h': 9, 'cells': cells}
    pgw = [{'page': 1, 'rows': [wr([cc(10, 'Referrer:'), cc(80, 'C/O PACKAGE'), cc(250, 'MRN:'), cc(380, 'Date:'), cc(420, '13/05/2025')], 10), wr([cc(100, 'ULTRASONOGRAM OF ABDOMEN & PELVIS')], 30), wr([cc(10, 'LIVER:'), cc(50, 'Normal in size. No focal lesion.')], 50)]}]
    pgw2 = [{'page': 1, 'rows': [wr([cc(10, 'Referrer:'), cc(250, 'Date :')], 10), wr([cc(10, '13/05/2025')], 20), wr([cc(100, 'ULTRASONOGRAM OF ABDOMEN & PELVIS')], 30), wr([cc(10, 'LIVER:'), cc(50, 'Normal in size. No focal lesion.')], 50)]}]
    pgw3 = [{'page': 1, 'rows': [wr([cc(10, 'Patient DOB 02/02/1980')], 5), wr([cc(300, '13 May 2025')], 10), wr([cc(100, 'ULTRASONOGRAM OF ABDOMEN & PELVIS')], 30), wr([cc(10, 'LIVER:'), cc(50, 'Normal in size. No focal lesion.')], 50)]}]
    wd = pd.evaluate("(Ps) => Ps.map(P => { const k = LabParse.pickPages(P); return LabParse.extract(P, null, k.sel, null).meta.date; })", [pgw, pgw2, pgw3])
    check(wd == ['2025-05-13'] * 3, 'a written report gets its date from a Date: header, a date on the next line, or a bare date near the top (not a birth date)', str(wd))
    wdt = pd.evaluate("""() => {
      const c = (x, t) => ({ x: x, x2: x + t.length * 5, text: t }), r = (y, cells) => ({ y: y, h: 9, cells: cells });
      const body = [r(30, [c(100, 'ULTRASONOGRAM OF ABDOMEN & PELVIS')]), r(50, [c(10, 'LIVER:'), c(50, 'Normal in size. No focal lesion.')])];
      const run = (top, ocr) => LabParse.extract([{ page: 1, ocr: ocr ? { conf: 80, low: 0, words: 10 } : null, rows: [r(10, top)].concat(body) }], null, [], null).meta.date;
      return [run([c(10, 'Age / Sex : 45 Y / M'), c(300, '12/11/2026')]), run([c(10, 'Date'), c(60, '12 / 11 / 2026')], true), run([c(10, 'Date'), c(60, 'O5/11/2026')], true), run([c(10, 'Ref 12 2026 seen'), c(200, '15 Nov 2026')]), run([c(10, 'DOB 02/02/1980'), c(300, '13/05/2025')]), run([c(10, 'Patient Name : Mrs A B Rao'), c(250, 'Date')].concat([]))];
    }""")
    check(wdt[:5] == ['2026-11-12', '2026-11-12', '2026-11-05', '2026-11-15', '2025-05-13'], 'a written report date is found beside Age, with spaces round the slashes, with O for 0, after other numbers, and past a birth date', str(wdt))
    print('Neutral choices, referral column, micro sign, ignore, ink bold')
    pq = pd
    pg8 = [{'page': 1, 'ocr': {'conf': 90, 'low': 0, 'words': 10}, 'rows': [rw([cc(10, 'Test'), cc(150, 'Result'), cc(220, 'Unit'), cc(280, 'Referral Values')], 10), rw([cc(10, 'MCH(CALCULATED)'), cc(150, '28.4'), cc(220, 'pg'), cc(280, '27 - 32')], 20), rw([cc(10, 'TOTAL WBC COUNT'), cc(150, '7.77'), cc(220, 'Thou/gL'), cc(280, '4 - 10')], 30)]}]
    rf = pq.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => [t.name, t.value, t.unit, t.ref].join('|'))", pg8)
    check(rf == ['MCH(CALCULATED)|28.4|pg|27 - 32', 'TOTAL WBC COUNT|7.77|thou/\u00b5L|4 - 10'], 'a Referral Values column is read, and the micro sign is shown', str(rf))
    ib = pq.evaluate("""() => {
      const cv = document.createElement('canvas'); cv.width = 600; cv.height = 200; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 600, 200); c.fillStyle = '#000';
      const ws = []; [['4.13', 1], ['5.2', 0], ['7.7', 0], ['8.8', 0], ['9.1', 0]].forEach((p, i) => { c.font = (p[1] ? 'bold ' : '') + '26px Arial'; c.fillText(p[0], 20 + i * 110, 60); ws.push({ text: p[0], bbox: { x0: 20 + i * 110, x1: 20 + i * 110 + c.measureText(p[0]).width, y0: 38, y1: 66 } }); });
      LabOcr.inkBold(ws, cv); return ws.map(w => !!w.bold); }""")
    check(ib == [True, False, False, False, False], 'a value printed heavier than the others on a picture page is seen as bold', str(ib))
    cl = pd.evaluate("(c) => { const a = LabParse.checkLine(c[0], { pictureText: true }), b = LabParse.checkLine(c[1], { pictureText: true }); return [a && [a.name, a.value, a.unit, a.ref].join('|'), b && [b.name, b.value].join('|')]; }", [[cc(10, 'CA5T5'), cc(150, 'ABSENT'), cc(280, 'ABSENT')], [cc(10, 'BACTERIA'), cc(150, 'ABASENT'), cc(280, 'ABSENT')]])
    check(cl == ['CASTS|ABSENT||ABSENT', 'BACTERIA|ABSENT'], 'a line you made into a row gets the same typo tidy as any other row', str(cl))
    pg8 = [{'page': 1, 'pictureText': True, 'rows': [rw([cc(10, 'Parameter'), cc(150, 'Results'), cc(220, 'Units'), cc(280, 'referral values')], 10), rw([cc(10, 'COLOUR Pale'), cc(150, 'Yellow'), cc(280, 'Pale Yellow')], 20), rw([cc(10, 'Epithelial cell'), cc(150, '3 - 4'), cc(220, '/HPF'), cc(280, '0-4')], 30), rw([cc(10, 'RBCs'), cc(150, 'NIL'), cc(220, '/HPF'), cc(280, 'NIL')], 40), rw([cc(10, 'ALANINE TRANSAMINASE (SGPT)'), cc(150, '25'), cc(220, 'U/L'), cc(280, 't7 - 63')], 50)]}]
    r8 = pd.evaluate("(P) => { const g = LabParse.guessCols(P, [1]); return LabParse.extract(P, null, [1], g && g.cols).tests.map(t => [t.name, t.value, t.ref, t.rwhy ? (t.ralts || [])[0] : ''].join('|')); }", pg8)
    check(r8[0] == 'COLOUR|Pale Yellow|Pale Yellow|' and r8[-1] == 'ALANINE TRANSAMINASE (SGPT)|25|t7 - 63|17 - 63', 'a result split across the name ("COLOUR Pale" + "Yellow") is put back, and a range with a letter for a digit is offered its likely reading', str(r8))
    sk_rows = [('Parameter', 'Results', 'Units', 'referral values', 'Method'), ('BLOOD', 'ABSENT', '', 'ABSENT', 'Strip'), ('URINE GLOBULIN', 'ABSENT', '', 'ABSENT', 'Strip'), ('PUS CELLS', '4 - 5', '/HPF', '0-4', 'Microscopy'), ('Epithelial cell', '3 - 4', '/HPF', '0-4', 'Microscopy'), ('RBCs', 'NIL', '/HPF', 'NIL', 'Microscopy'), ('CASTS', 'ABSENT', '', 'ABSENT', 'Microscopy'), ('HYALINE CAST', 'ABSENT', '', 'ABSENT', 'Microscopy')]
    sk_items = []
    for i_, r_ in enumerate(sk_rows):
        for x_, v_ in zip((30, 200, 270, 340, 450), r_):
            if v_: sk_items.append({'str': v_, 'transform': [1, 0, 0, 10, x_, 760 - i_ * 22 - 0.02 * x_ - (6 if x_ == 340 and i_ > 3 else 0)], 'width': len(v_) * 5, 'height': 10})
    sk = pd.evaluate("(it) => LabParse.rowsFromItems(it).map(r => r.cells.map(c => c.text).join('|'))", sk_items)
    check(len(sk) == len(sk_rows) and sk[4] == 'Epithelial cell|3 - 4|/HPF|0-4|Microscopy' and sk[-1].startswith('HYALINE CAST|ABSENT'), 'a tilted scan with the range printed a little lower is still read row by row', str(sk))
    pgs[0]['ocr'] = None
    res = pd.evaluate("(P) => LabParse.extract(P, null, [1], null).tests.map(t => !!t.doubt)", pgs)
    check(not any(res), 'a number read from real text is not held by that check', str(res))
    for txt, d in [('Exam Date: 14th March 2026', '2026-03-14'), ('Scan date : March 14, 2026', '2026-03-14'), ('Date of study 2026-03-14', '2026-03-14')]:
        got = pd.evaluate("(t) => LabParse.extract([{page:1,rows:[{y:10,h:8,cells:[{x:10,text:t}]}]}], null, [], null).meta.date", txt)
        check(got == d, 'date wording: ' + txt, str(got))
    print("Doctor's view: newest report first")
    pdv = newpage(b); pdv.goto(BASE + 'index.html')
    for fnm, dt in (('style_c_plain.pdf', None), ('style_b_flags.pdf', '2026-06-03'), ('style_b_flags.pdf', '2026-12-11')):
        load(pdv, fnm)
        if dt: pdv.fill('#lab-date', dt)
        pdv.click('#lab-save'); pdv.wait_for_timeout(700)
    pdv.click('.lw-deckcard .lab-deck-go'); pdv.wait_for_selector('#lab-deck')
    dts = pdv.evaluate("() => [...document.querySelectorAll('.lab-dk-c .lab-dk-d')].map(e => e.textContent)")
    check(dts[0] == '11 Dec 2026' and dts[-1] == '5 Mar 2026', 'All tests starts with the test from the newest report', str(dts[:2] + dts[-1:]))
    pdv.select_option('#lab-dk-jump', '4'); pdv.wait_for_timeout(400); pdv.click('[data-dk-set=hl]'); pdv.wait_for_timeout(500)
    hd = pdv.evaluate("() => [document.getElementById('lab-dk-pos').textContent, ...[...document.querySelectorAll('.lab-dk-rep')].map(e => e.textContent.slice(0, 22))]")
    check(hd[0].startswith('1 of 8') and hd[1].startswith('11 Dec 2026') and hd[-1].startswith('3 Jun 2026'), 'Highlighted always starts at the newest report with highlighted values, then moves back in time', str(hd))
    pdv.click('[data-dk=close]'); pdv.wait_for_timeout(300); open_tab(pdv, 'reports')
    check(pdv.locator('.lr-old').count() == 0, 'a report read by this version carries no older-version note')
    pdv.close()
    print('Review fixes: confusable digits, ANC, RDW-SD, notes, name repair on held rows, csv pins')
    cz = pd.evaluate("() => [LabOcr.confusable('10.2', '16.2'), LabOcr.confusable('6.4', '8.4'), LabOcr.confusable('3.4', '8.4'), LabOcr.confusable('1.4', '7.4'), LabOcr.confusable('1.4', '2.4')]")
    check(cz == [True, True, True, True, False], '0/6 and 6/8 are confusable digits again (a repeated key had hidden them)', str(cz))
    rv = pd.evaluate("""() => {
      const c = (x, t, o) => Object.assign({ x: x, x2: x + t.length * 5, text: t }, o || {}), r = (y, cells) => ({ y: y, h: 9, cells: cells });
      const hdr = r(10, [c(10, 'Test'), c(150, 'Result'), c(220, 'Unit'), c(280, 'Reference')]);
      const run = (rows, ocr) => LabParse.extract([{ page: 1, rows: rows, ocr: ocr || null }], null, [1], null).tests.map(t => [t.name, t.analyte, t.value, t.unit, t.aside ? 'ASIDE' : ''].join('|'));
      return {
        anc: run([hdr, r(20, [c(10, 'ANC'), c(150, '4.2'), c(220, '10^3/uL'), c(280, '2.0 - 7.0')])]),
        rdw: run([hdr, r(20, [c(10, 'RDW-CV'), c(150, '13.2'), c(220, '%'), c(280, '11.5 - 14.5')]), r(30, [c(10, 'RDW-SD'), c(150, '42.5'), c(220, 'fL'), c(280, '39 - 46')])]),
        notes: run([hdr, r(20, [c(10, 'Note: Fasting sample recommended.')]), r(40, [c(10, 'THYROID PROFILE')]), r(50, [c(10, 'Serum Foobar'), c(150, '12'), c(220, 'ng/mL')])]),
        held: run([hdr, r(20, [c(10, 'TYMPHOCYTES'), c(150, '41', { vf: { alt: '47', conf: 60, crop: '' } }), c(220, '%'), c(280, '20 - 40')])], { conf: 70, low: 1, words: 10 })
      }; }""")
    check(rv['anc'][0].startswith('ANC|neut_abs|'), 'ANC is the absolute neutrophil count, not neutrophils in per cent', str(rv['anc']))
    check(len(rv['rdw']) == 2 and rv['rdw'][1].split('|')[1] == 'rdw_sd' and rv['rdw'][0].split('|')[1] == 'rdw', 'RDW-CV and RDW-SD are two different tests', str(rv['rdw']))
    check(rv['notes'] and 'ASIDE' not in rv['notes'][0], 'a note does not hide the tests under the next panel heading', str(rv['notes']))
    check(rv['held'] and rv['held'][0].startswith('LYMPHOCYTES|'), 'a number held for a second look does not stop its test name being tidied', str(rv['held']))
    ml = pd.evaluate("() => { const t = LabParse.checkLine([{ x: 30, x2: 100, text: 'Custom Marker' }, { x: 130, x2: 150, text: '12.5' }, { x: 230, x2: 260, text: 'mg/dL' }, { x: 340, x2: 420, text: '5.0 - 15.0' }], {}); return t ? [t.name, t.value, t.unit, t.ref].join('|') : null; }")
    check(ml == 'Custom Marker|12.5|mg/dL|5.0 - 15.0', 'Make it a row reads a line by its own layout, not by made-up column positions', str(ml))
    cv = pd.evaluate("() => LabBinder.csv([{ id: 'r1', lab: 'X' }], [{ r: 'r1', d: '2026-01-01', p: '', k: '', n: 'Serum Folate Custom', v: '5', u: 'ng/mL', f: '', m: '', s: '' }], ['n:serum folate custom']).split('\\n')[1]")
    check(cv.endswith(',yes'), 'a pinned test that is not in the built-in list is exported as pinned', cv)

    b.close()


# ---- phone photo of a printed table (uneven light, table rules) ----
print('Phone photo')
with sync_playwright() as p3:
    b3 = p3.chromium.launch(); pp = newpage(b3)
    pp.set_input_files('#lab-file', os.path.join(FX, 'photo_valley.png'))
    pp.wait_for_selector('.lab-vt-row', timeout=240000); pp.wait_for_timeout(1500)
    nm = pp.evaluate("() => [...document.querySelectorAll('.lab-vt-row [data-f=name]')].map(i => i.value)")
    check(len(nm) >= 15 and any('Glucose' in x for x in nm) and any('Sodium' in x for x in nm), 'a phone photo of a ruled table is read after the light is levelled', str(len(nm)))
    check(pp.locator('.lab-doubtrow').count() >= 3, 'numbers the picture reading was unsure of are held for checking')
    check(pp.locator('.lab-rangerow').count() >= 2, 'ranges the picture reading was unsure of get their own check card')
    check(not pp.errs, 'no script errors on the photo', str(pp.errs[:2]))
    b3.close()

# ---- which numbers on a picture page are re-read as results ----
print('Result words next to dashes')
with sync_playwright() as p4:
    b4 = p4.chromium.launch(); pw4 = newpage(b4)
    got = pw4.evaluate("""() => {
      var W = function (t, x0, x1) { return { text: t, bbox: { x0: x0, x1: x1, y0: 100, y1: 120 }, confidence: 90 }; };
      var row = function (arr) { return LabOcr.resultWords(arr).map(function (w) { return w.text; }).join(' '); };
      return [
        row([W('118', 100, 130), W('-', 140, 150), W('mg/dL', 160, 200), W('70', 260, 280), W('-', 290, 300), W('100', 310, 340)]),
        row([W('5.2', 100, 130), W('0.45', 200, 240), W('-', 250, 260), W('4.50', 270, 310)]),
        row([W('13.1', 100, 135), W('13.5', 200, 235), W('-', 245, 255), W('17.5', 265, 300)])
      ]; }""")
    check(got == ['118', '5.2', '13.1'], 'a result beside a stray dash is still re-read; only the two ends of a printed range are left out', str(got))
    b4.close()

# ---- hostile .kylt ----
print('Hostile .kylt')
with sync_playwright() as p2:
    b2 = p2.chromium.launch(); ch = b2.new_context(viewport={'width': 1200, 'height': 900}); ph = ch.new_page(); errs = []
    ph.on('pageerror', lambda e: errs.append(str(e)))
    ph.goto(BASE + 'index.html'); ph.wait_for_selector('#lab-keep-file', state='attached')
    import zipfile, io
    junk = os.path.join('/tmp', 'junk.kylt'); open(junk, 'wb').write(b'PK\x03\x04not really a zip at all')
    bad = os.path.join('/tmp', 'bad.kylt'); z = zipfile.ZipFile(bad, 'w'); z.writestr('manifest.json', '{"type":"kyh-labs"}'); z.writestr('labs.json', '{"reports":"nope","results":5}'); z.close()
    for f in (junk, bad):
        try: ph.set_input_files('#lab-kylt-file', f)
        except Exception: ph.set_input_files('#lab-keep-file', f)
        ph.wait_for_timeout(1200)
    check(not errs, 'corrupt or hostile .kylt files do not raise script errors', str(errs[:2]))
    check(ph.locator('.lab-reports li:not(.lab-month)').count() == 0, 'a corrupt .kylt adds no reports')
    b2.close()

print('\n%d passed, %d failed' % (passed, failed)); sys.exit(1 if failed else 0)
