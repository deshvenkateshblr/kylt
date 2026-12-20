/* KYLT <-> KYH bridge.
   Matches what is stored in the lab binder to the tests KYH knows (window.DIAG, js/data.diagnostics.js) and gives, per test:
   the kylt panel(s) it was read under, when it was done (the date, and a plain "within a month" style label),
   the report's OWN marks, and a factual summary. Nothing is judged: no number is compared to a range, a mark is only
   counted when the report printed it, and a test is only "done" when a value of that test is on file.
   Pure functions (latest, ageOf) plus fromBrowser(), which reads the same IndexedDB the kylt page writes, so KYH,
   served from the same origin, can call it. Nothing leaves the browser. */
(function (root) {
  'use strict';
  /* upper limit in days -> label. Plain date arithmetic. */
  var BUCKETS = [[7, 'this week'], [31, 'within a month'], [92, 'within 3 months'], [183, 'within 6 months'], [366, 'within a year'], [731, 'within 2 years']];
  var ORDER = ['high', 'low', 'abnormal', 'normal'];
  var WORD = { high: 'High', low: 'Low', abnormal: 'Highlighted', normal: 'In range', none: 'Not highlighted' };

  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function utc(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; }
  function ageOf(iso, today) {
    var a = utc(iso), b = utc(today || todayIso());
    if (isNaN(a)) return { days: null, label: 'no date', ago: '' };
    var days = Math.round((b - a) / 864e5), label = '', ago = '';
    if (days < 0) return { days: days, label: 'date is in the future', ago: '' };
    for (var i = 0; i < BUCKETS.length; i++) if (days <= BUCKETS[i][0]) { label = BUCKETS[i][1]; break; }
    if (!label) label = 'over 2 years ago';
    var mo = Math.floor(days / 30.44);
    ago = days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? days + ' days ago' : days < 60 ? Math.floor(days / 7) + ' weeks ago' : mo < 24 ? mo + ' months ago' : Math.floor(mo / 12) + ' years ' + (mo % 12 ? (mo % 12) + ' months ' : '') + 'ago';
    return { days: days, label: label, ago: ago };
  }
  function numOf(v) { var m = /^[<>]?\s*(-?\d[\d,]*(?:\.\d+)?)\s*(?:[#*]|HH?|LL?|\u2191|\u2193)?$/.exec(String(v == null ? '' : v).trim()); return m ? parseFloat(m[1].replace(/,/g, '')) : null; }
  /* the range as the report printed it, only when it is a plain "a-b", "<a" or ">a"; anything wordier is not guessed at */
  function parseRange(f) {
    f = String(f || '').trim(); var N = '(-?\\d+(?:\\.\\d+)?)', m;
    if ((m = new RegExp('^' + N + '\\s*(?:-|\u2013|\u2014|to)\\s*' + N + '(?![\\d.])').exec(f))) { var a = parseFloat(m[1]), z = parseFloat(m[2]); return a < z ? { lo: a, hi: z } : null; }
    if ((m = new RegExp('^(?:<=|\u2264|<)\\s*' + N).exec(f))) return { lo: null, hi: parseFloat(m[1]) };
    if ((m = new RegExp('^(?:>=|\u2265|>)\\s*' + N).exec(f))) return { lo: parseFloat(m[1]), hi: null };
    return null;
  }
  function byKey(list) { var m = {}; (list || []).forEach(function (a) { m[a.key] = a; }); return m; }
  function maxDate(rows, f) { var d = ''; rows.forEach(function (r) { var x = f(r) || ''; if (x > d) d = x; }); return d; }
  function summaryOf(row, lab) {
    var bits = [];
    if (row.kind === 'report') return 'A written report is on file (' + row.topics.join(', ') + '). No values were read from it, so there are no marks to count.';
    bits.push(row.n + (row.n === 1 ? ' value' : ' values') + ' read' + (lab ? ' (' + lab + ')' : '') + '.');
    var parts = [];
    ORDER.forEach(function (s) {
      var l = row.marked.filter(function (m) { return m.s === s; });
      if (!l.length) return;
      var names = l.slice(0, 3).map(function (m) { return m.name; }).join(', ');
      parts.push(l.length + ' ' + WORD[s] + ' (' + names + (l.length > 3 ? ' +' + (l.length - 3) + ' more' : '') + ')');
    });
    bits.push(parts.length ? 'The report highlights: ' + parts.join('; ') + '.' : 'The report highlights none of them.');
    if (row.marks.none && parts.length) bits.push(row.marks.none + ' not highlighted.');
    return bits.join(' ');
  }
  /* state = { reports: [...], results: [...] } as stored; opts = { today, diag, analytes, topics } */
  function latest(state, opts) {
    opts = opts || {};
    var diag = opts.diag || root.DIAG || [], analytes = byKey(opts.analytes || root.LAB_ANALYTES), topics = opts.topics || root.LAB_TOPICS || [];
    var reports = {}; ((state && state.reports) || []).forEach(function (r) { reports[r.id] = r; });
    var results = (state && state.results) || [], today = opts.today || todayIso();
    var perTest = {}, unmatched = {};
    results.forEach(function (x) {
      var a = analytes[x.k], t = a && a.test;
      if (t) (perTest[t] = perTest[t] || []).push(x);
      else { var key = x.k || ('n:' + String(x.n || '').toLowerCase()); (unmatched[key] = unmatched[key] || []).push(x); }
    });
    var findings = {};
    if (!opts.noReports) topics.forEach(function (tp) { if (tp.kind === 'findings' && tp.test) (findings[tp.test] = findings[tp.test] || []).push(tp.name); });
    var rows = [], missing = [];
    diag.forEach(function (d) {
      var xs = perTest[d.test], row = null;
      if (xs && xs.length) {
        var dt = maxDate(xs, function (r) { return r.d; }), at = xs.filter(function (r) { return (r.d || '') === dt; });
        var marks = { high: 0, low: 0, abnormal: 0, normal: 0, none: 0 }, marked = [], rest = [], pan = [], reps = {}, pick = {}, order = [], dups = 0, rank = { high: 4, low: 4, abnormal: 3, normal: 2, none: 1 };
        at.forEach(function (r) {
          var s = r.s && marks.hasOwnProperty(r.s) ? r.s : (r.s ? 'abnormal' : 'none'), key = r.k || ('n:' + String(r.n || '').toLowerCase());
          if (r.p && pan.indexOf(r.p) < 0) pan.push(r.p); reps[r.r] = 1;
          /* the same test read twice on one date (two pages, two copies) is shown once, keeping the copy that carries the report's most specific mark */
          if (pick[key]) { dups++; if (rank[s] > rank[pick[key].s]) pick[key] = { r: r, s: s }; } else { pick[key] = { r: r, s: s }; order.push(key); }
        });
        order.forEach(function (key) {
          var r = pick[key].r, s = pick[key].s; marks[s]++;
          var it = { k: r.k || '', name: (analytes[r.k] || {}).name || r.n, v: r.v, u: r.u || '', f: r.f || '', s: s };
          if (s !== 'none' && s !== 'normal') marked.push(it); else rest.push(it);
        });
        var srt = { high: 0, low: 1, abnormal: 2 }; marked.sort(function (a, b) { return srt[a.s] - srt[b.s]; });
        rest.sort(function (a, b) { return a.name.localeCompare(b.name); });
        var rep = reports[Object.keys(reps)[0]] || {};
        row = { kind: 'values', test: d.test, note: d.note || '', panels: pan, date: dt, n: order.length, dups: dups, marks: marks, marked: marked, rest: rest, reportIds: Object.keys(reps), lab: rep.lab || '' };
      } else if (findings[d.test]) {
        var mine = Object.keys(reports).map(function (k) { return reports[k]; }).filter(function (r) { return String(r.t || '').split(/,\s*/).some(function (t) { return findings[d.test].some(function (n) { return n.toLowerCase() === t.toLowerCase(); }); }); });
        if (mine.length) {
          var d2 = maxDate(mine, function (r) { return r.date; }), at2 = mine.filter(function (r) { return (r.date || '') === d2; });
          row = { kind: 'report', test: d.test, note: d.note || '', panels: [], date: d2, n: 0, dups: 0, marks: { high: 0, low: 0, abnormal: 0, normal: 0, none: 0 }, marked: [], rest: [], reportIds: at2.map(function (r) { return r.id; }), lab: at2[0].lab || '', topics: String(at2[0].t || '').split(/,\s*/).filter(function (t) { return findings[d.test].some(function (n) { return n.toLowerCase() === t.toLowerCase(); }); }) };
        }
      }
      if (row) { row.age = ageOf(row.date, today); row.summary = summaryOf(row, row.lab); rows.push(row); }
      else if ((root.LAB_ANALYTES || []).some(function (a) { return a.test === d.test; }) || findings[d.test]) missing.push({ test: d.test, note: d.note || '' });
    });
    rows.sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || a.test.localeCompare(b.test); });
    var other = Object.keys(unmatched).map(function (k) {
      var xs = unmatched[k], dt = maxDate(xs, function (r) { return r.d; }), x = xs.filter(function (r) { return (r.d || '') === dt; })[0];
      return { name: (analytes[x.k] || {}).name || x.n, v: x.v, u: x.u, s: x.s || '', f: x.f || '', date: dt, age: ageOf(dt, today), panel: x.p || '' };
    }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || a.name.localeCompare(b.name); });
    return { rows: rows, missing: missing, other: other, today: today };
  }
  /* for KYH: read the person's binder (same origin, same IndexedDB) and match it */
  function fromBrowser(opts) {
    if (!root.LabBinder || !root.LabBinder.loadMeta) return Promise.resolve(latest({ reports: [], results: [] }, opts));
    return root.LabBinder.loadMeta().then(function (m) { return latest((m && m.labs) || { reports: [], results: [] }, opts); });
  }
  /* the file KYH imports: only the summary per test. No file names, no lab, no report ids, no patient details. */
  var SCHEMA = 'kylt-bridge/1';
  function cut(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function toJson(state, opts) {
    opts = opts || {};
    var b = latest(state, opts);
    return {
      schema: SCHEMA, made: b.today, from: cut(opts.version, 20),
      tests: b.rows.map(function (r) {
        return { test: cut(r.test, 80), kind: r.kind, date: cut(r.date, 10), panels: r.panels.slice(0, 6).map(function (p) { return cut(p, 40); }), n: r.n,
          marks: { high: r.marks.high, low: r.marks.low, abnormal: r.marks.abnormal, normal: r.marks.normal, none: r.marks.none },
          marked: r.marked.slice(0, 20).map(function (m) { return { name: cut(m.name, 60), v: cut(m.v, 30), u: cut(m.u, 30), s: m.s }; }) };
      })
    };
  }
  root.LabBridge = { parseRange: parseRange, numOf: numOf, toJson: toJson, SCHEMA: SCHEMA, latest: latest, ageOf: ageOf, fromBrowser: fromBrowser, BUCKETS: BUCKETS };
})(typeof window !== 'undefined' ? window : this);
