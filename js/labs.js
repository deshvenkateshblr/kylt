/* Lab binder: add a report, check the values it finds beside the page, keep them in one place.
   Stand-alone: needs only data.labs.js, pdf.js, fflate, labs-binder.js, labs-parse.js. The file is read in this browser and is never
   uploaded. The confirmed values and the original files are kept in this browser (IndexedDB) and travel in a .kylt bundle. */
(function () {
  var TOOL_VERSION = '0.22.47';
  var READER_REV = '0.22.18';   /* reports read by an older reader than this may be missing newer checks (for example bold highlights in pictures) */
  function verLt(a, b) { var x = String(a || '0').split('.').map(Number), y = String(b).split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; }
  var state = { labs: { reports: [], results: [] } };
  var main = document.getElementById('main-content');
  var sex = null; // never set: ranges come only from the report itself
  function rsex() { return (cur && cur.meta && cur.meta.sex) || null; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var STATUS = { normal: 'In range', borderline: 'Borderline', low: 'Low', high: 'High', abnormal: 'Highlighted', '': 'Not highlighted' };
  var MAX_RESULTS = 1400;
  var cur = null;   // report being reviewed: { rows, meta, pdf, page, scale, kind, imgUrl }

  function labs() { state.labs = state.labs || { reports: [], results: [] }; state.labs.reports = state.labs.reports || []; state.labs.results = state.labs.results || []; return state.labs; }
  /* a visible line under a row whose number may have lost its decimal point, with one click per possible reading */
  /* a number from a picture that the reader was unsure of, or read two ways, must be confirmed by looking at the page: it cannot be ticked until then */
  /* a row held only by reading confidence (no picture of the number to choose from) can be ticked: ticking says "I looked at the page and it is right" */
  function tickable(r) { return !(r.vf && !r.vok); }
  /* only a bold-print highlight on a number that sits inside the range printed beside it is put to the person: that is where bold is least likely to
     be the report's own highlight. Nothing is shown or stored about it, the card just asks what the page shows. */
  function boldAsk(r) {
    if (r.flag !== 'bold') return false;
    var v = parseFloat(String(r.value).replace(/,/g, '')), m = String(r.ref || '').replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(?:-|\u2013|\u2014|to)\s*(\d+(?:\.\d+)?)\s*$/);
    return !!m && isFinite(v) && v >= +m[1] && v <= +m[2];
  }
  function needsCheck(r) {
    if (!r.on) return false;
    if (r.vf && !r.vok) return true;
    if (r.rwhy && !r.rok) return true;
    if (boldAsk(r) && !r.bok) return true;
    return !!(r.doubt && String(r.value) === String(r.doubt) && !r.dok);
  }
  /* the range printed on the report looks misread: its own card, so fixing the number does not hide it */
  function rangeRow(r, i) {
    if (!r.on || !r.rwhy || r.rok) return '';
    var chips = (r.ralts || []).map(function (x) { return '<button type="button" class="lab-chip" data-rfix="' + i + '" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
    return '<tr class="lab-doubtrow lab-rangerow" data-rfor="' + i + '"><td colspan="8"><div class="lab-dr"><div class="lab-dr-h"><strong>Please double check the range on the report</strong><span>Reading confidence is low for it. Digits such as 1 and 7, 3 and 8, or 0 and 6 are easy to mix up in a picture.</span></div>' +
      '<div class="lab-dr-row"><span class="lab-dr-l">Look at the page. Which range does it show? Tap one.</span><span class="lab-dr-c"><button type="button" class="lab-chip" data-rok="' + i + '">' + esc(r.ref) + '</button>' + (chips ? '<span class="lab-dr-or">or</span>' + chips : '') + '</span></div>' +
      '<div class="lab-dr-note">Not one of these? Edit the row and type the range the page shows.</div></div></td></tr>';
  }
  /* "Highlighted" worked out from bold print is the reader's inference, not a mark the report printed: the person says what the page shows */
  function boldRow(r, i) {
    if (!r.on || !boldAsk(r) || r.bok) return '';
    return '<tr class="lab-doubtrow lab-boldrow" data-bfor="' + i + '"><td colspan="8"><div class="lab-dr"><div class="lab-dr-h"><strong>Please check this against the report</strong><span>This value is printed in bold, while most values on the page are not. That can mean the report is highlighting it, but it can also be a printing choice.</span>' + (r.bw ? '<span class="lab-dk-src">Read from: ' + esc(r.bw) + '</span>' : '') + '</div>' +
      '<div class="lab-dr-row"><span class="lab-dr-l">Look at the page. Is this value highlighted? Tap one.</span><span class="lab-dr-c"><button type="button" class="lab-chip" data-bok="' + i + '" data-bv="1">Highlighted</button><button type="button" class="lab-chip" data-bok="' + i + '" data-bv="0">Not highlighted</button></span></div></div></td></tr>';
  }
  function vfRow(r, i) {
    if (!r.on || !r.vf || r.vok) return '';
    var v = String(r.value).replace(/\s*[#*]+\s*$/, ''), a = r.vf.alt;
    return '<tr class="lab-doubtrow lab-vfrow" data-vfor="' + i + '"><td colspan="8"><strong>Check this number against the page.</strong> ' +
      (a ? 'It was read as “' + esc(v) + '” the first time and “' + esc(a) + '” the second time.' : 'The reader was not sure of it (' + r.vf.conf + '% sure).') +
      ' Digits such as 1 and 7, 3 and 8, or 0 and 6 are easy to mix up. This is how it looks on the page: <img class="lab-crop" src="' + r.vf.crop + '" alt="the number as printed"> ' +
      '<button type="button" class="btn secondary lab-fixbtn" data-vok="' + i + '" data-v="' + esc(v) + '">It says ' + esc(v) + '</button>' +
      (a ? ' <button type="button" class="btn secondary lab-fixbtn" data-vok="' + i + '" data-v="' + esc(a) + '">It says ' + esc(a) + '</button>' : '') +
      ' or type it in the Result box.</td></tr>';
  }
  /* other readings of the same digits, offered as buttons (nothing is applied until the person taps one) */
  function altsHtml(r, i) {
    var a = r.alts; if (!a) return { r: '', v: '' };
    function chips(l, att) { return l.map(function (x) { return '<button type="button" class="lab-chip" ' + att + '="' + i + '" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join(''); }
    return {
      r: a.r && a.r.length ? '<div class="lab-dr-row"><span class="lab-dr-l">Other readings of the range</span><span class="lab-dr-c">' + chips(a.r, 'data-rfix') + '</span></div>' : '',
      v: a.v && a.v.length ? '<span class="lab-dr-or">or</span>' + chips(a.v, 'data-fix') : ''
    };
  }
  function doubtRow(r, i) {
    if (!r.on || !r.doubt || r.dok || String(r.value) !== String(r.doubt)) return '';
    var v = String(r.doubt).replace(/\s*[#*]+\s*$/, ''), b = '';
    if (r.dwhy) { var al = altsHtml(r, i); return '<tr class="lab-doubtrow" data-dfor="' + i + '"><td colspan="8"><div class="lab-dr"><div class="lab-dr-h"><strong>Please double check this number</strong><span>Reading confidence is low. Digits such as 1 and 7, 3 and 8, or 0 and 6 are easy to mix up in a picture.</span></div>' + al.r + '<div class="lab-dr-row"><span class="lab-dr-l">Look at the page. Which number does it show? Tap one.</span><span class="lab-dr-c"><button type="button" class="lab-chip" data-dok="' + i + '">' + esc(v) + '</button>' + al.v + '</span></div><div class="lab-dr-note">Not one of these? Edit the row and type what the page says.</div></div></td></tr>'; }
    b += ' <button type="button" class="btn secondary lab-fixbtn" data-dok="' + i + '">It says ' + esc(v) + '</button>';
    for (var k = 1; k < v.length; k++) { var c = v.slice(0, k) + '.' + v.slice(k); b += ' <button type="button" class="btn secondary lab-fixbtn" data-fix="' + i + '" data-v="' + esc(c) + '">' + esc(c) + '</button>'; }
    return '<tr class="lab-doubtrow" data-dfor="' + i + '"><td colspan="8"><strong>Reading confidence is low.</strong> The picture was read as “' + esc(v) + '” and a decimal point may have been lost. Please double check it against the page, then pick what it says or type it in the Result box:' + b + '</td></tr>';
  }
  function stat(r) { return LabParse.statusFor(r.value, r.ref, rsex(), r.flag); }
  /* what the person has saved to a .kylt file during this visit: used to warn before Reset data */
  /* a short fingerprint of text, so that edits to values, units and ranges change the "saved" state without keeping a long string */
  function hash(t) { var h = 5381, i; for (i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function sigAll() { var L = labs(); return L.reports.map(function (r) { return r.id + ':' + (r.date || '') + ':' + (r.n || 0) + ':' + hash((r.lab || '') + '|' + (r.t || '')); }).sort().join(',') + '#' + L.results.length + ':' + hash(L.results.map(function (x) { return [x.r, x.k, x.n, x.v, x.u, x.f, x.s, x.p].join('~'); }).sort().join('\n')) + '#' + (L.pins || []).slice().sort().join('|') + '#' + (L.learn || []).length + ':' + hash((L.learn || []).map(function (q) { return [q.l, q.n, q.sh].join('~'); }).sort().join('\n')); }
  /* the .kylt file this browser is working with: when it was opened, when it was last saved, and what it held at that moment */
  /* "the same report": same date and the same values (test, number, unit). Names are matched by the analyte key when there is one. */
  function valSig(rows) {
    return rows.map(function (x) {
      var k = String(x.k || x.analyte || x.n || x.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), v = String(x.v != null ? x.v : x.value != null ? x.value : '').trim().replace(/,/g, ''), u = String(x.u != null ? x.u : x.unit || '').toLowerCase().replace(/\s+/g, '');
      return k && v ? k + '=' + (/^-?\d+(\.\d+)?$/.test(v) ? String(parseFloat(v)) : v.toLowerCase()) + u : '';
    }).filter(Boolean).sort().join('|');
  }
  function dupOf(date, sig, exceptId, resultsList) {
    if (!sig) return null; var L = labs(), list = resultsList || L.results;
    return L.reports.filter(function (r) { return r.id !== exceptId && r.date === date && r.n > 0 && valSig(list.filter(function (x) { return x.r === r.id; })) === sig; })[0] || null;
  }
  /* keep Tab inside an open dialog */
  function trapTab(e, box) {
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) { e.preventDefault(); return; }
    var a = document.activeElement, i = f.indexOf(a);
    if (i < 0 || (!e.shiftKey && i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    else if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
  }
  function askOptions(title, body, options) {
    return new Promise(function (res) {
      var prev = document.activeElement, ov = document.createElement('div');
      ov.className = 'lw-viewer lw-dlg-wrap'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
      ov.innerHTML = '<div class="lw-dlg lw-dlg-wide"><h2>' + esc(title) + '</h2><p>' + body + '</p><div class="lw-opts">' + options.map(function (o, i) { return '<button type="button" class="lw-opt' + (o.primary ? ' lw-opt-1' : '') + '" data-i="' + i + '"><b>' + esc(o.label) + '</b><span>' + esc(o.text) + '</span></button>'; }).join('') + '</div><div class="lw-dlg-act"><button type="button" class="lw-link" data-i="-1">Cancel</button></div></div>';
      document.body.appendChild(ov);
      function done(v) { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus) prev.focus(); res(v); }
      function key(e) { if (e.key === 'Escape') { e.preventDefault(); done(-1); } trapTab(e, ov); }
      document.addEventListener('keydown', key, true);
      Array.prototype.forEach.call(ov.querySelectorAll('[data-i]'), function (b) { b.addEventListener('click', function () { done(+b.getAttribute('data-i')); }); });
      ov.querySelector('.lw-opt').focus();
    });
  }
  function askChoice(title, body, yes, no) {
    return new Promise(function (res) {
      var prev = document.activeElement, ov = document.createElement('div');
      ov.className = 'lw-viewer lw-dlg-wrap'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
      ov.innerHTML = '<div class="lw-dlg"><h2>' + esc(title) + '</h2><p>' + body + '</p><div class="lw-dlg-act"><button type="button" class="lp-btn lp-btn-sm" id="lw-d-no">' + esc(no) + '</button><button type="button" class="lp-btn lp-btn-2 lp-btn-sm" id="lw-d-yes">' + esc(yes) + '</button></div></div>';
      document.body.appendChild(ov);
      function done(v) { document.removeEventListener('keydown', key, true); ov.remove(); if (prev && prev.focus) prev.focus(); res(v); }
      function key(e) { if (e.key === 'Escape') { e.preventDefault(); done(false); } if (e.key === 'Tab') { e.preventDefault(); var a = document.activeElement; (a && a.id === 'lw-d-no' ? ov.querySelector('#lw-d-yes') : ov.querySelector('#lw-d-no')).focus(); } }
      document.addEventListener('keydown', key, true);
      ov.querySelector('#lw-d-no').addEventListener('click', function () { done(false); }); ov.querySelector('#lw-d-yes').addEventListener('click', function () { done(true); });
      ov.querySelector('#lw-d-no').focus();
    });
  }
  /* values read before this was fixed may carry a heading from another test; list them under their own test */
  function cleanFd(a) { if (!Array.isArray(a) || !a.length) return undefined; return a.slice(0, 60).map(function (x) { var o = { h: String(x && x.h || '').slice(0, 60), t: String(x && x.t || '').slice(0, 1500) }; if (x && x.ti) o.ti = 1; return o; }).filter(function (x) { return x.t; }); }
  function tidyPanels() { if (!window.LabParse || !LabParse.panelFor) return; labs().results.forEach(function (x) { if (x.k) x.p = LabParse.panelFor(x.p, x.k); }); }
  function fileInfo() { var L = labs(); if (!L.file || typeof L.file !== 'object') L.file = {}; return L.file; }
  function fmtStamp(ms) {
    if (!ms) return ''; var d = new Date(ms), now = new Date(), same = d.toDateString() === now.toDateString();
    var t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return (same ? 'today' : fmtDate(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2))) + ' at ' + t;
  }
  var saveWarned = false;
  function persist() {
    LabBinder.saveMeta({ labs: state.labs }).then(function (ok) {
      if (ok === false && !saveWarned) { saveWarned = true; try { toast('This browser could not keep your reports (a private window, or storage is full). Save a .kylt file so nothing is lost.', true); } catch (e) { /* the page still works */ } }
      if (ok === true) saveWarned = false;
    });
  }
  /* whatever was stored, the page starts: odd entries are dropped, never trusted */
  function cleanState() {
    var L = labs(); if (!state.labs || typeof state.labs !== 'object') state.labs = { reports: [], results: [] }; L = labs();
    L.reports = (Array.isArray(L.reports) ? L.reports : []).filter(function (r) { return r && typeof r === 'object' && r.id; });
    L.results = (Array.isArray(L.results) ? L.results : []).filter(function (x) { return x && typeof x === 'object' && x.r; });
    L.learn = (Array.isArray(L.learn) ? L.learn : []).filter(function (q) { return q && typeof q.n === 'string' && typeof q.sh === 'string' && typeof q.l === 'string'; }).slice(-150);
    L.pins = Array.isArray(L.pins) ? L.pins.filter(function (q) { return typeof q === 'string'; }) : [];
  }
  function analyteByKey(k) { return (window.LAB_ANALYTES || []).filter(function (a) { return a.key === k; })[0] || null; }
  function fmtDate(iso) { if (!iso) return 'undated'; var p = iso.split('-'); var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][(+p[1] || 1) - 1]; return (+p[2]) + ' ' + m + ' ' + p[0]; }
  function badge(s) { return '<span class="lab-badge lab-' + (s || 'none') + '">' + STATUS[s || ''] + '</span>'; }
  var SHORT = { normal: 'OK', borderline: 'Border', low: 'Low', high: 'High', abnormal: 'Flag', '': '\u2014' };
  function sexDep() { return false; } /* statuses now come only from the report's own marks, so a sex-dependent range no longer matters here */
  function rbadge(r) { return sexDep(r) ? '<span class="lab-badge lab-none" title="This range depends on sex and the report does not say which applies, so no status is given.">See report</span>' : badge(r.status); }
  function tbadge(r) { return sexDep(r) ? '<span class="lab-badge lab-none" title="This range depends on sex and the report does not say which applies, so no status is given.">See</span>' : '<span class="lab-badge lab-' + (r.status || 'none') + '" title="' + esc(STATUS[r.status || ''] || '') + '">' + SHORT[r.status || ''] + '</span>'; }
  function pinsOf() { var L = labs(); L.pins = Array.isArray(L.pins) ? L.pins : []; return L.pins; }
  function isPinned(k) { return pinsOf().indexOf(k) >= 0; }
  function pinBtn(k) { var on = isPinned(k); return '<button type="button" class="lab-pin' + (on ? ' on' : '') + '" data-pin="' + esc(k) + '" aria-pressed="' + on + '" title="' + (on ? 'Unpin this test' : 'Pin this test to the top of the summary') + '">' + (on ? '\u2605' : '\u2606') + '</button>'; }
  function numOf(v) { var m = /^[<>]?\s*(-?\d[\d,]*(?:\.\d+)?)\s*(?:[#*]|HH?|LL?|\u2191|\u2193)?$/.exec(String(v || '').trim()); return m ? parseFloat(m[1].replace(/,/g, '')) : null; }
  /* what the numbers did between the two latest dates: arithmetic only, no judgement */
  function change(list) {
    if (list.length < 2) return '';
    var a = numOf(list[0].v), b = numOf(list[1].v); if (a === null || b === null) return '';
    return a > b ? 'up from ' + esc(list[1].v) : a < b ? 'down from ' + esc(list[1].v) : 'same as ' + esc(list[1].v);
  }
  function hist(list) {
    if (list.length < 2) return '';
    return '<div class="lab-trend">' + list.slice(0, 8).map(function (e) { return esc(e.v) + ' <span class="lab-when">' + esc(fmtDate(e.d)) + '</span>' + (e.s && e.s !== 'normal' ? ' ' + badge(e.s) : ''); }).join(' &middot; ') + (list.length > 8 ? ' &middot; &hellip;' : '') + '</div>';
  }
  /* one readable table for the summary lists: test, latest, range on the report, change, earlier values */
  function sumTable(items) {
    var h = '<div class="lab-sum" role="table"><div class="lab-sum-h" role="row"><span>Test</span><span>Latest</span><span>Range on report</span><span>Change</span><span>Earlier</span></div>';
    items.forEach(function (f) {
      var r = f.r, earlier = f.list.slice(1, 6);
      h += '<div class="lab-sum-r" role="row">' +
        '<span class="lab-sum-n" role="cell">' + pinBtn(f.k) + '<span><button type="button" class="lab-sum-open" data-deck-k="' + esc(f.k) + '" title="Open in Doctor\'s view"><strong>' + esc(f.a ? f.a.name : r.n) + '</strong></button><small>' + esc(fmtDate(r.d)) + '</small></span></span>' +
        '<span class="lab-sum-v" role="cell" data-l="Latest"><b>' + esc(r.v) + '</b> <i>' + esc(r.u || '') + '</i> ' + (r.s ? badge(r.s) : '') + '</span>' +
        '<span class="lab-sum-f" role="cell" data-l="Range" title="' + esc(r.f || '') + '">' + (r.f ? esc(r.f) : '<em>none printed</em>') + '</span>' +
        '<span class="lab-sum-c" role="cell" data-l="Change">' + (change(f.list) || '<em>&mdash;</em>') + '</span>' +
        '<span class="lab-sum-e" role="cell" data-l="Earlier">' + (earlier.length ? earlier.map(function (e) { return '<span class="lab-eg"><b>' + esc(e.v) + '</b> ' + esc(fmtDate(e.d)) + (e.s && e.s !== 'normal' ? ' ' + badge(e.s) : '') + '</span>'; }).join('') : '<em>&mdash;</em>') + '</span></div>';
    });
    return h + '</div>';
  }
  /* filters on the values shown on the first page: dates and panel and name pick which rows count; the status picks which tests show, by their latest value */
  var tab = 'reports', view = 'reports';
  var vflt = { dates: [], status: '', panel: '', q: '', pin: false };
  function vfActive() { return !!(vflt.dates.length || vflt.status || vflt.panel || vflt.q || vflt.pin); }
  function keepRender() {
    var y = window.scrollY, was = ['lab-moved', 'lab-unmarked'].filter(function (id) { var d = document.getElementById(id); return d && d.open; });
    renderList();
    was.forEach(function (id) { var d = document.getElementById(id); if (d) d.open = true; });
    window.scrollTo(0, y);
  }
  /* the panel to filter by is the KYH test the value belongs to; values that match none are "Other" */
  function panelOf(r) { var a = analyteByKey(r.k); return (a && a.test) || 'Other'; }
  function rowKey(r) { return r.k || ('n:' + (r.n || '').toLowerCase()); }
  function rowOK(r) {
    if (vflt.dates.length && vflt.dates.indexOf(r.d || '') < 0) return false;
    if (vflt.panel && panelOf(r) !== vflt.panel) return false;
    if (vflt.q) { var a = analyteByKey(r.k), lb = (labs().reports.filter(function (q) { return q.id === r.r; })[0] || {}).lab || ''; if ((r.n + ' ' + (a ? a.name : '') + ' ' + lb).toLowerCase().indexOf(vflt.q.toLowerCase()) < 0) return false; }
    if (vflt.pin && !isPinned(rowKey(r))) return false;
    return true;
  }
  function statusOK(r) {
    var f = vflt.status; if (!f) return true;
    if (f === 'marked') return !!r.s && r.s !== 'normal';
    if (f === 'none') return !r.s;
    return r.s === f;
  }
  function filterBar(all, shownTests, totalTests) {
    var panels = {}; all.forEach(function (r) { panels[panelOf(r)] = 1; });
    var dseen = {}; labs().reports.forEach(function (r) { dseen[r.date || ''] = 1; }); var dates = Object.keys(dseen).sort().reverse();
    var opt = function (v, t) { return '<option value="' + v + '"' + (vflt.status === v ? ' selected' : '') + '>' + t + '</option>'; };
    return '<div class="note-block lab-vfilter" id="lab-vfilter"><span class="k">Show</span><div class="lab-vf-row">' +
      ((dates.length > 5 ? '<details class="lab-vf-dates lab-vf-many"' + (vflt.dates.length ? ' open' : '') + '><summary>Report date <b>' + (vflt.dates.length ? vflt.dates.length + ' chosen' : 'all ' + dates.length) + '</b></summary><div class="lab-vf-grid">' + dates.map(function (d) { return '<label class="lab-vf-d"><input type="checkbox" data-vd="' + esc(d) + '"' + (vflt.dates.indexOf(d) >= 0 ? ' checked' : '') + '> ' + esc(fmtDate(d)) + '</label>'; }).join('') + '</div></details>' : '<fieldset class="lab-vf-dates"><legend>Report date</legend>' + dates.map(function (d) { return '<label class="lab-vf-d"><input type="checkbox" data-vd="' + esc(d) + '"' + (vflt.dates.indexOf(d) >= 0 ? ' checked' : '') + '> ' + esc(fmtDate(d)) + '</label>'; }).join('') + '</fieldset>')) +
      '<label>On the report <select id="vf-status">' + opt('', 'Any') + opt('marked', 'Highlighted (High, Low or other)') + opt('high', 'High') + opt('low', 'Low') + opt('abnormal', 'Highlighted, no direction') + opt('normal', 'In range') + opt('none', 'Not highlighted') + '</select></label>' +
      '<label>Test <select id="vf-panel"><option value="">All tests</option>' + Object.keys(panels).sort().map(function (p) { return '<option' + (vflt.panel === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
      '<label>Test or lab <input type="search" id="vf-q" value="' + esc(vflt.q) + '" placeholder="e.g. CA-125, lipid" maxlength="40"></label>' +
      '<label class="lab-vf-chk"><input type="checkbox" id="vf-pin"' + (vflt.pin ? ' checked' : '') + '> Pinned only</label>' +
      '</div><p class="lab-fine" id="vf-count">' + (vfActive() ? 'Showing ' + shownTests + ' of ' + totalTests + ' tests. <a href="#" id="vf-clear">Clear filters</a>' : totalTests + ' tests. Filters use only what the report prints: its dates, its panels and the way it highlights values.') + '</p></div>';
  }
  var deckItemsN = 0;
  function deckCardHtml(n) {
    if (!n) return '';
    return '<section class="lw-deckcard" aria-label="Doctor\'s view"><div><h2>Doctor\'s view</h2><p>Your latest result for each test, one card at a time. Swipe left or right in the consulting room. Pinned tests come first.</p></div><button type="button" class="lp-btn lab-deck-go">Open Doctor\'s view</button></section>';
  }
  function landingHtml(have) {
    var t = document.getElementById('lab-landing'); if (!t) return '';
    var h = t.innerHTML;
    if (have) h = h.replace(/<div class="lp-cta">[\s\S]*?<\/div>/, '<div class="lp-cta"><button type="button" class="lp-btn" id="lp-reports">Open my reports (' + have + ') &rarr;</button><label class="lp-btn lp-btn-2" for="lab-file">Read a new report</label><a class="lp-btn lp-btn-3" href="#lp-data">How your data stays private</a></div>');
    return deckCardHtml(have ? deckItemsN : 0) + '<div class="lp">' + h + '</div>';
  }
  function actionsHtml(have, compact) {
    return '<section class="lw-actions' + (compact ? ' lw-compact' : '') + '" id="lab-keep" aria-label="Add a report">' +
      (compact ? '' : '<div class="lw-act-text"><h2>' + (have ? 'Add to your reports' : 'Start with a report') + '</h2><p>Choose one PDF, or several pictures of the same report (all its pages together). The values are read here, in your browser, and shown for you to check before anything is saved.</p></div>') +
      '<div class="lw-act-btns"><label class="lp-btn lp-btn-sm" for="lab-file" id="lab-file-btn">Read lab report or images</label>' +
      '<button type="button" class="lp-btn lp-btn-2 lp-btn-sm" id="lab-open-kylt">Open .kylt file</button></div>' +
      '<p class="lw-act-more"><button type="button" class="lw-link" id="lab-manual">Type values by hand instead</button><label for="lab-keep-file" id="lab-keep-btn" class="lw-link">Add several reports with dates</label></p>' +
      '<input type="file" id="lab-kylt-file" accept=".kylt" style="position:absolute;left:-9999px;" aria-label="Open a .kylt file">' +
      '<input type="file" id="lab-file" multiple accept="application/pdf,image/*" style="position:absolute;left:-9999px;" aria-label="Read a lab report: one PDF or several pictures">' +
      '<input type="file" id="lab-keep-file" multiple accept="application/pdf,image/*" style="position:absolute;left:-9999px;" aria-label="Add reports with dates">' +
      '<div id="lab-keep-list"></div><p id="lab-keep-msg" class="lab-msg" role="status"></p></section>';
  }
  function wsHead(L) {
    var d = ''; L.reports.forEach(function (r) { if (r.date && r.date > d) d = r.date; });
    return '<div class="lw-head"><p class="lp-eyebrow">My reports</p><h2 class="lw-h1">Your lab reports</h2>' + (d ? '<p class="lw-sub">Most recent report: ' + fmtDate(d) + '</p>' : '') + '</div>';
  }
  /* the header: Home, My reports, Privacy. One place decides which screen you are on. */
  function paintNav() {
    var have = labs().reports.length, onHome = !!main.querySelector('.lp'), nr = document.getElementById('nav-reports'), c = document.getElementById('nav-count');
    if (nr) nr.hidden = !have; if (c) c.textContent = '';
    Array.prototype.forEach.call(document.querySelectorAll('.lb-nl'), function (b) {
      var k = b.getAttribute('data-nav'), on = (k === 'home' && onHome) || (k === 'reports' && !onHome);
      if (k === 'privacy') on = false;
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function navTo(where) {
    if (cur && !document.getElementById('lab-keep') && !confirm('Leave without saving? What you have checked on this report has not been saved yet.')) return;
    view = where === 'reports' ? 'reports' : 'home'; renderList();
    if (where === 'privacy') { var d = document.getElementById('lp-data'); if (d) { d.scrollIntoView(); return; } }
    window.scrollTo(0, 0);
  }
  function tabBar() {
    var T = [['reports', 'Reports'], ['latest', 'Latest by test'], ['values', 'All values']];
    return '<div class="lab-tabs" role="tablist" aria-label="Your reports">' + T.map(function (t) { return '<button type="button" role="tab" class="lab-tab" id="tabbtn-' + t[0] + '" data-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '" aria-controls="tab-' + t[0] + '"' + (tab === t[0] ? '' : ' tabindex="-1"') + '>' + t[1] + '</button>'; }).join('') + '</div>';
  }
  /* a bar: the range the report printed, and where the value sits against it. Drawn, not judged. */
  function rangeBar(it) {
    var rg = LabBridge.parseRange(it.f), v = LabBridge.numOf(it.v); if (!rg || v === null) return '';
    var lo = rg.lo, hi = rg.hi, d0, d1, span;
    if (lo !== null && hi !== null) { span = hi - lo; d0 = Math.min(lo - span * 0.6, v - span * 0.1); d1 = Math.max(hi + span * 0.6, v + span * 0.1); if (lo >= 0 && v >= 0) d0 = Math.max(0, d0); }
    else if (hi !== null) { d0 = Math.min(0, v); d1 = Math.max(hi * 1.6, v + Math.abs(v) * 0.1, hi + 1); }
    else { d0 = Math.min(lo * 0.4, v * 0.9); d1 = Math.max(lo * 1.6, v * 1.1, lo + 1); if (lo >= 0 && v >= 0) d0 = Math.max(0, d0); }
    var W = 320, L = 8, R = W - 8, x = function (n) { return Math.max(L, Math.min(R, L + (n - d0) / (d1 - d0) * (R - L))); };
    var bx0 = lo === null ? L : x(lo), bx1 = hi === null ? R : x(hi), vx = x(v), tone = it.s === 'low' ? '#8a5a12' : it.s === 'normal' ? '#1b7164' : it.s === 'high' || it.s === 'abnormal' ? '#9a3a28' : '#4a5550';
    var fx = function (n) { return String(Math.round(n * 100) / 100); };
    var lbl = (lo === null ? 'below ' + fx(hi) : hi === null ? 'above ' + fx(lo) : fx(lo) + ' to ' + fx(hi));
    return '<svg class="lab-bar" viewBox="0 0 ' + W + ' 40" role="img" aria-label="' + esc(it.name + ': value ' + it.v + ', range printed on the report ' + lbl) + '">' +
      '<line x1="' + L + '" x2="' + R + '" y1="26" y2="26" stroke="#d7ddd2" stroke-width="2"/>' +
      '<rect x="' + bx0.toFixed(1) + '" y="20" width="' + Math.max(2, bx1 - bx0).toFixed(1) + '" height="12" fill="#e3f0ec" stroke="#1b7164" stroke-width="1"/>' +
      ((lo !== null && (hi === null || bx1 - bx0 > 24)) ? '<text x="' + bx0.toFixed(1) + '" y="39" font-size="9" text-anchor="middle" fill="#5a665e">' + fx(lo) + '</text>' : '') +
      (hi !== null ? '<text x="' + bx1.toFixed(1) + '" y="39" font-size="9" text-anchor="middle" fill="#5a665e">' + fx(hi) + '</text>' : '') +
      '<line x1="' + vx.toFixed(1) + '" x2="' + vx.toFixed(1) + '" y1="14" y2="32" stroke="' + tone + '" stroke-width="2"/>' +
      '<circle cx="' + vx.toFixed(1) + '" cy="26" r="4.5" fill="' + tone + '"/>' +
      '<text x="' + Math.max(14, Math.min(W - 14, vx)).toFixed(1) + '" y="10" font-size="10" font-weight="700" text-anchor="middle" fill="' + tone + '">' + esc(it.v) + '</text></svg>';
  }
  function markedItem(it) {
    return '<li class="lab-mk"><div class="lab-mk-t"><strong>' + esc(it.name) + '</strong> ' + badge(it.s) + '<div class="lab-mk-v"><b>' + esc(it.v) + '</b> <i>' + esc(it.u) + '</i></div></div>' +
      '<div class="lab-mk-r">' + (it.f ? 'The report&rsquo;s range: ' + esc(it.f) : 'No range printed') + '</div><div class="lab-mk-b">' + rangeBar(it) + '</div></li>';
  }
  /* the bridge to KYH: the latest report per KYH test, with when it was done and the report's own marks */
  function latestBlock(L, res) {
    if (!window.LabBridge || !window.DIAG) return '';
    var B = LabBridge.latest({ reports: L.reports.filter(matches), results: res }, { noReports: !!(vflt.panel || vflt.pin || vflt.status) }), out = '';
    if (!B.rows.length && !B.other.length) return '';
    out += '<p class="lab-fine lab-legend"><strong>High</strong> and <strong>Low</strong>: the report showed an H, an L or an arrow. <strong>Highlighted</strong>: the report put another symbol next to the value (such as #, * or &ldquo;Abnormal&rdquo;), or printed it in bold when the others are not, without saying which way. <strong>In range</strong>: the report said so itself. This page never decides what a result means; the bars only show where each value sits within the range printed on your report.</p><div class="lab-lcs">';
    B.rows.forEach(function (r) {
      out += '<article class="lab-lc" data-test="' + esc(r.test) + '"><header class="lab-lc-h"><h3>' + esc(r.test) + '</h3><div class="lab-lc-w"><b>' + esc(fmtDate(r.date)) + '</b><span>' + esc(r.age.label) + (r.age.ago ? ' &middot; ' + esc(r.age.ago) : '') + '</span></div></header>' +
        '<div class="lab-lc-sub">' + (r.panels.length ? 'On the report as: ' + esc(r.panels.join(', ')) + ' &middot; ' : '') + (r.kind === 'report' ? 'written report' : r.n + (r.n === 1 ? ' value' : ' values') + ' read' + (r.lab ? ' (' + esc(r.lab) + ')' : '') + (r.dups ? ' &middot; ' + r.dups + ' repeat' + (r.dups === 1 ? '' : 's') + ' of the same test on this date shown once' : '')) + '</div>';
      if (r.kind === 'report') out += '<p class="lab-lc-none">A written report is on file (' + esc(r.topics.join(', ')) + '). No values were read from it, so there is nothing highlighted to show.</p>';
      else {
        out += r.marked.length ? '<ul class="lab-mks">' + r.marked.map(markedItem).join('') + '</ul>' : '<p class="lab-lc-none">Nothing is highlighted on this report.</p>';
        if (r.rest.length) out += '<details class="lab-lc-rest"' + (r.rest.length <= 12 ? ' open' : '') + '><summary>Other results &middot; not highlighted on the report</summary><ul class="lab-rest">' +
          r.rest.map(function (it) { return '<li><span class="lab-rest-n">' + esc(it.name) + '</span> <b>' + esc(it.v) + '</b> <i>' + esc(it.u) + '</i><span class="lab-rest-f">' + (it.f ? 'the report&rsquo;s range ' + esc(it.f) : 'no range printed') + (it.s === 'normal' ? ' &middot; in range' : '') + '</span>' + rangeBar(it) + '</li>'; }).join('') + '</ul></details>';
      }
      out += '</article>';
    });
    out += '</div>';
    if (B.other.length) {
      out += '<details class="lab-lt-more" id="lab-latest-other"><summary>Other results with no matching KYH test</summary><ul class="lab-flag-list">' +
        B.other.map(function (o) { return '<li><strong>' + esc(o.name) + '</strong> ' + esc(o.v) + ' ' + esc(o.u || '') + (o.s ? ' ' + badge(o.s) : '') + ' <span class="lab-when">' + esc(fmtDate(o.date)) + ' &middot; ' + esc(o.age.label) + (o.f ? ' &middot; report range ' + esc(o.f) : '') + '</span></li>'; }).join('') + '</ul></details>';
    }
    if (B.missing.length) {
      out += '<details class="lab-lt-more" id="lab-latest-missing"><summary>' + B.missing.length + ' KYH tests with nothing on file' + (vfActive() ? ' in this view' : '') + '</summary><p class="lab-fine">' + B.missing.map(function (m) { return esc(m.test); }).join(' &middot; ') + '</p></details>';
    }
    out += '<p class="lab-fine"><button type="button" class="btn secondary" id="lab-share-kyh">Share with KYH (JSON)</button> A small file with one line per test: the date, the report\'s own marks and the names it marked. No report files, no lab name, no patient details. It covers all your reports, whatever the filters. Import it on the KYH Tests page.</p>';
    return out;
  }
  function uid() { return 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  /* ================= swipe view: the latest value of each test, one card at a time (for showing a doctor) ================= */
  function sparkSvg(list) {
    var pts = list.slice(0, 8).reverse().map(function (e) { return numOf(e.v); }).filter(function (v) { return v !== null; });
    if (pts.length < 2) return '';
    var mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), W = 220, H = 56, pad = 8, span = (mx - mn) || 1;
    var xy = pts.map(function (v, i) { return [pad + i * (W - 2 * pad) / (pts.length - 1), H - pad - (v - mn) * (H - 2 * pad) / span]; });
    return '<svg class="lab-dk-spark" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="The ' + pts.length + ' most recent values, oldest to newest"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' + xy.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>' +
      xy.map(function (q, i) { return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + (i === xy.length - 1 ? 4.5 : 3) + '" fill="currentColor"/>'; }).join('') + '</svg>';
  }
  function deckCard(it, i, n) {
    var r = it.list[0], nm = it.a ? it.a.name : r.n, earlier = it.list.slice(1, 6), ch = change(it.list);
    return '<section class="lab-dk-c" data-i="' + i + '" aria-roledescription="slide" aria-label="' + (i + 1) + ' of ' + n + ': ' + esc(nm) + '"><div class="lab-dk-in">' +
      (it.rep ? '<div class="lab-dk-rep">' + esc(fmtDate(it.rep.d)) + (it.rep.lab ? ' \u00b7 ' + esc(it.rep.lab) : '') + ' \u00b7 ' + it.rep.n + ' of ' + it.rep.of + '</div>' : '') +
      '<div class="lab-dk-g">' + esc(r.p || (it.a ? it.a.group : '') || '') + '</div><h2 class="lab-dk-n">' + esc(nm) + '</h2>' +
      '<div class="lab-dk-v' + (String(r.v).length > 12 ? ' lab-dk-vt' : '') + '"><b>' + esc(r.v) + '</b> <i>' + esc(r.u || '') + '</i></div>' + (r.s ? '<div class="lab-dk-b">' + badge(r.s) + (r.g ? ' <span class="lab-dk-src">because it is in bold print on the report. Check it against the report.</span>' : '') + '</div>' : '') +
      '<div class="lab-dk-d">' + esc(fmtDate(r.d)) + '</div>' +
      '<div class="lab-dk-f">' + (r.f ? 'Range on the report: <b>' + esc(r.f) + '</b>' : 'No range printed on the report') + '</div>' +
      (ch ? '<div class="lab-dk-c2">' + ch + '</div>' : '') + sparkSvg(it.list) +
      (earlier.length ? '<ul class="lab-dk-e">' + earlier.map(function (e) { return '<li><b>' + esc(e.v) + '</b> ' + esc(e.u || r.u || '') + '<span>' + esc(fmtDate(e.d)) + '</span>' + (e.s && e.s !== 'normal' ? badge(e.s) : '') + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="lab-dk-a"><button type="button" class="btn secondary" data-dk-src="' + esc(r.r || '') + '">Open this report</button></div></div></section>';
  }
  function openDeck(items, start, onlyHl) {
    if (!items.length) return;
    var old = document.getElementById('lab-deck'); if (old) old.remove();
    var all = items, shownItems = items, nHl = 0, only = !!onlyHl, ov = document.createElement('div'); ov.id = 'lab-deck'; ov.className = 'lab-dk'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Latest values, one test at a time');
    var prevFocus = document.activeElement;
        /* Highlighted: every value the report itself highlighted, report by report (newest report first), so a doctor can go through them in turn */
    function hlCards() {
      var cards = [], perRep = {}, order = 0;
      all.forEach(function (it) { it.list.forEach(function (r, i) { if (r.s && r.s !== 'normal') { cards.push({ a: it.a, k: it.k, r: r, list: it.list.slice(i), o: order++ }); perRep[r.r] = (perRep[r.r] || 0) + 1; } }); });
      cards.sort(function (x, y) { return (y.r.d || '').localeCompare(x.r.d || '') || String(x.r.r).localeCompare(String(y.r.r)) || x.o - y.o; });
      var seen = {}; cards.forEach(function (c) { seen[c.r.r] = (seen[c.r.r] || 0) + 1; c.rep = { n: seen[c.r.r], of: perRep[c.r.r], d: c.r.d, lab: (labs().reports.filter(function (q) { return q.id === c.r.r; })[0] || {}).lab || '' }; });
      return cards;
    }
    function hlSummary() {
      var reps = {}, nr = 0; shownItems.forEach(function (c) { if (!reps[c.r.r]) { reps[c.r.r] = 1; nr++; } });
      var tot = {}; labs().results.forEach(function (r) { tot[r.r] = 1; });
      return shownItems.length + ' highlighted \u00b7 ' + nr + ' of ' + Object.keys(tot).length + ' reports';
    }
    function build(keepKey) {
      shownItems = only ? hlCards() : all; nHl = shownItems.length;
      var n = shownItems.length;
      ov.innerHTML = '<div class="lab-dk-bar"><button type="button" class="btn secondary lab-dk-x" data-dk="close" aria-label="Close">\u2715 Close</button><span class="lab-dk-pos" id="lab-dk-pos" aria-live="polite"></span>' +
        '<button type="button" class="lab-pin" id="lab-dk-pin" aria-pressed="false" title="Pin this test">\u2606</button></div>' +
        '<div class="lab-dk-tools"><div class="lab-dk-seg" role="group" aria-label="Which tests"><button type="button" class="lab-dk-sg' + (only ? '' : ' on') + '" data-dk-set="all" aria-pressed="' + !only + '">All tests</button><button type="button" class="lab-dk-sg' + (only ? ' on' : '') + '" data-dk-set="hl" aria-pressed="' + only + '">Highlighted</button></div>' +
        '<select id="lab-dk-jump" aria-label="Jump to a test">' + shownItems.map(function (it, i) { return '<option value="' + i + '">' + esc(it.a ? it.a.name : it.list[0].n) + (it.rep ? ' \u00b7 ' + esc(fmtDate(it.rep.d)) : '') + '</option>'; }).join('') + '</select></div>' +
        (n ? '<div class="lab-dk-track" id="lab-dk-track" tabindex="0">' + shownItems.map(function (it, i) { return deckCard(it, i, n); }).join('') + '</div>' : '<p class="lab-dk-none">None of the values in this view is highlighted on its report. Tap All tests to see every test.</p>') +
        (only && n ? '<p class="lab-dk-one" title="KYLT ' + TOOL_VERSION + '">' + hlSummary() + '</p>' : '') + '<div class="lab-dk-nav"><button type="button" class="btn secondary" data-dk="prev" aria-label="Previous test"' + (shownItems.length < 2 ? ' disabled' : '') + '>\u2039 Previous</button><button type="button" class="btn secondary" data-dk="next" aria-label="Next test"' + (shownItems.length < 2 ? ' disabled' : '') + '>Next \u203a</button></div>';
      bind(); var k = keepKey ? shownItems.map(function (it) { return it.k; }).indexOf(keepKey) : -1; go(k >= 0 ? k : 0, true); if (window.requestAnimationFrame) requestAnimationFrame(function () { go(idx, true); });
    }
    var track, idx = 0;
    function cur0() { return shownItems[idx]; }
    function paintMeta() {
      var pos = document.getElementById('lab-dk-pos'), pin = document.getElementById('lab-dk-pin'), jump = document.getElementById('lab-dk-jump'), it = cur0();
      if (pos) pos.textContent = shownItems.length ? (idx + 1) + ' of ' + shownItems.length : '';
      if (jump && shownItems.length) jump.value = String(idx);
      if (pin && it) { var on = isPinned(it.k); pin.textContent = on ? '\u2605' : '\u2606'; pin.classList.toggle('on', on); pin.setAttribute('aria-pressed', on); pin.title = on ? 'Unpin this test' : 'Pin this test'; }
    }
    function go(i, instant) {
      if (!track || !shownItems.length) { paintMeta(); return; }
      idx = Math.max(0, Math.min(shownItems.length - 1, i));
      track.scrollTo({ left: idx * track.clientWidth, behavior: instant ? 'auto' : 'smooth' }); paintMeta();
    }
    function bind() {
      track = document.getElementById('lab-dk-track');
      var t = 0;
      if (track) track.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i !== idx && i >= 0 && i < shownItems.length) { idx = i; paintMeta(); } }, 60); });
      ov.querySelectorAll('[data-dk]').forEach(function (b) { b.addEventListener('click', function () { var a = b.getAttribute('data-dk'); if (a === 'close') close(); else if (a === 'prev') go(idx - 1); else if (a === 'next') go(idx + 1); }); });
      ov.querySelectorAll('[data-dk-src]').forEach(function (b) { b.addEventListener('click', function () { var id = b.getAttribute('data-dk-src'); close(); if (id && labs().reports.some(function (q) { return q.id === id; })) openReport(id); }); });
      var jump = document.getElementById('lab-dk-jump'); if (jump) jump.addEventListener('change', function () { go(+jump.value, true); });
      ov.querySelectorAll('[data-dk-set]').forEach(function (b) { b.addEventListener('click', function () { var k = cur0() && cur0().k; only = b.getAttribute('data-dk-set') === 'hl'; build(only ? null : k); }); });
      var pin = document.getElementById('lab-dk-pin'); if (pin) pin.addEventListener('click', function () { var it = cur0(); if (!it) return; var p = pinsOf(), i = p.indexOf(it.k); if (i >= 0) p.splice(i, 1); else p.push(it.k); persist(); paintMeta(); });
    }
    function key(e) { trapTab(e, ov); if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') { go(idx + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { go(idx - 1); e.preventDefault(); } }
    function close() { document.removeEventListener('keydown', key); window.removeEventListener('resize', onR); ov.remove(); document.documentElement.classList.remove('lab-dk-open'); try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) {} keepRender(); }
    function onR() { go(idx, true); }
    document.addEventListener('keydown', key); window.addEventListener('resize', onR);
    document.body.appendChild(ov); document.documentElement.classList.add('lab-dk-open');
    build(items[start || 0] && items[start || 0].k); if (track) track.focus({ preventScroll: true });
  }
  /* ================= list view ================= */
  function renderList() {
    cur = null;
    var L = labs(), all = L.results, res = all.filter(rowOK), shown = [], totalTests = {};
    all.forEach(function (r) { totalTests[rowKey(r)] = 1; }); totalTests = Object.keys(totalTests).length;
    var byKey = {};
    res.forEach(function (r) { var k = rowKey(r); (byKey[k] = byKey[k] || []).push(r); });
    var groups = {}, flagged = [], unmarked = [], pinned = [], moved = [], nShown = 0;
    Object.keys(byKey).forEach(function (k) {
      var list = byKey[k].slice().sort(function (a, b) { return (b.d || '').localeCompare(a.d || ''); });
      if (!statusOK(list[0])) return;
      nShown++; list.forEach(function (x) { shown.push(x); });
      var a = analyteByKey(list[0].k), g = list[0].p || (a ? a.group : 'Other');
      (groups[g] = groups[g] || []).push({ a: a, list: list, k: k });
      if (list[0].s && list[0].s !== 'normal') flagged.push({ a: a, r: list[0], list: list, k: k });
      else if (!list[0].s) unmarked.push({ a: a, r: list[0], list: list, k: k });
      if (isPinned(k)) pinned.push({ a: a, r: list[0], list: list, k: k });
      if (list.length > 1 && change(list) && !/^same/.test(change(list))) moved.push({ a: a, r: list[0], list: list, k: k });
    });
    [flagged, pinned, unmarked].forEach(function (arr) { arr.sort(function (x, y) { var dx = ((x.list && x.list[0]) || x.r || {}).d || '', dy = ((y.list && y.list[0]) || y.r || {}).d || ''; return dy.localeCompare(dx); }); });
    var deckItems = [], seenK = {};
    function addDeck(it) { if (!seenK[it.k]) { seenK[it.k] = 1; deckItems.push(it); } }
    pinned.forEach(addDeck);
    /* newest report first: a test whose latest value is from this week comes before one from last month */
    var restItems = []; Object.keys(groups).forEach(function (g) { groups[g].forEach(function (it) { restItems.push(it); }); });
    restItems.sort(function (x, y) { return (y.list[0].d || '').localeCompare(x.list[0].d || '') || (x.a ? x.a.name : x.list[0].n).localeCompare(y.a ? y.a.name : y.list[0].n); });
    restItems.forEach(function (it) { addDeck({ a: it.a, list: it.list, k: it.k, r: it.list[0] }); });
    var have = labs().reports.length;
    var welcome = !have || view === 'home';
    deckItemsN = deckItems.length;
    var html = (welcome ? landingHtml(have) : wsHead(L) + deckCardHtml(deckItems.length)) + actionsHtml(have, !welcome) + (!welcome ? '<section class="lw-file" id="lab-filebar" aria-label="Your .kylt file"></section>' : '') +
      '<p id="lab-msg" class="lab-msg" role="status"></p>' +
      (!welcome ? filterBar(all, nShown, totalTests) + tabBar() : '');
    if (welcome) {
    } else if (!all.length && !labs().reports.length) {
      if (have) html += '<p class="lede" style="color:var(--muted);">No lab results saved yet.</p>';
    } else {
      var latestHtml = latestBlock(L, shown), vhtml = '';
      html += '<section id="tab-reports" role="tabpanel" aria-labelledby="tabbtn-reports"' + (tab === 'reports' ? '' : ' hidden') + '><div id="lab-binder"></div></section>' +
        '<section id="tab-latest" role="tabpanel" aria-labelledby="tabbtn-latest"' + (tab === 'latest' ? '' : ' hidden') + '>' + (latestHtml || '<p class="lede" style="color:var(--muted);">No values on file to match against the KYH tests yet.</p>') + '</section>';
      html += '<section id="tab-values" role="tabpanel" aria-labelledby="tabbtn-values"' + (tab === 'values' ? '' : ' hidden') + '>' +
        (deckItems.length ? '<p class="lab-fine" style="margin:0 0 10px"><button type="button" class="btn" id="lab-deck-open">Open Doctor\'s view</button> Swipe through your latest values, one test at a time. Pinned tests come first.</p>' : '') +
        '<p class="lab-fine" style="margin:0 0 10px"><button type="button" class="btn" id="lab-csv">' + (vfActive() ? 'Export the ' + shown.length + ' values shown (CSV)' : 'Export all values (CSV)') + '</button> One row per value, as printed, with the report\'s own mark. Opens in Excel or Sheets.</p>';
      if (!nShown && all.length) html += '<p class="lede" style="color:var(--muted);">No test matches these filters.</p>';
      if (pinned.length) {
        html += '<div class="note-block lab-pinned" id="lab-pinned"><span class="k">Pinned by you</span>' + sumTable(pinned) +
          '<p class="lab-fine">Tests you chose to keep here. Pin or unpin with the star. Your choice, nothing the report says.</p></div>';
      }
      if (flagged.length) {
        html += '<div class="note-block lab-flagged" id="lab-flagged"><span class="k">Marked on the report</span>' + sumTable(flagged) +
          '<p class="lab-fine"><button type="button" class="btn secondary lab-deck-hl">Swipe through these</button> Tap a test name to open it in Doctor\'s view. These are the latest results the report itself highlights. They are not a diagnosis.</p></div>';
      }
      if (moved.length) {
        html += '<details class="note-block lab-unmarked" id="lab-moved"><summary>' + moved.length + ' test' + (moved.length === 1 ? ' has' : 's have') + ' a different number from the earlier date</summary>' +
          '<p class="lab-fine">Only the two newest numbers are compared, as plain arithmetic. It says nothing about whether the change matters.</p>' + sumTable(moved) + '</details>';
      }
      if (unmarked.length) {
        html += '<details class="note-block lab-unmarked" id="lab-unmarked"><summary>' + unmarked.length + ' latest value' + (unmarked.length === 1 ? ' has' : 's have') + ' no mark on the report, so ' + (unmarked.length === 1 ? 'it is' : 'they are') + ' not listed above</summary>' +
          '<p class="lab-fine">The list above shows only the results the report highlighted (High, Low or another symbol). These were not highlighted. They are shown as printed, with the range from your report, so you can look at them yourself.</p>' + sumTable(unmarked) + '</details>';
      }
      Object.keys(groups).sort().forEach(function (g) {
        html += '<h2 class="lab-group">' + esc(g) + '</h2><div class="lab-cards">';
        groups[g].sort(function (x, y) { return (x.a ? x.a.name : x.list[0].n).localeCompare(y.a ? y.a.name : y.list[0].n); }).forEach(function (it) {
          var r = it.list[0], a = it.a, note = '';
          if (a) note = (r.s === 'low' ? a.low : r.s === 'high' || r.s === 'borderline' ? a.high : '');
          html += '<article class="lab-card"><div class="lab-card-top">' + pinBtn(r.k || ('n:' + (r.n || '').toLowerCase())) + '<strong>' + esc(a ? a.name : r.n) + '</strong>' + badge(r.s) + '</div>' +
            '<div class="lab-val">' + esc(r.v) + ' <span class="lab-unit">' + esc(r.u || '') + '</span></div>' +
            '<div class="lab-ref">' + (r.f ? 'Range on report: ' + esc(r.f) + (r.b ? ' (' + esc(r.b) + ')' : '') : 'No range on report') + (r.m ? ' &middot; ' + esc(r.m) : '') + ' &middot; ' + esc(fmtDate(r.d)) + '</div>' +
            hist(it.list) +
            (a ? '<details class="lab-more"><summary>What this is</summary><p>' + esc(a.what) + '</p>' + (note ? '<p>' + esc(note) + '</p>' : '') + '</details>' : '') + '</article>';
        });
        html += '</div>';
      });
      html += '<p class="lab-fine">General information, not medical advice. Ranges are the ones printed on your own report. A doctor reads results with your history.</p></section>';
    }
    main.innerHTML = html;
    var bind = function (id, ev, fn) { var e = document.getElementById(id); if (e) e.addEventListener(ev, fn); };
    Array.prototype.forEach.call(main.querySelectorAll('[data-vd]'), function (c) { c.addEventListener('change', function () { var d = c.getAttribute('data-vd'), i = vflt.dates.indexOf(d); if (c.checked && i < 0) vflt.dates.push(d); if (!c.checked && i >= 0) vflt.dates.splice(i, 1); keepRender(); }); });
    bind('vf-status', 'change', function (e) { vflt.status = e.target.value; keepRender(); });
    bind('vf-panel', 'change', function (e) { vflt.panel = e.target.value; keepRender(); });
    bind('vf-q', 'change', function (e) { vflt.q = e.target.value.trim(); keepRender(); });
    bind('vf-pin', 'change', function (e) { vflt.pin = e.target.checked; keepRender(); });
    bind('vf-clear', 'click', function (e) { e.preventDefault(); vflt = { dates: [], status: '', panel: '', q: '', pin: false }; keepRender(); });
    Array.prototype.forEach.call(main.querySelectorAll('[data-tab]'), function (t) {
      t.addEventListener('click', function () { tab = t.getAttribute('data-tab'); keepRender(); var n = document.getElementById('tabbtn-' + tab); if (n) n.focus(); });
      t.addEventListener('keydown', function (e) { var ids = ['reports', 'latest', 'values'], i = ids.indexOf(tab); if (e.key === 'ArrowRight') i = (i + 1) % 3; else if (e.key === 'ArrowLeft') i = (i + 2) % 3; else return; e.preventDefault(); tab = ids[i]; keepRender(); document.getElementById('tabbtn-' + tab).focus(); });
    });
    bind('lab-share-kyh', 'click', function () {
      var j = LabBridge.toJson({ reports: labs().reports, results: labs().results }, { version: TOOL_VERSION });
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 1)], { type: 'application/json' }));
      a.href = u; a.download = 'kylt-for-kyh-' + j.made + '.json'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); msg('Saved ' + a.download + ' with ' + j.tests.length + ' tests. Import it on the KYH Tests page.');
    });
    Array.prototype.forEach.call(main.querySelectorAll('.lab-deck-hl'), function (b) { b.addEventListener('click', function () { var fi = deckItems.filter(function (x) { var q = x.list[0].s; return q && q !== 'normal'; })[0]; openDeck(deckItems, Math.max(0, deckItems.indexOf(fi)), true); }); });
    Array.prototype.forEach.call(main.querySelectorAll('[data-deck-k]'), function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-deck-k'), i = 0; deckItems.forEach(function (x, j) { if (x.k === k) i = j; }); openDeck(deckItems, i, !!b.closest('#lab-flagged')); }); });
    Array.prototype.forEach.call(main.querySelectorAll('#lab-deck-open, .lab-deck-go'), function (dko) { dko.addEventListener('click', function () { openDeck(deckItems, 0); }); });
    var shownSet = shown, cb = document.getElementById('lab-csv');
    if (cb) cb.addEventListener('click', function () {
      var L = labs(), rows = L.results.filter(function (x) { return !vfActive() || shownSet.indexOf(x) >= 0; }), text = LabBinder.csv(L.reports, rows, pinsOf()), ds = rows.map(function (x) { return x.d; }).filter(Boolean).sort();
      var a = document.createElement('a'), u = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
      a.href = u; a.download = 'lab-values-' + (ds.length ? ds[ds.length - 1] : 'undated') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); msg('Exported ' + rows.length + ' values to ' + a.download + '.');
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-pin]'), function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-pin'), p = pinsOf(), i = p.indexOf(k); if (i >= 0) p.splice(i, 1); else p.push(k); persist();
      keepRender(); }); });
    document.getElementById('lab-file').addEventListener('change', onFile);
    document.getElementById('lab-keep-file').addEventListener('change', onKeepFiles); paintKeep();
    document.getElementById('lab-open-kylt').addEventListener('click', function () { document.getElementById('lab-kylt-file').click(); });
    bind('lp-reports', 'click', function () { navTo('reports'); });
    ['lab-kylt-file', 'lab-file', 'lab-keep-file'].forEach(function (id) { bind(id, 'change', function () { view = 'reports'; }); });
    bind('lab-manual', 'click', function () { view = 'reports'; });
    Array.prototype.forEach.call(document.querySelectorAll('.lp-openk'), function (lpo) { lpo.addEventListener('click', function () { document.getElementById('lab-kylt-file').click(); }); });
    document.getElementById('lab-kylt-file').addEventListener('change', onKylt);
    if (document.getElementById('lab-binder')) paintBinder();
    paintFileBar();
    try { if (window.KYLT_COUNT_MOUNT) KYLT_COUNT_MOUNT(document.getElementById('count-opt')); } catch (e) { /* the switch is optional */ }
    document.getElementById('lab-manual').addEventListener('click', function () { openReview({ rows: [], meta: { date: '', lab: '' }, kind: 'none' }); });
  }

  /* ================= binder: filter by date and test, save a .kylt, files only ================= */
  var picked = {}, haveFile = {}, selMode = false;
  function testNames(id) { var seen = {}, out = []; labs().results.forEach(function (x) { if (x.r === id && !seen[x.n]) { seen[x.n] = 1; out.push(x.n); } }); return out; }
  function matches(r) {
    if (vflt.dates.length && vflt.dates.indexOf(r.date || '') < 0) return false;
    if (vflt.q) {
      var t = vflt.q.toLowerCase();
      var hay = (r.lab || '') + ' ' + (r.t || '') + ' ' + (r.h || '') + ' ' + labs().results.filter(function (x) { return x.r === r.id; }).map(function (x) { var a = analyteByKey(x.k); return x.n + ' ' + (a ? a.name : ''); }).join(' ');
      if (hay.toLowerCase().indexOf(t) < 0) return false;
    }
    if (vflt.panel || vflt.pin || vflt.status) return labs().results.some(function (x) { return x.r === r.id && rowOK(x) && statusOK(x); });
    return true;
  }
  function monthLabel(k) { if (!k) return 'Undated'; var p = k.split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][(+p[1] || 1) - 1] + ' ' + p[0]; }
  /* the .kylt status bar: what file this is, when it was opened, when it was saved, and whether anything changed since */
  function fileBarHtml() {
    var L = labs(), fi = fileInfo(), n = L.reports.length, clean = !!fi.sig && fi.sig === sigAll(), never = !fi.savedAt && !fi.name;
    var pill = clean ? '<span class="lw-pill lw-ok">All saved</span>' : '<span class="lw-pill lw-warn">' + (never ? 'Not saved to a file yet' : 'Changes not saved') + '</span>';
    var lines = [];
    if (fi.name) lines.push('Opened <b>' + esc(fi.name) + '</b> ' + esc(fmtStamp(fi.openedAt)));
    if (fi.savedAt) lines.push('Last saved ' + esc(fmtStamp(fi.savedAt)) + (fi.savedAs ? ' as <b>' + esc(fi.savedAs) + '</b>' : ''));
    if (never) lines.push('Your reports are kept in this browser only. Save a .kylt file to keep a copy you can open anywhere. If they came from a .kylt file, open it again to link it here.');
    var nSel = selMode ? L.reports.filter(function (r) { return picked[r.id] !== false; }).length : n;
    return '<div class="lw-file-main">' + pill + '<p class="lw-file-lines">' + lines.join(' <span aria-hidden="true">&middot;</span> ') + '</p></div>' +
      '<div class="lw-file-act"><button type="button" class="lp-btn lp-btn-sm" id="lab-kylt-save"' + (nSel ? '' : ' disabled') + '>' + (clean ? 'Save a new copy' : 'Save .kylt file') + '</button>' +
      '<button type="button" class="lw-link" id="lab-zip-save"' + (nSel ? '' : ' disabled') + '>Files only (.zip)</button>' +
      '<button type="button" class="lw-link" id="lab-selmode" aria-pressed="' + selMode + '">' + (selMode ? 'Include all reports' : 'Choose reports to include') + '</button></div>' +
      (selMode && nSel < n ? '<p class="lw-file-sel">Saving ' + nSel + ' of ' + n + ' reports. A partial file does not count as a full save.</p>' : '') +
      '<p id="lab-bmsg" class="lab-msg lw-file-msg" role="status"></p>' +
      '<p class="lab-fine lw-file-fine">Each save downloads a new copy, usually into Downloads. Keep the newest and replace the old one.</p>';
  }
  function chosenReports() { var L = labs(); return selMode ? L.reports.filter(function (r) { return picked[r.id] !== false; }) : L.reports.slice(); }
  function paintFileBar() {
    var host = document.getElementById('lab-filebar'); if (!host) return;
    host.innerHTML = fileBarHtml();
    var bm = function (t) { var m = document.getElementById('lab-bmsg'); if (m) m.textContent = t; };
    var sv = document.getElementById('lab-kylt-save'), zp = document.getElementById('lab-zip-save'), sm = document.getElementById('lab-selmode');
    if (sv) sv.addEventListener('click', function () { saveBundle(chosenReports(), true, bm); });
    if (zp) zp.addEventListener('click', function () { saveBundle(chosenReports(), false, bm); });
    if (sm) sm.addEventListener('click', function () { selMode = !selMode; if (selMode) { tab = 'reports'; keepRender(); } else { paintFileBar(); paintBinder(); } });
  }

  /* the kept file, drawn page by page into the page itself (no pop-up). Returns a function that stops and cleans up. */
  function renderFileInto(body, rec) {
    var urls = [], pdfDoc = null, closed = false;
    function stop() { closed = true; urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; if (pdfDoc) { try { pdfDoc.destroy(); } catch (e) {} pdfDoc = null; } }
    if (/^image\//.test(rec.type || '')) { var u = URL.createObjectURL(new Blob([rec.bytes], { type: rec.type })); urls.push(u); body.innerHTML = '<img class="lw-v-img" alt="The report as kept" src="' + u + '">'; return stop; }
    if (!window.pdfjsLib) { body.innerHTML = '<p class="lab-msg">The page viewer is not available.</p>'; return stop; }
    body.innerHTML = '<p class="lab-msg">Opening the file&hellip;</p>';
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=3.11.174';
    pdfjsLib.getDocument({ data: new Uint8Array(rec.bytes.slice(0)) }).promise.then(function (pdf) {
      if (closed) { try { pdf.destroy(); } catch (e) {} return null; }
      pdfDoc = pdf; body.innerHTML = ''; var chain = Promise.resolve(), dpr = window.devicePixelRatio || 1;
      for (var n = 1; n <= pdf.numPages; n++) (function (n) {
        chain = chain.then(function () {
          if (closed) return null;
          return pdf.getPage(n).then(function (pg) {
            var w1 = pg.getViewport({ scale: 1 }).width, avail = Math.max(240, Math.min(body.clientWidth, 980)), vp = pg.getViewport({ scale: avail / w1 });
            var cv = document.createElement('canvas'); cv.className = 'lw-v-page'; cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
            cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Page ' + n + ' of ' + pdf.numPages); body.appendChild(cv);
            return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
          });
        });
      })(n);
      return chain;
    }).catch(function () { if (!closed) body.innerHTML = '<p class="lab-msg">This file could not be shown here.</p>'; });
    return stop;
  }
  function readAgain(id) {
    var rp = labs().reports.filter(function (x) { return x.id === id; })[0];
    LabBinder.get(id).then(function (rec) { if (!rec || !rp) return; startReading(rec.name || 'report', rec.type || 'application/pdf', rec.bytes.slice(0), rp); });
  }
  function removeReport(id) {
    if (!confirm('Remove this report, its values and the kept file from this browser?')) return;
    var L2 = labs(); L2.reports = L2.reports.filter(function (r) { return r.id !== id; }); L2.results = L2.results.filter(function (r) { return r.r !== id; });
    LabBinder.del(id).then(function () { persist(); view = 'reports'; renderList(); window.scrollTo(0, 0); });
  }
  function restItem(it) {
    return '<li><span class="lab-rest-n">' + esc(it.name) + '</span> <b>' + esc(it.v) + '</b> <i>' + esc(it.u) + '</i><span class="lab-rest-f">' + (it.f ? 'the report&rsquo;s range ' + esc(it.f) : 'no range printed') + (it.s === 'normal' ? ' &middot; in range' : '') + '</span>' + rangeBar(it) + '</li>';
  }

  /* one report, as a page of its own: its values first, the original file one tap away */
  var fileStop = null;
  function openReport(id, which) {
    var L = labs(), r = L.reports.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (fileStop) { fileStop(); fileStop = null; }
    LabBinder.keys().then(function (ks) {
      var hasFile = ks.indexOf(id) >= 0;
      var rows = L.results.filter(function (x) { return x.r === id; }).map(function (x) { return { name: x.n, v: x.v, u: x.u, f: x.f, s: x.s, p: x.p || 'Other' }; });
      var rank = { high: 0, low: 1, abnormal: 2 }, marked = rows.filter(function (x) { return rank[x.s] !== undefined; }).sort(function (a, b) { return rank[a.s] - rank[b.s]; }), rest = rows.filter(function (x) { return rank[x.s] === undefined; });
      var tabNow = which === 'file' && hasFile ? 'file' : 'values';
      var panels = {}, order = []; rest.forEach(function (x) { if (!panels[x.p]) { panels[x.p] = []; order.push(x.p); } panels[x.p].push(x); });
      var vals;
      if (!rows.length && r.fd && r.fd.length) vals = '<h3 class="lw-sec-h">What the report says</h3><dl class="lw-fd">' + r.fd.map(function (x) { return x.ti ? '<dt class="lw-fd-title">' + esc(x.t) + '</dt><dd hidden></dd>' : '<dt>' + esc(x.h) + '</dt><dd>' + esc(x.t) + '</dd>'; }).join('') + '</dl><p class="lab-fine">These are the report\'s own words, copied as they were printed. Nothing here is interpreted.</p>';
      else if (!rows.length) vals = '<p class="lab-lc-none">' + (r.t ? 'This is a written report: ' + esc(r.t) + '. No values were read from it.' : 'No values have been read from this report yet.') + '</p>' + (hasFile && !r.t ? '<p><button type="button" class="lp-btn lp-btn-sm" id="lw-r-read">Read the values now</button></p>' : '');
      else vals = '<h3 class="lw-sec-h">Highlighted on the report</h3>' + (marked.length ? '<ul class="lab-mks">' + marked.map(markedItem).join('') + '</ul>' : '<p class="lab-lc-none">Nothing is highlighted on this report.</p>') +
        (rest.length ? '<h3 class="lw-sec-h">Everything else</h3>' + order.map(function (pn) { return '<details class="lab-lc-rest lw-panel" open><summary>' + esc(pn) + '</summary><ul class="lab-rest">' + panels[pn].map(restItem).join('') + '</ul></details>'; }).join('') : '') +
        '<p class="lab-fine lab-legend"><strong>High</strong> and <strong>Low</strong>: the report showed an H, an L or an arrow. <strong>Highlighted</strong>: the report put another symbol next to the value (such as #, * or &ldquo;Abnormal&rdquo;) without saying which way. <strong>In range</strong>: the report said so itself. This page never decides what a result means; the bars only show where each value sits within the range printed on your report.</p>';
      main.innerHTML = '<div class="lab-hero lw-rep"><p class="lp-eyebrow">Report</p><h2 class="lw-h1">' + esc(fmtDate(r.date)) + '</h2>' +
        '<p class="lw-sub">' + (r.lab ? esc(r.lab) : 'Lab not named') + (r.pg ? ' &middot; ' + r.pg + ' page' + (r.pg === 1 ? '' : 's') : '') + (r.ds === 'name' ? ' &middot; date taken from the file name, please check' : '') + '</p>' +
        '<div class="lw-rep-act">' + (hasFile && !r.t ? '<button type="button" class="lp-btn lp-btn-2 lp-btn-sm" id="lw-r-again">Read again</button>' : '') + (r.a ? '<button type="button" class="lp-btn lp-btn-2 lp-btn-sm" id="lw-r-rr">Reading report</button>' : '') + '<button type="button" class="lw-link lr-del" id="lw-r-del">Remove this report</button></div></div>' +
        '<div class="lab-tabs" role="tablist" aria-label="This report"><button type="button" role="tab" class="lab-tab" data-rt="values" aria-selected="' + (tabNow === 'values') + '">Values</button>' + (hasFile ? '<button type="button" role="tab" class="lab-tab" data-rt="file" aria-selected="' + (tabNow === 'file') + '">Original file</button>' : '') + '</div>' +
        '<div id="lw-r-values"' + (tabNow === 'values' ? '' : ' hidden') + '>' + vals + '</div><div id="lw-file"' + (tabNow === 'file' ? '' : ' hidden') + '></div>';
      var shown = false;
      function showFile() { if (shown) return; shown = true; LabBinder.get(id).then(function (rec) { if (rec && document.getElementById('lw-file')) fileStop = renderFileInto(document.getElementById('lw-file'), rec); }); }
      Array.prototype.forEach.call(main.querySelectorAll('[data-rt]'), function (b) { b.addEventListener('click', function () {
        var f = b.getAttribute('data-rt') === 'file';
        Array.prototype.forEach.call(main.querySelectorAll('[data-rt]'), function (x) { x.setAttribute('aria-selected', String(x === b)); });
        document.getElementById('lw-r-values').hidden = f; document.getElementById('lw-file').hidden = !f; if (f) showFile();
      }); });
      if (tabNow === 'file') showFile();
      var on = function (i, fn) { var e = document.getElementById(i); if (e) e.addEventListener('click', fn); };
      on('lw-r-again', function () { readAgain(id); }); on('lw-r-read', function () { readAgain(id); });
      on('lw-r-rr', function () { openReadingReport(r.a, function () { openReport(id); }); }); on('lw-r-del', function () { removeReport(id); });
      window.scrollTo(0, 0);
    });
  }

  /* the list of reports adapts to how many there are: a few get roomy cards, a handful get month groups, a long history is folded by year */
  function paintBinder() {
    var host = document.getElementById('lab-binder'); if (!host) return;
    LabBinder.keys().then(function (ks) {
      haveFile = {}; ks.forEach(function (k) { haveFile[k] = 1; });
      var L = labs(), all = L.reports.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      var shown = all.filter(matches), total = all.length;
      var unread = all.filter(function (r) { return !r.n && !r.t && haveFile[r.id]; });
      var mode = total <= 6 ? 'cards' : total <= 24 ? 'months' : 'years';
      var row = function (r) {
        var names = testNames(r.id), more = names.length > 4 ? ' +' + (names.length - 4) + ' more' : '';
        var what = (r.t ? r.t + (names.length ? ': ' : '') : '') + names.slice(0, 4).join(', ') + more;
        var inc = (r.n ? r.n + ' values read' : r.t ? 'written report, no values' : 'file only, values not read') + (r.pg ? ' \u00b7 ' + r.pg + ' page' + (r.pg === 1 ? '' : 's') : '');
        return '<li class="lr">' + (selMode ? '<input type="checkbox" class="lr-pick" data-pick="' + esc(r.id) + '" aria-label="Include in the saved file"' + (picked[r.id] !== false ? ' checked' : '') + '>' : '') +
          '<div class="lr-main" data-open="' + esc(r.id) + '"><div class="lr-top"><strong class="lr-date">' + esc(fmtDate(r.date)) + '</strong>' + (r.lab ? '<span class="lr-lab">' + esc(r.lab) + '</span>' : '') + (r.ds === 'name' ? '<span class="lab-when">date from the file name, please check</span>' : '') + '</div>' +
          (what ? '<div class="lr-what">' + esc(what) + '</div>' : '') + (r.fd && r.fd[0] && r.fd[0].ti && !r.n ? '<div class="lr-what">' + esc(r.fd[0].t) + '</div>' : (r.h && !r.n ? '<div class="lr-what">Sections: ' + esc(r.h) + '</div>' : '')) +
          '<div class="lr-inc">' + esc(inc) + '</div>' + (r.n && verLt(r.rv, READER_REV) ? '<div class="lr-old">Read by an older version. Read it again to pick up newer checks, such as bold highlights.</div>' : '') + '</div>' +
          '<div class="lr-act"><button type="button" class="lr-btn lr-primary" data-view="' + esc(r.id) + '">Open</button>' + (haveFile[r.id] ? '<button type="button" class="lr-btn" data-read="' + esc(r.id) + '">' + (r.n ? 'Read again' : 'Read values') + '</button>' : '<span class="lab-when">no file kept</span>') +
          (r.a ? '<button type="button" class="lr-btn" data-rr="' + esc(r.id) + '">Reading report</button>' : '') + '<button type="button" class="lr-btn lr-del" data-del="' + esc(r.id) + '">Remove</button></div></li>';
      };
      var list = function (rs, grouped) {
        var last = null;
        return '<ul class="lab-reports lr-' + (mode === 'cards' ? 'cards' : 'rows') + '">' + rs.map(function (r) {
          var head = '', mk = (r.date || '').slice(0, 7);
          if (grouped && mk !== last) { last = mk; head = '<li class="lab-month" role="presentation">' + esc(monthLabel(mk)) + '</li>'; }
          return head + row(r);
        }).join('') + '</ul>';
      };
      var out;
      if (!shown.length) out = '<ul class="lab-reports"><li><span class="lab-when">No report matches these filters.</span></li></ul>';
      else if (mode === 'cards') out = list(shown, false);
      else if (mode === 'months') out = list(shown, true);
      else {
        var years = {}; shown.forEach(function (r) { var y = (r.date || '').slice(0, 4) || 'Undated'; (years[y] = years[y] || []).push(r); });
        var ys = Object.keys(years).sort().reverse();
        out = ys.map(function (y, i) { return '<details class="lr-year"' + (i === 0 || vfActive() ? ' open' : '') + '><summary><span>' + esc(y) + '</span><i>' + years[y].length + '</i></summary>' + list(years[y], true) + '</details>'; }).join('');
      }
      host.innerHTML = (unread.length ? '<div class="lw-queue"><span>Some reports you added have not been read yet.</span><button type="button" class="lp-btn lp-btn-sm" id="lw-next">Read the next one</button></div>' : '') + out + '<p class="lab-fine">Reports added on another device appear here when you open the .kylt file.</p>';
      var again = function () { paintFileBar(); };
      host.querySelectorAll('[data-pick]').forEach(function (c) { c.addEventListener('change', function () { picked[c.getAttribute('data-pick')] = c.checked; again(); }); });
      host.querySelectorAll('[data-read]').forEach(function (b) { b.addEventListener('click', function () { readAgain(b.getAttribute('data-read')); }); });
      host.querySelectorAll('[data-rr]').forEach(function (b) { b.addEventListener('click', function () {
        var rp = labs().reports.filter(function (x) { return x.id === b.getAttribute('data-rr'); })[0]; if (rp && rp.a) openReadingReport(rp.a, renderList);
      }); });
      host.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () { openReport(b.getAttribute('data-view')); }); });
      var nx = document.getElementById('lw-next'); if (nx) nx.addEventListener('click', function () { readAgain(unread[0].id); });
      host.querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openReport(b.getAttribute('data-open')); }); });
      host.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () { removeReport(b.getAttribute('data-del')); }); });
    });
  }

  /* Reset data (application scope, in the footer on every screen): erase everything this app keeps in this browser */
  function resetData() {
    var L = labs(), n = L.reports.length, saved = fileInfo().sig && fileInfo().sig === sigAll();
    var t = 'Reset data: erase everything this app keeps in this browser?\n\n' +
      '\u2022 ' + n + ' report' + (n === 1 ? '' : 's') + ' and their files\n\u2022 every saved value and reading report\n\n' +
      (n === 0 ? 'No reports are stored right now.' : saved ? 'You saved all of them to a .kylt file in this visit, so you can open it again later.' : 'You have NOT saved all of them to a .kylt file in this visit. Press Cancel, save a .kylt file first, then come back to reset.') +
      '\n\nYour .kylt files on your computer are not touched. This cannot be undone.';
    if (!window.confirm(t)) return;
    LabBinder.eraseAll().then(function () {
      state.labs = { reports: [], results: [] }; tab = 'reports'; view = 'home'; vflt = { dates: [], status: '', panel: '', q: '', pin: false }; picked = {}; haveFile = {}; selMode = false; staged = []; cur = null;
      renderList(); msg('Everything this app kept in this browser was erased.');
    });
  }

  /* build the zip for the chosen reports and hand it to the browser as a download */
  function saveBundle(sel, withData, bm) {
    if (!sel.length) return;
    LabBinder.buildZip(sel, labs().results, withData, pinsOf(), labs().learn || []).then(function (z) {
      var ds = sel.map(function (r) { return r.date || ''; }).filter(Boolean).sort();
      var nm = (withData ? 'lab-binder-' : 'lab-files-') + (ds.length ? ds[0] + (ds.length > 1 && ds[ds.length - 1] !== ds[0] ? '_to_' + ds[ds.length - 1] : '') : 'undated') + (withData ? '.kylt' : '.zip');
      var u = URL.createObjectURL(z.blob), a = document.createElement('a'); a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      if (withData) { try { if (window.KYLT_COUNT) KYLT_COUNT('file/save'); } catch (e) { /* anonymous tap count, see js/counter.js */ } }
      if (withData && sel.length === labs().reports.length) { var fi = fileInfo(); fi.sig = sigAll(); fi.savedAt = Date.now(); fi.savedAs = nm; persist(); paintFileBar(); }
      bm('Saved ' + nm + ' with ' + z.count + ' file' + (z.count === 1 ? '' : 's') + (z.missing ? '. ' + z.missing + ' report' + (z.missing === 1 ? ' has' : 's have') + ' no file kept on this device, so only its values are in the list.' : '.'));
    }).catch(function () { bm('Could not build the file. Try fewer reports.'); });
  }

  /* ================= simplest path: keep report files with a date, no reading ================= */
  var staged = [];
  /* what a text PDF says about itself: its date, lab and the headings of its sections. A scan or photo has no text, so it gives nothing. */
  function headingsOf(tests, cls, sel) {
    var seen = {}, out = [];
    function add(t) { t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 40); var k = t.toLowerCase(); if (t && !seen[k]) { seen[k] = 1; out.push(t); } }
    (tests || []).forEach(function (t) { if (!t.aside && t.category) add(pretty(t.category)); });
    (cls || []).forEach(function (c) { if (c.kind === 'findings' || (sel || []).indexOf(c.page) >= 0) (c.topics || []).forEach(add); });
    return out.slice(0, 10);
  }
  /* text rows for each page; a page with (almost) no text is read by OCR when it is a scan or photo */
  function openDoc(buf, type) {
    if (/^image\//.test(type || '')) return window.LabOcr ? LabOcr.imageDoc(buf, type) : Promise.reject(new Error('no OCR'));
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=3.11.174';
    return pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
  }
  /* a step that never finishes (a stuck font, a worker that stopped) must not freeze the whole read: after ms it gives up and the caller carries on */
  function withTimeout(promise, ms, onTimeout) {
    return new Promise(function (ok, bad) {
      var done = false, t = setTimeout(function () { if (done) return; done = true; try { ok(onTimeout ? onTimeout() : undefined); } catch (e) { bad(e); } }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(t); ok(v); } }, function (e) { if (!done) { done = true; clearTimeout(t); bad(e); } });
    });
  }
  var MAX_FILE_BYTES = 80 * 1024 * 1024, MAX_PAGES = 150;
  function readPages(pdf, cap, ocrMax, note, textFirst) {
    var pages = [], p = Promise.resolve(), done = 0, st = { ocr: 0, failed: false };
    var top = Math.min(pdf.numPages, cap || MAX_PAGES);
    /* textFirst (the quick look for a date): a file that has a text layer anywhere is read as text. A short cover or summary page is just a short page, not a picture. Only a file with no text at all is read by OCR. */
    if (textFirst && !window.LabOcr) textFirst = false;
    if (textFirst) {
      var tp = Promise.resolve(), got = [];
      for (var j = 1; j <= top; j++) (function (n) { tp = tp.then(function () { return pdf.getPage(n); }).then(function (pg) { return pg.getTextContent().then(function (tc) { return withBold(pg, tc.items); }).then(function (its) { got.push({ n: n, pg: pg, rows: LabParse.rowsFromItems(its), pt: !!its.pictureText }); }); }).catch(function (err) { if (window.console) console.warn('page ' + n + ' skipped', err); got.push({ n: n, pg: null, rows: [], pt: false }); }); })(j);
      return tp.then(function () {
        if (got.some(function (g) { return g.rows.length >= 4; })) return { pages: got.map(function (g) { return { page: g.n, rows: g.rows, pictureText: g.pt }; }), ocr: false, ocrFailed: false };
        return readPages(pdf, cap, ocrMax, note, false);
      });
    }
    for (var i = 1; i <= top; i++) (function (n) {
      p = p.then(function () { return pdf.getPage(n); }).then(function (pg) {
        return pg.getTextContent().then(function (tc) { return withBold(pg, tc.items, true); }).then(function (its) {
          var rows = LabParse.rowsFromItems(its), pt = !!its.pictureText;
          if (rows.length >= 4 || !window.LabOcr || st.failed || st.ocr >= ocrMax) { pages.push({ page: n, rows: rows, pictureText: pt }); return; }
          st.ocr++;
          if (note) note('Reading page ' + n + ' of ' + top + ' from the picture (OCR). This can take a minute…');
          return withTimeout(LabOcr.pageItems(pg, function (f) { if (note) note('Reading page ' + n + ' of ' + top + ' from the picture (OCR): ' + Math.round(f * 100) + '%'); }), 300000, function () { throw new Error('This page took too long to read from the picture'); }).then(function (res) {
            var orows = LabParse.rowsFromItems(res.items);
            if (orows.length > rows.length) pages.push({ page: n, rows: orows, ocr: { conf: res.conf, low: res.low, words: res.n } }); else pages.push({ page: n, rows: rows, pictureText: pt });
          }, function (err) { st.failed = true; if (window.console) console.error(err); pages.push({ page: n, rows: rows }); });
        });
      }).catch(function (err) { if (window.console) console.warn('page ' + n + ' skipped', err); st.skipped = (st.skipped || 0) + 1; if (!pages.some(function (q) { return q.page === n; })) pages.push({ page: n, rows: [] }); });
    })(i);
    return p.then(function () { return { pages: pages, ocr: pages.some(function (q) { return q.ocr; }), ocrFailed: st.failed, skipped: st.skipped || 0 }; });
  }
  /* which text is printed in a bold font: read from the PDF's own font names, so a bold number can be seen as the report's own highlight */
  function withBold(pg, items, deep) {
    if (!pg.getOperatorList || !pg.commonObjs) return Promise.resolve(items);
    return withTimeout(pg.getOperatorList(), 30000, function () { return null; }).then(function (ol) {
      if (!ol) return items;
      /* a page that is mostly one big picture, with text over it, is a scan whose text was typed by another program's OCR: its numbers need the same care as ours */
      try {
        var O = window.pdfjsLib && pdfjsLib.OPS || {}, big = false;
        (ol.fnArray || []).forEach(function (fn, k) {
          var ar = ol.argsArray[k] || [];
          if (fn === O.paintImageXObject && ar[1] >= 1000 && ar[2] >= 700) big = true;
          else if (fn === O.paintInlineImageXObject && ar[0] && ar[0].width >= 1000 && ar[0].height >= 700) big = true;
        });
        items.pictureText = big;
      } catch (e) { items.pictureText = false; }
      var cache = {};
      items.forEach(function (it) {
        var f = it.fontName; if (!(f in cache)) { var o = null; try { if (pg.commonObjs.has(f)) o = pg.commonObjs.get(f); } catch (e) { o = null; } cache[f] = !!(o && (o.bold || /bold|black|heavy|semibold|demi/i.test(String(o.name || o.fallbackName || '')))); }
        it.bold = cache[f]; if (it.bold) it.bwhy = 'font ' + (function () { try { var o2 = pg.commonObjs.get(f); return String(o2.name || o2.fallbackName || f) + (o2.bold ? ' (bold flag)' : ''); } catch (e) { return f; } })();
      });
      return deep && items.pictureText && window.LabOcr && LabOcr.crossRead ? withTimeout(LabOcr.crossRead(pg, items), 120000, function () { return items; }).then(function (r) { r.pictureText = true; return r; }) : items;
    }, function () { return items; });
  }
  function scanPdf(file, note) {
    if (file && file.size > MAX_FILE_BYTES) return Promise.resolve({ noText: true, tooBig: true });
    var isImg = /^image\//.test(file.type || '');
    if (!isImg && !/pdf/i.test(file.type || file.name)) return Promise.resolve({ noText: true });
    if (!window.pdfjsLib) return Promise.resolve({ noText: true });
    return file.arrayBuffer().then(function (buf) { return openDoc(buf, file.type); }).then(function (pdf) {
      return readPages(pdf, 60, 3, note, !isImg).then(function (rp) {
        var pages = rp.pages;
        if (pages.every(function (q) { return !q.rows.length; })) return { pages: pdf.numPages, noText: true, ocrFailed: rp.ocrFailed };
        var pk = LabParse.pickPages(pages), g = LabParse.guessCols(pages, pk.sel), out = LabParse.extract(pages, null, pk.sel, g && g.cols), m = out.meta;
        if (!m.date) m = LabParse.extract(pages.slice(0, 2), null, [], null).meta;
        var fdTopics = [], fd = pk.sel.length ? [] : LabParse.findingsOf(pages, pk.cls);
        pk.cls.forEach(function (c) { if (c.kind === 'findings') (c.topics || []).forEach(function (t) { if (fdTopics.indexOf(t) < 0) fdTopics.push(t); }); });
        return { date: m.date || '', lab: out.meta.lab || m.lab || '', pages: pdf.numPages, heads: headingsOf(out.tests, pk.cls, pk.sel), noText: false, ocr: rp.ocr, fd: fd, ft: pk.sel.length ? '' : fdTopics.join(', ') };
      });
    }).catch(function () { return {}; });
  }
  function onKeepFiles(e) {
    var fs = Array.prototype.slice.call(e.target.files || []); e.target.value = ''; if (!fs.length) return;
    stageFiles(fs);
  }
  /* one file at a time, with progress: reading the dates of many pictures all at once would freeze the page */
  function stageFiles(fs) {
    var km = function (t) { var m = document.getElementById('lab-keep-msg'); if (m) m.textContent = t; if (t) toast(t, true); }, out = [], chain = Promise.resolve();
    fs.forEach(function (f, i) {
      chain = chain.then(function () {
        var pre = fs.length > 1 ? 'File ' + (i + 1) + ' of ' + fs.length + ': ' : '';
        km(pre + 'looking for the date and section headings\u2026');
        return scanPdf(f, function (t) { km(pre + t); }).then(function (m) {
          var d = m.date || '';
          out.push({ file: f, name: f.name, date: d, src: m.date ? 'text' : '', lab: m.lab || '', pg: m.pages || 0, heads: (m.heads || []).join(' \u00b7 '), fd: m.fd || [], ft: m.ft || '', noText: !!m.noText, guessed: !!d, ocr: !!m.ocr });
        }, function () { out.push({ file: f, name: f.name, date: '', src: '', lab: '', pg: 0, heads: '', noText: true, guessed: false, ocr: false }); });
      });
    });
    return chain.then(function () {
      staged = staged.concat(out); km(''); paintKeep();
      toast(out.length === 1 ? 'The file is listed below. Check its date, then press Add.' : out.length + ' files are listed below. Check each date, then press Add.');
      var h = document.getElementById('lab-keep-list'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'start' });
    });
  }
  function paintKeep() {
    var host = document.getElementById('lab-keep-list'); if (!host) return;
    host.innerHTML = staged.length ? '<ul class="lab-staged">' + staged.map(function (s, i) {
      return '<li><span class="lab-st-name" title="' + esc(s.name) + '">' + esc(s.name) + '</span>' +
        '<label>Report date <input type="date" data-sd="' + i + '" value="' + esc(s.date) + '" required></label>' +
        '<label>Lab (optional) <input type="text" data-sl="' + i + '" value="' + esc(s.lab) + '" maxlength="60"></label>' +
        '<button type="button" class="refine-back" data-sx="' + i + '">Remove</button>' +
        '<label class="lab-sh">Sections found <input type="text" data-sh="' + i + '" value="' + esc(s.heads) + '" maxlength="200" placeholder="' + (s.noText ? 'none: a scan or photo has no text to read' : 'none found') + '"></label>' +
        (!s.date ? '<span class="lab-when">' + (s.noText ? 'The picture could not be read: please type the date.' : 'No date found in the report: please type it.') + '</span>' : s.guessed && s.date ? '<span class="lab-when">' + (s.ocr ? 'date read from the picture (OCR), please check it carefully' : 'date read from the report text, please check') + '</span>' : '') + '</li>';
    }).join('') + '</ul><button type="button" class="lp-btn lp-btn-sm" id="lab-keep-go">Add ' + (staged.length === 1 ? 'this report' : 'these ' + staged.length + ' reports') + '</button>' : '';
    host.querySelectorAll('[data-sd]').forEach(function (inp) { inp.addEventListener('change', function () { var s = staged[+inp.getAttribute('data-sd')]; s.date = inp.value; s.guessed = false; s.src = 'typed'; }); });
    host.querySelectorAll('[data-sl]').forEach(function (inp) { inp.addEventListener('change', function () { staged[+inp.getAttribute('data-sl')].lab = inp.value.trim().slice(0, 60); }); });
    host.querySelectorAll('[data-sh]').forEach(function (inp) { inp.addEventListener('change', function () { staged[+inp.getAttribute('data-sh')].heads = inp.value.trim().slice(0, 200); }); });
    host.querySelectorAll('[data-sx]').forEach(function (b) { b.addEventListener('click', function () { staged.splice(+b.getAttribute('data-sx'), 1); paintKeep(); }); });
    var go = document.getElementById('lab-keep-go'); if (go) go.addEventListener('click', addStaged);
  }
  function addStaged() {
    var km = document.getElementById('lab-keep-msg'), L = labs();
    var missing = staged.filter(function (s) { return !s.date; });
    if (missing.length) { km.textContent = 'Add a date for ' + (missing.length === 1 ? 'the report' : 'each report') + ' first (' + missing.length + ' without one).'; return; }
    if (L.reports.length + staged.length > 400) { km.textContent = 'That is more reports than one binder can keep.'; return; }
    var items = staged.slice(); staged = [];
    var skipped = 0;
    var sameBytes = function (a, b2) { if (a.byteLength !== b2.byteLength) return false; var x = new Uint8Array(a), y = new Uint8Array(b2); for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
    Promise.all(items.map(function (s) {
      return s.file.arrayBuffer().then(function (bytes) {
        return Promise.all(L.reports.filter(function (r) { return r.date === s.date; }).map(function (r) { return LabBinder.get(r.id).then(function (rec) { return rec && sameBytes(rec.bytes, bytes); }); })).then(function (same) { return same.some(Boolean) ? null : bytes; });
      }).then(function (bytes) {
        if (!bytes) { skipped++; return null; }
        var id = uid(); var nr = { id: id, date: s.date, lab: s.lab, n: 0, t: String(s.ft || '').slice(0, 120), pg: s.pg || 0, h: String(s.heads || '').slice(0, 200), ds: s.src || 'typed' }; if (s.fd && s.fd.length) { nr.fd = s.fd; } L.reports.push(nr);
        return LabBinder.put(id, { name: s.name, type: s.file.type || 'application/pdf', bytes: bytes });
      });
    })).then(function () { var nAdd = items.length - skipped; persist(); renderList(); (function (t) { var m = document.getElementById('lab-keep-msg'); if (m) m.textContent = t; })((nAdd ? 'Added ' + nAdd + ' report' + (nAdd === 1 ? '' : 's') + '.' : 'Nothing added.') + (skipped ? ' ' + skipped + ' skipped: you already have that exact file for the same date.' : '') + ' Save a .kylt file to keep a copy, or press Read values on a report to list its results.'); });
  }

  function onKylt(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    LabBinder.readKylt(f).then(function (k) {
      var L = labs(), have = {}; L.reports.forEach(function (r) { have[r.id] = 1; });
      var fileIds = {}, matched = {}, dupN = 0, fileRes = k.labs.results || [], upN = 0;
      /* a report kept as file only here, but with its values read in the file: take the version with values */
      (k.labs.reports || []).forEach(function (r) { var mine = r && r.id && L.reports.filter(function (q) { return q.id === r.id; })[0]; if (mine && !mine.n && +r.n > 0 && !L.results.some(function (x) { return x.r === r.id; })) { L.reports = L.reports.filter(function (q) { return q.id !== r.id; }); delete have[r.id]; upN++; } });
      (k.labs.reports || []).forEach(function (r) { if (r && r.id) fileIds[r.id] = 1; });
      var add = (k.labs.reports || []).filter(function (r) {
        if (!(r && r.id) || have[r.id]) return false;
        var twin = (+r.n > 0) ? dupOf(String(r.date || '').slice(0, 10), valSig(fileRes.filter(function (x) { return x.r === r.id; })), null) : null;
        if (twin) { dupN++; matched[twin.id] = 1; return false; } return true;
      }), ids = {}; add.forEach(function (r) { ids[r.id] = 1; });
      var res = (k.labs.results || []).filter(function (x) { return ids[x.r]; });
      if (L.results.length + res.length > MAX_RESULTS) { msg('That bundle has more values than can be kept in one list.'); return; }
      var had0 = !L.reports.length;
      add.forEach(function (r) { L.reports.push({ id: String(r.id).slice(0, 30), date: String(r.date || '').slice(0, 10), lab: String(r.lab || '').slice(0, 60), n: +r.n || 0, t: String(r.t || '').slice(0, 120), pg: Math.min(+r.pg || 0, 999), h: String(r.h || '').slice(0, 200), ds: /^(text|name|typed)$/.test(r.ds) ? r.ds : '', fd: cleanFd(r.fd), rv: /^\d+\.\d+\.\d+$/.test(String(r.rv || '')) ? String(r.rv) : undefined }); });
      (Array.isArray(k.labs.learn) ? k.labs.learn : []).slice(0, 150).forEach(function (q) {
        if (!q || typeof q.n !== 'string' || typeof q.sh !== 'string') return;
        var o = { l: String(q.l || '').slice(0, 60), n: String(q.n).slice(0, 60), sh: String(q.sh).replace(/[^NWUT]/g, '').slice(0, 12) }; L.learn = Array.isArray(L.learn) ? L.learn : [];
        if (o.n && !L.learn.some(function (z) { return z.l === o.l && z.n === o.n; })) L.learn.push(o);
      }); if (Array.isArray(L.learn) && L.learn.length > 150) L.learn = L.learn.slice(-150);
      (Array.isArray(k.labs.pins) ? k.labs.pins : []).slice(0, 200).forEach(function (q) { q = String(q).slice(0, 80); if (q && pinsOf().indexOf(q) < 0) pinsOf().push(q); });
      res.forEach(function (x) { L.results.push({ r: x.r, p: String(x.p || '').slice(0, 40), m: String(x.m || '').slice(0, 60), k: String(x.k || '').slice(0, 40), n: String(x.n || '').slice(0, 80), v: String(x.v || '').slice(0, 30), u: String(x.u || '').slice(0, 30), f: String(x.f || '').slice(0, 120), s: String(x.s || '').slice(0, 12), b: String(x.b || '').slice(0, 40), g: x.g === 'bold' ? 'bold' : '', d: String(x.d || '').slice(0, 10) }); });
      return Promise.all(Object.keys(k.files).filter(function (id) { return ids[id]; }).map(function (id) { return LabBinder.put(id, k.files[id]); })).then(function () {
        tidyPanels();
        var fi = fileInfo(), L3 = labs(), filePins = Array.isArray(k.labs.pins) ? k.labs.pins.map(String) : [];
        var fileLearn = Array.isArray(k.labs.learn) ? k.labs.learn : [], fileRep = {}; (k.labs.reports || []).forEach(function (r) { if (r && r.id) fileRep[r.id] = r; });
        /* "all saved" only when this browser holds nothing the file lacks: same reports, same values in each, same pins and learned corrections */
        var covered = L3.reports.every(function (r) {
          if (matched[r.id]) return true; var fr = fileRep[r.id]; if (!fr || (+fr.n || 0) !== (r.n || 0)) return false;
          return valSig(fileRes.filter(function (x) { return x.r === r.id; })) === valSig(L3.results.filter(function (x) { return x.r === r.id; }));
        }) && pinsOf().every(function (q) { return filePins.indexOf(q) >= 0; }) && (L3.learn || []).every(function (q) { return fileLearn.some(function (z) { return z && z.l === q.l && z.n === q.n; }); });
        var nmNew = String(f.name || 'file.kylt').slice(0, 80);
        if (fi.savedAs && (fi.savedAs !== nmNew || !covered)) { fi.savedAt = 0; fi.savedAs = ''; }   // "last saved" belongs to the file that was saved, not to the one just opened
        fi.name = nmNew; fi.openedAt = Date.now(); fi.sig = covered ? sigAll() : '';
        persist(); renderList();
        try { if (window.KYLT_COUNT) KYLT_COUNT('file/open'); } catch (e) { /* anonymous tap count, see js/counter.js */ }
        msg('Added ' + add.length + ' report' + (add.length === 1 ? '' : 's') + ' from the bundle' + (add.length < (k.labs.reports || []).length ? ' (' + ((k.labs.reports || []).length - add.length) + ' already here' + (dupN ? ', ' + dupN + ' with the same date and values' : '') + ')' : '') + (upN ? ' ' + upN + ' report' + (upN === 1 ? ' now has' : 's now have') + ' its values from the file.' : '') + (had0 || !add.length ? '. They are kept in this browser; save a .kylt copy to back them up.' : '. They were combined with the reports already here, so this is now one set. Save a new .kylt to keep them together.'));
      });
    }).catch(function () { msg('That file could not be read. Pick a .kylt file saved from this page.'); });
  }

  /* ================= reading a file ================= */
  var toastTimer = null;
  function toast(t, sticky) {
    var el = document.getElementById('lw-toast');
    if (!el) { el = document.createElement('div'); el.id = 'lw-toast'; el.className = 'lw-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.hidden = false; clearTimeout(toastTimer); if (!sticky) toastTimer = setTimeout(function () { el.hidden = true; }, 7000);
  }
  LabBinder.onWriteFail = function () { msg('This browser would not keep the report file itself (storage may be full or in private mode). Save a .kylt file so nothing is lost.'); };
  function msg(t) { ['lab-msg', 'lab-bmsg'].forEach(function (id) { var m = document.getElementById(id); if (m) m.textContent = t || ''; }); if (t) toast(t); }
  function kindsOf(cls) { var m = {}; (cls || []).forEach(function (c) { m[c.page] = c.kind; }); return m; }
  /* replace: the kept report entry to fill in (its date and lab are kept, and saving updates it instead of adding a second one) */
  function startReading(name, type, buf, replace) {
    var isImg = /^image\//.test(type || ''), keep = { name: name, type: isImg ? type : 'application/pdf', bytes: buf.slice(0) };
    var base = { date: replace ? replace.date || '' : '', lab: replace ? replace.lab || '' : '' };
    if (isImg && !window.LabOcr) {
      openReview({ rows: [], meta: base, kind: 'image', imgUrl: URL.createObjectURL(new Blob([buf], { type: type })), file: keep, replace: replace || null, first: { date: '', lab: '', sel: [], cols: null, kinds: {}, dsrc: replace ? replace.ds || '' : '' } });
      return;
    }
    msg('Reading the report in your browser…');
    Promise.resolve().then(function () { return openDoc(buf, type); }).then(function (pdf) {
      return readPages(pdf, 0, 40, msg).then(function (rp) {
        var pages = rp.pages;
        var pk = LabParse.pickPages(pages), g = LabParse.guessCols(pages, pk.sel), out = LabParse.extract(pages, sex, pk.sel, g && g.cols);
        var rows = toRows(out.tests), r = { rows: rows, meta: out.meta, kind: 'pdf', pdf: pdf, noText: !rows.length, file: keep, pages: pages, sel: pk.sel, scores: pk.scores, cols: g ? g.cols : null, how: g ? g.how : '', cls: pk.cls, replace: replace || null, ocr: rp.ocr, ocrFailed: rp.ocrFailed, fromImage: !!pdf.isImage };
        r.first = { date: out.meta.date || '', dline: out.meta.dateFrom ? maskDateLine(out.meta.dateFrom) : '', lab: out.meta.lab || '', sel: pk.sel.slice(), cols: g && g.cols ? JSON.parse(JSON.stringify(g.cols)) : null, kinds: kindsOf(pk.cls) };
        r.first.dsrc = replace ? replace.ds || '' : '';
        if (replace) {
          var textDate = out.meta.date || '', stale = replace.ds !== 'typed' && textDate && base.date && textDate !== base.date;
          r.meta.date = replace.ds === 'typed' ? (base.date || textDate) : (textDate || base.date);
          r.meta.lab = base.lab || r.meta.lab;
          if (stale) { r.staleDate = base.date; r.dateNote = 'This report says ' + fmtDate(textDate) + '. The date saved when you added the file was ' + fmtDate(base.date) + '. The date from the report is used; change it here if that is wrong.'; }
        }
        r.noText = !rows.length && !r.cls.some(function (c) { return c.kind === 'findings'; });
        if (r.noText) openReview(r); else if (r.sel.length) openWalk(r); else openGuess(r);
      });
    }).catch(function (err) {
      msg('This file could not be opened. If it is password protected, remove the password first, or type the values by hand.');
      if (window.console) console.error(err);
    });
  }
  /* Read values starts here: one PDF, or one or more pictures that are pages of the same report */
  function onFile(e) {
    var fs = Array.prototype.slice.call(e.target.files || []); e.target.value = ''; if (!fs.length) return;
    var big = fs.filter(function (f) { return f.size > MAX_FILE_BYTES; });
    if (big.length) { fs = fs.filter(function (f) { return f.size <= MAX_FILE_BYTES; }); msg((big.length === 1 ? '\u201c' + big[0].name + '\u201d is' : big.length + ' files are') + ' larger than 80 MB, which is too big to read in a browser. Try a smaller copy.'); if (!fs.length) return; }
    if (fs.length === 1) { fs[0].arrayBuffer().then(function (b) { startReading(fs[0].name, fs[0].type, b, null); }).catch(function () { msg('That file could not be opened. Try again, or try a smaller copy.'); }); return; }
    var allImg = fs.every(function (f) { return /^image\//.test(f.type || ''); }) && !!window.LabOcr;
    var opts = [{ label: 'Separate reports', text: 'Each file is added as its own report. Then you read their values one at a time.', primary: true }];
    if (allImg && fs.length <= 20) opts.push({ label: 'Pages of one report', text: 'The pictures are put together, in file-name order, as one report.' });
    askOptions('You chose ' + fs.length + ' files', 'Are these separate reports, or the pages of one report?', opts).then(function (k) {
      if (k === 0) { view = 'reports'; stageFiles(fs); return; }
      if (k === 1) {
        fs.sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true }); });
        msg('Putting ' + fs.length + ' pictures together as one report\u2026');
        LabOcr.imagesToPdf(fs).then(function (buf) { startReading(fs[0].name.replace(/\.[^.]*$/, '') + ' (' + fs.length + ' pictures).pdf', 'application/pdf', buf, null); }, function () { msg('One of the pictures could not be opened.'); });
      }
    });
  }

  function reportTopics() {
    if (!cur || !cur.cls) return '';
    var seen = {}, out = [];
    cur.cls.forEach(function (c) { if (c.kind === 'findings' || cur.sel.indexOf(c.page) >= 0) c.topics.forEach(function (t) { if (!seen[t]) { seen[t] = 1; out.push(t); } }); });
    return out.join(', ');
  }
  function foundByTopic() {
    var by = {}, order = [];
    cur.rows.forEach(function (r) { var t = (r.analyte && LabParse.topicOfAnalyte(r.analyte)) || 'Not named'; if (!by[t]) { by[t] = 0; order.push(t); } by[t]++; });
    return order.map(function (t) { return t + ' ' + by[t]; }).join(', ');
  }
  var KIND_LABEL = { results: 'a table of results', findings: 'a written report', text: 'text only (summary or cover)' };
  function pretty(c) { return c.replace(/\s+/g, ' ').trim().toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); }).slice(0, 40); }
  function toRows(tests) {
    var rows = toRows0(tests);
    rows.forEach(function (r) { r.o = { name: r.name, value: r.value, unit: r.unit, ref: r.ref, method: r.method || '', panel: r.panel || '', on: r.on, why: r.why || '' }; });
    return rows;
  }
  function toRows0(tests) {
    // a panel is what the report's own heading says; with no heading, the page's main kind of test
    var dom = {};
    tests.forEach(function (t) { if (!t.category && t.analyte) { var tp = LabParse.topicOfAnalyte(t.analyte); if (tp) { (dom[t.page] = dom[t.page] || {})[tp] = ((dom[t.page] || {})[tp] || 0) + 1; } } });
    var main = {}; Object.keys(dom).forEach(function (pg) { var best = '', bn = 0; Object.keys(dom[pg]).forEach(function (k) { if (dom[pg][k] > bn) { bn = dom[pg][k]; best = k; } }); main[pg] = best; });
    return tests.map(function (t) { return { panel: t.category ? pretty(t.category) : (main[t.page] || ''), method: t.method || '', page: t.page, box: t.box, name: t.name, analyte: t.analyte, value: t.value, unit: t.unit, uAss: !!t.unitAssumed, bw: t.bw || '', ref: t.ref, flag: t.flag, status: t.status, band: t.band, on: !t.aside, why: t.aside || '', doubt: t.doubt || '', dwhy: t.dwhy || '', alts: t.alts || null, rwhy: !!t.rwhy, ralts: t.ralts || null, was: t.was || null, vf: t.vf || null }; }); }

  /* ================= first: what we think this report is ================= */
  var ROLES = [['name', 'Test name'], ['value', 'Result'], ['unit', 'Unit'], ['ref', 'Range']];
  function ranges(a) { a = a.slice().sort(function (x, y) { return x - y; }); var out = [], st = null, pv = null; a.forEach(function (n) { if (st === null) { st = pv = n; } else if (n === pv + 1) { pv = n; } else { out.push(st === pv ? '' + st : st + '–' + pv); st = pv = n; } }); if (st !== null) out.push(st === pv ? '' + st : st + '–' + pv); return out.join(', '); }
  function openGuess(r) {
    cur = r; cur.page = 1; cur.scale = 1; cur.active = -1; cur.mode = 'guess'; cur.tap = '';
    var skipped = cur.pages.map(function (p) { return p.page; }).filter(function (n) { return cur.sel.indexOf(n) < 0; });
    main.innerHTML = '<div class="lab-hero"><h1>Is this what your report looks like?</h1>' +
      '<p class="lede">We looked at the report first and made a guess. Check it against the page. If something is off, fix it here; it takes a few taps and makes the whole report come out right.</p></div>' +
      '<div class="lab-split"><div class="lab-left">' +
      '<ul class="lab-guess" id="lab-guess"></ul><div id="lab-pages" class="lab-pages"></div>' +
      '<div class="lab-colfix" id="lab-colfix"></div><div id="lab-notebox"></div>' +
      '<div class="lab-pagehead">The first rows, read this way</div><div id="lab-sample"></div>' +
      '<div class="lab-binder-act"><button type="button" class="btn" id="lab-go">Yes, read the whole report this way</button> ' + (cur && cur.first ? '<button type="button" class="btn secondary" id="lab-rr">Reading report</button> ' : '') + '<button type="button" class="btn secondary" id="lab-cancel">Cancel</button></div>' +
      '<p id="lab-save-msg" class="lab-msg" role="status"></p></div>' +
      '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div id="lab-thispage" class="lab-thispage" role="status" aria-live="polite"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><div id="lab-bands"></div></div></div></div>';
    paintGuess(); paintPages(); paintViewerBar();
    showPage(cur.sel[0] || 1);
    document.getElementById('lab-cancel').addEventListener('click', renderList); wireRR();
    document.getElementById('lab-go').addEventListener('click', function () { cur.mode = 'review'; openReview(cur); });
    document.getElementById('lab-canvas').addEventListener('click', function (e) {
      if (!cur.tap || !cur.vp) return;
      var b = e.target.getBoundingClientRect(), pt = cur.vp.convertToPdfPoint(e.clientX - b.left, e.clientY - b.top);
      cur.cols = cur.cols || { name: null, value: null, unit: null, ref: null, flag: null };
      cur.cols[cur.tap] = pt[0]; cur.how = 'you'; cur.tap = '';
      reread(); drawBands();
    });
    window.scrollTo(0, 0);
  }
  /* the person says what a page is: results table, summary/cover (skipped) or written report */
  function setKind(n, kind) {
    var c = (cur.cls || []).filter(function (x) { return x.page === n; })[0]; if (!c) return;
    c.kind = kind; c.user = true;
    var at = cur.sel.indexOf(n);
    if (kind === 'results') { if (at < 0) cur.sel.push(n); } else if (at >= 0) cur.sel.splice(at, 1);
    if (kind === 'findings' && !c.topics.length) c.topics = ['Written report'];
    if (kind !== 'findings' && c.topics.length === 1 && c.topics[0] === 'Written report') c.topics = [];
    var manual = cur.rows.filter(function (r) { return !r.box || r.user; });
    cur.rows = toRows(LabParse.extract(cur.pages, sex, cur.sel, cur.cols).tests).concat(manual);
    paintPages(); paintGuess(); paintThisPage(); drawBands();
  }
  var KIND_PILL = { results: 'Results table', text: 'Summary or cover (skipped)', findings: 'Written report' };
  function paintThisPage() {
    var host = document.getElementById('lab-thispage'); if (!host || !cur.cls) return;
    var c = cur.cls.filter(function (x) { return x.page === cur.page; })[0]; if (!c) return;
    var nRows = cur.rows.filter(function (r) { return r.page === c.page; }).length, why;
    if (c.kind === 'results') why = (c.topics.length ? 'Looks like <strong>' + esc(c.topics.join(', ')) + '</strong>. ' : 'A table of results, but we could not name the panel. ') + 'Reading <strong>' + nRows + '</strong> result' + (nRows === 1 ? '' : 's') + ' from this page.';
    else if (c.kind === 'findings') why = 'Looks like <strong>' + esc(c.topics[0] || 'a written report') + '</strong>. It is words, not a table of numbers, so no values are read from it.';
    else why = c.reason && !c.user ? esc(c.reason) + '. Treated as a summary or cover, so nothing is read from it.' : c.user ? 'You marked this page as a summary or cover. Nothing is read from it.' : 'No table of results found here (' + c.table + ' line' + (c.table === 1 ? '' : 's') + ' with a number and a unit or range). Looks like summary or cover text, so it is skipped.';
    host.className = 'lab-thispage lab-tp-' + c.kind;
    host.innerHTML = (cur.flash ? '<div class="lab-flash">&#10003; ' + esc(cur.flash) + '</div>' : '') +
      '<div class="lab-tp-head"><strong>Page ' + c.page + ' of ' + cur.pages.length + '</strong><span class="lab-pill lab-pill-' + c.kind + '">' + KIND_PILL[c.kind] + (c.user ? ' &middot; set by you' : '') + '</span></div>' +
      '<p class="lab-tp-why">' + why + '</p>' +
      '<div class="lab-seg" role="group" aria-label="What is this page">' + [['results', 'Results table'], ['text', 'Summary, skip'], ['findings', 'Written report']].map(function (k) {
        return '<button type="button" class="lab-segbtn' + (c.kind === k[0] ? ' on' : '') + '" data-mark="' + k[0] + '" aria-pressed="' + (c.kind === k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      '<p class="lab-fine">Pick what this page is and the next page opens.</p>';
    var w = document.getElementById('lab-wrap'); if (w) w.setAttribute('data-kind', c.kind);
    host.querySelectorAll('[data-mark]').forEach(function (b) { b.addEventListener('click', function () { markPage(b.getAttribute('data-mark')); }); });
    if (cur.flash) { var f = cur.flash; setTimeout(function () { if (cur && cur.flash === f) { cur.flash = ''; var el = document.querySelector('#lab-thispage .lab-flash'); if (el) el.remove(); } }, 4000); }
  }
  function markPage(kind) {
    var n = cur.page, last = n >= cur.pdf.numPages, words = { results: 'set as a results table, it will be read', text: 'marked as a summary and skipped', findings: 'marked as a written report' };
    setKind(n, kind);
    cur.flash = 'Page ' + n + ' ' + words[kind] + (last ? '.' : '. Now showing page ' + (n + 1) + '.');
    if (last) paintThisPage(); else showPage(n + 1);
  }
  function saveNote() {
    var d = document.getElementById('lab-note-date').value, m = document.getElementById('lab-save-msg');
    if (!d) { m.textContent = 'Add the date of the report first.'; return; }
    var L = labs(); if (L.reports.length >= 400) { m.textContent = 'That is the most reports one file can keep.'; return; }
    var id = 'r' + Date.now().toString(36);
    var nr2 = { id: id, date: d, lab: (cur.meta.lab || '').slice(0, 60), n: 0, t: reportTopics().slice(0, 120), pg: cur.pages ? cur.pages.length : 0 }, fd2 = cur.pages && cur.cls ? LabParse.findingsOf(cur.pages, cur.cls) : []; if (fd2.length) { nr2.fd = fd2; } L.reports.push(nr2);
    if (cur.file) LabBinder.put(id, cur.file);
    persist(); renderList(); msg('Kept the report. Here is what was kept; it is also under Reports you added.'); openReport(id);
  }
  function reread() {
    var out = LabParse.extract(cur.pages, sex, cur.sel, cur.cols);
    cur.rows = toRows(out.tests); if (cur.walk) cur.walk.ok = {}; if (!cur.meta.date) cur.meta.date = out.meta.date; if (!cur.meta.lab) cur.meta.lab = out.meta.lab;
    paintGuess();
  }
  /* what will be kept, shown before keeping: the printed title and each section in the report's own words */
  function fdPreview() {
    var fd = LabParse.findingsOf(cur.pages || [], cur.cls || []); if (!fd.length) return '';
    return '<div class="lab-pages-t">What will be kept</div><dl class="lw-fd">' + fd.slice(0, 12).map(function (x) { return x.ti ? '<dt class="lw-fd-title">' + esc(x.t) + '</dt><dd hidden></dd>' : '<dt>' + esc(x.h) + '</dt><dd>' + esc(x.t.length > 160 ? x.t.slice(0, 160) + '\u2026' : x.t) + '</dd>'; }).join('') + '</dl>' + (fd.length > 12 ? '<p class="lab-fine">And ' + (fd.length - 12) + ' more sections. Everything is kept; open the report after keeping to read it all.</p>' : '');
  }
  function pageListHtml() {
    return '<li><strong>What each page is:</strong><ul class="lab-pagelist">' + (cur.cls || []).map(function (c) {
        return '<li class="' + (c.page === cur.page ? 'cur' : '') + '"><button type="button" class="refine-back" data-showpg="' + c.page + '">Page ' + c.page + '</button>: ' + KIND_LABEL[c.kind] + (c.topics.length ? ', looks like <strong>' + esc(c.topics.join(', ')) + '</strong>' : '') + (c.reason && c.kind === 'text' ? ' <span class="lab-when">(' + esc(c.reason) + ')</span>' : '') + (c.user ? ' <span class="lab-when">(you set this)</span>' : '') +
          '<select class="lab-kind" data-kind="' + c.page + '" aria-label="What is page ' + c.page + '"><option value="results"' + (c.kind === 'results' ? ' selected' : '') + '>Results table</option><option value="text"' + (c.kind === 'text' ? ' selected' : '') + '>Summary or cover, skip it</option><option value="findings"' + (c.kind === 'findings' ? ' selected' : '') + '>Written report</option></select></li>'; }).join('') + '</ul></li>';
  }
  function paintGuess() {
    var g = document.getElementById('lab-guess'); if (!g) return;
    var c = cur.cols || {}, fnd0 = (cur.cls || []).filter(function (x) { return x.kind === 'findings'; }), written = !cur.sel.length && fnd0.length > 0,
      skipped = cur.pages.map(function (p) { return p.page; }).filter(function (n) { return cur.sel.indexOf(n) < 0 && !fnd0.some(function (x) { return x.page === n; }); });
    var cn = ROLES.filter(function (x) { return c[x[0]] !== null && c[x[0]] !== undefined; }).sort(function (a, b) { return c[a[0]] - c[b[0]]; }).map(function (x) { return x[1]; });
    g.innerHTML = written ? '<li><strong>This is a written report.</strong> It is words, not a table, so there are no values to read. The text is kept as it is printed.</li>' +
      '<li><strong>Lab:</strong> ' + (cur.meta.lab ? esc(cur.meta.lab) : 'not recognised (that is fine)') + '</li>' +
      '<li><strong>Report date:</strong> ' + (cur.meta.date ? esc(fmtDate(cur.meta.date)) + ' <span class="lab-when">(read from the page, change it below if it is wrong)</span>' : 'not found. Please type it below.') + '</li>' + pageListHtml() :
      '<li><strong>Lab:</strong> ' + (cur.meta.lab ? esc(cur.meta.lab) : 'not recognised (that is fine)') + '</li>' +
      '<li><strong>Sample taken:</strong> ' + (cur.meta.date ? esc(fmtDate(cur.meta.date)) : 'not found (you can add it next)') + '</li>' +
      '<li><strong>Results are on page' + (cur.sel.length === 1 ? '' : 's') + ':</strong> ' + (cur.sel.length ? ranges(cur.sel) : 'none found') + (skipped.length ? '. We skipped ' + ranges(skipped) + ' (looks like summary or cover text).' : '.') + '</li>' +
      '<li><strong>Each result row reads:</strong> ' + (cn.length ? esc(cn.join('  →  ')) : 'we could not find the columns, tap them below') + (cur.how === 'header' ? ' <span class="lab-when">(from the column headings)</span>' : cur.how === 'numbers' ? ' <span class="lab-when">(from where the numbers sit)</span>' : cur.how === 'you' ? ' <span class="lab-when">(as you set it)</span>' : '') + '</li>' +
      '<li><strong>Found so far:</strong> ' + cur.rows.length + ' result' + (cur.rows.length === 1 ? '' : 's') + (cur.rows.length ? ' (' + esc(foundByTopic()) + ')' : '') + '</li>' +
      pageListHtml();
    g.querySelectorAll('[data-kind]').forEach(function (sel) { sel.addEventListener('change', function () { setKind(+sel.getAttribute('data-kind'), sel.value); }); });
    g.querySelectorAll('[data-showpg]').forEach(function (b) { b.addEventListener('click', function () { showPage(+b.getAttribute('data-showpg')); }); });
    var fnd = (cur.cls || []).filter(function (c) { return c.kind === 'findings'; });
    var nb = document.getElementById('lab-notebox');
    if (nb) nb.innerHTML = fnd.length ? '<div class="lab-pages-t">Written report found</div><p class="lab-fine">' + esc(fnd.map(function (c) { return 'Page ' + c.page + ' looks like ' + c.topics[0]; }).join('; ')) + '. These carry no numbers to read. You can keep the report and its file under that name.</p>' + fdPreview() +
      '<div class="lab-meta"><label>Report date <input type="date" id="lab-note-date" value="' + esc(cur.meta.date || '') + '"></label> <button type="button" class="btn secondary" id="lab-note">Keep as a report without values</button></div>' : '';
    var nbtn = document.getElementById('lab-note'); if (nbtn) nbtn.addEventListener('click', saveNote);
    var cf = document.getElementById('lab-colfix');
    if (written) { cf.innerHTML = ''; document.getElementById('lab-sample').innerHTML = ''; return; }
    cf.innerHTML = '<div class="lab-pages-t">Not right? Set a column, then tap it on the page</div><div class="lab-egs">' +
      ROLES.map(function (x) { return '<button type="button" class="lab-eg' + (cur.tap === x[0] ? ' on' : '') + '" data-role="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (c.unit !== null && c.unit !== undefined ? '<button type="button" class="lab-eg" data-noncol="unit">No unit column</button>' : '') + '</div>' +
      (cur.tap ? '<p class="lab-fine"><strong>Now tap anywhere in the ' + esc(ROLES.filter(function (x) { return x[0] === cur.tap; })[0][1]) + ' column on the page.</strong></p>' : '');
    cf.querySelectorAll('[data-role]').forEach(function (b) { b.addEventListener('click', function () { cur.tap = cur.tap === b.getAttribute('data-role') ? '' : b.getAttribute('data-role'); paintGuess(); document.getElementById('lab-canvas').style.cursor = cur.tap ? 'crosshair' : ''; }); });
    cf.querySelectorAll('[data-noncol]').forEach(function (b) { b.addEventListener('click', function () { cur.cols[b.getAttribute('data-noncol')] = null; reread(); drawBands(); }); });
    var sm = document.getElementById('lab-sample');
    sm.innerHTML = cur.rows.length ? '<table class="lab-sample"><thead><tr><th>Test</th><th>Result</th><th>Unit</th><th>Range</th><th></th></tr></thead><tbody>' +
      cur.rows.slice(0, 8).map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.value) + '</td><td>' + esc(r.unit) + '</td><td>' + esc(r.ref) + '</td><td>' + rbadge(r) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="lab-fine">Nothing read yet. Set the columns above, or continue and type the values from the page.</p>';
  }
  function drawBands() {
    var host = document.getElementById('lab-bands'); if (!host) return;
    host.innerHTML = '';
    if (cur.mode !== 'guess' || !cur.vp || !cur.cols) return;
    var pc = (cur.cls || []).filter(function (x) { return x.page === cur.page; })[0]; if (pc && pc.kind !== 'results') return;
    var vp = cur.vp, h = vp.viewBox[3];
    ROLES.forEach(function (x) {
      var cx = cur.cols[x[0]]; if (cx === null || cx === undefined) return;
      var w = x[0] === 'name' ? 110 : 54, r = vp.convertToViewportRectangle([x[0] === 'name' ? cx : cx - w / 2, 0, x[0] === 'name' ? cx + w : cx + w / 2, h]);
      var d = document.createElement('div'); d.className = 'lab-band lab-band-' + x[0];
      d.style.left = Math.min(r[0], r[2]) + 'px'; d.style.width = Math.abs(r[2] - r[0]) + 'px'; d.style.top = '0px'; d.style.height = Math.abs(r[3] - r[1]) + 'px';
      d.innerHTML = '<span>' + x[1] + '</span>'; host.appendChild(d);
    });
  }

  /* ================= review view ================= */
  function openReview(r) {
    if (r.kind === 'pdf' && !r.noText && r.sel && r.sel.length) { openWalk(r); return; }
    cur = r; cur.page = 1; cur.scale = 1; cur.active = -1; cur.mode = 'review';
    var d = r.meta.date || '';
    main.innerHTML = '<div class="lab-hero"><h1>Check the values</h1>' +
      '<p class="lede">' + (r.kind === 'pdf' ? (r.noText ? (r.fromImage || r.ocr || r.ocrFailed ? 'The text in this picture could not be read automatically' + (r.ocrFailed ? ' (the reading tool did not start)' : '') + '. You can still see it here and type the values in.' : 'This PDF has no readable text (it is probably a scan). You can still see each page here and type the values in.') : r.ocr ? 'This report was read from a picture, so mistakes are more likely: check every value against the page, especially digits and decimal points.' : 'Here is what we found. Tap a row to see it on the page, fix anything that is wrong, and untick what you do not want to keep.') : r.kind === 'image' ? 'Type the values from the photo. Nothing is read automatically from pictures.' : 'Type the values from your report.') + '</p></div>' +
      '<div class="lab-meta"><label class="intake-label" for="lab-date">Report date (when the sample was taken)</label><input type="date" id="lab-date" value="' + esc(d) + '" max="' + new Date().toISOString().slice(0, 10) + '">' +
      '<label class="intake-label" for="lab-lab" style="margin-left:14px;">Lab (optional)</label><input type="text" id="lab-lab" maxlength="60" value="' + esc(r.meta.lab || '') + '" placeholder="e.g. your lab’s name"></div>' +
      '<div class="lab-split">' +
      '<div class="lab-left">' + (r.pages && r.pages.length > 1 ? '<div class="lab-pages" id="lab-pages"></div>' : '') + '<div id="lab-rows"></div><button type="button" class="btn secondary" id="lab-add-row">+ Add a value I can see on the page</button></div>' +
      (r.kind === 'none' ? '' : '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><img id="lab-img" alt="Your report page" style="display:none;max-width:100%;"><div id="lab-hl" class="lab-hl" hidden></div></div></div>') +
      '</div>' +
      '<datalist id="lab-names">' + (window.LAB_ANALYTES || []).map(function (a) { return '<option value="' + esc(a.name) + '">'; }).join('') + '</datalist>' +
      '<div class="page-footer-nav">' + (cur && cur.first ? '<button type="button" class="btn secondary" id="lab-rr">Reading report</button> ' : '') + '<button type="button" class="btn secondary" id="lab-cancel">Cancel</button><div><span id="lab-save-msg" class="lab-msg"></span> <button type="button" class="btn" id="lab-save">Save these values</button></div></div>';
    paintPages();
    paintRows();
    if (r.kind === 'pdf') { paintViewerBar(); showPage(r.sel && r.sel.length ? r.sel[0] : 1); }
    if (r.kind === 'image') { var im = document.getElementById('lab-img'); im.src = r.imgUrl; im.style.display = ''; document.getElementById('lab-canvas').style.display = 'none'; }
    document.getElementById('lab-cancel').addEventListener('click', renderList); wireRR();
    document.getElementById('lab-save').addEventListener('click', save);
    document.getElementById('lab-add-row').addEventListener('click', function () { cur.rows.push({ page: cur.page, box: null, name: '', analyte: '', value: '', unit: '', ref: '', flag: '', status: '', band: '', on: true }); paintRows(); var inp = document.querySelector('#lab-rows .lab-row:last-child input[data-f="name"]'); if (inp) inp.focus(); });
    window.scrollTo(0, 0);
  }

  /* ================= page by page: tick each row (or the whole table) against the page ================= */
  function normUnit(u) { return String(u || '').toLowerCase().replace(/\s+/g, '').replace(/[\u00b5\u03bc]|mcg/g, 'u').replace(/^gms?\//, 'g/').replace(/^thou\/cumm$|^thou\/mm3$|^10\^3\/ul$|^x10\^3\/ul$|^10\^3\/cumm$|^10e3\/ul$|^k\/ul$/, '10^3/ul'); }
  function rowIssues(r) {
    var a = r.analyte ? analyteByKey(r.analyte) : null, out = [];
    if (!String(r.name).trim()) out.push('No test name.');
    else if (!a) out.push('Not a test we know. Check the spelling; you can keep it as printed.');
    if (!String(r.value).trim()) out.push('No result.');
    if (r.dwhy && String(r.value) === String(r.doubt)) out.push(r.dwhy + ' The status shown is only what the report itself shows.'); else if (r.doubt && String(r.value) === String(r.doubt)) { var v = String(r.doubt).replace(/\s*[#*]+\s*$/, ''), cs = []; for (var k = 1; k < v.length; k++) cs.push(v.slice(0, k) + '.' + v.slice(k)); out.push('Reading confidence is low: the picture reads “' + v + '” and a decimal point may have been lost (' + cs.join(', ') + '?). Please double check it against the page. The status shown is only what the report itself shows.'); }
    if (a && a.unit && r.unit && normUnit(r.unit) !== normUnit(a.unit)) out.push('The unit differs from the usual one (' + a.unit + ').');
    if (!String(r.ref).trim()) out.push('No printed range, so no status is given.');
    return out;
  }
  function walkOrder() { return cur.sel.slice().sort(function (a, b) { return a - b; }); }
  /* What the person adds by hand from an unread line is remembered here (test name and the line's shape, per lab) so the same kind of line is offered as a row next time. Stays in this browser. */
  function labKey() { return String((cur && cur.meta && cur.meta.lab) || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60); }
  function nameKey(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }
  function lineShape(cells) { return cells.map(function (c) { var t = String(c.text || '').trim(); return /^[<>]?\s*[+-]?\d[\d.,]*(\s*[-\u2013]\s*\d[\d.,]*)?$/.test(t) ? 'N' : /^(absent|present|nil|trace|clear|negative|positive|nill|normal)$/i.test(t) ? 'W' : /^\/?[a-z%\u00b5]{1,6}(\/[a-z0-9]{1,6})?$/i.test(t) && t.length <= 8 && /[\/%]/.test(t) ? 'U' : 'T'; }).join(''); }
  function learnLine(u, name) {
    var L = labs(); L.learn = Array.isArray(L.learn) ? L.learn : []; var k = nameKey(name), sh = lineShape(u.cells), lk = labKey();
    if (!k || L.learn.some(function (q) { return q.l === lk && q.n === k; })) return;
    L.learn.push({ l: lk, n: k, sh: sh }); if (L.learn.length > 150) L.learn.shift(); persist();
  }
  function rowFromLine(u, n, panel) {
    var lr = LabParse.looseRow(u.cells), an = LabParse.matchAnalyte(lr.name) || {}, row = { panel: panel || '', method: lr.method, page: n, user: true, box: { x1: Math.min.apply(null, u.cells.map(function (c) { return c.x; })), x2: Math.max.apply(null, u.cells.map(function (c) { return c.x2; })), y1: u.y - 2, y2: u.y + u.h }, name: lr.name, analyte: an.key || '', value: lr.value, unit: lr.unit || an.unit || '', ref: lr.ref, flag: '', status: '', band: '', on: true, ok: false };
    row.status = stat(row).status;
    // the same reading as any other row: typo tidy, unit tidy, reading-confidence checks
    try {
      var sp = (cur.pages || []).filter(function (q) { return q.page === n; })[0] || {}, t = LabParse.checkLine(u.cells, { ocr: sp.ocr, pictureText: sp.pictureText }, cur.cols || null);
      if (t && t.name) { var rr = toRows([t])[0]; delete rr.o; rr.page = n; rr.box = row.box; rr.user = true; rr.on = true; rr.why = ''; rr.ok = false; if (panel) rr.panel = panel; if (!rr.method) rr.method = row.method; row = rr; }
    } catch (e) {}
    return row;
  }
  function autoPromote(n) {
    var L = labs(), mem = Array.isArray(L.learn) ? L.learn : []; if (!mem.length) return 0;
    var lk = labKey(), c = 0, panel = (cur.rows.filter(function (r) { return r.page === n && r.panel; }).pop() || {}).panel || '';
    unreadOn(n).forEach(function (u) {
      var lr = LabParse.looseRow(u.cells), k = nameKey(lr.name), sh = lineShape(u.cells);
      if (!mem.some(function (q) { return q.l === lk && (q.n === k || (lk && q.sh === sh && q.sh.length >= 3 && /^[A-Z]/.test(String(u.cells[0].text || '').trim()) && q.sh.indexOf('N') >= 0 && q.sh.indexOf('T') === 0)); })) return;
      var row = rowFromLine(u, n, panel); row.learned = true; cur.rows.push(row); c++;
    });
    return c;
  }
  /* lines on a page that look like a result but were not read as any row (nothing is dropped silently) */
  /* lines the person chose to ignore stay ignored on every page of this report (matched on letters only, so page numbers and dates do not matter) */
  function ignKey(cells, line) { var f = String(cells && cells[0] ? cells[0].text || '' : '').toLowerCase().replace(/[^a-z]/g, ''); return { f: f.length >= 6 ? f : '', l: String(line || '').toLowerCase().replace(/[^a-z]/g, '') }; }
  function isIgnored(cells, line) { var k = ignKey(cells, line), g = cur.ign || []; return g.some(function (q) { return (q.l && q.l === k.l) || (q.f && q.f === k.f); }); }
  function unreadOn(n) {
    var pg = (cur.pages || []).filter(function (q) { return q.page === n; })[0]; if (!pg) return [];
    var boxes = cur.rows.filter(function (r) { return r.page === n && r.box; }).map(function (r) { return r.box; }), names = cur.rows.filter(function (r) { return r.page === n; }).map(function (r) { return String(r.name || '').toLowerCase().replace(/\s+/g, ' ').trim(); });
    var out = [];
    pg.rows.forEach(function (r) {
      var tx = r.cells.map(function (c) { return String(c.text || '').trim(); }), line = tx.join(' ').replace(/\s+/g, ' ').trim(), f = (tx[0] || '').toLowerCase().replace(/\s+/g, ' ');
      if (!line || line.length > 140 || !f) return;
      var toks = tx.length >= 2 ? tx : line.split(/\s+/);
      if (/\b(floor|road|street|plot|flat|building|sector|nagar|layout|pin ?code|phone|mobile|tel|fax|www|email|page|date|sample|collected|reported|registered|printed)\b|@|\.com/i.test(line)) return;
      if (toks.length < 2 || !toks.slice(1).some(function (t) { return /\d/.test(t) || /^(absent|present|nil|trace|clear|negative|positive|nill)$/i.test(t); })) return;
      if (boxes.some(function (b) { return Math.abs(b.y1 + 2 - r.y) < Math.max(2, r.h * 0.6); })) return;
      if (names.some(function (nm) { return nm && (nm.indexOf(f) === 0 || f.indexOf(nm) === 0); })) return;
      if (/^(\/?[hl]pf\b|method\b|\(|[<>]|\d+(\.\d+)?\s*[-\u2013])/i.test(f) && boxes.some(function (b) { return r.y >= b.y1 - 2 && r.y <= b.y2 + r.h * 2.5; })) return;
      if (isIgnored(r.cells, line)) return;
      out.push({ line: line, cells: r.cells, y: r.y, h: r.h });
    });
    return out;
  }
  function unreadHtml(list) {
    if (!list.length) return '';
    return '<div class="lab-unread"><p class="lab-unread-h"><strong>' + list.length + ' line' + (list.length === 1 ? '' : 's') + ' on this page not read as a test.</strong> Tap a line to see it on the page. If it is a result, make it a row and correct it. If it is not (a name, an address), ignore it and it stays ignored on the other pages.</p><ul>' +
      list.slice(0, 15).map(function (u, k) { return '<li><button type="button" class="lab-ur-line" data-ur="' + k + '">' + esc(u.line) + '</button><button type="button" class="btn secondary lab-ur-add" data-urmk="' + k + '">Make it a row</button><button type="button" class="btn secondary lab-ur-add" data-urig="' + k + '">Ignore</button></li>'; }).join('') + '</ul>' + (list.length > 15 ? '<p class="lab-fine">Showing the first 15.</p>' : '') + '</div>';
  }
  function activeRows(n) { var out = []; cur.rows.forEach(function (r, i) { if (r.page === n) out.push(i); }); return out; }
  function openWalk(r) {
    var prev = r.walk;
    cur = r; cur.scale = 1.15; cur.active = -1; cur.editing = -1; cur.mode = 'walk';
    var order = walkOrder();
    cur.walk = { page: prev && order.indexOf(prev.page) >= 0 ? prev.page : order[0], ok: prev ? prev.ok : {}, stage: 'page' };
    main.innerHTML = '<div class="lab-hero lab-hero-tight"><h1 id="lab-walk-h">Check page</h1><p class="lede" id="lab-walk-lede"></p></div>' +
      '<div class="lab-steps" id="lab-steps"></div>' +
      '<div class="lab-split lab-split-walk"><div class="lab-left" id="lab-walk-left"></div>' +
      '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><div id="lab-hl" class="lab-hl" hidden></div></div><div class="lab-insp" id="lab-insp"></div></div></div>' +
      '<datalist id="lab-names">' + (window.LAB_ANALYTES || []).map(function (a) { return '<option value="' + esc(a.name) + '">'; }).join('') + '</datalist>' +
      '<datalist id="lab-panels">' + (window.LAB_TOPICS || []).filter(function (t) { return t.kind === 'values'; }).map(function (t) { return '<option value="' + esc(t.name) + '">'; }).join('') + '</datalist>';
    var bar = document.getElementById('lab-viewer-bar');
    bar.innerHTML = '<span>Page <strong id="lab-pg">1</strong> of ' + cur.pdf.numPages + '</span><button type="button" class="btn secondary" id="lab-zin" aria-label="Zoom in">+</button><button type="button" class="btn secondary" id="lab-zout" aria-label="Zoom out">&minus;</button>';
    document.getElementById('lab-zin').addEventListener('click', function () { cur.scale = Math.min(3, cur.scale + 0.25); showPage(cur.page, cur.hlBox); });
    document.getElementById('lab-zout').addEventListener('click', function () { cur.scale = Math.max(0.6, cur.scale - 0.25); showPage(cur.page, cur.hlBox); });
    document.getElementById('lab-canvas').addEventListener('click', function (e) {
      if (cur.mode !== 'walk' || !cur.vp) return;
      var b = e.target.getBoundingClientRect(), pt = cur.vp.convertToPdfPoint(e.clientX - b.left, e.clientY - b.top), y = pt[1], best = -1, bd = 1e9;
      activeRows(cur.walk.page).forEach(function (i) { var bx = cur.rows[i].box; if (!bx) return; var d = y >= bx.y1 && y <= bx.y2 ? 0 : Math.min(Math.abs(y - bx.y1), Math.abs(y - bx.y2)); if (d < bd) { bd = d; best = i; } });
      if (best >= 0 && bd < 14) focusRow(best, true);
    });
    paintWalk(); window.scrollTo(0, 0);
  }
  function paintSteps() {
    var w = cur.walk, order = walkOrder(), host = document.getElementById('lab-steps');
    host.innerHTML = '<span class="lab-when">Results pages:</span>' + order.map(function (n) { var st = w.stage === 'page' && n === w.page ? ' cur' : (w.ok[n] ? ' done' : ''); return '<button type="button" class="lab-step' + st + '" data-step="' + n + '" title="Page ' + n + '">' + n + (w.ok[n] ? '&#10003;' : '') + '</button>'; }).join('') +
      '<button type="button" class="lab-step-end' + (w.stage === 'finish' ? ' cur' : '') + '" data-finish="1" title="Go to the last step: the date, then save">Save</button>';
    host.querySelectorAll('[data-finish]').forEach(function (b) { b.addEventListener('click', function () { cur.walk.stage = 'finish'; paintWalk(); window.scrollTo(0, 0); }); });
    host.querySelectorAll('[data-step]').forEach(function (b) { b.addEventListener('click', function () { cur.walk.stage = 'page'; cur.walk.page = +b.getAttribute('data-step'); paintWalk(); }); });
  }
  function nextAfter(n) { var o = walkOrder(), i = o.indexOf(n); return i >= 0 && i < o.length - 1 ? o[i + 1] : 0; }
  function paintWalk() {
    var w = cur.walk, host = document.getElementById('lab-walk-left'); paintSteps();
    var spl0 = document.querySelector('.lab-split-walk'); if (spl0) spl0.classList.remove('is-finish');
    if (w.stage === 'finish') return paintFinish();
    var order = walkOrder(); if (!order.length) { openGuess(cur); return; }
    if (order.indexOf(w.page) < 0) w.page = order[0];
    if (!cur.autoDone) cur.autoDone = {};
    if (!cur.autoDone[w.page]) { cur.autoDone[w.page] = 1; var ap = 0; try { ap = autoPromote(w.page); } catch (e) {} if (ap) cur.flash = ap + ' line' + (ap === 1 ? '' : 's') + ' you added by hand before ' + (ap === 1 ? 'was' : 'were') + ' added as ' + (ap === 1 ? 'a row' : 'rows') + '. Check ' + (ap === 1 ? 'it' : 'them') + ' against the page.'; }
    var n = w.page, idx = activeRows(n), panels = {}, pord = [], pos = order.indexOf(n);
    document.getElementById('lab-walk-h').textContent = 'Check page ' + n;
    document.getElementById('lab-walk-lede').textContent = 'Results page ' + (pos + 1) + ' of ' + order.length + '. Compare each row with the page shown, tick the ones that match, fix any that do not, then confirm the page.';
    idx.forEach(function (i) { var pn = cur.rows[i].panel || 'No panel'; if (!panels[pn]) { panels[pn] = []; pord.push(pn); } panels[pn].push(i); });
    if (cur.active < 0 || !cur.rows[cur.active] || cur.rows[cur.active].page !== n) { var fu = idx.filter(function (i) { return cur.rows[i].on && !cur.rows[i].ok; })[0]; cur.active = fu !== undefined ? fu : (idx[0] !== undefined ? idx[0] : -1); }
    var live = idx.filter(function (i) { return cur.rows[i].on; }), nTick = live.filter(function (i) { return cur.rows[i].ok; }).length;
    var skipped = cur.cls ? cur.cls.filter(function (c) { return c.kind !== 'results'; }).length : 0;
    var html = (cur.flash ? '<div class="lab-flash">&#10003; ' + esc(cur.flash) + '</div>' : '') +
      '<div class="lab-toolbar"><span><strong>' + idx.length + '</strong> test' + (idx.length === 1 ? '' : 's') + ', ' + pord.length + ' panel' + (pord.length === 1 ? '' : 's') + '</span>' +
      '<span class="lab-tb-act"><button type="button" class="refine-back" id="lab-skip">Not a results page? Skip it</button><button type="button" class="refine-back" id="lab-pagecheck">All pages and columns (' + skipped + ' skipped)</button></span></div>';
    html += selfCheck(idx);
    html += '<div class="lab-vt-wrap"><table class="lab-vt"><thead><tr><th class="c-ok"><input type="checkbox" id="lab-tick-all" aria-label="Tick every row on this page"' + (live.length && nTick === live.length ? ' checked' : '') + '></th><th class="c-name">Test</th><th class="c-val">Result</th><th class="c-unit">Unit</th><th class="c-ref">Range on report</th><th class="c-met">Method</th><th class="c-st">Status</th><th class="c-x"></th></tr></thead><tbody>';
    pord.forEach(function (pn, gi) {
      html += '<tr class="lab-vt-panel"><td colspan="8"><span class="intake-label">Panel</span> <input type="text" class="lab-panel-in" data-pgroup="' + gi + '" list="lab-panels" value="' + esc(pn === 'No panel' ? '' : pn) + '" placeholder="Name this panel" aria-label="Panel name" maxlength="40"> <button type="button" class="refine-back" data-tickpanel="' + gi + '">Tick this panel</button></td></tr>';
      panels[pn].forEach(function (i) {
        var r = cur.rows[i], iss = r.on ? rowIssues(r) : (r.why ? [r.why] : rowIssues(r));
        html += '<tr class="lab-vt-row' + (r.on ? '' : ' off') + (r.ok && r.on ? ' ok' : '') + (iss.length && !r.ok && r.on ? ' warn' : '') + (i === cur.active ? ' active' : '') + '" data-i="' + i + '">' +
          '<td class="c-ok"><input type="checkbox" data-f="ok"' + (r.ok && !needsCheck(r) ? ' checked' : '') + (r.on && tickable(r) ? '' : ' disabled') + ' aria-label="This row matches the page"' + (needsCheck(r) ? ' title="Check the number against the page first"' : '') + '></td>' +
          '<td class="c-name"><input type="text" data-f="name"' + ro(i) + ' value="' + esc(r.name) + '" title="' + esc(r.was && (r.was.name || r.was.value || r.was.unit || r.was.category) ? 'The picture read this as \u201c' + (r.was.name || r.was.value || r.was.unit || r.was.category) + '\u201d; a typing slip was put right.' : r.name) + '" list="lab-names" aria-label="Test name">' + (iss.length ? '<span class="lab-warn" data-warn title="' + esc(iss.join(' ')) + '">&#9888;</span>' : '<span class="lab-warn" data-warn></span>') + '</td>' +
          '<td class="c-val"><input type="text" data-f="value"' + ro(i) + ' value="' + esc(r.value) + '" inputmode="decimal" aria-label="Result"></td>' +
          '<td class="c-unit"><input type="text" data-f="unit"' + ro(i) + ' value="' + esc(r.unit) + '" aria-label="Unit"' + (r.uAss ? ' class="lab-assumed" title="No unit is printed on the report. This is the usual unit for this test; check it."' : '') + '></td>' +
          '<td class="c-ref"><input type="text" data-f="ref"' + ro(i) + ' value="' + esc(r.ref) + '" aria-label="Range printed on the report"></td>' +
          '<td class="c-met"><input type="text" data-f="method"' + ro(i) + ' value="' + esc(r.method || '') + '" title="' + esc(r.method || '') + '" aria-label="Method" placeholder="-"></td>' +
          '<td class="c-st" data-st>' + tbadge(r) + '</td>' +
          '<td class="c-x"><button type="button" class="lab-x" data-drop="' + i + '" aria-label="' + (r.on ? 'Remove this row' : 'Restore this row') + '" title="' + (r.on ? 'Remove this row' : 'Restore') + '">' + (r.on ? '&times;' : '&#8634;') + '</button></td></tr>' + vfRow(r, i) + doubtRow(r, i) + rangeRow(r, i) + boldRow(r, i);
      });
    });
    if (!idx.length) html += '<tr><td colspan="8" class="lab-fine">Nothing was read from this page. Add the values you can see, or skip the page.</td></tr>';
    var unread = unreadOn(n);
    html += '</tbody></table></div>' + unreadHtml(unread) +
      '<button type="button" class="btn secondary" id="lab-add-row">+ Add a test I can see on the page</button>' +
      '<div class="lab-signoff"><span id="lab-count">' + nTick + ' of ' + live.length + ' ticked</span> <button type="button" class="btn secondary" id="lab-tick-btn">Tick all</button> ' +
      '<button type="button" class="btn secondary" id="lab-walk-back">&larr; ' + (pos === 0 ? 'Page check' : 'Previous') + '</button> ' +
      '<button type="button" class="btn" id="lab-walk-ok"' + (live.length && nTick < live.length ? ' disabled' : '') + '>' + (pos === order.length - 1 ? 'Confirm page ' + n + ' and review' : 'Confirm page ' + n + ' and continue') + ' &rarr;</button></div>';
    host.innerHTML = html;
    if (cur.flash) { var f = cur.flash; setTimeout(function () { if (cur && cur.flash === f) { cur.flash = ''; var el = document.querySelector('#lab-walk-left .lab-flash'); if (el) el.remove(); } }, 4000); }

    function recount() {
      var lv = activeRows(n).filter(function (i) { return cur.rows[i].on; }), t = lv.filter(function (i) { return cur.rows[i].ok; }).length;
      document.getElementById('lab-count').textContent = t + ' of ' + lv.length + ' ticked';
      var okb = document.getElementById('lab-walk-ok'); okb.disabled = !!lv.length && t < lv.length;
      document.getElementById('lab-tick-all').checked = !!lv.length && t === lv.length;
    }
    function stepNext(i) {
      var nx = idx.filter(function (k) { return k > i && cur.rows[k].on && !cur.rows[k].ok; })[0];
      if (nx === undefined) nx = idx.filter(function (k) { return cur.rows[k].on && !cur.rows[k].ok; })[0];
      if (nx === undefined) return;
      focusRow(nx, false);
      var el = host.querySelector('.lab-vt-row[data-i="' + nx + '"]'); if (el) if (el) { var lp = document.getElementById('lab-walk-left'), er = el.getBoundingClientRect(), lr = lp.getBoundingClientRect(); if (er.top < lr.top + 40) lp.scrollTop -= (lr.top + 40 - er.top); else if (er.bottom > lr.bottom - 20) lp.scrollTop += (er.bottom - lr.bottom + 20); }
    }
    function tickAll(v) { activeRows(n).forEach(function (i) { if (cur.rows[i].on) cur.rows[i].ok = v && !needsCheck(cur.rows[i]); }); paintWalk(); }
    host.querySelectorAll('.lab-vt-row').forEach(function (row) {
      var i = +row.getAttribute('data-i');
      row.addEventListener('input', function (e) {
        var f = e.target.getAttribute('data-f'); if (!f) return; var r = cur.rows[i];
        if (f === 'ok') { if (e.target.checked && needsCheck(r)) { r.dok = true; r.rok = true; r.ok = true; paintWalk(); stepNext(i); return; } r.ok = e.target.checked; row.classList.toggle('ok', r.ok); row.classList.toggle('warn', !r.ok && rowIssues(r).length > 0); recount(); if (r.ok) stepNext(i); return; }
        r[f] = e.target.value; if (f === 'value' || f === 'ref') r.bok = true; if (f === 'value') r.vok = true; if (f === 'ref') { r.rok = true; var rn = row.nextElementSibling; while (rn && rn.classList.contains('lab-doubtrow')) { var rd = rn; rn = rn.nextElementSibling; if (rd.classList.contains('lab-rangerow')) rd.remove(); } r.ok = !needsCheck(r); } r.ok = !needsCheck(r); delete cur.walk.ok[n];
        if (f === 'name') { var a = LabParse.matchAnalyte(r.name); r.analyte = a ? a.key : ''; if (a && !r.unit) r.unit = a.unit; if (a && !r.panel) r.panel = LabParse.topicOfAnalyte(a.key); }
        var st = stat(r); r.status = st.status; r.band = st.band;
        if (f === 'value') { var dn = row.nextElementSibling; if (dn && dn.classList.contains('lab-doubtrow') && !dn.classList.contains('lab-rangerow') && String(r.value) !== String(r.doubt)) dn.remove(); }
        var iss = rowIssues(r); row.querySelector('[data-st]').innerHTML = tbadge(r); var wn = row.querySelector('[data-warn]'); wn.innerHTML = iss.length ? '&#9888;' : ''; wn.title = iss.join(' ');
        if (f === 'value') { var nxr = row.nextElementSibling; while (nxr && nxr.classList.contains('lab-doubtrow') && !nxr.classList.contains('lab-rangerow')) { var dd = nxr; nxr = nxr.nextElementSibling; dd.remove(); } }
        var okc = row.querySelector('[data-f=ok]'); okc.disabled = !(r.on && tickable(r)); okc.checked = r.ok; row.classList.toggle('ok', r.ok); row.classList.remove('warn'); recount();
      });
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); var r = cur.rows[i]; if (needsCheck(r)) return; r.ok = true; var cb = row.querySelector('[data-f=ok]'); cb.checked = true; row.classList.add('ok'); row.classList.remove('warn'); recount(); stepNext(i); } });
      row.addEventListener('click', function (e) { if (e.target.tagName === 'BUTTON') return; if (e.target.tagName === 'INPUT') { if (e.target.getAttribute('data-f') !== 'ok') focusRow(i, false); return; } focusRow(i, true); });
    });
    host.querySelectorAll('[data-vok]').forEach(function (b) { b.addEventListener('click', function () {
      var i = +b.getAttribute('data-vok'), r = cur.rows[i], v = b.getAttribute('data-v'), had = /\s*[#*]+\s*$/.exec(String(r.value)); r.value = v + (had ? ' ' + had[0].trim() : ''); r.vok = true; r.ok = !needsCheck(r);
      var st = stat(r); r.status = st.status; r.band = st.band; paintWalk();
    }); });
    host.querySelectorAll('[data-dok]').forEach(function (b) { b.addEventListener('click', function () { var r = cur.rows[+b.getAttribute('data-dok')]; r.dok = true; r.ok = !needsCheck(r); paintWalk(); }); });
    host.querySelectorAll('[data-fix]').forEach(function (b) { b.addEventListener('click', function () {
      var i = +b.getAttribute('data-fix'), row = host.querySelector('.lab-vt-row[data-i="' + i + '"]'), inp = row && row.querySelector('input[data-f=value]');
      if (!inp) return; inp.value = b.getAttribute('data-v'); inp.dispatchEvent(new Event('input', { bubbles: true })); focusRow(i, false);
    }); });
    host.querySelectorAll('[data-bok]').forEach(function (b) { b.addEventListener('click', function () {
      var r = cur.rows[+b.getAttribute('data-bok')]; r.bok = true;
      if (b.getAttribute('data-bv') === '0') r.flag = '';
      var st = stat(r); r.status = st.status; r.band = st.band; r.ok = !needsCheck(r); paintWalk();
    }); });
    host.querySelectorAll('[data-rok]').forEach(function (b) { b.addEventListener('click', function () { var r = cur.rows[+b.getAttribute('data-rok')]; r.rok = true; r.ok = !needsCheck(r); paintWalk(); }); });
    host.querySelectorAll('[data-rfix]').forEach(function (b) { b.addEventListener('click', function () {
      var i = +b.getAttribute('data-rfix'), row = host.querySelector('.lab-vt-row[data-i="' + i + '"]'), inp = row && row.querySelector('input[data-f=ref]');
      if (!inp) return; inp.value = b.getAttribute('data-v'); inp.dispatchEvent(new Event('input', { bubbles: true })); focusRow(i, false);
    }); });
    host.querySelectorAll('[data-drop]').forEach(function (b) { b.addEventListener('click', function () { var r = cur.rows[+b.getAttribute('data-drop')]; r.on = !r.on; if (!r.on) r.ok = false; paintWalk(); }); });
    host.querySelectorAll('[data-pgroup]').forEach(function (inp) { inp.addEventListener('change', function () {
      panels[pord[+inp.getAttribute('data-pgroup')]].forEach(function (i) { cur.rows[i].panel = inp.value.trim().slice(0, 40); }); paintWalk();
    }); });
    host.querySelectorAll('[data-tickpanel]').forEach(function (b) { b.addEventListener('click', function () { panels[pord[+b.getAttribute('data-tickpanel')]].forEach(function (i) { if (cur.rows[i].on && !needsCheck(cur.rows[i])) cur.rows[i].ok = true; }); paintWalk(); }); });
    document.getElementById('lab-tick-all').addEventListener('change', function (e) { tickAll(e.target.checked); });
    document.getElementById('lab-tick-btn').addEventListener('click', function () { tickAll(true); });
    host.querySelectorAll('[data-ur]').forEach(function (b) { b.addEventListener('click', function () { var u = unread[+b.getAttribute('data-ur')]; if (u) highlight({ x1: Math.min.apply(null, u.cells.map(function (c) { return c.x; })), x2: Math.max.apply(null, u.cells.map(function (c) { return c.x2; })), y1: u.y - 2, y2: u.y + u.h }); }); });
    host.querySelectorAll('[data-urig]').forEach(function (b) { b.addEventListener('click', function () { var u = unread[+b.getAttribute('data-urig')]; if (!u) return; (cur.ign = cur.ign || []).push(ignKey(u.cells, u.line)); paintWalk(); }); });
    host.querySelectorAll('[data-urmk]').forEach(function (b) { b.addEventListener('click', function () {
      var u = unread[+b.getAttribute('data-urmk')]; if (!u) return;
      var row = rowFromLine(u, n, pord.length && pord[pord.length - 1] !== 'No panel' ? pord[pord.length - 1] : ''); learnLine(u, row.name);
      cur.rows.push(row); cur.active = cur.rows.length - 1; cur.flash = 'Added as a row. Check each part against the page.'; paintWalk();
    }); });
    document.getElementById('lab-add-row').addEventListener('click', function () { cur.rows.push({ panel: pord.length && pord[pord.length - 1] !== 'No panel' ? pord[pord.length - 1] : '', method: '', page: n, box: null, name: '', analyte: '', value: '', unit: '', ref: '', flag: '', status: '', band: '', on: true, ok: false }); paintWalk(); });
    document.getElementById('lab-skip').addEventListener('click', function () {
      var nx = nextAfter(n) || (pos > 0 ? order[pos - 1] : 0);
      var c = cur.cls.filter(function (x) { return x.page === n; })[0]; if (c) { c.kind = 'text'; c.user = true; }
      var at = cur.sel.indexOf(n); if (at >= 0) cur.sel.splice(at, 1);
      delete w.ok[n]; cur.flash = 'Page ' + n + ' skipped (not a results page).';
      if (nx) { w.page = nx; paintWalk(); } else { openGuess(cur); }
    });
    document.getElementById('lab-pagecheck').addEventListener('click', function () { cur.mode = 'guess'; openGuess(cur); });
    document.getElementById('lab-walk-back').addEventListener('click', function () { if (pos === 0) { cur.mode = 'guess'; openGuess(cur); } else { w.page = order[pos - 1]; paintWalk(); } });
    document.getElementById('lab-walk-ok').addEventListener('click', function () {
      var kept = live.filter(function (i) { return cur.rows[i].name.trim() && String(cur.rows[i].value).trim(); }).length;
      w.ok[n] = true; cur.flash = 'Page ' + n + ' confirmed (' + kept + ' value' + (kept === 1 ? '' : 's') + ').';
      var nx = nextAfter(n); if (nx) { w.page = nx; cur.flash += ' Now page ' + nx + '.'; } else { w.stage = 'finish'; }
      paintWalk(); window.scrollTo(0, 0);
    });
    paintInspector();
    showPage(n, cur.active >= 0 && cur.rows[cur.active] ? cur.rows[cur.active].box : null);
  }
  function paintFinish() {
    var w = cur.walk, host = document.getElementById('lab-walk-left'), d = cur.meta.date || '', order = walkOrder();
    var spl = document.querySelector('.lab-split-walk'); if (spl) spl.classList.add('is-finish');
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    var todo = order.filter(function (n) { return !w.ok[n]; });
    var keep = cur.rows.filter(savable), by = {}, pord = [];
    keep.forEach(function (r) { var pn = r.panel || 'Other'; if (!by[pn]) { by[pn] = []; pord.push(pn); } by[pn].push(r); });
    document.getElementById('lab-walk-h').textContent = 'All pages checked';
    document.getElementById('lab-walk-lede').textContent = 'Last step: the date, then save. Only what you confirmed is kept.';
    host.innerHTML = (cur.flash ? '<div class="lab-flash">&#10003; ' + esc(cur.flash) + '</div>' : '') +
      '<div class="lab-meta"><label class="intake-label" for="lab-date">Report date (when the sample was taken)</label><input type="date" id="lab-date" value="' + esc(d) + '" max="' + new Date().toISOString().slice(0, 10) + '">' +
      '<label class="intake-label" for="lab-lab" style="margin-left:14px;">Lab (optional)</label><input type="text" id="lab-lab" maxlength="60" value="' + esc(cur.meta.lab || '') + '" placeholder="e.g. your lab’s name"></div>' +
      (todo.length ? '<p class="lab-msg">Not confirmed yet: page' + (todo.length > 1 ? 's ' : ' ') + todo.join(', ') + '. Use the page numbers above to check ' + (todo.length > 1 ? 'them' : 'it') + '. Values on pages you have not confirmed are not saved.</p>' : '') +
      '<div class="lab-pagehead">' + keep.length + ' value' + (keep.length === 1 ? '' : 's') + ' to save, by panel</div>' +
      pord.map(function (pn) { return '<div class="lab-panelbox"><div class="lab-panelhead"><strong>' + esc(pn) + '</strong><span class="lab-when">' + by[pn].length + '</span></div><table class="lab-sample"><tbody>' +
        by[pn].map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.value) + ' ' + esc(r.unit) + '</td><td>' + esc(r.ref) + '</td><td>' + rbadge(r) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }).join('') +
      '<div class="lab-binder-act"><button type="button" class="btn secondary" id="lab-walk-back">&larr; Back to page ' + order[order.length - 1] + '</button> <button type="button" class="btn" id="lab-save">Save ' + keep.length + ' value' + (keep.length === 1 ? '' : 's') + '</button> ' + (cur && cur.first ? '<button type="button" class="btn secondary" id="lab-rr">Reading report</button> ' : '') + '<button type="button" class="btn secondary" id="lab-cancel">Cancel</button></div>' +
      '<p id="lab-save-msg" class="lab-msg" role="status"></p>';
    document.getElementById('lab-walk-back').addEventListener('click', function () { w.stage = 'page'; w.page = order[order.length - 1]; paintWalk(); });
    document.getElementById('lab-save').addEventListener('click', save);
    document.getElementById('lab-cancel').addEventListener('click', renderList); wireRR();
    showPage(order[order.length - 1]);
  }

  function paintPages() {
    var host = document.getElementById('lab-pages'); if (!host || !cur.pages) return;
    host.innerHTML = '<div class="lab-pages-t">Pages we read <span class="lab-when">(tap a number to include or skip it)</span></div><div class="lab-egs">' +
      cur.pages.map(function (p, i) { var on = cur.sel.indexOf(p.page) >= 0; return '<button type="button" class="lab-eg' + (on ? ' on' : '') + '" data-pg="' + p.page + '" aria-pressed="' + on + '" title="' + cur.scores[i] + ' lines look like results">' + p.page + (on ? ' &#10003;' : '') + '</button>'; }).join('') + '</div>' +
      '<p class="lab-fine">Pages with units and printed ranges are ticked. Summary and cover pages are skipped. Changing pages re-reads the list and keeps rows you typed in.</p>';
    host.querySelectorAll('[data-pg]').forEach(function (b) { b.addEventListener('click', function () {
      var n = +b.getAttribute('data-pg'), at = cur.sel.indexOf(n);
      if (at >= 0) cur.sel.splice(at, 1); else cur.sel.push(n);
      (cur.cls || []).forEach(function (c) { if (c.page === n) { c.user = true; c.kind = cur.sel.indexOf(n) >= 0 ? 'results' : (c.kind === 'findings' ? 'findings' : 'text'); } });
      var manual = cur.rows.filter(function (r) { return !r.box || r.user; });
      var out = LabParse.extract(cur.pages, sex, cur.sel, cur.cols);
      cur.rows = toRows(out.tests).concat(manual);
      cur.active = -1; paintPages(); if (cur.mode === 'guess') paintGuess(); else paintRows(); showPage(n);
    }); });
  }

  /* the page checks itself first: how many rows look like results, what was set aside as note text, and what is still open */
  function selfCheck(idx) {
    var live = idx.filter(function (i) { return cur.rows[i].on; }), aside = idx.filter(function (i) { return !cur.rows[i].on && cur.rows[i].why; });
    var noRange = live.filter(function (i) { return !String(cur.rows[i].ref).trim(); }).length, unknown = live.filter(function (i) { return !cur.rows[i].analyte; }).length;
    if (!idx.length) return '';
    var bits = ['<strong>' + live.length + '</strong> row' + (live.length === 1 ? '' : 's') + ' look like results'];
    if (aside.length) bits.push('<strong>' + aside.length + '</strong> line' + (aside.length === 1 ? '' : 's') + ' that look like notes or guideline text ' + (aside.length === 1 ? 'was' : 'were') + ' set aside (struck through; press &#8634; on any that is a real result)');
    if (noRange) bits.push(noRange + ' without a printed range');
    if (unknown) bits.push(unknown + ' not in our list of known tests');
    return '<p class="lab-selfcheck" role="status">Checked automatically: ' + bits.join('; ') + '.</p>';
  }
  /* A report on how this page was read, for sending back when something looks wrong. Structure only: letters and digits are
     replaced by shapes, so no names, dates or values leave the page. Units are kept when they look like real units. */
  function shapeOf(t) { return String(t || '').replace(/[A-Z]+/g, 'A').replace(/[a-z]+/g, 'a').replace(/\d+/g, '9').replace(/\s+/g, ' ').trim(); }
  function readingReport() {
    var out = ['Reading report (structure only: no names, dates or values)', 'Lab: ' + ((cur.meta && cur.meta.lab) || 'not recognised'), 'Pages: ' + (cur.pages ? cur.pages.length : 0) + ', read as results: ' + (cur.sel || []).join(',')];
    (cur.cls || []).forEach(function (c) { out.push('Page ' + c.page + ': ' + c.kind + (c.reason ? ' (' + c.reason.replace(/\d+/g, 'N') + ')' : '') + ', table lines ' + c.table); });
    var c = cur.cols || {}; out.push('Columns x: ' + ['name', 'value', 'unit', 'ref', 'method'].map(function (k) { return k + '=' + (c[k] == null ? '-' : Math.round(c[k])); }).join(' '));
    var live = cur.rows.filter(function (r) { return r.box && r.on; }), aside = cur.rows.filter(function (r) { return r.box && !r.on; });
    out.push('Rows read: ' + live.length + ', set aside: ' + aside.length + ', typed by hand: ' + cur.rows.filter(function (r) { return !r.box; }).length);
    out.push('Row shapes (page | known test | name | value | unit | range | status | reason set aside):');
    cur.rows.filter(function (r) { return r.box; }).forEach(function (r) {
      var a = r.analyte ? analyteByKey(r.analyte) : null, u = LabParse.isUnitOk(r.unit, a) ? r.unit : shapeOf(r.unit);
      out.push([r.page, r.analyte || 'unknown', shapeOf(r.name), shapeOf(r.value), u, shapeOf(r.ref).slice(0, 60), r.status || '-', r.on ? '' : (r.why || 'removed by person')].join(' | '));
    });
    return out.join('\n');
  }
  /* what the parser sees on the current page, with name-like and id-like lines masked, so a layout can be shared for troubleshooting */
  function layoutDump() {
    var pg = cur.pages && cur.pages.filter(function (p) { return p.page === cur.page; })[0]; if (!pg) return '';
    return 'Layout, page ' + cur.page + '\n' + pg.rows.map(function (r) {
      var line = r.cells.map(function (c) { return c.text; }).join(' ');
      if (/(name|patient|customer|mobile|phone|address|e-?mail|\bdob\b|referred|lab visit|barcode|\bid\b|uhid|pin ?code|www\.|@)/i.test(line)) return 'y=' + Math.round(r.y) + ' [line removed]';
      return 'y=' + Math.round(r.y) + ' ' + r.cells.map(function (c) { return Math.round(c.x) + ':' + c.text.replace(/\d{7,}/g, '#'); }).join(' | ');
    }).join('\n');
  }
  function copyText(t, okMsg) {
    var host = document.getElementById('lab-dump'); if (!host) return;
    var show = function () { host.hidden = false; host.value = t; host.focus(); host.select(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { host.hidden = false; host.value = t; document.getElementById('lab-dump-msg').textContent = okMsg; }, show); else show();
  }
  function copyLayout() {
    var t = layoutDump(), host = document.getElementById('lab-dump');
    var show = function () { host.hidden = false; host.value = t; host.focus(); host.select(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { host.hidden = false; host.value = t; document.getElementById('lab-dump-msg').textContent = 'Copied. Name and ID lines are removed, but read it before sharing.'; }, show); else show();
  }

  function paintRows() {
    var host = document.getElementById('lab-rows'), html = '', lastPage = 0;
    cur.rows.forEach(function (r, i) {
      if (cur.kind === 'pdf' && r.page && r.page !== lastPage) { html += '<div class="lab-pagehead">Page ' + r.page + '</div>'; lastPage = r.page; }
      html += '<div class="lab-row' + (r.on ? '' : ' off') + (i === cur.active ? ' active' : '') + '" data-i="' + i + '">' +
        '<label class="lab-keep"><input type="checkbox" data-f="on"' + (r.on ? ' checked' : '') + ' aria-label="Keep this value"></label>' +
        '<div class="lab-fields"><input type="text" data-f="name" value="' + esc(r.name) + '" list="lab-names" placeholder="Test name" aria-label="Test name">' +
        '<div class="lab-nums"><input type="text" data-f="value" value="' + esc(r.value) + '" placeholder="Result" inputmode="decimal" aria-label="Result">' +
        '<input type="text" data-f="unit" value="' + esc(r.unit) + '" placeholder="Unit" aria-label="Unit">' +
        '<input type="text" data-f="ref" value="' + esc(r.ref) + '" placeholder="Range on report" aria-label="Range printed on the report"></div></div>' +
        '<div class="lab-st" data-st>' + badge(r.status) + '</div></div>';
    });
    host.innerHTML = html || '<p class="lab-fine">Nothing found yet. Add the values you can see on the page.</p>';
    host.querySelectorAll('.lab-row').forEach(function (row) {
      var i = +row.getAttribute('data-i');
      row.addEventListener('input', function (e) {
        var f = e.target.getAttribute('data-f'); if (!f) return;
        var r = cur.rows[i];
        if (f === 'on') { r.on = e.target.checked; row.classList.toggle('off', !r.on); return; }
        r[f] = e.target.value;
        if (f === 'name') { var a = LabParse.matchAnalyte(r.name); r.analyte = a ? a.key : ''; if (a && !r.unit) r.unit = a.unit; }
        var s = stat(r); r.status = s.status; r.band = s.band;
        row.querySelector('[data-st]').innerHTML = tbadge(r);
      });
      row.addEventListener('click', function (e) { if (e.target.tagName === 'INPUT') { if (e.target.getAttribute('data-f') !== 'on') focusRow(i, false); return; } focusRow(i, true); });
    });
  }
  /* on a phone the list is read-only until you press Edit, so tapping to compare never opens the keyboard */
  function isPhone() { return window.matchMedia && window.matchMedia('(max-width: 999px)').matches; }
  function ro(i) { return cur.mode === 'walk' && isPhone() && cur.editing !== i ? ' readonly' : ''; }
  function setEditing(i) {
    cur.editing = i;
    document.querySelectorAll('#lab-walk-left .lab-vt-row').forEach(function (row) {
      var on = +row.getAttribute('data-i') === i;
      row.classList.toggle('editing', on);
      row.querySelectorAll('input[type=text]').forEach(function (inp) { inp.readOnly = isPhone() && !on; });
    });
  }
  /* On a phone the page picture and the row card stay pinned at the top. With large text they can fill the screen and hide the list,
     so when they take more than half the height they stop being pinned, and rows scroll to just below them when pinned. */
  function fitPane() {
    try {
      var r = document.querySelector('.lab-split-walk .lab-right'); if (!r) return;
      r.classList.remove('is-tall');
      var tall = r.offsetHeight > window.innerHeight * 0.5;
      r.classList.toggle('is-tall', tall);
      var cv = r.querySelector('.lab-canvas-wrap'); // pinned: the whole pane, or just the page picture when the pane is too tall
      document.documentElement.style.setProperty('--paneH', (!window.matchMedia('(max-width: 999px)').matches ? 0 : tall ? (cv ? cv.offsetHeight : 0) + 8 : r.offsetHeight + 8) + 'px');
    } catch (e) {}
  }
  if (!window.__fitPaneBound) { window.__fitPaneBound = true; window.addEventListener('resize', function () { fitPane(); }); window.addEventListener('orientationchange', function () { setTimeout(fitPane, 250); }); }
  function paintInspector() {
    var h = document.getElementById('lab-insp'); if (!h || cur.mode !== 'walk') return;
    var w = cur.walk, idx = activeRows(w.page).filter(function (i) { return cur.rows[i].on; }), r = cur.rows[cur.active];
    if (!r || r.page !== w.page || idx.indexOf(cur.active) < 0) { h.innerHTML = '<span class="lab-insp-hint">Tap a row on the page or in the list to compare it.</span> <button type="button" class="btn secondary" data-insp="start">Start with the first row</button>'; bindInsp(h); fitPane(); return; }
    var pos = idx.indexOf(cur.active) + 1, nc = needsCheck(r);
    h.innerHTML = '<div class="lab-insp-top"><span class="lab-insp-n">Row ' + pos + ' of ' + idx.length + (r.ok ? ' &middot; ticked' : '') + '</span>' + (r.status ? tbadge(r) : '') + '</div>' +
      '<div class="lab-insp-name">' + esc(r.name || '(no name)') + '</div>' +
      '<div class="lab-insp-val"><b>' + esc(r.value) + '</b> <i>' + esc(r.unit) + '</i><span>' + (r.ref ? 'Range on the report: ' + esc(r.ref) : 'No range read') + '</span></div>' +
      (nc ? '<div class="lab-insp-warn">Check this number against the page first. The buttons are in the list below.</div>' : '') +
      '<div class="lab-insp-act"><button type="button" class="btn secondary" data-insp="prev" aria-label="Previous row">&lsaquo;</button><button type="button" class="btn" data-insp="ok"' + (nc ? ' disabled' : '') + '>' + (r.ok ? 'Ticked' : 'Matches the page') + '</button><button type="button" class="btn secondary" data-insp="next" aria-label="Next row">&rsaquo;</button><button type="button" class="btn secondary" data-insp="edit">Edit</button></div>';
    bindInsp(h); fitPane();
  }
  function bindInsp(h) {
    h.querySelectorAll('[data-insp]').forEach(function (b) { b.addEventListener('click', function () {
      var w = cur.walk, idx = activeRows(w.page).filter(function (i) { return cur.rows[i].on; }), at = idx.indexOf(cur.active), a = b.getAttribute('data-insp');
      var go = function (i) { if (i === undefined) return; focusRow(i, true); };
      if (a === 'start') go(idx[0]);
      else if (a === 'prev') go(idx[(at - 1 + idx.length) % idx.length]);
      else if (a === 'next') go(idx[(at + 1) % idx.length]);
      else if (a === 'ok') { var cb = document.querySelector('#lab-walk-left .lab-vt-row[data-i="' + cur.active + '"] [data-f=ok]'); if (cb && !cb.disabled && !cb.checked) { cb.checked = true; cb.dispatchEvent(new Event('input', { bubbles: true })); } paintInspector(); }
      else if (a === 'edit') { var row = document.querySelector('#lab-walk-left .lab-vt-row[data-i="' + cur.active + '"]'); if (!row) return; setEditing(cur.active); row.scrollIntoView({ block: 'nearest' }); var v = row.querySelector('input[data-f=value]'); if (v) { v.focus(); v.select(); } }
    }); });
  }
  function focusRow(i, scroll) {
    cur.active = i;
    document.querySelectorAll('#lab-rows .lab-row, #lab-walk-left .lab-vt-row').forEach(function (r) { r.classList.toggle('active', +r.getAttribute('data-i') === i); });
    if (cur.mode === 'walk' && cur.editing !== i && cur.editing !== undefined && cur.editing >= 0) setEditing(-1);
    if (cur.mode === 'walk') { paintInspector(); var rowEl = document.querySelector('#lab-walk-left .lab-vt-row[data-i="' + i + '"]'); if (rowEl && isPhone()) rowEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    var r = cur.rows[i]; if (cur.kind !== 'pdf' || !r || !r.page) return;
    if (r.page !== cur.page) showPage(r.page, r.box); else highlight(r.box);
    if (scroll && cur.mode !== 'walk') { var w = document.getElementById('lab-wrap'); if (w && window.matchMedia('(max-width: 899px)').matches) w.scrollIntoView({ block: 'nearest' }); }
  }

  /* ---- page preview ---- */
  function paintViewerBar() {
    var bar = document.getElementById('lab-viewer-bar');
    bar.innerHTML = '<button type="button" class="btn secondary" id="lab-prev">&larr;</button><span>Page <strong id="lab-pg">1</strong> of ' + cur.pdf.numPages + '</span><button type="button" class="btn secondary" id="lab-next">&rarr;</button>' +
      '<button type="button" class="btn secondary" id="lab-zin" aria-label="Zoom in">+</button><button type="button" class="btn secondary" id="lab-zout" aria-label="Zoom out">&minus;</button>' +
      '<button type="button" class="refine-back" id="lab-reportbtn">Copy a reading report (no values)</button> <button type="button" class="refine-back" id="lab-dumpbtn">Copy page layout</button><span id="lab-dump-msg" class="lab-when"></span><textarea id="lab-dump" class="lab-dump" readonly hidden aria-label="Page layout text"></textarea>';
    document.getElementById('lab-dumpbtn').addEventListener('click', copyLayout);
    document.getElementById('lab-reportbtn').addEventListener('click', function () { copyText(readingReport(), 'Copied. It holds shapes only, no names, dates or values. Read it before sharing.'); });
    document.getElementById('lab-prev').addEventListener('click', function () { showPage(cur.page - 1); });
    document.getElementById('lab-next').addEventListener('click', function () { showPage(cur.page + 1); });
    document.getElementById('lab-zin').addEventListener('click', function () { cur.scale = Math.min(3, cur.scale + 0.25); showPage(cur.page, cur.hlBox); });
    document.getElementById('lab-zout').addEventListener('click', function () { cur.scale = Math.max(0.6, cur.scale - 0.25); showPage(cur.page, cur.hlBox); });
  }
  function showPage(n, box) {
    if (!cur.pdf || n < 1 || n > cur.pdf.numPages) return;
    cur.page = n; document.getElementById('lab-pg').textContent = n;
    if (cur.mode === 'guess') { paintGuess(); paintThisPage(); }
    var seq = cur.renderSeq = (cur.renderSeq || 0) + 1, me = cur;
    if (cur.renderTask) { try { cur.renderTask.cancel(); } catch (e) {} cur.renderTask = null; }
    var vp0;
    cur.pdf.getPage(n).then(function (pg) {
      if (me.renderSeq !== seq) return null;
      var dpr = window.devicePixelRatio || 1, wrap = document.getElementById('lab-wrap'), w1 = pg.getViewport({ scale: 1 }).width, fit = Math.max(0.5, Math.min(3, ((wrap ? wrap.clientWidth : 600) - 18) / w1)), vp = pg.getViewport({ scale: fit * me.scale });
      var cv = document.getElementById('lab-canvas'); if (!cv) return null;
      cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr);
      cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
      vp0 = vp; me.vp = vp;
      me.renderTask = pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null });
      return me.renderTask.promise;
    }).then(function () { if (me.renderSeq !== seq || !vp0) return; me.vp = vp0; highlight(box || (me.hlBox && me.page === n ? me.hlBox : null)); drawBands(); }, function () { /* a newer draw replaced this one */ });
  }
  function highlight(box) {
    var hl = document.getElementById('lab-hl'); cur.hlBox = box;
    if (!hl) return;
    if (!box || !cur.vp) { hl.hidden = true; return; }
    var r = cur.vp.convertToViewportRectangle([box.x1 - 3, box.y1 - 2, box.x2 + 3, box.y2 + 2]);
    var x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]), w = Math.abs(r[2] - r[0]), h = Math.abs(r[3] - r[1]);
    hl.style.left = x + 'px'; hl.style.top = y + 'px'; hl.style.width = w + 'px'; hl.style.height = h + 'px'; hl.hidden = false;
    var wrap = document.getElementById('lab-wrap');
    if (wrap && cur.mode === 'walk') wrap.scrollTop = Math.max(0, y - wrap.clientHeight / 2 + h / 2);
  }

  /* ---- save ---- */
  function savable(r) { return r.on && r.name.trim() && String(r.value).trim() && (!cur.walk || cur.walk.ok[r.page]); }

  /* ================= reading report: what was read right, what the person had to correct ================= */
  function pick(o) { var x = {}; ['name', 'value', 'unit', 'ref', 'method'].forEach(function (f) { x[f] = String(o[f] == null ? '' : o[f]).replace(/\s+/g, ' ').trim().slice(0, 70); }); return x; }
  function finalMeta() { var d = document.getElementById('lab-date'), l = document.getElementById('lab-lab'); return { date: d ? d.value : (cur.meta.date || ''), lab: l ? l.value.trim() : (cur.meta.lab || '') }; }
  /* when the date was not found: the lines near the top that look like they carry a date, reduced to their shape
     (label words kept; months become MMM; every other word, and all digits, become shapes) so the layout can be learned from, not the person */
  var DL_WORDS = /^(date|dated|collected|collection|reported|report|registered|received|sample|sampled|on|at|time|generated|printed|released|approved|booked|booking|visit|drawn|of|and)$/i;
  var DL_MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*$/i;
  function maskDateLine(line) {
    return line.split(/(\s+)/).map(function (tok) {
      if (/^\s*$/.test(tok)) return tok;
      var w = tok.replace(/[:.,;]+$/, ''), tail = tok.slice(w.length);
      if (DL_WORDS.test(w)) return tok; if (DL_MONTH.test(w)) return 'MMM' + tail;
      return shapeOf(tok);
    }).join('').slice(0, 90);
  }
  function dateLines() {
    var out = [], seen = {}, rx = /date|collected|collection|reported|registered|received|generated|printed|released|\b\d{1,2}[\/\-. ]\d{1,2}[\/\-. ]\d{2,4}\b|\b\d{1,2}(st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+\d{2,4}\b/i;
    (cur.pages || []).slice(0, 3).forEach(function (pg) { pg.rows.forEach(function (r) {
      var line = r.cells.map(function (c) { return c.text; }).join(' ').replace(/\s+/g, ' ').trim();
      if (!rx.test(line) || line.length > 160) return;
      var m = maskDateLine(line); if (!seen[m] && out.length < 8) { seen[m] = 1; out.push('page ' + pg.page + ': ' + m); }
    }); });
    return out;
  }
  function makeAudit() {
    if (!cur || !cur.first) return null;
    var f = cur.first, fm = finalMeta(), A = { v: 1, at: new Date().toISOString().slice(0, 10), kind: cur.kind, npages: cur.pages ? cur.pages.length : 0, lab: { g: f.lab || '', f: fm.lab || '' }, date: { g: f.date || '', f: fm.date || '', src: f.dsrc || '', line: f.dline || '', stale: cur.staleDate || '' }, pages: [], cols: [], rows: [], cut: 0 };
    (cur.cls || []).forEach(function (c) { A.pages.push({ p: c.page, g: f.kinds[c.page] || 'text', f: c.kind, ts: c.table || 0, rs: c.reason || '', ti: String(c.title || '').slice(0, 70) }); });
    if (!A.date.g) A.dl = dateLines();
    var oc = (cur.pages || []).filter(function (q) { return q.ocr; });
    var ptn = (cur.pages || []).filter(function (q) { return q.pictureText; }).length; if (ptn) A.pictureText = ptn;
    try {
      var nm = (cur.rows || []).map(function (r) { return String(r.name || '').toLowerCase().replace(/\s+/g, ' '); }), un = [];
      (cur.pages || []).forEach(function (pg) { if (cur.sel.indexOf(pg.page) < 0) return; pg.rows.forEach(function (r) {
        var line = r.cells.map(function (c) { return c.text; }).join(' | ').replace(/\s+/g, ' ').trim(), f = String(r.cells[0] && r.cells[0].text || '').toLowerCase().replace(/\s+/g, ' ').trim();
        if (!/\d|absent|present|nil|trace|clear/i.test(line) || line.length > 120 || !f) return;
        if (nm.some(function (n) { return n && (n.indexOf(f) === 0 || f.indexOf(n) === 0); })) return;
        if (un.length < 25) un.push(pg.page + ': ' + line);
      }); });
      if (un.length) A.unread = un;
    } catch (e) {}
    if (oc.length) { var ow = 0, os = 0, ol = 0; oc.forEach(function (q) { ow += q.ocr.words; os += q.ocr.conf * q.ocr.words; ol += q.ocr.low; }); A.ocr = { n: oc.length, conf: ow ? Math.round(os / ow) : 0, low: ol, words: ow }; }
    var vfN = 0, vfC = 0; cur.rows.forEach(function (r) { if (r.vf) { vfN++; if (r.o && String(r.o.value || '').replace(/\s+/g, ' ').trim() !== String(r.value || '').replace(/\s+/g, ' ').trim()) vfC++; } }); if (vfN) A.vf = { n: vfN, c: vfC };
    if (cur.fromImage) A.img = true;
    if (cur.ocrFailed) A.ocrFail = true;
    var c0 = f.cols || {}, c1 = cur.cols || {};
    ['name', 'value', 'unit', 'ref', 'method'].forEach(function (k) { var a = c0[k], b = c1[k]; if ((a == null) !== (b == null) || (a != null && Math.abs(a - b) > 6)) A.cols.push(k); });
    cur.rows.forEach(function (r) {
      var o = r.o;
      if (!r.box || !o) { if (String(r.name).trim() || String(r.value).trim()) A.rows.push({ s: 'added', pn: r.panel || '', pg: r.page, an: r.analyte || '', c: pick(r) }); return; }
      if (!o.on && !r.on) { A.rows.push({ s: 'aside', pn: o.panel, pg: r.page, o: pick(o), why: o.why }); return; }
      if (!o.on && r.on) { A.rows.push({ s: 'restored', pn: r.panel || o.panel, pg: r.page, an: r.analyte || '', c: pick(r), why: o.why }); return; }
      if (o.on && !r.on) { A.rows.push({ s: 'removed', pn: o.panel, pg: r.page, an: r.analyte || '', o: pick(o) }); return; }
      var ch = ['name', 'value', 'unit', 'ref', 'method'].filter(function (k) { return String(o[k] || '').replace(/\s+/g, ' ').trim() !== String(r[k] || '').replace(/\s+/g, ' ').trim(); });
      if (!ch.length) A.rows.push({ s: 'ok', pn: r.panel || o.panel, pg: r.page }); else A.rows.push({ s: 'fix', pn: r.panel || o.panel, pg: r.page, an: r.analyte || '', o: pick(o), c: pick(r), ch: ch });
    });
    var keepN = 0; A.rows = A.rows.filter(function (x) { if (x.s === 'ok') return true; if (keepN < 120) { keepN++; return true; } A.cut++; return false; });
    return A;
  }
  var KIND_WORD = { results: 'a results page', text: 'not results (skipped)', findings: 'a written report' };
  function dateDiff(g, f) {
    var a = String(g).split('-').map(Number), b = String(f).split('-').map(Number); if (a.length !== 3 || b.length !== 3 || a.some(isNaN) || b.some(isNaN)) return 'could not compare';
    if (a[0] === b[0] && a[1] === b[2] && a[2] === b[1]) return 'day and month swapped';
    if (a[0] !== b[0]) return a[1] === b[1] && a[2] === b[2] ? 'different year' : 'different year and day or month';
    var days = Math.round(Math.abs(Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000);
    return a[1] !== b[1] ? 'different month, ' + days + ' days apart' : 'same month, ' + days + ' day' + (days === 1 ? '' : 's') + ' apart';
  }
  function rrText(A, full) {
    var out = [], q = function (v) { return '“' + v + '”'; };
    var an = function (k) { var a = k ? analyteByKey(k) : null; return a ? a.name : ''; };
    var fv = function (f, v, key) {
      v = String(v == null ? '' : v); if (!v) return '(empty)';
      if (full) return q(v);
      if (f === 'name') { var m = LabParse.matchAnalyte(v); return m ? q(m.name) : '[' + shapeOf(v) + ']'; }
      if (f === 'unit') return LabParse.isUnitOk(v, key ? analyteByKey(key) : null) ? q(v) : '[' + shapeOf(v) + ']';
      if (f === 'method') return v.length <= 40 ? q(v) : '[' + shapeOf(v) + ']';
      if (f === 'ref') return LabParse.proseRef(v) || v.length > 60 ? '[' + shapeOf(v).slice(0, 60) + ']' : q(v);
      return '[' + shapeOf(v) + ']';
    };
    var rowLine = function (o, key) { return ['name', 'value', 'unit', 'ref'].map(function (f) { return f + ' ' + fv(f, o[f], key); }).join(', '); };
    var cnt = { ok: 0, fix: 0, removed: 0, restored: 0, aside: 0, added: 0 }; A.rows.forEach(function (r) { cnt[r.s]++; });
    var read = cnt.ok + cnt.fix + cnt.removed;
    out.push('READING REPORT: how well the page read my lab report');
    out.push('Made in your browser on ' + A.at + ' (labs page ' + TOOL_VERSION + '). Nothing has been sent anywhere. Read it, change or delete anything you like, then send it to us yourself.');
    out.push(full ? 'This version includes the actual test names, values and ranges of the rows that needed attention.' : 'This version shows only the shape of names, values and ranges for the rows that needed attention (capital letters become A, small letters a, digits 9).');
    out.push('');
    out.push('Anything you want to tell us (optional):');
    out.push('');
    out.push('');
    out.push('SUMMARY');
    out.push('File: ' + (A.kind === 'pdf' ? (A.img ? 'picture' : 'PDF, ' + A.npages + ' page' + (A.npages === 1 ? '' : 's')) : A.kind === 'image' ? 'photo (no text to read)' : 'typed by hand'));
    if (A.pictureText) out.push('Text came from a hidden text layer over a picture on ' + A.pictureText + ' page' + (A.pictureText === 1 ? '' : 's') + ' (typed by another program\'s OCR), so its numbers were held to the same checks as a picture.');
    if (A.ocr) out.push('Text came from a picture (OCR) on ' + A.ocr.n + ' page' + (A.ocr.n === 1 ? '' : 's') + ': average confidence ' + A.ocr.conf + '%, ' + A.ocr.low + ' of ' + A.ocr.words + ' words under 60%.');
    if (A.unread && A.unread.length) { out.push('Lines on results pages that were not read as rows: ' + A.unread.length + (full ? ' (words that are not test or result words are hidden):' : ' (turn on the actual-text option to see their shapes)')); if (full) A.unread.forEach(function (u) { out.push('  page ' + u.replace(/\d{4,}/g, 'xxxx').replace(/[A-Za-z]{3,}/g, function (w) { return /^(absent|present|nil|trace|clear|hpf|lpf|microscopy|strip|method|normal|negative|positive)$/i.test(w) || (LabParse.matchAnalyte(w)) ? w : w.replace(/./g, 'x'); })); }); }
    if (A.vf) out.push('Numbers from the picture that the reader was unsure of or read two ways: ' + A.vf.n + '; you changed ' + A.vf.c + ' of them.');
    if (A.ocrFail) out.push('The OCR tool did not start on this device, so a picture could not be read.');
    var same = function (x, y) { return String(x || '').trim().toLowerCase() === String(y || '').trim().toLowerCase(); };
    var meta = function (label, g, f) { return label + ': ' + (same(g, f) ? (g ? 'read correctly' : 'not found, and none entered') + (full && g ? ' (' + g + ')' : '') : g ? 'read as ' + (full ? q(g) : 'something else') + ', you changed it' + (full ? ' to ' + q(f) : '') : 'not found, you entered it'); };
    out.push(meta('Lab name', A.lab.g, A.lab.f));
    var dl0 = meta('Report date', A.date.g, A.date.f);
    if (A.date.g && A.date.f && !same(A.date.g, A.date.f)) dl0 = 'Report date: the page read ' + (full ? q(A.date.g) + ' and you changed it to ' + q(A.date.f) : 'a different date (' + dateDiff(A.date.g, A.date.f) + '), you changed it');
    if (!A.date.g && A.date.f) dl0 = 'Report date: not found in the report text; ' + (A.date.src === 'name' ? 'it came from the file name, saved by an earlier version' : 'you typed it');
    out.push(dl0);
    if (A.date.stale) out.push('  The date saved when the file was added (' + (A.date.src === 'name' ? 'taken from the file name by an earlier version' : A.date.src === 'text' ? 'read by an earlier version' : 'source not recorded') + ') differed from the date in the report, so the report\u2019s date was used.' + (full ? ' Saved earlier: ' + q(A.date.stale) + '.' : ''));
    if (A.date.g && A.date.line) out.push('  The page took its date from a line shaped like: ' + A.date.line);
    if (A.dl && A.dl.length) { out.push('  Lines near the top that look like they carry a date (shape only: digits, months and other words are masked):'); A.dl.forEach(function (x) { out.push('    ' + x); }); }
    else if (!A.date.g) out.push('  No line near the top looked like it carried a date.');
    var pc = A.pages.filter(function (p) { return p.g !== p.f; }), res = A.pages.filter(function (p) { return p.g === 'results'; }).length;
    out.push('Pages: ' + A.pages.length + ' looked at, ' + res + ' guessed as results pages, ' + pc.length + ' changed by you');
    pc.forEach(function (p) { out.push('  Page ' + p.p + ': guessed ' + (KIND_WORD[p.g] || p.g) + ', you made it ' + (KIND_WORD[p.f] || p.f)); });
    A.pages.filter(function (p) { return p.g !== 'results' && p.f !== 'results'; }).forEach(function (p) {
      out.push('  Page ' + p.p + ' was not read as results: ' + (p.rs || (p.ts ? '' : 'no line had both a number and a unit or range')) + ' (lines with a number and a unit or range: ' + (p.ts || 0) + (p.ti ? '; title ' + (full ? q(p.ti) : '[' + shapeOf(p.ti) + ']') : '') + ')');
    });
    out.push('Columns: ' + (A.cols.length ? 'you corrected the ' + A.cols.join(', ') + ' column' + (A.cols.length === 1 ? '' : 's') : 'no correction needed'));
    out.push('Rows read as results: ' + read + (read ? '. Right as read: ' + cnt.ok + ' (' + Math.round(cnt.ok * 100 / read) + '%)' : ''));
    out.push('  Corrected by you: ' + cnt.fix + ' | Not results, removed by you: ' + cnt.removed + ' | Put back by you after the page set them aside: ' + cnt.restored + ' | Added by you: ' + cnt.added + ' | Set aside by the page and left aside: ' + cnt.aside);
    out.push('');
    out.push('BY SECTION (as printed on the report)');
    var order = [], by = {};
    A.rows.forEach(function (r) { var k = r.pn || '(no heading)'; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(r); });
    order.forEach(function (k) {
      var rs = by[k], c = { ok: 0, fix: 0, removed: 0 }, pg = {}; rs.forEach(function (r) { if (c[r.s] !== undefined) c[r.s]++; pg[r.pg] = 1; });
      var n = c.ok + c.fix + c.removed, pgs = Object.keys(pg).join(', ');
      out.push(k + ' (page ' + pgs + '): ' + (n ? n + ' row' + (n === 1 ? '' : 's') + ' read, ' + c.ok + ' right' + (c.fix ? ', ' + c.fix + ' corrected' : '') + (c.removed ? ', ' + c.removed + ' not results' : '') : 'no rows read') + (c.fix + c.removed === 0 && n ? ' - read correctly' : ''));
      rs.forEach(function (r) {
        if (r.s === 'fix') out.push('  Corrected: ' + (full ? q(r.c.name) : fv('name', r.o.name)) + ' - ' + r.ch.map(function (f) { return f + ' was ' + fv(f, r.o[f], r.an) + ', now ' + fv(f, r.c[f], r.an); }).join('; '));
        else if (r.s === 'removed') out.push('  Not a result (you removed it): ' + rowLine(r.o, r.an));
        else if (r.s === 'restored') out.push('  The page set this aside' + (r.why ? ' (' + r.why + ')' : '') + ', you put it back: ' + rowLine(r.c, r.an));
        else if (r.s === 'added') out.push('  Added by you (the page missed it): ' + rowLine(r.c, r.an));
      });
      var as = rs.filter(function (r) { return r.s === 'aside'; });
      if (as.length) {
        var why = {}; as.forEach(function (r) { var w = r.why || 'no reason given'; why[w] = (why[w] || 0) + 1; });
        out.push('  Set aside by the page and left aside: ' + as.length + ' (' + Object.keys(why).map(function (w) { return w + (why[w] > 1 ? ' x' + why[w] : ''); }).join('; ') + ')');
        if (full) as.slice(0, 12).forEach(function (r) { out.push('    ' + rowLine(r.o, '')); });
      }
    });
    if (!order.length) out.push('(no rows)');
    if (A.cut) out.push('(' + A.cut + ' more rows needing attention are not listed)');
    return out.join('\n');
  }
  function openReadingReport(A, back) {
    if (!A) return;
    var dirty = false, fromList = back === renderList || !cur;
    main.innerHTML = '<div class="lab-hero"><h1>Reading report</h1><p class="lede">This shows which parts of the report were read correctly and where you had to correct something. Everything that would be shared is in the box below. Edit it, or delete lines, as you like. Nothing is sent from this page: copy it or download it and send it to us yourself.</p></div>' +
      '<div class="note-block"><label class="lab-rr-opt"><input type="checkbox" id="lab-rr-full"> Include the actual test names, values and ranges of the rows that needed attention (off: only their shapes)</label>' +
      '<textarea id="lab-rr-text" class="lab-rr-text" rows="28" spellcheck="false" aria-label="Reading report, you can edit it"></textarea>' +
      '<div class="lab-binder-act"><button type="button" class="btn" id="lab-rr-copy">Copy report</button> <button type="button" class="btn secondary" id="lab-rr-dl">Download as .txt</button> <button type="button" class="btn secondary" id="lab-rr-back">' + (fromList ? 'Back to my reports' : 'Back to the check') + '</button>' + (fromList ? '' : ' <button type="button" class="btn secondary" id="lab-rr-home">My lab reports</button>') + '</div><p id="lab-rr-msg" class="lab-msg" role="status"></p></div>';
    var ta = document.getElementById('lab-rr-text'), box = document.getElementById('lab-rr-full'), say = function (t) { document.getElementById('lab-rr-msg').textContent = t; };
    ta.value = rrText(A, false);
    ta.addEventListener('input', function () { dirty = true; });
    box.addEventListener('change', function () {
      if (dirty && !confirm('Changing this replaces the edits you made in the box. Continue?')) { box.checked = !box.checked; return; }
      ta.value = rrText(A, box.checked); dirty = false;
    });
    document.getElementById('lab-rr-copy').addEventListener('click', function () {
      var t = ta.value, sel = function () { ta.focus(); ta.select(); say('Selected. Copy it with your keyboard or menu.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { say('Copied. This is exactly what is in the box.'); }, sel); else sel();
    });
    document.getElementById('lab-rr-dl').addEventListener('click', function () {
      var u = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' })), a = document.createElement('a'); a.href = u; a.download = 'reading-report-' + A.at + '.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); say('Downloaded.');
    });
    document.getElementById('lab-rr-back').addEventListener('click', function () { if (back) back(); else renderList(); });
    var hm = document.getElementById('lab-rr-home'); if (hm) hm.addEventListener('click', goHome);
    window.scrollTo(0, 0);
  }
  function wireRR() {
    var b = document.getElementById('lab-rr'); if (!b) return;
    b.addEventListener('click', function () {
      var back = cur.mode === 'walk' ? function () { openWalk(cur); cur.walk.stage = 'finish'; paintWalk(); } : function () { openReview(cur); };
      openReadingReport(makeAudit(), back);
    });
  }
  function save() {
    var date = document.getElementById('lab-date').value, labName = document.getElementById('lab-lab').value.trim().slice(0, 60);
    var keep = cur.rows.filter(savable);
    var sm = document.getElementById('lab-save-msg');
    if (!keep.length) { sm.textContent = 'Nothing to save yet. Add at least one value with a name and result.'; return; }
    if (!date) { sm.textContent = 'Add the report date first. It lets the page show how your values change over time.'; document.getElementById('lab-date').focus(); return; }
    var L = labs();
    var rep0 = cur.replace || null;
    if (!rep0 && !cur.dupOK) {
      var twin = dupOf(date, valSig(keep.map(function (r) { return { k: r.analyte, n: r.name, v: r.value, u: r.unit }; })), null);
      if (twin) {
        askChoice('You already have this report', 'A report dated <b>' + esc(fmtDate(date)) + '</b> with the same ' + twin.n + ' values is already in My reports' + (twin.lab ? ' (' + esc(twin.lab) + ')' : '') + '. Adding it again would only repeat the same numbers.', 'Add it anyway', 'Do not add it').then(function (go) {
          if (go) { cur.dupOK = true; save(); return; }
          cur = null; view = 'reports'; renderList(); msg('Not added: you already have this report (same date, same values).'); window.scrollTo(0, 0);
        });
        return;
      }
    }
    if (L.results.filter(function (x) { return !rep0 || x.r !== rep0.id; }).length + keep.length > MAX_RESULTS) { sm.textContent = 'That is more values than can be kept in one list. Remove an older report first.'; return; }
    var id = rep0 ? rep0.id : uid(), audit = makeAudit(), heads = [], hs = {};
    if (rep0) { L.reports = L.reports.filter(function (x) { return x.id !== rep0.id; }); L.results = L.results.filter(function (x) { return x.r !== rep0.id; }); }
    String(rep0 && rep0.h || '').split(' \u00b7 ').concat(keep.map(function (r) { return r.panel || ''; })).forEach(function (h) { h = h.trim().slice(0, 40); if (h && !hs[h.toLowerCase()]) { hs[h.toLowerCase()] = 1; heads.push(h); } });
    keep.forEach(function (r) {
      var key = r.analyte || '', nm = r.name.trim().slice(0, 80);
      // the same test on the same date replaces the earlier copy
      L.results = L.results.filter(function (x) { return !(x.d === date && (key ? x.k === key : x.n === nm)); });
      L.results.push({ r: id, p: String(r.panel || '').trim().slice(0, 40), m: String(r.method || '').trim().slice(0, 60), k: key, n: nm, v: String(r.value).trim().slice(0, 30), u: String(r.unit || '').trim().slice(0, 30), f: String(r.ref || '').trim().slice(0, 120), s: r.status || '', b: r.band || '', g: r.flag === 'bold' ? 'bold' : '', d: date });
    });
    L.reports.forEach(function (q) { if (q.n > 0) q.n = L.results.filter(function (x) { return x.r === q.id; }).length; });   /* a same-day copy replaced in an earlier report: keep its count true */
    L.reports.push({ id: id, date: date, lab: labName, n: keep.length, t: reportTopics().slice(0, 120), pg: cur && cur.pages ? cur.pages.length : (rep0 && rep0.pg) || 0, h: heads.slice(0, 10).join(' \u00b7 ').slice(0, 200), ds: cur.first && cur.first.date && cur.first.date === date ? 'text' : (rep0 && rep0.ds === 'name' && rep0.date === date ? 'name' : 'typed'), a: audit || undefined, rv: TOOL_VERSION });
    if (cur && cur.file) LabBinder.put(id, cur.file);
    persist();
    renderList();
    msg('Saved ' + keep.length + ' value' + (keep.length > 1 ? 's' : '') + '. Kept in this browser; save a .kylt copy to back them up.');
  }


  /* ================= moving around: a way back to the main page from every screen, and which version this is ================= */
  function goHome() {
    if (cur && !document.getElementById('lab-keep') && !confirm('Leave without saving? What you have checked on this report has not been saved yet.')) return;
    view = 'reports'; renderList(); window.scrollTo(0, 0);
  }
  function refreshNow() {
    if (cur && !confirm('Refresh now? A report you are checking and have not saved will be lost. Reports already saved stay in this browser.')) return;
    try { location.replace(location.pathname + '?r=' + Date.now()); } catch (e) { location.reload(); }
  }
  /* last line of defence: an unexpected failure shows one calm message and never touches saved reports */
  var lastCrash = 0;
  function installSafetyNet() {
    function note(ev) {
      var now = Date.now(); if (now - lastCrash < 15000) return; lastCrash = now;
      try { if (window.console) console.error(ev && (ev.reason || ev.error || ev.message) || ev); } catch (e) { /* nothing to do */ }
      try { toast('Something did not work as expected. Your saved reports are safe. If this was a new report, add it again.'); } catch (e) { /* the page itself is still usable */ }
    }
    window.addEventListener('unhandledrejection', note);
    window.addEventListener('error', function (ev) { if (ev && ev.filename && !/\/js\/labs/.test(ev.filename)) return; note(ev); });
  }
  function initFooter() {
    var el = document.getElementById('lab-ver'); if (!el) return;
    el.innerHTML = 'Version <strong>' + TOOL_VERSION + '</strong> <span id="lab-ver-state"></span> &middot; <a href="#" id="lab-refresh">Refresh to the latest version</a> &middot; <a href="#" id="lab-reset" class="lb-danger">Reset data</a>';
    document.getElementById('lab-refresh').addEventListener('click', function (e) { e.preventDefault(); refreshNow(); });
    document.getElementById('lab-reset').addEventListener('click', function (e) { e.preventDefault(); resetData(); });
    try {
      fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
        t = String(t).trim().split(/\s+/)[0]; var st = document.getElementById('lab-ver-state'); if (!t || !st) return;
        st.textContent = t === TOOL_VERSION ? '(this is the latest)' : '(a newer version, ' + t + ', is available: press Refresh)'; st.className = t === TOOL_VERSION ? 'lb-ok' : 'lb-new';
      }).catch(function () {});
    } catch (e) {}
    var ti = document.querySelector('.lb-title');
    if (ti) { ti.style.cursor = 'pointer'; ti.setAttribute('role', 'link'); ti.setAttribute('tabindex', '0'); ti.setAttribute('title', 'Home'); ti.addEventListener('click', function () { navTo('home'); }); ti.addEventListener('keydown', function (e) { if (e.key === 'Enter') navTo('home'); }); }
    Array.prototype.forEach.call(document.querySelectorAll('.lb-nl'), function (b) { b.addEventListener('click', function () { navTo(b.getAttribute('data-nav')); }); });
  }
  /* every screen except the main one gets a way back at the top; a note about the date sits under the date field */
  new MutationObserver(function () {
    paintNav();
    if (fileStop && !document.getElementById('lw-file')) { fileStop(); fileStop = null; }
    if (main.querySelector('.lab-hero') && !document.getElementById('lab-keep') && !main.querySelector('.lab-crumb')) {
      var nav = document.createElement('nav'); nav.className = 'lab-crumb'; nav.setAttribute('aria-label', 'Navigation');
      nav.innerHTML = '<button type="button" class="lab-crumb-btn" id="lab-home">&lsaquo; My lab reports</button>';
      main.insertBefore(nav, main.firstChild); document.getElementById('lab-home').addEventListener('click', goHome);
    }
    var di = document.getElementById('lab-date');
    if (cur && cur.dateNote && di && di.parentNode && !document.getElementById('lab-datenote')) {
      var p = document.createElement('p'); p.id = 'lab-datenote'; p.className = 'lab-when lab-datenote'; p.textContent = cur.dateNote; di.parentNode.appendChild(p);
    }
  }).observe(main, { childList: true, subtree: true });

  LabBinder.loadMeta().then(function (m) {
    if (m && m.labs) state.labs = m.labs;
    try { cleanState(); tidyPanels(); } catch (e) { if (window.console) console.error(e); state.labs = { reports: [], results: [] }; }
    renderList(); initFooter(); installSafetyNet();
  });
})();
