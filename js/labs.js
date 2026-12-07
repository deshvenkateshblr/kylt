/* Lab binder: add a report, check the values it finds beside the page, keep them in one place.
   Stand-alone: needs only data.labs.js, pdf.js, fflate, labs-binder.js, labs-parse.js. The file is read in this browser and is never
   uploaded. The confirmed values and the original files are kept in this browser (IndexedDB) and travel in a .kylt bundle. */
(function () {
  var state = { labs: { reports: [], results: [] } };
  var main = document.getElementById('main-content');
  var sex = null; // never set: ranges come only from the report itself
  function rsex() { return (cur && cur.meta && cur.meta.sex) || null; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var STATUS = { normal: 'In range', borderline: 'Borderline', low: 'Low', high: 'High', abnormal: 'Check', '': 'No range' };
  var MAX_RESULTS = 1400;
  var cur = null;   // report being reviewed: { rows, meta, pdf, page, scale, kind, imgUrl }

  function labs() { state.labs = state.labs || { reports: [], results: [] }; state.labs.reports = state.labs.reports || []; state.labs.results = state.labs.results || []; return state.labs; }
  function persist() { LabBinder.saveMeta({ labs: state.labs }); }
  function analyteByKey(k) { return (window.LAB_ANALYTES || []).filter(function (a) { return a.key === k; })[0] || null; }
  function fmtDate(iso) { if (!iso) return 'undated'; var p = iso.split('-'); var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][(+p[1] || 1) - 1]; return (+p[2]) + ' ' + m + ' ' + p[0]; }
  function badge(s) { return '<span class="lab-badge lab-' + (s || 'none') + '">' + STATUS[s || ''] + '</span>'; }
  var SHORT = { normal: 'OK', borderline: 'Border', low: 'Low', high: 'High', abnormal: 'Abn', '': '\u2014' };
  function sexDep(r) { return !r.status && /\b(fe)?male\b/i.test(r.ref || ''); }
  function rbadge(r) { return sexDep(r) ? '<span class="lab-badge lab-none" title="This range depends on sex and the report does not say which applies, so no status is given.">See report</span>' : badge(r.status); }
  function tbadge(r) { return sexDep(r) ? '<span class="lab-badge lab-none" title="This range depends on sex and the report does not say which applies, so no status is given.">See</span>' : '<span class="lab-badge lab-' + (r.status || 'none') + '" title="' + esc(STATUS[r.status || ''] || '') + '">' + SHORT[r.status || ''] + '</span>'; }
  function uid() { return 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  /* ================= list view ================= */
  function renderList() {
    cur = null;
    var L = labs(), res = L.results;
    var byKey = {};
    res.forEach(function (r) { var k = r.k || ('n:' + (r.n || '').toLowerCase()); (byKey[k] = byKey[k] || []).push(r); });
    var groups = {}, flagged = [];
    Object.keys(byKey).forEach(function (k) {
      var list = byKey[k].slice().sort(function (a, b) { return (b.d || '').localeCompare(a.d || ''); });
      var a = analyteByKey(list[0].k), g = list[0].p || (a ? a.group : 'Other');
      (groups[g] = groups[g] || []).push({ a: a, list: list });
      if (list[0].s && list[0].s !== 'normal') flagged.push({ a: a, r: list[0] });
    });
    var html = '<div class="lab-hero"><h1>My lab reports</h1>' +
      '<p class="lede">Keep all your lab reports in one place: add the files with their dates, then save everything as one .kylt file. You can also have a report read so its values are listed and compared with the range printed on it. Reports are handled here in your browser and are never uploaded. ' +
      'The values you confirm and the original file stay in this browser only. To keep a copy or move them to another device, save a <strong>.kylt</strong> bundle (values and files together) below.</p></div>' +
      '<div class="note-block lab-keep" id="lab-keep"><span class="k">1. Add your reports</span>' +
      '<p style="margin:6px 0 12px;font-size:14px;">Pick one or more report files (PDF or photo) and give each a date. They are kept together in this browser, no values are read.</p>' +
      '<label class="btn" for="lab-keep-file" id="lab-keep-btn">Choose report files</label>' +
      '<input type="file" id="lab-keep-file" multiple accept="application/pdf,image/*" style="position:absolute;left:-9999px;" aria-label="Choose report files to keep">' +
      '<div id="lab-keep-list"></div><p id="lab-keep-msg" class="lab-msg" role="status"></p>' +
      (labs().reports.length ? '<div class="lab-topsave"><strong>2. Save your binder</strong> <span class="lab-when">' + labs().reports.length + ' report' + (labs().reports.length === 1 ? '' : 's') + ' kept here</span> <button type="button" class="btn" id="lab-top-save">Save all as .kylt</button><p id="lab-top-msg" class="lab-msg" role="status"></p></div>' : '') + '</div>' +
      '<div class="note-block lab-add" id="lab-add"><span class="k">Or read the values from a report</span>' +
      '<p style="margin:6px 0 12px;font-size:14px;">A PDF from your lab works best. For a photo or scan, you can see the page and type the values in.</p>' +
      '<label class="btn" for="lab-file" id="lab-file-btn">Choose a PDF or photo</label>' +
      '<input type="file" id="lab-file" accept="application/pdf,image/*" style="position:absolute;left:-9999px;" aria-label="Choose a lab report PDF or photo">' +
      ' <button type="button" class="btn secondary" id="lab-manual">Type values by hand</button>' +
      ' <button type="button" class="btn secondary" id="lab-open-kylt">Open a .kylt bundle</button>' +
      '<input type="file" id="lab-kylt-file" style="position:absolute;left:-9999px;" aria-label="Open a .kylt bundle">' +
      '<p id="lab-msg" class="lab-msg" role="status"></p></div>';
    if (!res.length && !labs().reports.length) {
      html += '<p class="lede" style="color:var(--muted);">No lab results saved yet.</p>';
    } else {
      if (flagged.length) {
        html += '<div class="note-block lab-flagged" id="lab-flagged"><span class="k">Worth raising with your doctor</span><ul class="lab-flag-list">' +
          flagged.map(function (f) { return '<li><strong>' + esc(f.a ? f.a.name : f.r.n) + '</strong> ' + esc(f.r.v) + ' ' + esc(f.r.u || '') + ' ' + badge(f.r.s) + ' <span class="lab-when">' + esc(fmtDate(f.r.d)) + '</span></li>'; }).join('') +
          '</ul><p class="lab-fine">These are the latest values that fall outside the range printed on the report. They are not a diagnosis.</p></div>';
      }
      Object.keys(groups).sort().forEach(function (g) {
        html += '<h2 class="lab-group">' + esc(g) + '</h2><div class="lab-cards">';
        groups[g].sort(function (x, y) { return (x.a ? x.a.name : x.list[0].n).localeCompare(y.a ? y.a.name : y.list[0].n); }).forEach(function (it) {
          var r = it.list[0], a = it.a, note = '';
          if (a) note = (r.s === 'low' ? a.low : r.s === 'high' || r.s === 'borderline' ? a.high : '');
          html += '<article class="lab-card"><div class="lab-card-top"><strong>' + esc(a ? a.name : r.n) + '</strong>' + badge(r.s) + '</div>' +
            '<div class="lab-val">' + esc(r.v) + ' <span class="lab-unit">' + esc(r.u || '') + '</span></div>' +
            '<div class="lab-ref">' + (r.f ? 'Range on report: ' + esc(r.f) + (r.b ? ' (' + esc(r.b) + ')' : '') : 'No range on report') + (r.m ? ' &middot; ' + esc(r.m) : '') + ' &middot; ' + esc(fmtDate(r.d)) + '</div>' +
            (it.list.length > 1 ? '<div class="lab-trend">Earlier: ' + it.list.slice(1, 5).map(function (e) { return esc(e.v) + ' (' + esc(fmtDate(e.d)) + ')'; }).join(' &middot; ') + '</div>' : '') +
            (a ? '<details class="lab-more"><summary>What this is</summary><p>' + esc(a.what) + '</p>' + (note ? '<p>' + esc(note) + '</p>' : '') + '</details>' : '') + '</article>';
        });
        html += '</div>';
      });
      html += '<h2 class="lab-group">Reports you added</h2><div id="lab-binder"></div>' +
        '<p class="lab-fine">General information, not medical advice. Ranges are the ones printed on your own report. A doctor reads results with your history.</p>';
    }
    main.innerHTML = html;
    document.getElementById('lab-file').addEventListener('change', onFile);
    document.getElementById('lab-keep-file').addEventListener('change', onKeepFiles); paintKeep();
    var ts = document.getElementById('lab-top-save'); if (ts) ts.addEventListener('click', function () { saveBundle(labs().reports.slice(), true, function (t) { var m = document.getElementById('lab-top-msg'); if (m) m.textContent = t; }); });
    document.getElementById('lab-open-kylt').addEventListener('click', function () { document.getElementById('lab-kylt-file').click(); });
    document.getElementById('lab-kylt-file').addEventListener('change', onKylt);
    if (document.getElementById('lab-binder')) paintBinder();
    document.getElementById('lab-manual').addEventListener('click', function () { openReview({ rows: [], meta: { date: '', lab: '' }, kind: 'none' }); });
  }

  /* ================= binder: filter by date and test, save a .kylt, files only ================= */
  var fFrom = '', fTo = '', fText = '', picked = {}, haveFile = {};
  function testNames(id) { var seen = {}, out = []; labs().results.forEach(function (x) { if (x.r === id && !seen[x.n]) { seen[x.n] = 1; out.push(x.n); } }); return out; }
  function matches(r) {
    if (fFrom && (r.date || '') < fFrom) return false;
    if (fTo && (r.date || '') > fTo) return false;
    if (fText) {
      var t = fText.toLowerCase();
      var hay = (r.lab || '') + ' ' + (r.t || '') + ' ' + labs().results.filter(function (x) { return x.r === r.id; }).map(function (x) { var a = analyteByKey(x.k); return x.n + ' ' + (a ? a.name : ''); }).join(' ');
      if (hay.toLowerCase().indexOf(t) < 0) return false;
    }
    return true;
  }
  function monthLabel(k) { if (!k) return 'Undated'; var p = k.split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][(+p[1] || 1) - 1] + ' ' + p[0]; }
  function paintBinder() {
    var host = document.getElementById('lab-binder'); if (!host) return;
    LabBinder.keys().then(function (ks) {
      haveFile = {}; ks.forEach(function (k) { haveFile[k] = 1; });
      var L = labs(), all = L.reports.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      var shown = all.filter(matches);
      shown.forEach(function (r) { if (!(r.id in picked)) picked[r.id] = true; });
      var lastMonth = null, nSel = shown.filter(function (r) { return picked[r.id]; }).length;
      host.innerHTML =
        '<div class="lab-filter"><label>From <input type="date" id="lab-ff" value="' + esc(fFrom) + '"></label>' +
        '<label>To <input type="date" id="lab-ft" value="' + esc(fTo) + '"></label>' +
        '<label>Test or lab <input type="search" id="lab-fx" value="' + esc(fText) + '" placeholder="e.g. HbA1c, lipid" maxlength="40"></label></div>' +
        '<ul class="lab-reports">' + (shown.length ? shown.map(function (r) {
          var mk = (r.date || '').slice(0, 7), head = '';
          if (mk !== lastMonth) { lastMonth = mk; head = '<li class="lab-month" role="presentation">' + esc(monthLabel(mk)) + '</li>'; }
          var names = testNames(r.id), more = names.length > 4 ? ' +' + (names.length - 4) + ' more' : '';
          return head + '<li><label class="lab-pick"><input type="checkbox" data-pick="' + esc(r.id) + '"' + (picked[r.id] ? ' checked' : '') + '> <span><strong>' + esc(fmtDate(r.date)) + '</strong>' + (r.lab ? ' &middot; ' + esc(r.lab) : '') + ' &middot; ' + (r.n ? r.n + ' values' : r.t ? 'written report, no values' : 'file only, values not read') + (r.pg ? ' &middot; ' + r.pg + ' page' + (r.pg === 1 ? '' : 's') : '') +
            '<span class="lab-tests">' + esc(r.t ? r.t + (names.length ? ': ' : '') : '') + esc(names.slice(0, 4).join(', ')) + more + '</span></span></label>' +
            '<span class="lab-li-act">' + (haveFile[r.id] ? '<button type="button" class="refine-back" data-view="' + esc(r.id) + '">View file</button>' : '<span class="lab-when">no file kept</span>') +
            ' <button type="button" class="refine-back" data-del="' + esc(r.id) + '">Remove</button></span></li>';
        }).join('') : '<li><span class="lab-when">No report matches these filters.</span></li>') + '</ul>' +
        '<div class="lab-binder-act"><button type="button" class="btn" id="lab-kylt-save"' + (nSel ? '' : ' disabled') + '>Save ' + nSel + ' as .kylt (values + files)</button> ' +
        '<button type="button" class="btn secondary" id="lab-zip-save"' + (nSel ? '' : ' disabled') + '>Files only (.zip)</button></div>' +
        '<p class="lab-fine">A .kylt bundle contains your report files, which show your name and ID. Share it only with people you trust. To share just the numbers, use the values.csv inside the file. The index.csv inside lists every report by date with its file name, size and a fingerprint. Reports added on another device appear here when you open the .kylt.</p>' +
        '<p id="lab-bmsg" class="lab-msg" role="status"></p>';
      var again = function () { paintBinder(); };
      document.getElementById('lab-ff').addEventListener('change', function (e) { fFrom = e.target.value; again(); });
      document.getElementById('lab-ft').addEventListener('change', function (e) { fTo = e.target.value; again(); });
      document.getElementById('lab-fx').addEventListener('change', function (e) { fText = e.target.value.trim(); again(); });
      host.querySelectorAll('[data-pick]').forEach(function (c) { c.addEventListener('change', function () { picked[c.getAttribute('data-pick')] = c.checked; again(); }); });
      host.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () {
        LabBinder.get(b.getAttribute('data-view')).then(function (rec) { if (!rec) return; var u = URL.createObjectURL(new Blob([rec.bytes], { type: rec.type })); var w = window.open(u, '_blank'); if (!w) location.href = u; setTimeout(function () { URL.revokeObjectURL(u); }, 60000); });
      }); });
      host.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () {
        if (!confirm('Remove this report, its values and the kept file from this browser?')) return;
        var id = b.getAttribute('data-del'), L2 = labs();
        L2.reports = L2.reports.filter(function (r) { return r.id !== id; }); L2.results = L2.results.filter(function (r) { return r.r !== id; });
        LabBinder.del(id).then(function () { persist(); renderList(); });
      }); });
      var chosen = function () { return shown.filter(function (r) { return picked[r.id]; }); };
      var bm = function (t) { var m = document.getElementById('lab-bmsg'); if (m) m.textContent = t; };
      var out = function (withData) { saveBundle(chosen(), withData, bm); };
      document.getElementById('lab-kylt-save').addEventListener('click', function () { out(true); });
      document.getElementById('lab-zip-save').addEventListener('click', function () { out(false); });
    });
  }

  /* build the zip for the chosen reports and hand it to the browser as a download */
  function saveBundle(sel, withData, bm) {
    if (!sel.length) return;
    LabBinder.buildZip(sel, labs().results, withData).then(function (z) {
      var ds = sel.map(function (r) { return r.date || ''; }).filter(Boolean).sort();
      var nm = (withData ? 'lab-binder-' : 'lab-files-') + (ds.length ? ds[0] + (ds.length > 1 && ds[ds.length - 1] !== ds[0] ? '_to_' + ds[ds.length - 1] : '') : 'undated') + (withData ? '.kylt' : '.zip');
      var u = URL.createObjectURL(z.blob), a = document.createElement('a'); a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      bm('Saved ' + nm + ' with ' + z.count + ' file' + (z.count === 1 ? '' : 's') + (z.missing ? '. ' + z.missing + ' report' + (z.missing === 1 ? ' has' : 's have') + ' no file kept on this device, so only its values are in the list.' : '.'));
    }).catch(function () { bm('Could not build the file. Try fewer reports.'); });
  }

  /* ================= simplest path: keep report files with a date, no reading ================= */
  var staged = [];
  function dateFromName(n) {
    var m = String(n || '').match(/(20\d{2})[-_.](\d{2})[-_.](\d{2})/); if (m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31) return m[1] + '-' + m[2] + '-' + m[3];
    return LabParse.isoDate(String(n || '').replace(/\.[A-Za-z0-9]+$/, '').replace(/_/g, '-')) || '';
  }
  /* best effort: the date and lab printed on the first pages of a text PDF; stays blank when not found */
  function peekMeta(file) {
    if (!/pdf/i.test(file.type || file.name) || !window.pdfjsLib) return Promise.resolve({});
    return file.arrayBuffer().then(function (buf) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=3.11.174';
      return pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    }).then(function (pdf) {
      var pages = [], p = Promise.resolve();
      for (var i = 1; i <= Math.min(2, pdf.numPages); i++) (function (n) { p = p.then(function () { return pdf.getPage(n); }).then(function (pg) { return pg.getTextContent(); }).then(function (tc) { pages.push({ page: n, rows: LabParse.rowsFromItems(tc.items) }); }); })(i);
      return p.then(function () { var m = LabParse.extract(pages, null, [], null).meta; return { date: m.date, lab: m.lab, pages: pdf.numPages }; });
    }).catch(function () { return {}; });
  }
  function onKeepFiles(e) {
    var fs = Array.prototype.slice.call(e.target.files || []); e.target.value = ''; if (!fs.length) return;
    var km = document.getElementById('lab-keep-msg'); if (km) km.textContent = 'Looking for the date on each file…';
    Promise.all(fs.map(function (f) { return peekMeta(f).then(function (m) { return { file: f, name: f.name, date: dateFromName(f.name) || m.date || '', lab: m.lab || '', pg: m.pages || 0, guessed: !!(dateFromName(f.name) || m.date) }; }); })).then(function (items) {
      staged = staged.concat(items); if (km) km.textContent = ''; paintKeep();
    });
  }
  function paintKeep() {
    var host = document.getElementById('lab-keep-list'); if (!host) return;
    host.innerHTML = staged.length ? '<ul class="lab-staged">' + staged.map(function (s, i) {
      return '<li><span class="lab-st-name" title="' + esc(s.name) + '">' + esc(s.name) + '</span>' +
        '<label>Report date <input type="date" data-sd="' + i + '" value="' + esc(s.date) + '" required></label>' +
        '<label>Lab (optional) <input type="text" data-sl="' + i + '" value="' + esc(s.lab) + '" maxlength="60"></label>' +
        '<button type="button" class="refine-back" data-sx="' + i + '">Remove</button>' + (s.guessed && s.date ? '<span class="lab-when">date read from the file, please check</span>' : '') + '</li>';
    }).join('') + '</ul><button type="button" class="btn" id="lab-keep-go">Add ' + staged.length + ' report' + (staged.length === 1 ? '' : 's') + ' to my binder</button>' : '';
    host.querySelectorAll('[data-sd]').forEach(function (inp) { inp.addEventListener('change', function () { var s = staged[+inp.getAttribute('data-sd')]; s.date = inp.value; s.guessed = false; }); });
    host.querySelectorAll('[data-sl]').forEach(function (inp) { inp.addEventListener('change', function () { staged[+inp.getAttribute('data-sl')].lab = inp.value.trim().slice(0, 60); }); });
    host.querySelectorAll('[data-sx]').forEach(function (b) { b.addEventListener('click', function () { staged.splice(+b.getAttribute('data-sx'), 1); paintKeep(); }); });
    var go = document.getElementById('lab-keep-go'); if (go) go.addEventListener('click', addStaged);
  }
  function addStaged() {
    var km = document.getElementById('lab-keep-msg'), L = labs();
    var missing = staged.filter(function (s) { return !s.date; });
    if (missing.length) { km.textContent = 'Add a date for ' + (missing.length === 1 ? 'the report' : 'each report') + ' first (' + missing.length + ' without one).'; return; }
    if (L.reports.length + staged.length > 400) { km.textContent = 'That is more reports than one binder can keep.'; return; }
    var items = staged.slice(); staged = [];
    Promise.all(items.map(function (s) {
      return s.file.arrayBuffer().then(function (bytes) {
        var id = uid(); L.reports.push({ id: id, date: s.date, lab: s.lab, n: 0, t: '', pg: s.pg || 0 });
        return LabBinder.put(id, { name: s.name, type: s.file.type || 'application/pdf', bytes: bytes });
      });
    })).then(function () { persist(); renderList(); (function (t) { var m = document.getElementById('lab-keep-msg'); if (m) m.textContent = t; })('Added ' + items.length + ' report' + (items.length === 1 ? '' : 's') + ' to your binder. Save it as a .kylt file below to keep a copy.'); });
  }
  function onKylt(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    LabBinder.readKylt(f).then(function (k) {
      var L = labs(), have = {}; L.reports.forEach(function (r) { have[r.id] = 1; });
      var add = (k.labs.reports || []).filter(function (r) { return r && r.id && !have[r.id]; }), ids = {}; add.forEach(function (r) { ids[r.id] = 1; });
      var res = (k.labs.results || []).filter(function (x) { return ids[x.r]; });
      if (L.results.length + res.length > MAX_RESULTS) { msg('That bundle has more values than can be kept in one list.'); return; }
      add.forEach(function (r) { L.reports.push({ id: String(r.id).slice(0, 30), date: String(r.date || '').slice(0, 10), lab: String(r.lab || '').slice(0, 60), n: +r.n || 0, t: String(r.t || '').slice(0, 120), pg: Math.min(+r.pg || 0, 999) }); });
      res.forEach(function (x) { L.results.push({ r: x.r, p: String(x.p || '').slice(0, 40), m: String(x.m || '').slice(0, 60), k: String(x.k || '').slice(0, 40), n: String(x.n || '').slice(0, 80), v: String(x.v || '').slice(0, 30), u: String(x.u || '').slice(0, 30), f: String(x.f || '').slice(0, 120), s: String(x.s || '').slice(0, 12), b: String(x.b || '').slice(0, 40), d: String(x.d || '').slice(0, 10) }); });
      return Promise.all(Object.keys(k.files).filter(function (id) { return ids[id]; }).map(function (id) { return LabBinder.put(id, k.files[id]); })).then(function () {
        persist(); renderList();
        msg('Added ' + add.length + ' report' + (add.length === 1 ? '' : 's') + ' from the bundle' + (add.length < (k.labs.reports || []).length ? ' (the rest were already here)' : '') + '. They are kept in this browser; save a .kylt copy to back them up.');
      });
    }).catch(function () { msg('That file could not be read. Pick a .kylt file saved from this page.'); });
  }

  /* ================= reading a file ================= */
  function msg(t) { var m = document.getElementById('lab-msg'); if (m) m.textContent = t || ''; }
  function onFile(e) {
    var keep = null;
    var f = e.target.files && e.target.files[0]; if (!f) return;
    if (/^image\//.test(f.type)) {
      f.arrayBuffer().then(function (b) { openReview({ rows: [], meta: { date: '', lab: '' }, kind: 'image', imgUrl: URL.createObjectURL(f), file: { name: f.name, type: f.type, bytes: b } }); });
      return;
    }
    msg('Reading the report in your browser…');
    f.arrayBuffer().then(function (buf) {
      keep = { name: f.name, type: 'application/pdf', bytes: buf.slice(0) };
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=3.11.174';
      return pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    }).then(function (pdf) {
      var pages = [], p = Promise.resolve();
      for (var i = 1; i <= pdf.numPages; i++) (function (n) {
        p = p.then(function () { return pdf.getPage(n); }).then(function (pg) { return pg.getTextContent(); }).then(function (tc) { pages.push({ page: n, rows: LabParse.rowsFromItems(tc.items) }); });
      })(i);
      return p.then(function () {
        var pk = LabParse.pickPages(pages), g = LabParse.guessCols(pages, pk.sel), out = LabParse.extract(pages, sex, pk.sel, g && g.cols);
        var rows = toRows(out.tests), r = { rows: rows, meta: out.meta, kind: 'pdf', pdf: pdf, noText: !rows.length, file: keep, pages: pages, sel: pk.sel, scores: pk.scores, cols: g ? g.cols : null, how: g ? g.how : '', cls: pk.cls };
        r.noText = !rows.length && !r.cls.some(function (c) { return c.kind === 'findings'; });
        if (r.noText) openReview(r); else if (r.sel.length) openWalk(r); else openGuess(r);
      });
    }).catch(function (err) {
      msg('This file could not be opened. If it is password protected, remove the password first, or type the values by hand.');
      if (window.console) console.error(err);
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
    // a panel is what the report's own heading says; with no heading, the page's main kind of test
    var dom = {};
    tests.forEach(function (t) { if (!t.category && t.analyte) { var tp = LabParse.topicOfAnalyte(t.analyte); if (tp) { (dom[t.page] = dom[t.page] || {})[tp] = ((dom[t.page] || {})[tp] || 0) + 1; } } });
    var main = {}; Object.keys(dom).forEach(function (pg) { var best = '', bn = 0; Object.keys(dom[pg]).forEach(function (k) { if (dom[pg][k] > bn) { bn = dom[pg][k]; best = k; } }); main[pg] = best; });
    return tests.map(function (t) { return { panel: t.category ? pretty(t.category) : (main[t.page] || ''), method: t.method || '', page: t.page, box: t.box, name: t.name, analyte: t.analyte, value: t.value, unit: t.unit, ref: t.ref, flag: t.flag, status: t.status, band: t.band, on: !t.aside, why: t.aside || '' }; }); }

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
      '<div class="lab-binder-act"><button type="button" class="btn" id="lab-go">Yes, read the whole report this way</button> <button type="button" class="btn secondary" id="lab-cancel">Cancel</button></div>' +
      '<p id="lab-save-msg" class="lab-msg" role="status"></p></div>' +
      '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div id="lab-thispage" class="lab-thispage" role="status" aria-live="polite"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><div id="lab-bands"></div></div></div></div>';
    paintGuess(); paintPages(); paintViewerBar();
    showPage(cur.sel[0] || 1);
    document.getElementById('lab-cancel').addEventListener('click', renderList);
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
    var manual = cur.rows.filter(function (r) { return !r.box; });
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
    L.reports.push({ id: id, date: d, lab: (cur.meta.lab || '').slice(0, 60), n: 0, t: reportTopics().slice(0, 120), pg: cur.pages ? cur.pages.length : 0 });
    if (cur.file) LabBinder.put(id, cur.file);
    persist(); renderList(); msg('Kept the report. Find it under Reports you added.');
  }
  function reread() {
    var out = LabParse.extract(cur.pages, sex, cur.sel, cur.cols);
    cur.rows = toRows(out.tests); if (cur.walk) cur.walk.ok = {}; if (!cur.meta.date) cur.meta.date = out.meta.date; if (!cur.meta.lab) cur.meta.lab = out.meta.lab;
    paintGuess();
  }
  function paintGuess() {
    var g = document.getElementById('lab-guess'); if (!g) return;
    var c = cur.cols || {}, skipped = cur.pages.map(function (p) { return p.page; }).filter(function (n) { return cur.sel.indexOf(n) < 0; });
    var cn = ROLES.filter(function (x) { return c[x[0]] !== null && c[x[0]] !== undefined; }).sort(function (a, b) { return c[a[0]] - c[b[0]]; }).map(function (x) { return x[1]; });
    g.innerHTML =
      '<li><strong>Lab:</strong> ' + (cur.meta.lab ? esc(cur.meta.lab) : 'not recognised (that is fine)') + '</li>' +
      '<li><strong>Sample taken:</strong> ' + (cur.meta.date ? esc(fmtDate(cur.meta.date)) : 'not found (you can add it next)') + '</li>' +
      '<li><strong>Results are on page' + (cur.sel.length === 1 ? '' : 's') + ':</strong> ' + (cur.sel.length ? ranges(cur.sel) : 'none found') + (skipped.length ? '. We skipped ' + ranges(skipped) + ' (looks like summary or cover text).' : '.') + '</li>' +
      '<li><strong>Each result row reads:</strong> ' + (cn.length ? esc(cn.join('  →  ')) : 'we could not find the columns, tap them below') + (cur.how === 'header' ? ' <span class="lab-when">(from the column headings)</span>' : cur.how === 'numbers' ? ' <span class="lab-when">(from where the numbers sit)</span>' : cur.how === 'you' ? ' <span class="lab-when">(as you set it)</span>' : '') + '</li>' +
      '<li><strong>Found so far:</strong> ' + cur.rows.length + ' result' + (cur.rows.length === 1 ? '' : 's') + (cur.rows.length ? ' (' + esc(foundByTopic()) + ')' : '') + '</li>' +
      '<li><strong>What each page is:</strong><ul class="lab-pagelist">' + (cur.cls || []).map(function (c) {
        return '<li class="' + (c.page === cur.page ? 'cur' : '') + '"><button type="button" class="refine-back" data-showpg="' + c.page + '">Page ' + c.page + '</button>: ' + KIND_LABEL[c.kind] + (c.topics.length ? ', looks like <strong>' + esc(c.topics.join(', ')) + '</strong>' : '') + (c.reason && c.kind === 'text' ? ' <span class="lab-when">(' + esc(c.reason) + ')</span>' : '') + (c.user ? ' <span class="lab-when">(you set this)</span>' : '') +
          '<select class="lab-kind" data-kind="' + c.page + '" aria-label="What is page ' + c.page + '"><option value="results"' + (c.kind === 'results' ? ' selected' : '') + '>Results table</option><option value="text"' + (c.kind === 'text' ? ' selected' : '') + '>Summary or cover, skip it</option><option value="findings"' + (c.kind === 'findings' ? ' selected' : '') + '>Written report</option></select></li>'; }).join('') + '</ul></li>';
    g.querySelectorAll('[data-kind]').forEach(function (sel) { sel.addEventListener('change', function () { setKind(+sel.getAttribute('data-kind'), sel.value); }); });
    g.querySelectorAll('[data-showpg]').forEach(function (b) { b.addEventListener('click', function () { showPage(+b.getAttribute('data-showpg')); }); });
    var fnd = (cur.cls || []).filter(function (c) { return c.kind === 'findings'; });
    var nb = document.getElementById('lab-notebox');
    if (nb) nb.innerHTML = fnd.length ? '<div class="lab-pages-t">Written report found</div><p class="lab-fine">' + esc(fnd.map(function (c) { return 'Page ' + c.page + ' looks like ' + c.topics[0]; }).join('; ')) + '. These carry no numbers to read. You can keep the report and its file under that name.</p>' +
      '<div class="lab-meta"><label>Report date <input type="date" id="lab-note-date" value="' + esc(cur.meta.date || '') + '"></label> <button type="button" class="btn secondary" id="lab-note">Keep as a report without values</button></div>' : '';
    var nbtn = document.getElementById('lab-note'); if (nbtn) nbtn.addEventListener('click', saveNote);
    var cf = document.getElementById('lab-colfix');
    cf.innerHTML = '<div class="lab-pages-t">Not right? Set a column, then tap it on the page</div><div class="lab-chips">' +
      ROLES.map(function (x) { return '<button type="button" class="lab-chip' + (cur.tap === x[0] ? ' on' : '') + '" data-role="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (c.unit !== null && c.unit !== undefined ? '<button type="button" class="lab-chip" data-noncol="unit">No unit column</button>' : '') + '</div>' +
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
      '<p class="lede">' + (r.kind === 'pdf' ? (r.noText ? 'This PDF has no readable text (it is probably a scan). You can still see each page here and type the values in.' : 'Here is what we found. Tap a row to see it on the page, fix anything that is wrong, and untick what you do not want to keep.') : r.kind === 'image' ? 'Type the values from the photo. Nothing is read automatically from pictures.' : 'Type the values from your report.') + '</p></div>' +
      '<div class="lab-meta"><label class="intake-label" for="lab-date">Report date (when the sample was taken)</label><input type="date" id="lab-date" value="' + esc(d) + '" max="' + new Date().toISOString().slice(0, 10) + '">' +
      '<label class="intake-label" for="lab-lab" style="margin-left:14px;">Lab (optional)</label><input type="text" id="lab-lab" maxlength="60" value="' + esc(r.meta.lab || '') + '" placeholder="e.g. your lab’s name"></div>' +
      '<div class="lab-split">' +
      '<div class="lab-left">' + (r.pages && r.pages.length > 1 ? '<div class="lab-pages" id="lab-pages"></div>' : '') + '<div id="lab-rows"></div><button type="button" class="btn secondary" id="lab-add-row">+ Add a value I can see on the page</button></div>' +
      (r.kind === 'none' ? '' : '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><img id="lab-img" alt="Your report page" style="display:none;max-width:100%;"><div id="lab-hl" class="lab-hl" hidden></div></div></div>') +
      '</div>' +
      '<datalist id="lab-names">' + (window.LAB_ANALYTES || []).map(function (a) { return '<option value="' + esc(a.name) + '">'; }).join('') + '</datalist>' +
      '<div class="page-footer-nav"><button type="button" class="btn secondary" id="lab-cancel">Cancel</button><div><span id="lab-save-msg" class="lab-msg"></span> <button type="button" class="btn" id="lab-save">Save these values</button></div></div>';
    paintPages();
    paintRows();
    if (r.kind === 'pdf') { paintViewerBar(); showPage(r.sel && r.sel.length ? r.sel[0] : 1); }
    if (r.kind === 'image') { var im = document.getElementById('lab-img'); im.src = r.imgUrl; im.style.display = ''; document.getElementById('lab-canvas').style.display = 'none'; }
    document.getElementById('lab-cancel').addEventListener('click', renderList);
    document.getElementById('lab-save').addEventListener('click', save);
    document.getElementById('lab-add-row').addEventListener('click', function () { cur.rows.push({ page: cur.page, box: null, name: '', analyte: '', value: '', unit: '', ref: '', flag: '', status: '', band: '', on: true }); paintRows(); var inp = document.querySelector('#lab-rows .lab-row:last-child input[data-f="name"]'); if (inp) inp.focus(); });
    window.scrollTo(0, 0);
  }

  /* ================= page by page: tick each row (or the whole table) against the page ================= */
  function normUnit(u) { return String(u || '').toLowerCase().replace(/\s+/g, '').replace(/µ|mcg/g, 'u').replace(/^gms?\//, 'g/').replace(/^thou\/cumm$|^10\^3\/ul$|^x10\^3\/ul$/, '10^3/ul'); }
  function rowIssues(r) {
    var a = r.analyte ? analyteByKey(r.analyte) : null, out = [];
    if (!String(r.name).trim()) out.push('No test name.');
    else if (!a) out.push('Not a test we know. Check the spelling; you can keep it as printed.');
    if (!String(r.value).trim()) out.push('No result.');
    if (a && a.unit && r.unit && normUnit(r.unit) !== normUnit(a.unit)) out.push('The unit differs from the usual one (' + a.unit + ').');
    if (!String(r.ref).trim()) out.push('No printed range, so no status is given.');
    return out;
  }
  function walkOrder() { return cur.sel.slice().sort(function (a, b) { return a - b; }); }
  function activeRows(n) { var out = []; cur.rows.forEach(function (r, i) { if (r.page === n) out.push(i); }); return out; }
  function openWalk(r) {
    var prev = r.walk;
    cur = r; cur.scale = 1.15; cur.active = -1; cur.mode = 'walk';
    var order = walkOrder();
    cur.walk = { page: prev && order.indexOf(prev.page) >= 0 ? prev.page : order[0], ok: prev ? prev.ok : {}, stage: 'page' };
    main.innerHTML = '<div class="lab-hero lab-hero-tight"><h1 id="lab-walk-h">Check page</h1><p class="lede" id="lab-walk-lede"></p></div>' +
      '<div class="lab-steps" id="lab-steps"></div>' +
      '<div class="lab-split lab-split-walk"><div class="lab-left" id="lab-walk-left"></div>' +
      '<div class="lab-right"><div class="lab-viewer-bar" id="lab-viewer-bar"></div><div class="lab-canvas-wrap" id="lab-wrap"><canvas id="lab-canvas"></canvas><div id="lab-hl" class="lab-hl" hidden></div></div></div></div>' +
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
      if (best >= 0 && bd < 14) { focusRow(best, false); var el = document.querySelector('#lab-walk-left .lab-vt-row[data-i="' + best + '"]'); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
    paintWalk(); window.scrollTo(0, 0);
  }
  function paintSteps() {
    var w = cur.walk, order = walkOrder(), host = document.getElementById('lab-steps');
    host.innerHTML = '<span class="lab-when">Results pages:</span>' + order.map(function (n) { var st = w.stage === 'page' && n === w.page ? ' cur' : (w.ok[n] ? ' done' : ''); return '<button type="button" class="lab-step' + st + '" data-step="' + n + '" title="Page ' + n + '">' + n + (w.ok[n] ? '&#10003;' : '') + '</button>'; }).join('') +
      '<span class="lab-step-end' + (w.stage === 'finish' ? ' cur' : '') + '">Save</span>';
    host.querySelectorAll('[data-step]').forEach(function (b) { b.addEventListener('click', function () { cur.walk.stage = 'page'; cur.walk.page = +b.getAttribute('data-step'); paintWalk(); }); });
  }
  function nextAfter(n) { var o = walkOrder(), i = o.indexOf(n); return i >= 0 && i < o.length - 1 ? o[i + 1] : 0; }
  function paintWalk() {
    var w = cur.walk, host = document.getElementById('lab-walk-left'); paintSteps();
    if (w.stage === 'finish') return paintFinish();
    var order = walkOrder(); if (!order.length) { openGuess(cur); return; }
    if (order.indexOf(w.page) < 0) w.page = order[0];
    var n = w.page, idx = activeRows(n), panels = {}, pord = [], pos = order.indexOf(n);
    document.getElementById('lab-walk-h').textContent = 'Check page ' + n;
    document.getElementById('lab-walk-lede').textContent = 'Results page ' + (pos + 1) + ' of ' + order.length + '. Compare each row with the page on the right, tick the ones that match, fix any that do not, then confirm the page.';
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
          '<td class="c-ok"><input type="checkbox" data-f="ok"' + (r.ok ? ' checked' : '') + (r.on ? '' : ' disabled') + ' aria-label="This row matches the page"></td>' +
          '<td class="c-name"><input type="text" data-f="name" value="' + esc(r.name) + '" title="' + esc(r.name) + '" list="lab-names" aria-label="Test name">' + (iss.length ? '<span class="lab-warn" data-warn title="' + esc(iss.join(' ')) + '">&#9888;</span>' : '<span class="lab-warn" data-warn></span>') + '</td>' +
          '<td class="c-val"><input type="text" data-f="value" value="' + esc(r.value) + '" inputmode="decimal" aria-label="Result"></td>' +
          '<td class="c-unit"><input type="text" data-f="unit" value="' + esc(r.unit) + '" aria-label="Unit"></td>' +
          '<td class="c-ref"><input type="text" data-f="ref" value="' + esc(r.ref) + '" aria-label="Range printed on the report"></td>' +
          '<td class="c-met"><input type="text" data-f="method" value="' + esc(r.method || '') + '" title="' + esc(r.method || '') + '" aria-label="Method" placeholder="-"></td>' +
          '<td class="c-st" data-st>' + tbadge(r) + '</td>' +
          '<td class="c-x"><button type="button" class="lab-x" data-drop="' + i + '" aria-label="' + (r.on ? 'Remove this row' : 'Restore this row') + '" title="' + (r.on ? 'Remove this row' : 'Restore') + '">' + (r.on ? '&times;' : '&#8634;') + '</button></td></tr>';
      });
    });
    if (!idx.length) html += '<tr><td colspan="8" class="lab-fine">Nothing was read from this page. Add the values you can see, or skip the page.</td></tr>';
    html += '</tbody></table></div>' +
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
    function tickAll(v) { activeRows(n).forEach(function (i) { if (cur.rows[i].on) cur.rows[i].ok = v; }); paintWalk(); }
    host.querySelectorAll('.lab-vt-row').forEach(function (row) {
      var i = +row.getAttribute('data-i');
      row.addEventListener('input', function (e) {
        var f = e.target.getAttribute('data-f'); if (!f) return; var r = cur.rows[i];
        if (f === 'ok') { r.ok = e.target.checked; row.classList.toggle('ok', r.ok); row.classList.toggle('warn', !r.ok && rowIssues(r).length > 0); recount(); if (r.ok) stepNext(i); return; }
        r[f] = e.target.value; r.ok = true; delete cur.walk.ok[n];
        if (f === 'name') { var a = LabParse.matchAnalyte(r.name); r.analyte = a ? a.key : ''; if (a && !r.unit) r.unit = a.unit; if (a && !r.panel) r.panel = LabParse.topicOfAnalyte(a.key); }
        var st = LabParse.statusFor(r.value, r.ref, rsex(), r.flag); r.status = st.status; r.band = st.band;
        var iss = rowIssues(r); row.querySelector('[data-st]').innerHTML = tbadge(r); var wn = row.querySelector('[data-warn]'); wn.innerHTML = iss.length ? '&#9888;' : ''; wn.title = iss.join(' ');
        row.querySelector('[data-f=ok]').checked = true; row.classList.add('ok'); row.classList.remove('warn'); recount();
      });
      row.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text') { e.preventDefault(); var r = cur.rows[i]; r.ok = true; var cb = row.querySelector('[data-f=ok]'); cb.checked = true; row.classList.add('ok'); row.classList.remove('warn'); recount(); stepNext(i); } });
      row.addEventListener('click', function (e) { if (e.target.tagName === 'BUTTON') return; if (e.target.tagName === 'INPUT') { if (e.target.getAttribute('data-f') !== 'ok') focusRow(i, false); return; } focusRow(i, true); });
    });
    host.querySelectorAll('[data-drop]').forEach(function (b) { b.addEventListener('click', function () { var r = cur.rows[+b.getAttribute('data-drop')]; r.on = !r.on; if (!r.on) r.ok = false; paintWalk(); }); });
    host.querySelectorAll('[data-pgroup]').forEach(function (inp) { inp.addEventListener('change', function () {
      panels[pord[+inp.getAttribute('data-pgroup')]].forEach(function (i) { cur.rows[i].panel = inp.value.trim().slice(0, 40); }); paintWalk();
    }); });
    host.querySelectorAll('[data-tickpanel]').forEach(function (b) { b.addEventListener('click', function () { panels[pord[+b.getAttribute('data-tickpanel')]].forEach(function (i) { if (cur.rows[i].on) cur.rows[i].ok = true; }); paintWalk(); }); });
    document.getElementById('lab-tick-all').addEventListener('change', function (e) { tickAll(e.target.checked); });
    document.getElementById('lab-tick-btn').addEventListener('click', function () { tickAll(true); });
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
    showPage(n, cur.active >= 0 && cur.rows[cur.active] ? cur.rows[cur.active].box : null);
  }
  function paintFinish() {
    var w = cur.walk, host = document.getElementById('lab-walk-left'), d = cur.meta.date || '', order = walkOrder();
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
      '<div class="lab-binder-act"><button type="button" class="btn secondary" id="lab-walk-back">&larr; Back to page ' + order[order.length - 1] + '</button> <button type="button" class="btn" id="lab-save">Save ' + keep.length + ' value' + (keep.length === 1 ? '' : 's') + '</button> <button type="button" class="btn secondary" id="lab-cancel">Cancel</button></div>' +
      '<p id="lab-save-msg" class="lab-msg" role="status"></p>';
    document.getElementById('lab-walk-back').addEventListener('click', function () { w.stage = 'page'; w.page = order[order.length - 1]; paintWalk(); });
    document.getElementById('lab-save').addEventListener('click', save);
    document.getElementById('lab-cancel').addEventListener('click', renderList);
    showPage(order[order.length - 1]);
  }

  function paintPages() {
    var host = document.getElementById('lab-pages'); if (!host || !cur.pages) return;
    host.innerHTML = '<div class="lab-pages-t">Pages we read <span class="lab-when">(tap a number to include or skip it)</span></div><div class="lab-chips">' +
      cur.pages.map(function (p, i) { var on = cur.sel.indexOf(p.page) >= 0; return '<button type="button" class="lab-chip' + (on ? ' on' : '') + '" data-pg="' + p.page + '" aria-pressed="' + on + '" title="' + cur.scores[i] + ' lines look like results">' + p.page + (on ? ' &#10003;' : '') + '</button>'; }).join('') + '</div>' +
      '<p class="lab-fine">Pages with units and printed ranges are ticked. Summary and cover pages are skipped. Changing pages re-reads the list and keeps rows you typed in.</p>';
    host.querySelectorAll('[data-pg]').forEach(function (b) { b.addEventListener('click', function () {
      var n = +b.getAttribute('data-pg'), at = cur.sel.indexOf(n);
      if (at >= 0) cur.sel.splice(at, 1); else cur.sel.push(n);
      (cur.cls || []).forEach(function (c) { if (c.page === n) { c.user = true; c.kind = cur.sel.indexOf(n) >= 0 ? 'results' : (c.kind === 'findings' ? 'findings' : 'text'); } });
      var manual = cur.rows.filter(function (r) { return !r.box; });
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
        var s = LabParse.statusFor(r.value, r.ref, rsex(), r.flag); r.status = s.status; r.band = s.band;
        row.querySelector('[data-st]').innerHTML = tbadge(r);
      });
      row.addEventListener('click', function (e) { if (e.target.tagName === 'INPUT') { if (e.target.getAttribute('data-f') !== 'on') focusRow(i, false); return; } focusRow(i, true); });
    });
  }
  function focusRow(i, scroll) {
    cur.active = i;
    document.querySelectorAll('#lab-rows .lab-row, #lab-walk-left .lab-vt-row').forEach(function (r) { r.classList.toggle('active', +r.getAttribute('data-i') === i); });
    var r = cur.rows[i]; if (cur.kind !== 'pdf' || !r || !r.page) return;
    if (r.page !== cur.page) showPage(r.page, r.box); else highlight(r.box);
    if (scroll) { var w = document.getElementById('lab-wrap'); if (w && window.matchMedia('(max-width: 899px)').matches) w.scrollIntoView({ block: 'nearest' }); }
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
  function save() {
    var date = document.getElementById('lab-date').value, labName = document.getElementById('lab-lab').value.trim().slice(0, 60);
    var keep = cur.rows.filter(savable);
    var sm = document.getElementById('lab-save-msg');
    if (!keep.length) { sm.textContent = 'Nothing to save yet. Add at least one value with a name and result.'; return; }
    if (!date) { sm.textContent = 'Add the report date first. It lets the page show how your values change over time.'; document.getElementById('lab-date').focus(); return; }
    var L = labs();
    if (L.results.length + keep.length > MAX_RESULTS) { sm.textContent = 'That is more values than can be kept in one list. Remove an older report first.'; return; }
    var id = uid();
    keep.forEach(function (r) {
      var key = r.analyte || '', nm = r.name.trim().slice(0, 80);
      // the same test on the same date replaces the earlier copy
      L.results = L.results.filter(function (x) { return !(x.d === date && (key ? x.k === key : x.n === nm)); });
      L.results.push({ r: id, p: String(r.panel || '').trim().slice(0, 40), m: String(r.method || '').trim().slice(0, 60), k: key, n: nm, v: String(r.value).trim().slice(0, 30), u: String(r.unit || '').trim().slice(0, 30), f: String(r.ref || '').trim().slice(0, 120), s: r.status || '', b: r.band || '', d: date });
    });
    L.reports.push({ id: id, date: date, lab: labName, n: keep.length, t: reportTopics().slice(0, 120), pg: cur && cur.pages ? cur.pages.length : 0 });
    if (cur && cur.file) LabBinder.put(id, cur.file);
    persist();
    renderList();
    msg('Saved ' + keep.length + ' value' + (keep.length > 1 ? 's' : '') + '. Kept in this browser; save a .kylt copy to back them up.');
  }

  LabBinder.loadMeta().then(function (m) {
    if (m && m.labs) state.labs = m.labs;
    renderList();
  });
})();
