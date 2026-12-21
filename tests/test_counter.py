"""Browser test for the visit counter (js/counter.js). Serves the repo root on its own; GoatCounter is answered by the test, nothing leaves the machine.
Run: python3 tests/test_counter.py   (needs playwright and chromium)"""
import os, sys, json, tempfile, threading, http.server, functools, zipfile, urllib.parse
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); FX = os.path.join(HERE, 'fixtures')
passed = failed = 0
def check(ok, name, detail=''):
    global passed, failed
    if ok: passed += 1; print('  ok   ', name)
    else: failed += 1; print('  FAIL ', name, ('-> ' + detail) if detail else '')

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/' % srv.server_address[1]
ON = "window.KYLT_COUNTER_CODE = 'testsite'; window.KYLT_COUNTER_ANYHOST = true;"

def run(b, init, url, actions=None):
    ctx = b.new_context(viewport={'width': 1200, 'height': 900}, accept_downloads=True); hits = []
    def count(route):
        hits.append(route.request.url); route.fulfill(status=200, content_type='image/gif', body='GIF89a')
    ctx.route('**/*.goatcounter.com/**', count)
    if init: ctx.add_init_script(init)
    pg = ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('dialog', lambda d: d.accept())
    pg.goto(BASE + url); pg.wait_for_selector('#lab-file', state='attached'); pg.wait_for_timeout(500)
    if actions: actions(pg); pg.wait_for_timeout(400)
    ctx.close(); return hits
def dec(u): return urllib.parse.unquote(u)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    check(run(b, '', 'index.html') == [], 'sends nothing when not on the live site (local or preview copies)')

    h = run(b, ON, 'index.html?name=SECRETNAME#report=ABC123')
    check(len(h) == 1 and h[0].startswith('https://testsite.goatcounter.com/count') and 'p=%2Findex.html' in h[0] and 'SECRETNAME' not in h[0] and 'ABC123' not in h[0], 'one page view, the page name only (nothing after ? or #)', str(h))

    check(run(b, ON + "Object.defineProperty(navigator,'doNotTrack',{get:()=>'1'});", 'index.html') == [], 'silent when the browser says Do Not Track')
    check(run(b, ON + "Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});", 'index.html') == [], 'silent with Global Privacy Control')
    check(run(b, ON + "localStorage.setItem('kylt_nocount','1');", 'index.html') == [], 'silent after the person turns it off')

    st = {}
    def sw(pg):
        st['first'] = pg.inner_text('#count-toggle'); pg.click('#count-toggle')
        st['stored'] = pg.evaluate("() => localStorage.getItem('kylt_nocount')"); st['second'] = pg.inner_text('#count-toggle')
        pg.click('#count-toggle'); st['back'] = pg.evaluate("() => localStorage.getItem('kylt_nocount')")
    run(b, ON, 'index.html', sw)
    check('Do not count my visits' in st['first'] and st['stored'] == '1' and 'Turn it on' in st['second'] and st['back'] is None, 'the Your data switch turns counting off and back on', str(st))

    # open a bundle that holds a report with a distinctive lab name, then save, and make sure only the two taps are sent
    lp = os.path.join(tempfile.gettempdir(), '_counter.kylt')
    with zipfile.ZipFile(lp, 'w') as zz:
        zz.writestr('manifest.json', json.dumps({'type': 'kyh-labs', 'version': 1, 'files': {'old1': 'reports/old.pdf'}}))
        zz.writestr('labs.json', json.dumps({'reports': [{'id': 'old1', 'date': '2026-10-23', 'lab': 'SECRETLAB', 'n': 0, 't': '', 'pg': 2}], 'results': []}))
        zz.write(os.path.join(FX, 'style_l_stacked_date.pdf'), 'reports/old.pdf')
    def tap(pg):
        pg.set_input_files('#lab-kylt-file', lp); pg.wait_for_selector('.lab-reports li:not(.lab-month)'); pg.wait_for_timeout(400)
        with pg.expect_download() as d: pg.click('#lab-kylt-save')
    h = run(b, ON, 'index.html', tap)
    ev = [dec(x) for x in h if 'e=true' in x]
    check(any('p=event/file/open' in x for x in ev) and any('p=event/file/save' in x for x in ev), 'opening and saving a .kylt bundle are counted', str(ev))
    check(len(ev) == 2 and not any(('SECRETLAB' in dec(x)) or ('2026-10-23' in dec(x)) or ('old.pdf' in dec(x)) for x in h), 'only those two taps are sent, and no lab name, date or file name appears in anything sent', str(h))

    h = run(b, ON, 'index.html', lambda pg: pg.evaluate("() => KYLT_COUNT('Bad Name!! with 5,00,000 HbA1c')"))
    ev = [x for x in h if 'e=true' in x]
    check(len(ev) == 1 and 'p=event%2Fbadnamewith500000hba1c&' in ev[0], 'event names are cleaned to plain lowercase words', str(ev))

    idx = open(os.path.join(ROOT, 'index.html')).read()
    check('js/counter.js?v=' + open(os.path.join(ROOT, 'version.txt')).read().strip() in idx, 'the page loads the counter with the current version')
    b.close()
print('%d passed, %d failed' % (passed, failed)); sys.exit(1 if failed else 0)
