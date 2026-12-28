/* Reads lab-report text into rows of (test, result, unit, reference). Runs in the browser, nothing is uploaded.
   Not tied to one lab: it finds the table header on each page, falls back to a plain line pattern, and always
   leaves the final say to the person (the page shows every row for checking). Works in Node too, for tests. */
(function (root) {
  var ANALYTES = (root.LAB_ANALYTES || []);
  var QUAL = /^(negative|positive|nil|absent|present|trace|clear|reactive|non[- ]?reactive|normal|abnormal|detected|not detected|pale yellow|yellow|straw|hazy|turbid|adequate|nill|\+{1,4}|\d\+)$/i;
  function isQual(t) { return QUAL.test(t) || (FUZZY && qualWord(t)); }
  var QUAL_BAD = /^(positive|present|reactive|detected|abnormal|turbid|\+{1,4}|\d\+)$/i;
  var HEADER_WORDS = /(test|investigation|parameter|analyte|result|value|observed|unit|reference|referral|referred|range|interval|normal|method|flag|biological|bio\.?)/i;
  var SKIP_NAME = /^(page|patient|name|age|sex|gender|doctor|dr\b|ref\.? by|referred|sample|specimen|collected|collection|received|reported|report|date|time|lab|registered|barcode|sid|uhid|mobile|phone|address|email|test name|investigation|method|comments?|note|interpretation|disclaimer|end of report|printed|authori[sz]ed|pathologist|technician|signature|verified|booking)/i;
  /* a panel heading is a short line naming a kind of test; names of labs, cities and addresses are not */
  var PANEL_WORD = /(profile|panel|count|function|studies|examination|routine|screen|haemogram|hemogram|\bcbc\b|\blft\b|\bkft\b|\brft\b|\btft\b|hba1c|electrolytes|vitamin|\biron\b|lipid|thyroid|liver|kidney|renal|urine|stool|hormone|serology|coagulation|biochemistry|haematology|hematology|immunology|microbiology|pathology|diabet|cardiac|markers?|differential|sugar|glucose|cholesterol|minerals|enzymes)/i;
  var NOT_HEADING = /(\blabs?\b|laborator|diagnostics?|hospital|clinic|centre|center|\bpvt\b|\bltd\b|limited|\broad\b|street|nagar|bangalore|bengaluru|mumbai|delhi|chennai|hyderabad|kolkata|pune|gurgaon|gurugram|noida|ahmedabad|patient|barcode|\bpage\b|signature|pathologist|accredited|nabl|\bwww\b|\.com|\btata\b|\b1mg\b|thyrocare|\blal\b|\bsrl\b|metropolis|apollo|healthians|redcliffe|agilus|neuberg|customer|phone|e-?mail|report|summary|interpretation|note|comment|reference|disclaimer)/i;
  /* a doctor's name line or qualifications ("MBBS MD (Pathology)") is a signature, not a section */
  var SIGNATURE = /\b(mbbs|m\.?\s?d\.?|dnb|dm|ms|frcpath|consultant|pathologist|biochemist|microbiologist|authori[sz]ed|signatory|reg\.?\s?no|dr\.?)\b/i;
  function isPanelHeading(line) { return line.length >= 4 && line.length < 60 && !SIGNATURE.test(line) && !/\b(is|are|was|were|done|should|may|can|will|that|this|which|from|by|at)\b/i.test(line) && !/\d{3,}/.test(line) && /[A-Za-z]{4,}/.test(line) && PANEL_WORD.test(line) && !NOT_HEADING.test(line); }
  var LABS = ['Tata 1mg', 'Thyrocare', 'Dr Lal PathLabs', 'Dr. Lal PathLabs', 'SRL Diagnostics', 'Agilus', 'Metropolis', 'Apollo Diagnostics', 'Redcliffe', 'Healthians', 'Orange Health', 'Neuberg', 'Vijaya Diagnostic', 'Lucid', 'PharmEasy', 'Medall', 'Suburban Diagnostics', 'Pathkind', 'Aarthi Scans', 'Krsnaa', 'Max Lab', 'Fortis', 'Manipal'];

  function norm(s) { return String(s || '').toLowerCase().replace(/[()\[\]:,.*]/g, ' ').replace(/[^a-z0-9%+ ]/g, ' ').replace(/\s+/g, ' ').trim(); }

  /* ---- matching a printed test name to the tests we know ---- */
  var IDX = null;
  function index() {
    if (IDX && IDX.n === ANALYTES.length) return IDX;
    IDX = { n: ANALYTES.length, exact: {}, multi: [] };
    ANALYTES.forEach(function (a) { a.alias.forEach(function (al) {
      var n = norm(al); if (!IDX.exact[n]) IDX.exact[n] = a;
      var t = n.split(' '); if (t.length >= 2) IDX.multi.push({ a: a, t: t });
    }); });
    IDX.multi.sort(function (x, y) { return y.t.length - x.t.length; });
    return IDX;
  }
  /* Pictures: T, I, L and 1 are confused (TOTAL read as IOIAL, LYMPHOCYTES as TYMPHOCYTES), as are O/0, S/5 and B/8. On pages read by
     OCR a name that matches a known test once those letters are treated alike is matched to it (the printed name is left as read). */
  var FUZZY = false;
  function fold(s) { return String(s || '').toLowerCase().replace(/[tl1|!]/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/8/g, 'b').replace(/\s+/g, ' ').trim(); }
  function lev1(a, b) {
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
    var l = a.length > b.length ? a : b, sh = a.length > b.length ? b : a; return l.slice(i + 1) === sh.slice(i);
  }
  var FIDX = null;
  function findex() {
    var ix = index(); if (FIDX && FIDX.n === ix.n) return FIDX;
    FIDX = { n: ix.n, exact: {}, keys: [], multi: [] };
    Object.keys(ix.exact).forEach(function (k) { var f = fold(k); if (!FIDX.exact[f]) { FIDX.exact[f] = ix.exact[k]; FIDX.keys.push(f); } });
    ix.multi.forEach(function (m) { FIDX.multi.push({ a: m.a, t: m.t.map(fold) }); });
    return FIDX;
  }
  function fuzzyAnalyte(raw) {
    var fx = findex(), full = fold(norm(raw)), base = fold(norm(String(raw).replace(/\([^)]*\)/g, ' '))), tries = [full, base];
    (String(raw).match(/\(([^)]*)\)/g) || []).forEach(function (p) { tries.push(fold(norm(p))); });
    tries.slice().forEach(function (t) { var u = t.replace(/\s+(serum|plasma|blood|method|calculated|enzymatic)$/, '').replace(/^(s|sr|serum|plasma|blood|whole blood|calculated|method|total count)\s+/, ''); if (u !== t) tries.push(u); });
    var i, j;
    for (i = 0; i < tries.length; i++) if (tries[i] && fx.exact[tries[i]]) return fx.exact[tries[i]];
    var toks = full.split(' ');
    if (toks.length <= 7) for (j = 0; j < fx.multi.length; j++) { var m = fx.multi[j]; if (toks.length > m.t.length + 3) continue; if (m.t.every(function (w) { return toks.indexOf(w) >= 0; })) return m.a; }
    for (i = 0; i < tries.length; i++) if (tries[i] && tries[i].length >= 8) for (j = 0; j < fx.keys.length; j++) if (fx.keys[j].length >= 8 && lev1(tries[i], fx.keys[j])) return fx.exact[fx.keys[j]];
    return null;
  }
  var PREFIX = /^(s|sr|serum|plasma|blood|whole blood|calculated|method|total count)\s+/;
  function matchAnalyte(name) {
    var raw = String(name || ''), ix = index();
    var base = norm(raw.replace(/\([^)]*\)/g, ' ')), full = norm(raw), tries = [full, base];
    (raw.match(/\(([^)]*)\)/g) || []).forEach(function (p) { tries.push(norm(p)); });
    tries.slice().forEach(function (t) { var u = t.replace(PREFIX, '').replace(/\s+(serum|plasma|blood|method|calculated|enzymatic)$/, ''); if (u !== t) tries.push(u); });
    for (var i = 0; i < tries.length; i++) if (tries[i] && ix.exact[tries[i]]) return ix.exact[tries[i]];
    // all the words of a known name appear in this name (e.g. "Cholesterol - Total" has the words of "total cholesterol")
    var toks = full.split(' '), ratio = /ratio/.test(full);
    if (toks.length > 7) return FUZZY ? fuzzyAnalyte(raw) : null;
    for (var k = 0; k < ix.multi.length; k++) {
      var m = ix.multi[k];
      if (toks.length > m.t.length + 3) continue;
      if (ratio !== (m.t.indexOf('ratio') >= 0)) continue;
      if (m.t.every(function (w) { return toks.indexOf(w) >= 0; })) return m.a;
    }
    return FUZZY ? fuzzyAnalyte(raw) : null;
  }

  /* ---- what is on each page ---- */
  var TOPICS = null;
  function topics() {
    if (TOPICS) return TOPICS;
    TOPICS = (root.LAB_TOPICS || []).map(function (t) {
      var words = {}, add = function (w) { var n = norm(w); if (n.length >= 4) words[n] = 1; };
      (t.words || []).forEach(add);
      if (t.kind === 'values') ANALYTES.forEach(function (a) {
        if ((t.tests || [t.test]).indexOf(a.test) >= 0 || (t.keys && t.keys.indexOf(a.key) >= 0)) a.alias.forEach(add);
      });
      return { name: t.name, test: t.test, kind: t.kind, tests: t.tests || [t.test], keys: t.keys || [], head: t.head.map(norm), words: Object.keys(words) };
    });
    return TOPICS;
  }
  function topicScore(t, text) {
    var sc = 0;
    t.head.forEach(function (h) { if (text.indexOf(' ' + h + ' ') >= 0) sc += 3; });
    t.words.forEach(function (w) { if (text.indexOf(' ' + w + ' ') >= 0) sc += 1; });
    return sc;
  }
  /* For every page: is it a table of results, a written report (ECG, echo, scan) or other text, and which topics does it carry. */
  var SUMMARY_TITLE = /\b(summary|overview|highlights?|at a glance|key findings|doctor'?s? (note|notes|comments?)|recommendations?|diet plan|disclaimer|table of contents|contents|index|health score|your report|abnormal results)\b/i;
  /* the biggest text on a page is its title; a page titled "Summary" is not a results table even if it holds a few numbers */
  function pageTitle(rows) {
    if (!rows.length) return '';
    var hs = rows.map(function (r) { return r.h; }).sort(function (a, b) { return a - b; }), med = hs[Math.floor(hs.length / 2)] || 9;
    var byTop = rows.slice().sort(function (a, b) { return b.y - a.y; });
    var big = byTop.filter(function (r) { return r.h >= med * 1.25; }).slice(0, 3);
    if (!big.length) big = byTop.slice(0, 1);
    return big.map(function (r) { return r.cells.map(function (c) { return c.text; }).join(' '); }).join(' ').replace(/\s+/g, ' ').trim();
  }
  function classifyPages(pages) {
    return pages.map(function (pg) {
      var text = ' ' + norm(pg.rows.map(function (r) { return r.cells.map(function (c) { return c.text; }).join(' '); }).join(' ')) + ' ';
      var tab = pageScore(pg.rows), title = pageTitle(pg.rows), out = { page: pg.page, kind: 'text', topics: [], table: tab, title: title };
      var sc = topics().map(function (t) { return { t: t, s: topicScore(t, text) }; });
      if (SUMMARY_TITLE.test(title) && title.length < 80) {
        out.reason = 'Titled \u201c' + title + '\u201d';
      } else if (tab >= 1) {
        out.kind = 'results';
        sc.filter(function (x) { return x.t.kind === 'values' && x.s >= 3; }).sort(function (a, b) { return b.s - a.s; }).forEach(function (x) { out.topics.push(x.t.name); });
      } else {
        var f = sc.filter(function (x) { return x.t.kind === 'findings' && x.s >= 4; }).sort(function (a, b) { return b.s - a.s; });
        if (f.length) { out.kind = 'findings'; out.topics = [f[0].t.name]; }
      }
      return out;
    });
  }
  /* A value keeps the heading printed above it, unless that heading is clearly about another kind of test than the value is
     (a note under the thyroid table must not become the panel of CA-125). Then the value is listed under its own test name. */
  /* "Investigation Performed : COMPLETE BLOOD COUNT" is the panel "Complete Blood Count" */
  function cleanHeading(line) {
    var h = String(line || '').replace(/\s+/g, ' ').trim().replace(/^[A-Za-z]nvestigations?\s*(performed|done|requested|name)?\s*[:\-\u2013]?\s*/i, '').replace(/^(tests?\s*(performed|done|name)?|panel|profile name)\s*[:\-\u2013]\s*/i, '').trim();
    if (/complete blood$/i.test(h)) h += ' Count';
    return h || String(line || '').replace(/\s+/g, ' ').trim();
  }
  function panelFor(heading, key) {
    if (!heading || !key) return heading || '';
    var an = null; ANALYTES.forEach(function (x) { if (x.key === key) an = x; });
    if (!an) return heading;
    var n = ' ' + norm(heading) + ' ', hit = topics().filter(function (t) { return t.head.some(function (w) { return w && n.indexOf(w) >= 0; }); });
    if (!hit.length) return heading;
    var own = topicOfAnalyte(key);
    if (!own || hit.some(function (t) { return t.name === own; })) return heading;
    return an.test || an.name || heading;
  }
  function topicOfAnalyte(key) {
    var a = null; ANALYTES.forEach(function (x) { if (x.key === key) a = x; });
    if (!a) return '';
    var t = topics().filter(function (x) { return x.kind === 'values' && (x.keys.indexOf(key) >= 0 || (!x.keys.length && x.tests.indexOf(a.test) >= 0)); })[0];
    return t ? t.name : '';
  }

  /* A test name that wraps onto a second line ("HEMOGLOBIN (COLORIMETRIC" / "METHOD)  11.7 g/dL"): the first line has an open bracket and no
     result, the next line closes it, so the two are one name. Works on copies; the page rows are not changed. */
  function joinWrapped(rows) {
    var out = [], i, open = function (t) { return (t.match(/\(/g) || []).length > (t.match(/\)/g) || []).length; };
    for (i = 0; i < rows.length; i++) {
      var r = rows[i], nx = rows[i + 1], line = r.cells.map(function (c) { return c.text; }).join(' ').trim();
      if (nx && open(line) && r.cells.length <= 2 && !r.cells.some(function (c) { return NUM.test(c.text.trim()); }) && nx.cells.length && (nx.cells[0].text.match(/\)/g) || []).length > (nx.cells[0].text.match(/\(/g) || []).length && Math.abs(r.y - nx.y) < Math.max(r.h, nx.h) * 3.2) {
        var c0 = nx.cells[0], merged = {}; Object.keys(c0).forEach(function (k) { merged[k] = c0[k]; });
        merged.text = r.cells.map(function (c) { return c.text; }).join(' ').trim() + ' ' + c0.text; merged.x = Math.min(c0.x, r.cells[0].x);
        var nr = {}; Object.keys(nx).forEach(function (k) { nr[k] = nx[k]; }); nr.cells = [merged].concat(nx.cells.slice(1)); out.push(nr); i++; continue;
      }
      out.push(r);
    }
    return out;
  }

  /* ---- text items -> rows of cells ---- */
  function rowsFromItems(items) {
    var its = items.filter(function (i) { return i.str && i.str.trim(); }).map(function (i) {
      return { t: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0, h: i.height || Math.abs(i.transform[3]) || 9, vf: i.vf || null, b: !!i.bold };
    });
    if (!its.length) return [];
    var hs = its.map(function (i) { return i.h; }).sort(function (a, b) { return a - b; });
    var med = hs[Math.floor(hs.length / 2)] || 9, tol = Math.max(2, med * 0.45);
    // a tilted scan: find the slope that lines the text up into the sharpest rows, and straighten the heights
    if (its.length >= 12) {
      var xs = its.map(function (i) { return i.x; }).sort(function (a, b) { return a - b; }), xc = xs[Math.floor(xs.length / 2)], bw = Math.max(1.5, med * 0.5), best = 0, bestScore = -1, zeroScore = 0;
      for (var sl = -0.06; sl <= 0.0601; sl += 0.002) {
        var bins = {}, sc = 0; its.forEach(function (i) { var k = Math.round((i.y - sl * (i.x - xc)) / bw); bins[k] = (bins[k] || 0) + 1; });
        Object.keys(bins).forEach(function (k) { sc += bins[k] * bins[k]; });
        if (Math.abs(sl) < 0.0005) zeroScore = sc;
        if (sc > bestScore) { bestScore = sc; best = sl; }
      }
      if (Math.abs(best) >= 0.004 && bestScore > zeroScore * 1.06) its.forEach(function (i) { i.y = i.y - best * (i.x - xc); });
    }
    its.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var rows = [];
    its.forEach(function (it) {
      var r = rows.length ? rows[rows.length - 1] : null;
      if (r && Math.abs(r.y - it.y) <= tol) { r.items.push(it); r.y = (r.y * (r.items.length - 1) + it.y) / r.items.length; }
      else rows.push({ y: it.y, items: [it] });
    });
    rows.forEach(function (r) {
      r.items.sort(function (a, b) { return a.x - b.x; });
      var cells = [];
      r.items.forEach(function (it) {
        var c = cells[cells.length - 1];
        var gap = c ? it.x - c.x2 : 0;
        if (c && gap < Math.max(med * 0.9, 4)) { c.text += (gap > med * 0.15 ? ' ' : '') + it.t.trim(); c.x2 = it.x + it.w; c.h = Math.max(c.h, it.h); if (it.vf && !c.vf) c.vf = it.vf; if (it.b) c.b = true; }
        else cells.push({ text: it.t.trim(), x: it.x, x2: it.x + it.w, h: it.h, y: it.y, vf: it.vf || null, b: !!it.b });
      });
      r.cells = cells; r.h = Math.max.apply(null, cells.map(function (c) { return c.h; }));
    });
    // a unit / range / method line printed just under its test, with nothing in the name column, belongs to the row above
    var out = [];
    rows.forEach(function (r) {
      var p = out.length ? out[out.length - 1] : null;
      if (p && p.cells.length >= 2 && r.cells.length <= 4 && p.y - r.y > 0.3 * p.h && p.y - r.y < 2.6 * p.h && r.cells[0].x > p.cells[1].x - 8 &&
          r.cells.every(function (c) { return p.cells.every(function (q) { return Math.abs(c.x - q.x) > 15; }); }) &&
          (NUM.test(p.cells[1].text.trim()) || QUAL.test(p.cells[1].text.trim()) || CRANGE.test(p.cells[1].text.trim())) &&
          r.cells.some(function (c) { return /^\/?[HL]PF$|^[<>]?=?\s*\d[\d.\s]*([-\u2013]\s*\d[\d.]*)?$|^(microscopy|strip|method)/i.test(c.text.trim()) || QUAL.test(c.text.trim()); })) {
        p.cells = p.cells.concat(r.cells).sort(function (a, b) { return a.x - b.x; }); p.h = Math.max(p.h, r.h);
      } else out.push(r);
    });
    return out;
  }

  /* ---- header detection ---- */
  function headerCols(row) {
    var hits = row.cells.filter(function (c) { return HEADER_WORDS.test(c.text) && c.text.length < 40 && !/\d/.test(c.text); });
    if (hits.length < 3 || row.cells.length > 9) return null;
    var cols = { name: null, value: null, unit: null, ref: null, flag: null, method: null };
    row.cells.forEach(function (c, i) {
      var t = c.text.toLowerCase(), cx = (c.x + c.x2) / 2;
      if (/(test|investigation|parameter|analyte)/.test(t) && !cols.name) cols.name = cx;
      else if (/(result|value|observed)/.test(t) && !cols.value) cols.value = cx;
      else if (/\bunits?\b/.test(t) && !cols.unit) cols.unit = cx;
      else if (/(reference|referral|referred|range|interval|normal|biological|bio\.?)/.test(t) && !cols.ref) cols.ref = cx;
      else if (/flag/.test(t)) cols.flag = cx;
      else if (/(method|technique|methodology)/.test(t)) cols.method = cx;
    });
    if (cols.name === null) cols.name = row.cells[0].x;
    if (cols.value === null) return null;
    return cols;
  }
  function assign(row, cols) {
    var keys = Object.keys(cols).filter(function (k) { return cols[k] !== null; });
    var out = { name: '', value: '', unit: '', ref: '', flag: '', method: '' };
    row.cells.forEach(function (c) {
      var cx = (c.x + c.x2) / 2, best = null, bd = 1e9;
      keys.forEach(function (k) { var d = Math.abs(cols[k] - cx); if (k === 'name' && c.x < cols.name + 3) d = Math.min(d, 0); if (d < bd) { bd = d; best = k; } });
      out[best] = (out[best] ? out[best] + ' ' : '') + c.text;
    });
    return out;
  }

  /* ---- fallback: one line of text -> parts ---- */
  var NUM = /^[<>]?\s*[+-]?\d[\d,]*\.?\d*(?:\s*(?:[#*\u2191\u2193]+|HH|LL|H|L))?$/;
  var UNIT = /^(%|[a-zA-Z\u00b5\u03bc][a-zA-Z0-9\u00b5\u03bc\/\^\.%\-]*|x?10\^?\d+\/?[a-zA-Z]*|[a-zA-Z]+\/[a-zA-Z0-9\.\^]+)$/;
  /* a count printed as a span ("4-5" per field) */
  var CRANGE = /^\d{1,3}\s*[-\u2013]\s*\d{1,3}$/;
  function splitLine(cells) {
    var toks = cells.map(function (c) { return c.text; }).join(' ').split(/\s+/);
    var vi = -1;
    for (var i = 1; i < toks.length; i++) if (NUM.test(toks[i]) || isQual(toks[i]) || (CRANGE.test(toks[i]) && /[\/ ][HL]PF\b/i.test(cells.map(function (c) { return c.text; }).join(' ')))) { vi = i; break; }
    if (vi < 1) return null;
    var out = { name: toks.slice(0, vi).join(' '), value: toks[vi], unit: '', ref: '', flag: '' };
    var k = vi + 1;
    // a count printed as a span with spaces ("4 - 5") for a test that is counted per field
    if (/^\d{1,3}$/.test(toks[vi]) && /^[-\u2013]$/.test(toks[k] || '') && /^\d{1,3}$/.test(toks[k + 1] || '')) { var an = matchAnalyte(out.name); if ((an && an.unit === '/hpf') || /hpf|lpf/i.test(toks.join(' '))) { out.value = toks[vi] + '-' + toks[k + 1]; k += 2; } }
    if (/^(H|L|High|Low|HH|LL|\*|#|\u2191|\u2193)$/i.test(toks[k] || '')) { out.flag = toks[k]; k++; }
    if (toks[k] && (UNIT.test(toks[k]) || /^\/[HL]PF$/i.test(toks[k])) && !NUM.test(toks[k]) && !(QUAL.test(toks[k]) || qualWord(toks[k])) && !/^(to|up|less|more|above|below|male|female|m|f)$/i.test(toks[k])) { out.unit = toks[k]; k++; }
    out.ref = toks.slice(k).join(' ');
    return out;
  }

  /* ---- reference ranges and status ---- */
  function num(s) { return parseFloat(String(s).replace(/,/g, '')); }
  function bandsOf(ref) {
    var out = [], m, re;
    var lab = '([A-Za-z][A-Za-z \\/]*?)';
    var op = '(<=|>=|<|>|\u2264|\u2265)?';
    var nm = '(\\d+(?:\\.\\d+)?)';
    var reLabel = new RegExp(lab + '\\s*[:\\-]?\\s*' + op + '\\s*' + nm + '(?:\\s*(?:-|\u2013|to)\\s*' + nm + ')?', 'g');
    var reNum = new RegExp(op + '\\s*' + nm + '(?:\\s*(?:-|\u2013|to)\\s*' + nm + ')?\\s*[:\\-]?\\s*' + lab + '(?=\\s*(?:<|>|\u2264|\u2265|\\d)|\\s*$)', 'g');
    function runLabel() { var o = []; reLabel.lastIndex = 0; while ((m = reLabel.exec(ref))) o.push({ label: m[1].trim(), op: m[2] || '', a: num(m[3]), b: m[4] ? num(m[4]) : null }); return o; }
    function runNum() { var o = []; reNum.lastIndex = 0; while ((m = reNum.exec(ref))) o.push({ label: m[4].trim(), op: m[1] || '', a: num(m[2]), b: m[3] ? num(m[3]) : null }); return o; }
    // Text that starts with a number or comparison reads "<5.7 Normal 5.7-6.4 Prediabetes"; otherwise "Desirable: <200 Borderline: 200-239"
    var numberFirst = /^\s*[<>\u2264\u2265\d]/.test(ref);
    out = numberFirst ? runNum() : runLabel();
    if (out.length < 2) out = numberFirst ? runLabel() : runNum();
    return out.filter(function (b) { return b.label; });
  }
  function inBand(v, b) {
    if (b.b !== null) return v >= b.a && v <= b.b;
    if (b.op === '<') return v < b.a; if (b.op === '<=' || b.op === '\u2264') return v <= b.a;
    if (b.op === '>') return v > b.a; if (b.op === '>=' || b.op === '\u2265') return v >= b.a;
    return v === b.a;
  }
  function bandStatus(label) {
    var l = label.toLowerCase();
    if (/(borderline|prediabet|pre-diabet|insufficien|intermediate|moderate)/.test(l)) return 'borderline';
    if (/(normal|desirable|optimal|sufficien|adequate|low risk|acceptable|non[- ]?diabetic|healthy)/.test(l)) return 'normal';
    if (/(deficien|low)/.test(l)) return 'low';
    return 'high';
  }
  function sexPart(ref, sex) {
    if (!/(male|female|\bm\s*[:\-]|\bf\s*[:\-])/i.test(ref)) return ref;
    var s = sex === 'Female' ? 'f' : sex === 'Male' ? 'm' : null;
    if (!s) return null;
    var parts = ref.split(/(?=\b(?:male|female|m|f)\b\s*[:\-])/i).map(function (p) { return p.trim(); }).filter(Boolean);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].toLowerCase();
      if (s === 'f' ? /^(female|f)\b/.test(p) : /^(male|m)\b/.test(p)) return parts[i].replace(/^[A-Za-z]+\s*[:\-]?\s*/, '');
    }
    return null;
  }
  /* returns { status, band } ; status is one of normal, borderline, low, high, abnormal or '' (cannot tell) */
  /* The status is only what the report itself marks on the result: H, L, HH, LL, High, Low, an arrow, or a # or * mark (which says
     "outside the range" without saying which side). Numbers are never compared with the printed range here, and nothing is
     worked out from the value, so a misread number can never produce a status. No mark on the report means no status. */
  function statusFor(valueText, refText, sex, flag) {
    var f = String(flag || '').trim().toLowerCase(), s = '';
    if (/^(h|hh|high|\u2191+)$/.test(f)) s = 'high';
    else if (/^(l|ll|low|\u2193+)$/.test(f)) s = 'low';
    else if (f === 'bold' || /^[#*]+$/.test(f) || /^(a|abn|abnormal|critical)$/.test(f)) s = 'abnormal';
    return { status: s, band: '' };
  }

  /* ---- metadata ---- */
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  /* a slip in one tidy-up step must never lose the reading: each step and each row is guarded, and the row stays as it was read */
  function guard(fn) { try { fn(); } catch (e) { if (typeof console !== 'undefined' && console.warn) console.warn('labs-parse step skipped', e); } }
  function each(list, fn) { list.forEach(function (x) { guard(function () { fn(x); }); }); }
  var CONF = 'Reading confidence is low for this number. Please double check it against the page.';
  function isoDate(s) {
    var m;
    s = String(s).replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1');
    // a picture often puts spaces around the separators ("12 / 11 / 2026") and reads 0 as O and 1 as l or I
    if (FUZZY) s = s.replace(/[\dOolIi]{1,2}\s*[\/\-.]\s*[\dOolIi]{1,2}\s*[\/\-.]\s*[\dOolIi]{2,4}/g, function (d) { return d.replace(/[Oo]/g, '0').replace(/[lIi]/g, '1'); });
    s = s.replace(/(\d)\s*([\/\-.])\s*(\d)/g, '$1$2$3').replace(/(\d)\s*([\/\-.])\s*(\d)/g, '$1$2$3');
    if ((m = s.match(/\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/))) return fmt(+m[1], +m[2], +m[3]);
    if ((m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i)) && MONTHS[m[1].toLowerCase()]) return fmt(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
    if ((m = s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/))) { var y = +m[3]; if (y < 100) y += 2000; return fmt(y, +m[2], +m[1]); }
    if ((m = s.match(/(\d{1,2})(?:\s+of)?[\s\-\/.](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s\-,\/.]+(\d{2,4})/i))) { var mo = MONTHS[m[2].toLowerCase()]; if (mo) { var yy = +m[3]; if (yy < 100) yy += 2000; return fmt(yy, mo, +m[1]); } }
    return '';
  }
  function fmt(y, mo, d) { if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return ''; return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); }


  /* ---- does a row look like a real result, or like a sentence from a note, guideline or interpretation? ----
     Works from the shape of the text only, so it does not depend on any lab's layout or on the tests we know. */
  var UNIT_BARE = /^(fl|pg|ratio|index|score|inr|titre|titer|cells|cumm|hpf|lpf|seconds?|secs?|gms?|mg|mmol|meq|iu|miu|uiu|µiu|mmhg|mosm|ml|dl|kg)$/i;
  var NOT_UNIT_WORD = /\b(and|or|the|of|in|is|are|to|for|with|seen|than|that|which|not|be|by|as|at|on|an?|it|if)\b/i;
  function isUnitOk(u, a) {
    u = String(u || '').trim().replace(/\s*([\/^])\s*/g, '$1'); if (!u) return true;
    if (/^[a-z\u00b5\u03bc]( [a-z]{1,2})$/i.test(u)) u = u.replace(' ', '');           // "f L", "p g"
    if (UNIT_CELL.test(u) || UNIT_BARE.test(u)) return true;
    if (a && a.unit && norm(a.unit) === norm(u)) return true;
    if (u.length <= 18 && /[\/%^]/.test(u) && /^[A-Za-zµμ0-9\^\/%\.\-\s*]+$/.test(u) && !NOT_UNIT_WORD.test(u)) return true;
    return false;
  }
  var RANGE_START = /^(up|upto|less|more|above|below|to|nil|negative|absent|present|not|male|female|adult|adults|child|children|neonate|infant|upper|lower|trace|normal|desirable|optimal|borderline|high|low|very|near|positive|reactive|non|fasting|random|deficient|insufficient|sufficient|toxic|age|pregnan\w*|cord|m|f|\d)/i;
  var RANGE_WORD = /^(desirable|optimal|borderline|normal|high|low|very|near|above|below|upto|up|than|less|more|male|females?|males?|adults?|child|children|neonate|infants?|risk|category|negative|positive|nil|absent|present|trace|deficient|deficiency|insufficient|insufficiency|sufficient|sufficiency|toxic|prediabetes|prediabetic|diabetes|diabetic|non|and|or|years?|yrs?|days?|months?|weeks?|fasting|random|post|prandial|cord|pregnant|pregnancy|trimester|first|second|third|age|group|levels?|goal|target|cutoff|hours?|hrs?|only|per|min|max|upper|lower|limit)$/i;
  function proseRef(ref) {
    ref = String(ref || '').trim(); if (!ref) return false;
    var words = ref.match(/[A-Za-z]{3,}/g) || [], low = words.filter(function (w) { return w === w.toLowerCase() && !RANGE_WORD.test(w); });
    if (low.length >= 3) return true;
    if (/^[a-z]/.test(ref) && !RANGE_START.test(ref)) return true;
    return false;
  }
  var SENT_START = /^(although|however|therefore|thus|hence|please|patients?|individuals?|this|these|those|it|its|if|when|while|since|because|kindly|refer|values?|results?|levels?|elevated|increased|decreased|seen|screening|initiated|consider|recommended|suggested|treatment|targets?|goals?|low-risk|high-risk|very high-risk|moderate-risk|persons?|subjects?|children|adults?|males?|females?|age|risk)\b/i;
  function nameFragment(name) {
    name = String(name || '').trim();
    if (/^[^A-Za-z]/.test(name) || /^[a-z]/.test(name) && !/^[a-z]{1,3}[A-Z]/.test(name)) return true;   // starts mid-sentence ("eGFR" style names are fine)
    if (/;/.test(name) || /[.!?]\s+[A-Za-z]/.test(name) || /[,:;]$/.test(name)) return true;
    if (/^(and|or|of|in|for|to|the|is|are|if|by|with|than|that|which|when|as|at|on|an?)\b/i.test(name)) return true;
    if (SENT_START.test(name)) return true;
    if (/\bgroup$/i.test(name)) return true;
    if (name.split(/\s+/).length > 8) return true;
    return false;
  }
  function lineProse(line) {
    var w = String(line || '').match(/[A-Za-z]{2,}/g) || []; if (w.length < 9) return false;
    var lower = w.filter(function (x) { return x === x.toLowerCase(); }).length;
    return lower / w.length >= 0.6;
  }
  var NOTE_START = /^(notes?|comments?|interpretation|clinical (significance|notes?|utility|correlation|use)|remarks?|guidelines?|risk (stratification|categor\w+)|please note|limitations?|disclaimer|recommendations?|therapeutic goals?|advisory|kindly note|important)\b\s*[:\-]?/i;
  /* returns '' when the row looks like a result, otherwise the reason it looks like text */
  /* result words, read with the same letter confusions as above ("ABSENI" for ABSENT) */
  var QWORDS = ['absent', 'present', 'nil', 'trace', 'negative', 'positive', 'reactive', 'non reactive', 'nonreactive', 'detected', 'not detected', 'clear', 'turbid', 'hazy', 'adequate', 'pale yellow', 'yellow', 'straw', 'amber'].map(function (w) { return fold(w).replace(/\s+/g, ''); });
  /* two letters swapped next to each other (PRESETN for PRESENT) */
  function swap1(a, b) { if (a.length !== b.length) return false; for (var i = 0; i + 1 < a.length; i++) if (a[i] !== b[i]) return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); return false; }
  function qualWord(v) {
    v = String(v || '').trim(); if (!/^[A-Za-z][A-Za-z \-]{2,19}$/.test(v)) return false;
    var f = fold(v).replace(/[\s\-]+/g, ''); return QWORDS.some(function (w) { return w === f || (f.length >= 5 && (lev1(w, f) || swap1(w, f))); });
  }
  function judge(t, a, line, inNotes) {
    var unitOk = isUnitOk(t.unit, a), refProse = proseRef(t.ref), val = String(t.value || '').trim();
    var rangeLike = /\d\s*[-–]\s*\d|[<>≤≥]\s*=?\s*\d|\b(desirable|normal|optimal|borderline|negative|positive|absent|present)\b/i.test(t.ref || '');
    if (!a && nameFragment(t.name)) return 'The name reads like part of a sentence, not a test.';
    // a short plain name with a result printed as a word (ABSENT, PRESENT, TRACE...) is a result even if the test is not one we know; the unit/range columns then often hold the expected word or the method
    if (qualWord(val) && /^[A-Za-z][A-Za-z0-9 \/&.\-]{2,40}$/.test(t.name) && /[A-Za-z]{2}/.test(t.name) && t.name.split(/\s+/).length <= 5 && !refProse && !/^(normal|abnormal)$/i.test(val)) {
      if (t.unit && qualWord(t.unit) && !(t.ref && qualWord(t.ref))) { if (t.ref && !t.method && !refProse) t.method = String(t.ref).slice(0, 60); t.ref = t.unit; t.unit = ''; } else if (t.unit && !isUnitOk(t.unit, a)) { if (!t.ref) t.ref = t.unit; t.unit = ''; }
      return '';
    }
    if (!a && t.unit && !unitOk) return '“' + t.unit + '” is not a unit, so this looks like note text.';
    if (!a && /^(normal|abnormal)$/i.test(val) && (t.unit || refProse || String(t.ref || '').length > 20)) return '“' + val + '” is a verdict in a comment, not a result.';
    if (inNotes && !(a && unitOk && t.unit && t.ref && !refProse)) return 'Sits under a notes or interpretation heading.';
    var prose = lineProse(line);
    if (refProse && prose) return 'The range column and the whole line read like a sentence, so this looks like note text.';
    var sc = (a ? 3 : 0) + (t.unit && unitOk ? 2 : 0) + (t.ref && !refProse && rangeLike ? 1 : 0) + ((t.method || t.flag) ? 1 : 0) - (!unitOk ? 3 : 0) - (refProse ? 2 : 0) - (t.name.split(/\s+/).length > 6 ? 2 : 0) - (prose ? 2 : 0);
    if (sc < 1) return refProse ? 'The range column holds a sentence, so this looks like note text.' : prose ? 'The whole line reads like a sentence.' : 'Too little to tell it from text (no known test, unit or range).';
    return '';
  }
  /* a result printed as a word ("Pale yellow", "Aromatic") is accepted only for tests known to be reported that way */
  function textRes(parts) {
    var a0 = parts && parts.name ? matchAnalyte(String(parts.name).replace(/\s+/g, ' ').trim()) : null;
    return !!(a0 && a0.text && /^[A-Za-z][A-Za-z \-\/]{1,29}$/.test(String(parts.value || '').trim()));
  }
  function cleanRef(s) { return String(s || '').replace(/([<>])\s*\/\s*=/g, '$1=').replace(/=\s*\/\s*([<>])/g, '$1=').replace(/\s+/g, ' ').trim(); }
  var BANDNAME = /^(very high|borderline high|borderline|high|low|desirable|optimal|near optimal|above optimal|normal|male|female|adult|child|children)\b\s*(\([^)]*\))?\s*[:\-]/i;
  /* ---- main: pages = [{ page, rows }] ---- */
  /* How much a page looks like a table of results: rows that hold a number AND (a unit OR a range). Independent of any lab's layout. */
  var UNIT_CELL = /^(mg\/d?l|g\/d?l|gm\/d?l|gm%|ng\/m?l|pg\/m?l|ug\/d?l|\u00b5g\/d?l|mcg\/d?l|u?iu\/m?l|miu\/l|mu\/l|u\/l|iu\/l|mmol\/l|meq\/l|mm\/hr|mm\/h|fl|pg|%|thou\/cumm|lakh\/cumm|million\/cumm|mill\/cumm|10\^?[0-9]+\/\w+|\/cumm|\/ul|\/hpf|cells\/\w+|sec|seconds|ratio|mg\/l|ml\/min.*|mosm\/kg)$/i;
  var RANGE_IN = /\d\s*(-|\u2013|to)\s*\d|[<>]=?\s*\d|up to\s*\d/i;
  var METHOD_RE = /^(spectrophotometr|photometr|colorimetr|microscop|dhss|flow cytometr|impedance|electrical impedance|calculated|calculation|immunoturbidimetr|turbidimetr|nephelometr|clia\b|eclia\b|ecl\b|cmia\b|elisa|hplc|enzymatic|glucose oxidase|gop[- ]?pod|hexokinase|jaffe|ise\b|ion selective|potentiometr|ifcc|uricase|cholesterol oxidase|reflectance|dipstick|manual|westergren|automated|capillary electrophoresis|latex|agglutination|chemiluminescen|electrochemiluminescen|fluorescen|rt-?pcr|pcr\b|biuret|bcg\b|bcp\b|diazo|sls\b|lyse|photo ?metric|colou?rimetric|kinetic|end point|endpoint|immunoassay|cloud)/i;
  function isMethod(t) { t = String(t || '').trim(); return t.length > 2 && t.length <= 60 && METHOD_RE.test(t); }
  function pageScore(rows) {
    var n = 0;
    rows.forEach(function (r) {
      var hasNum = false, hasUnitOrRange = false;
      var cl = r.cells.length === 1 && r.cells[0].text.trim().split(/\s+/).length >= 3 ? r.cells[0].text.trim().split(/\s+/).map(function (w) { return { text: w }; }) : r.cells;   // a whole line printed as one piece of text
      cl.forEach(function (c) {
        var t = c.text.trim();
        if (NUM.test(t)) hasNum = true;
        if (UNIT_CELL.test(t) || (RANGE_IN.test(t) && t.length < 60)) hasUnitOrRange = true;
      });
      if (hasNum && hasUnitOrRange) n++;
    });
    return n;
  }
  function pickPages(pages) {
    var sc = pages.map(function (p) { return pageScore(p.rows); }), cls = classifyPages(pages), sel = [];
    cls.forEach(function (c) { if (c.kind === 'results') sel.push(c.page); });
    if (!sel.length) pages.forEach(function (p, i) { if (sc[i] >= 1 && !(cls[i].reason)) sel.push(p.page); });
    // a page whose every row turns out to be note or guideline text is not a results page
    var g = guessCols(pages, sel), ex = extract(pages, null, sel, g && g.cols), per = {};
    ex.tests.forEach(function (t) { var c = per[t.page] = per[t.page] || { read: 0, aside: 0 }; if (t.aside) c.aside++; else c.read++; });
    sel = sel.filter(function (n) {
      var c = per[n]; if (!(c && c.read === 0 && c.aside > 0)) return true;
      cls.forEach(function (x) { if (x.page === n) { x.kind = 'text'; x.reason = 'Only notes or guideline text (' + c.aside + ' line' + (c.aside === 1 ? '' : 's') + ' with numbers)'; } });
      return false;
    });
    return { scores: sc, sel: sel, cls: cls };
  }

  /* Guess where the columns are. Looks at rows that hold a result, then a unit or a range, and takes the typical x position of each role.
     Uses the header row too when there is one. Returns { cols, how, anchors } or null. */
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : null; }
  function guessCols(pages, only) {
    var nm = [], vl = [], un = [], rf = [], fl = [], me = [], n = 0, hdr = null;
    pages.forEach(function (pg) {
      if (only && only.indexOf(pg.page) < 0) return;
      pg.rows.forEach(function (r) {
        if (!hdr) { var h = headerCols(r); if (h) hdr = h; }
        var c = r.cells, vi = -1, i;
        for (i = 1; i < c.length; i++) if (NUM.test(c[i].text.trim()) || isQual(c[i].text.trim())) { vi = i; break; }
        if (vi < 1) return;
        var k = vi + 1, flag = null, unit = null, ref = null;
        if (c[k] && /^(H|L|High|Low|HH|LL|\*|#|\u2191|\u2193)$/i.test(c[k].text.trim())) { flag = c[k]; k++; }
        if (c[k] && UNIT_CELL.test(c[k].text.trim())) { unit = c[k]; k++; }
        if (c[k] && (RANGE_IN.test(c[k].text) || isQual(c[k].text.trim()))) ref = c[k];
        if (!unit && !ref) return;
        n++; nm.push(c[0].x); vl.push((c[vi].x + c[vi].x2) / 2);
        c.forEach(function (x, xi) { if (xi > vi && isMethod(x.text)) me.push((x.x + x.x2) / 2); });
        if (unit) un.push((unit.x + unit.x2) / 2); if (ref) rf.push((ref.x + ref.x2) / 2); if (flag) fl.push((flag.x + flag.x2) / 2);
      });
    });
    if (!hdr && n < 2) return null;
    var cols = { name: med(nm), value: med(vl), unit: un.length >= Math.max(2, n * 0.4) ? med(un) : null, ref: rf.length >= Math.max(2, n * 0.4) ? med(rf) : null, flag: fl.length >= Math.max(2, n * 0.2) ? med(fl) : null, method: me.length >= Math.max(2, n * 0.3) ? med(me) : null };
    if (hdr) { ['name', 'value', 'unit', 'ref', 'flag', 'method'].forEach(function (k) { if (hdr[k] !== null && hdr[k] !== undefined) cols[k] = hdr[k]; }); }
    if (cols.value === null || cols.name === null) return null;
    return { cols: cols, how: hdr ? 'header' : 'numbers', anchors: n };
  }
  function extract(pages, sex, only, fixed) {
    var meta = { date: '', lab: '', sex: '' }, tests = [], cols = fixed || null, cat = '', last = null, asideN = 0;
    var dateWait = 0, dateTier = 0, lastLine = '';
    pages.forEach(function (pg) {
      var rows = joinWrapped(pg.rows); dateWait = 0; FUZZY = !!(pg.ocr || pg.pictureText);
      rows.forEach(function (r) {
        var line = r.cells.map(function (c) { return c.text; }).join(' ');
        if (!meta.sex) { var sm = line.match(/\b(?:sex|gender)\s*[:\-]?\s*(male|female|m|f)\b/i) || line.match(/\b\d{1,3}\s*(?:years?|yrs?|y)\b\s*[\/,|]\s*(male|female|m|f)\b/i) || line.match(/\b(male|female)\s*[\/,|]\s*\d{1,3}\s*(?:years?|yrs?|y)\b/i); if (sm) meta.sex = /^f/i.test(sm[1]) ? 'Female' : 'Male'; }
        // the date: a collection / sample date always wins over a reported, registered or generic date
        if (dateTier !== 1) {
          var ci = line.search(/(collect|sample|drawn)/i), found = false;
          if (ci >= 0) {
            var dc = isoDate(line.slice(ci));
            if (dc) { meta.date = dc; dateTier = 1; meta.dateFrom = line; found = true; }
            else dateWait = 2;                      // label on one line, the date on the next ("Sample collection date" / "22/07/2026")
          } else if (dateWait > 0) {
            dateWait--; var d2 = line.length < 120 ? isoDate(line) : '';
            if (d2) { meta.date = d2; dateTier = 1; meta.dateFrom = lastLine + ' ' + line; found = true; }
          }
          if (!found && dateTier === 0 && /\bdate\b\s*[:\-]?\s*$/i.test(line) && !isoDate(line)) dateWait = 2;   // "Date :" with the date on the next line
          if (!found && dateTier === 0 && /(registered|reported|received|date)/i.test(line)) {
            var d3 = isoDate(line); if (d3) { meta.date = d3; dateTier = 2; meta.dateFrom = line; }
          }
        }
        lastLine = line;
        if (!meta.lab) LABS.forEach(function (n) { if (!meta.lab && line.toLowerCase().indexOf(n.toLowerCase()) >= 0) meta.lab = n.replace('Dr. ', 'Dr '); });
      });
      if (only && only.indexOf(pg.page) < 0) return;
      var inNotes = false;
      rows.forEach(function (r, ri) {
        var hc = headerCols(r);
        if (hc) { if (!fixed) cols = hc; inNotes = false; return; }
        var line = r.cells.map(function (c) { return c.text; }).join(' ').trim();
        if (!line) return;
        if (NOTE_START.test(line) && (line.length < 60 || /^[A-Za-z ]{3,30}:/.test(line))) inNotes = true;
        // a range line printed as its own row ("High: >/= 240 mg/dL") belongs to the test above it
        if (last && last.page === pg.page && BANDNAME.test(line) && Math.abs(last.y - r.y) < r.h * 5 && !inNotes) { last.ref = cleanRef(last.ref + ' ' + line); last.y = r.y; return; }
        if (last && Math.abs(last.y - r.y) < r.h * 3.2 && /^(male|female|desirable|optimal|borderline|normal|near optimal|high|very high|low|deficien\w*|insufficien\w*|sufficien\w*|prediabet\w*|diabet\w*|adult|child\w*)\s*:/i.test(line)) { last.ref = (last.ref + ' ' + line).trim(); last.y = r.y; return; }
        // a unit line that wrapped under its test: "/HPF  0-4  Microscopy" belongs to the row above
        if (last && last.page === pg.page && !last.ref && (!last.unit || /^\/?[hl]pf$/i.test(last.unit)) && CRANGE.test(String(last.value || '')) && Math.abs(last.y - r.y) < r.h * 3.2 && /^\/?[HL]PF\b/i.test(line)) {
          var lt = line.split(/\s+/); last.unit = '/' + lt[0].replace(/^\//, '').toUpperCase(); var rr = lt.slice(1).join(' ');
          var rm = rr.match(/^(\d{1,3}\s*[-\u2013]\s*\d{1,3}|[<>]=?\s*\d+)\s*(.*)$/); if (rm) { last.ref = cleanRef(rm[1]); if (rm[2] && !last.method) last.method = rm[2].slice(0, 60); }
          last.y = r.y; return;
        }
        var parts = cols ? assign(r, cols) : null;
        if (!parts || !(NUM.test((parts.value || '').split(/\s+/)[0] || '') || isQual((parts.value || '').trim()) || CRANGE.test((parts.value || '').trim()) || textRes(parts))) parts = splitLine(r.cells);
        var valTok = parts ? (parts.value || '').trim().split(/\s+/)[0] : '';
        var okVal = parts && (NUM.test(valTok) || isQual((parts.value || '').trim()) || CRANGE.test((parts.value || '').trim()) || textRes(parts));
        if (!okVal) {
          // continuation of the previous test (wrapped name, or a reference range on its own line)
          if (last && Math.abs(last.y - r.y) < r.h * 3.2) {
            if (/^method\s*:/i.test(line)) { last.method = line.replace(/^method\s*:?\s*/i, '').slice(0, 60); return; }
            if (r.cells.length === 1 && isMethod(line) && !last.method) { last.method = line.slice(0, 60); return; }
            if (r.cells.length === 1 && /^\(.*\)$/.test(line)) { last.name += ' ' + line; last.analyte = (matchAnalyte(last.name) || {}).key || last.analyte; return; }
            if (/^(male|female|m\s*[:\-]|f\s*[:\-]|[<>]=?|\d+(\.\d+)?\s*(-|\u2013|to)\s*\d|up to|desirable|optimal|borderline|normal|high|low|deficien|insufficien|sufficien|\d+(\.\d+)?\s*[-:]?\s*(normal|desirable|optimal|borderline|high|low))/i.test(line) && r.cells.length <= 3) { last.ref = (last.ref + ' ' + line).trim(); last.y = r.y; return; }
          }
          if (r.cells.length <= 2 && line.length < 60 && !/\d{3,}/.test(line) && /[A-Za-z]{4,}/.test(line) && !SKIP_NAME.test(line) && isPanelHeading(line)) { cat = cleanHeading(line); if (!NOTE_START.test(line)) inNotes = false; }
          return;
        }
        var name = (parts.name || '').replace(/\s+/g, ' ').trim();
        // the first word of a two-word result stuck to the name ("COLOUR Pale" + "Yellow"): put it back before judging the row
        var gm = name.match(/^(.{2,}?)\s+([A-Za-z]+)$/);
        if (gm && !matchAnalyte(name) && QUAL.test((gm[2] + ' ' + (parts.value || '')).trim())) { name = gm[1]; parts.value = gm[2] + ' ' + String(parts.value).trim(); }
        if (name.length < 2 || !/[A-Za-z]{2}/.test(name) || SKIP_NAME.test(name) || /^\d/.test(name)) return;
        var a = matchAnalyte(name);
        var unit = (parts.unit || '').trim(), ref = (parts.ref || '').trim(), method = (parts.method || '').trim();
        if (!method) r.cells.forEach(function (c, ci) { if (ci > 0 && !method && isMethod(c.text) && c.text !== name) { method = c.text; ref = ref.replace(c.text, '').trim(); } });
        if (/^[HL]PF$/i.test(unit)) unit = '/' + unit.toUpperCase();   // "HPF" read without its slash
        if (!a && !ref && !unit && !pg.keepAll) return;            // address lines, ids and other noise
        var rawVal = (parts.value || '').trim();
        var rangeLike = /\d\s*[-\u2013]\s*\d|[<>\u2264\u2265]\s*=?\s*\d|\b(desirable|normal|optimal|borderline|negative|positive|absent|present)\b/i;
        if (!a && !unit && !rangeLike.test(ref) && !pg.keepAll) return;            // no unit and no real range: an address or id, not a result
        if (/[,;:]$/.test(rawVal) || /\b(floor|road|street|plot|flat|door|building|block|sector|nagar|main|cross|layout|pin ?code|opp|near)\b/i.test(line)) { if (!a && !pg.keepAll) return; }
        var first = r.cells[0], box = { x1: Math.min.apply(null, r.cells.map(function (c) { return c.x; })), x2: Math.max.apply(null, r.cells.map(function (c) { return c.x2; })), y1: r.y - 2, y2: r.y + r.h };
        var t = { aunit: a ? a.unit || '' : '', page: pg.page, y: r.y, category: panelFor(cat, a ? a.key : ''), name: name, analyte: a ? a.key : '', value: (parts.value || '').trim(), unit: unit || (a ? a.unit : ''), ref: ref, flag: (parts.flag || '').trim(), method: method.slice(0, 60), box: box };
        t.ref = cleanRef(t.ref);
        var mk = String(t.value).match(/^([<>]?\s*-?\d[\d,]*(?:\.\d+)?)\s*([#*\u2191\u2193]+|HH|LL|H|L)$/);
        if (mk && !t.flag) { t.value = mk[1].replace(/\s+/g, ''); t.flag = mk[2]; }
        var vfc = r.cells.filter(function (c) { return c.vf && String(c.text).replace(/\s*[#*\u2191\u2193]+\s*$/, '').replace(/^[<>]\s*/, '').trim() === String(t.value).replace(/^[<>]\s*/, '').trim(); })[0];
        if (vfc) t.vf = vfc.vf;
        var bc = r.cells.filter(function (c) { return String(c.text).replace(/\s*[#*\u2191\u2193]+\s*$/, '').replace(/^[<>]\s*/, '').trim() === String(t.value).replace(/^[<>]\s*/, '').trim(); })[0];
        t.vb = bc ? (bc.b ? 1 : 0) : -1; t.nb = first && first.b ? 1 : 0;
        if (FUZZY && t.unit && t.ref && /^[A-Za-z]{2,}$/.test(t.unit) && /^[A-Za-z]{1,3}$/.test(t.ref) && qualWord(t.unit + t.ref)) { t.ref = t.unit + t.ref; t.unit = ''; }   // "Clea" + "r": one word split by the picture
        var why = judge(t, a, line, inNotes);
        if (why) { t.aside = why; asideN++; tests.push(t); return; }          // kept in the list, switched off, with the reason
        if (inNotes && a) inNotes = false;
        tests.push(t); last = t;
      });
    });
    // On a page read by OCR, a whole number far above a range printed with decimals is probably a lost decimal point ("457" for "4.57").
    // Nothing is changed and no status is given from it: the row is marked so the person checks the page.
    var ocrPg = {}; pages.forEach(function (pg) { if (pg.ocr || pg.pictureText) ocrPg[pg.page] = 1; });
    // A value printed in bold when most values on its page are not is the report's own way of highlighting it.
    guard(function () {
      var byPg = {}; each(tests, function (t) { if (t.aside || t.vb < 0 || !/^([<>]?\s*-?\d|(absent|present|nil|trace|clear|negative|positive|reactive|non-?reactive)\b)/i.test(String(t.value))) return; (byPg[t.page] = byPg[t.page] || []).push(t); });
      Object.keys(byPg).forEach(function (k) { var l = byPg[k], nb = l.filter(function (t) { return t.vb === 1 && !t.nb; }).length; if (!nb || nb > l.length * 0.5 || l.length < 4) return; l.forEach(function (t) { if (t.vb === 1 && !t.nb && !t.flag) t.flag = 'bold'; }); });
    });
    each(tests, function (t) {
      var raw = String(t.value || ''), core = raw;
      if (!ocrPg[t.page] || t.aside || !/^\d{2,4}$/.test(core) || !/\d\.\d/.test(t.ref || '')) return;
      var nums = (t.ref.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(function (n) { return isFinite(n); });
      if (!nums.length) return;
      var hi = Math.max.apply(null, nums), v = Number(core);
      if (v > hi * 3 && v > 10) t.doubt = raw;
    });
    // Typing slips from a picture are put right where the right word is certain: a name or unit one or two letters away from exactly one known word.
    // The row keeps what the picture said in `was` so the person can see it.
    var TOK = null, UNITS = ['gm%', 'g%', 'mg%', 'mg/dL', 'g/dL', 'gm/dL', 'IU/L', 'U/L', 'mmol/L', 'mEq/L', 'ng/mL', 'pg/mL', 'ug/dL', 'ng/dL', 'uIU/mL', 'mIU/L', 'fL', 'pg', '%', 'thou/uL', 'thou/cumm', 'million/cumm', 'mill/cumm', '/cumm', '/hpf', 'mm/hr', 'mm/1sthr', 'sec', 'ratio', 'g/L', 'mg/L', 'umol/L', 'cells/uL', 'lakhs/cumm', '10^3/uL', '10^6/uL', 'mL', 'L', 'dL', 'cc', 'mmHg', 'kg', 'cm', 'mm', 'hrs', 'min', 'IU/mL', 'U/mL', 'mg/g', 'ug/L', 'nmol/L', 'pmol/L', 'mOsm/kg', 'mg/24hrs', 'g/24hrs'];
    function uNorm(u) { return String(u || '').toLowerCase().replace(/[\s.]/g, '').replace(/[\u00b5\u03bc]/g, 'u').replace(/^gm/, 'g').replace(/\/(cumm|cu\.?mm|mm3)$/, '/cumm'); }
    function tokDict() { if (TOK) return TOK; TOK = {}; var ix = index(); Object.keys(ix.exact).forEach(function (k) { k.split(' ').forEach(function (w) { if (w.length >= 4 && /^[a-z]+$/.test(w)) TOK[w] = 1; }); }); ['casts', 'crystals', 'bacteria', 'leukocytes', 'epithelial', 'hyaline', 'globulin', 'granular', 'amorphous', 'yeast', 'mucus', 'spermatozoa', 'urobilinogen', 'bilirubin', 'ketone', 'bodies', 'colour', 'color', 'appearance', 'sugar', 'protein', 'albumin', 'specific', 'gravity', 'cells'].forEach(function (w) { TOK[w] = 1; }); return TOK; }
    function lev(a, b, mx) { if (Math.abs(a.length - b.length) > mx) return mx + 1; var d = [], i, j; for (i = 0; i <= a.length; i++) d[i] = [i]; for (j = 1; j <= b.length; j++) d[0][j] = j; for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
    function styleLike(raw, w, caps) { return caps || raw === raw.toUpperCase() ? w.toUpperCase() : /^[A-Z]/.test(raw) ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
    function fixWord(tok, dict, caps) {
      var m = tok.match(/^([^A-Za-z0-9]*)([A-Za-z0-9]{4,})([^A-Za-z0-9]*)$/); if (!m || !/[A-Za-z]{2}/.test(m[2])) return tok;
      var low = m[2].toLowerCase(); if (dict[low]) return tok;
      var f = fold(low), hit = [], exact = [], digits = /\d/.test(low);   // a word with digits in it ("CA5T5") is only put right on an exact look-alike match
      Object.keys(dict).forEach(function (w) { if (fold(w) === f) exact.push(w); else if (!digits && low.length >= 5 && lev1(fold(w), f)) hit.push(w); });
      if (exact.length) hit = exact;
      return hit.length === 1 ? m[1] + styleLike(m[2], hit[0], caps) + m[3] : tok;
    }
    // panel headings read from a picture carry the same typing slips ("Lnvestigation Performed : Complete Btood")
    var PANEL_WORDS = ['investigation', 'investigations', 'performed', 'complete', 'blood', 'count', 'urine', 'routine', 'examination', 'profile', 'function', 'liver', 'kidney', 'renal', 'lipid', 'thyroid', 'haemogram', 'hemogram', 'haematology', 'hematology', 'biochemistry', 'microscopic', 'physical', 'chemical', 'differential', 'glucose', 'cholesterol', 'electrolytes', 'panel', 'serum', 'stool', 'culture', 'sensitivity', 'diabetes', 'vitamin', 'hormone', 'cardiac', 'markers', 'screening', 'studies', 'coagulation', 'tests', 'report', 'analysis', 'basic', 'extended', 'comprehensive', 'health', 'check', 'package', 'full', 'body'];
    var PDICT = null; function panelDict() { if (PDICT) return PDICT; PDICT = {}; var d = tokDict(); Object.keys(d).forEach(function (k) { PDICT[k] = 1; }); PANEL_WORDS.forEach(function (k) { PDICT[k] = 1; }); return PDICT; }
    each(tests, function (t) {
      if (!ocrPg[t.page] || !t.category) return;
      var hd = String(t.category), caps = hd === hd.toUpperCase(), dict = panelDict();
      t.category = hd.split(/(\s+)/).map(function (w) { return /\s/.test(w) ? w : fixWord(w, dict, caps); }).join('');
    });
    // a result word read with a slip ("ABASENT", "PRESETN") is shown as the word it is
    var QSHOW = ['absent', 'present', 'nil', 'trace', 'negative', 'positive', 'reactive', 'detected', 'clear', 'turbid', 'hazy', 'adequate', 'yellow', 'straw', 'amber'];
    each(tests, function (t) {
      if (!ocrPg[t.page] || !t.value || /\d/.test(t.value) || QUAL.test(String(t.value).trim())) return;
      var f = fold(t.value).replace(/[\s\-]+/g, ''); if (f.length < 5) return;
      var hit = QSHOW.filter(function (w) { var fw = fold(w); return fw === f || lev1(fw, f) || swap1(fw, f); });
      if (hit.length === 1) { var caps = t.value === t.value.toUpperCase(); t.value = caps ? hit[0].toUpperCase() : hit[0].charAt(0).toUpperCase() + hit[0].slice(1); }
    });
    var upperPage = {}; each(tests, function (t) { if (!ocrPg[t.page] || t.aside) return; var u = upperPage[t.page] = upperPage[t.page] || { u: 0, n: 0 }; u.n++; if (/[A-Z]{3}/.test(t.name) && t.name === String(t.name).toUpperCase()) u.u++; });
    each(tests, function (t) {
      if (!ocrPg[t.page] || t.aside) return;
      if (String(t.name || '').length > 120) return;
      var dict = tokDict(), was = {}, toks = String(t.name || '').split(/\s+/), nm;
      // a word split in two by the picture ("SU GAR")
      for (var q = 0; q + 1 < toks.length; q++) { var jn = toks[q] + toks[q + 1]; if (/^[A-Za-z]+$/.test(toks[q] + toks[q + 1]) && !dict[toks[q].toLowerCase()] && !dict[toks[q + 1].toLowerCase()] && dict[jn.toLowerCase()]) { toks.splice(q, 2, jn); } }
      var upg = upperPage[t.page]; nm = toks.map(function (w) { return fixWord(w, dict, upg && upg.u >= upg.n * 0.6); }).join(' ');
      // a result word that slipped into the name ("COLOUR Pale" + "Yellow"), when the other names on the page are all capitals
      var up = upperPage[t.page], mm = nm.match(/^([A-Z][A-Z\/&.\-]*(?:\s+[A-Z][A-Z\/&.\-]*)*)\s+([A-Za-z][a-z]+(?:\s+[a-z]+)*)$/);
      var joinedRes = mm ? mm[2] + ' ' + String(t.value || '') : '';
      if (mm && /^[A-Za-z][A-Za-z ]{2,30}$/.test(String(t.value || '')) && !NUM.test(String(t.value)) && ((up && up.u >= up.n * 0.6) || QUAL.test(joinedRes.trim()) || qualWord(joinedRes))) { t.value = mm[2] + ' ' + t.value; nm = mm[1]; }   // two words that together make a known result ("Pale" + "Yellow") belong together whatever the other names look like
      if (nm !== t.name) { was.name = t.name; t.name = nm; var a2 = matchAnalyte(nm); if (a2 && !t.analyte) t.analyte = a2.key; }
      // a result word the picture split across the unit and range columns ("Clea" + "r")
      // a unit one or two letters from the unit this test is printed in, or from one common unit
      var uu = uNorm(t.unit);
      if (t.unit && uu && !/^(g|mg|ug|ng|pg|iu|miu|uiu|meq|mmol|u)\/(dl|l|ml)$/.test(uu) && !UNITS.some(function (x) { return x === uu; })) {
        var cand = []; if (t.aunit) cand.push(t.aunit);
        var best = null;
        cand.concat(UNITS).some(function (x, ix2) { var kk = uNorm(x), d = lev(uu, kk, 2); if (d <= (kk.length >= 4 ? 2 : 1) && uu.length >= 2 && (kk.length >= 3 || (ix2 === 0 && t.aunit))) { if (ix2 === 0 && t.aunit) { best = x; return true; } if (best === null) best = x; else if (best !== x && lev(uu, uNorm(best), 2) >= d) { best = '__tie'; } } return false; });
        if (best && best !== '__tie') { was.unit = t.unit; t.unit = best; }
      }
      // show the micro sign the way labs print it (display only; comparison still folds it to "u")
      if (t.unit) { var mu = t.unit.replace(/^(thou|cells|10\^3|10\^6|million|mill)\/[uµμg]L$/i, function (m, a) { return a.toLowerCase() + '/\u00b5L'; }).replace(/^[uμ](g|IU|mol)\//, '\u00b5$1/').replace(/^(\w+)\/uL$/, '$1/\u00b5L'); if (mu !== t.unit) t.unit = mu; }
      if (was.name || was.unit) t.was = was;
    });
    // On a picture, a number is held for a second look whenever the reading may be wrong. It is only ever about how sure the reading is:
    // nothing is changed, nothing is judged, and no status comes from it. The person is asked to look at the page.
    function hold(t, code) { t.doubt = String(t.value); t.dwhy = CONF; t.dcode = code; t.alts = readingsFor(t, code); }
    // Printed limits of the common blood-count tests, as labs print them, kept only to notice a misread. Each test lists the scales it is printed in.
    var BANDS = {
      hb: [{ lo: [9, 15], hi: [13, 19], v: [1, 25] }],
      rbc: [{ lo: [3, 5], hi: [4.5, 7], v: [0.5, 10] }],
      pcv: [{ lo: [30, 45], hi: [40, 56], v: [5, 75] }],
      mcv: [{ lo: [70, 90], hi: [95, 110], v: [40, 150] }],
      mch: [{ lo: [24, 28], hi: [30, 36], v: [10, 50] }],
      mchc: [{ lo: [30, 34], hi: [33, 37], v: [20, 45] }],
      rdw: [{ lo: [9, 12], hi: [13, 17], v: [5, 40] }, { lo: [33, 45], hi: [45, 60], v: [20, 100] }],
      rdw_sd: [{ lo: [33, 45], hi: [45, 60], v: [20, 100] }],
      wbc: [{ lo: [3, 6], hi: [9, 12], v: [0.3, 200] }, { lo: [3000, 6000], hi: [9000, 12000], v: [300, 200000] }],
      neut: [{ lo: [35, 55], hi: [65, 85], v: [0, 100] }],
      lymph: [{ lo: [15, 25], hi: [35, 50], v: [0, 100] }],
      plt: [{ lo: [100, 170], hi: [350, 500], v: [5, 2000] }, { lo: [100000, 170000], hi: [350000, 500000], v: [5000, 2000000] }, { lo: [1, 1.7], hi: [3.5, 5], v: [0.05, 20] }]
    };
    function within(x, b) { return x >= b[0] && x <= b[1]; }
    var SWAP = { '1': '7', '7': '1', '3': '8', '8': '3', '0': '6', '6': '0' };
    /* other ways a picture could have read the same digits: up to two of 1/7, 3/8, 0/6 swapped. Only offered as buttons; nothing is applied. */
    function variants(str, maxSw) {
      var out = {}, ds = String(str).split(''), pos = [];
      ds.forEach(function (d, i) { if (SWAP[d]) pos.push(i); });
      function go(from, left, cur) { if (left === 0) return; for (var k = from; k < pos.length; k++) { var q = cur.slice(); q[pos[k]] = SWAP[ds[pos[k]]]; var z = q.join(''); out[z] = 1; go(k + 1, left - 1, q); } }
      go(0, maxSw, ds); delete out[String(str)]; return Object.keys(out);
    }
    function bandFits(key, lo, hi) { var al = BANDS[key]; if (!al) return true; return al.some(function (b) { return within(lo, b.lo) && within(hi, b.hi); }); }
    function readingsFor(t, code) {
      var vm = String(t.value || '').match(/^(\d+(?:\.\d+)?)\s*[#*]*$/); if (!vm) return null;
      var rg = String(t.ref || '').replace(/,/g, ''), m = rg.match(/^\s*(\d+(?:\.\d+)?)\s*(-|\u2013|\u2014|to)\s*(\d+(?:\.\d+)?)\s*$/), res = { v: [], r: [] }, al = BANDS[t.analyte], goodRange = null;
      if (m && /^range-/.test(code)) {
        variants(m[1], 1).map(function (x) { return [x, m[3]]; }).concat(variants(m[3], 1).map(function (x) { return [m[1], x]; })).forEach(function (pr) {
          if (+pr[0] < +pr[1] && bandFits(t.analyte, +pr[0], +pr[1]) && res.r.length < 4) res.r.push(pr[0] + ' ' + m[2] + ' ' + pr[1]);
        });
      }
      if (t.rwhy) { var ra = t.ralts && t.ralts[0] ? t.ralts[0].split(/\s*(?:-|\u2013|\u2014|to)\s*/) : null; goodRange = ra ? [+ra[0], +ra[1]] : null; }
      else if (m && !/^range-/.test(code) || (m && res.r.length)) { var a0 = res.r.length ? res.r[0].split(/\s*(?:-|\u2013|\u2014|to)\s*/) : [m[1], m[3]]; goodRange = [+a0[0], +a0[1]]; }
      var cands = variants(vm[1], 2).filter(function (x) { var n = +x; return isFinite(n) && (!al || al.some(function (b) { return within(n, b.v); })); });
      cands.sort(function (x, y) { var ix = goodRange && +x >= goodRange[0] && +x <= goodRange[1] ? 0 : 1, iy = goodRange && +y >= goodRange[0] && +y <= goodRange[1] ? 0 : 1; return ix - iy || (x.length - y.length) || (Math.abs(+x - (goodRange ? (goodRange[0] + goodRange[1]) / 2 : +vm[1])) - Math.abs(+y - (goodRange ? (goodRange[0] + goodRange[1]) / 2 : +vm[1]))); });
      res.v = cands.filter(function (x) { return !goodRange || (+x >= goodRange[0] && +x <= goodRange[1]) || cands.length <= 3; }).slice(0, 4);
      return res.v.length || res.r.length ? res : null;
    }
    var PAIRS = { '1': '7', '7': '1', '3': '8', '8': '3', '0': '6', '6': '0' };
    each(tests, function (t) {
      if (!ocrPg[t.page] || t.aside) return;
      var rg0 = String(t.ref || '').replace(/,/g, ''), m0 = rg0.match(/^\s*(\d+(?:\.\d+)?)\s*(-|\u2013|\u2014|to)\s*(\d+(?:\.\d+)?)\s*$/);
      if (!m0) {
        // letters standing in for digits ("1s0 - 450"): offered as the likely reading, never applied
        var fx = String(t.ref || '').replace(/[A-Za-z0-9.]+/g, function (w) { return /\d/.test(w) && /^[\dOolIisStTBZ.]+$/.test(w) ? w.replace(/[Oo]/g, '0').replace(/[lIiTt]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/Z/g, '2') : w; }), mf = fx.replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(-|\u2013|\u2014|to)\s*(\d+(?:\.\d+)?)\s*$/);
        if (mf && fx !== t.ref) { t.rwhy = true; t.ralts = [fx]; }
        return;
      }
      var l0 = +m0[1], h0 = +m0[3], bad = !(l0 < h0) || (BANDS[t.analyte] && !bandFits(t.analyte, l0, h0));
      if (!bad) return;
      var rc = [];
      var vl = [m0[1]].concat(variants(m0[1], 2)), vh = [m0[3]].concat(variants(m0[3], 2)), cp = [];
      vl.forEach(function (x) { vh.forEach(function (y) { if ((x !== m0[1] || y !== m0[3]) && +x < +y && bandFits(t.analyte, +x, +y)) cp.push([x, y, (x !== m0[1] ? 1 : 0) + (y !== m0[3] ? 1 : 0), Math.abs(x.length - m0[1].length) + Math.abs(y.length - m0[3].length)]); }); });
      cp.sort(function (a, b) { return a[2] - b[2] || (BANDS[t.analyte] ? 0 : (+b[1] - +b[0]) - (+a[1] - +a[0])); });
      cp.slice(0, 4).forEach(function (pr) { rc.push(pr[0] + ' ' + m0[2] + ' ' + pr[1]); });
      t.rwhy = true; t.ralts = rc;
    });
    each(tests, function (t) {
      if (!ocrPg[t.page] || t.aside || t.doubt || t.vf) return;
      var vm = String(t.value || '').match(/^(\d+(?:\.\d+)?)\s*[#*]*$/); if (!vm) return;
      var v = +vm[1], rg = String(t.ref || '').replace(/,/g, ''), m = rg.match(/^\s*(\d+(?:\.\d+)?)\s*(?:-|\u2013|\u2014|to)\s*(\d+(?:\.\d+)?)\s*$/), lo = null, hi = null;
      if (m) { lo = +m[1]; hi = +m[2]; if (t.rwhy) lo = hi = null; }
      else if ((m = rg.match(/^\s*(?:<=|\u2264|<)\s*(\d+(?:\.\d+)?)\s*$/))) hi = +m[1];
      else if ((m = rg.match(/^\s*(?:>=|\u2265|>)\s*(\d+(?:\.\d+)?)\s*$/))) lo = +m[1];
      // 1: what is usually printed for this blood-count test
      var alts = BANDS[t.analyte];
      if (alts) {
        var fit = alts.filter(function (b) { return lo !== null && hi !== null ? within(lo, b.lo) && within(hi, b.hi) : lo !== null ? within(lo, b.lo) : hi !== null ? within(hi, b.hi) : within(v, b.v); });
        if (!fit.length) fit = alts.filter(function (b) { return within(v, b.v); });
        if (!fit.length || !fit.some(function (b) { return within(v, b.v); })) { hold(t, 'value-unusual'); return; }
      }
      // 2: the report's own mark and printed range do not agree with the number
      var out = (lo !== null && v < lo) || (hi !== null && v > hi), fl = String(t.flag || '').trim().toLowerCase();
      var hiM = /^(h|hh|high|\u2191+)$/.test(fl), loM = /^(l|ll|low|\u2193+)$/.test(fl);
      if ((lo === null && hi === null)) return;
      if ((out && !fl) || (hiM && !(hi !== null && v > hi)) || (loM && !(lo !== null && v < lo))) { hold(t, 'mark-range'); return; }
      // 3: digits a picture easily mixes up (1/7, 3/8, 0/6), in a number far from the printed range or that a swap would bring into it
      if (/[137806]/.test(vm[1])) {
        var span = (lo !== null && hi !== null) ? hi - lo : Math.max(lo !== null ? lo : 0, hi !== null ? hi : 0), room = Math.max(span * 0.25, 0.01);
        var far = (hi !== null && v > hi + room) || (lo !== null && v < lo - room), swapIn = false, ds = vm[1].split('');
        ds.forEach(function (d, k) { if (PAIRS[d]) { var q = ds.slice(); q[k] = PAIRS[d]; var w = +q.join(''); if (out && !((lo !== null && w < lo) || (hi !== null && w > hi))) swapIn = true; } });
        if (far || swapIn) hold(t, 'digits');
      }
    });
    var useSex = sex || meta.sex || null;
    tests.forEach(function (t) { var s = statusFor(t.value, t.ref, useSex, t.flag); t.status = s.status; t.band = ''; });
    // second safety net: a row whose 'name' is a range label ("High: >/=", "Borderline high:", "<130") is a continuation of the test above it,
    // however far away it was printed and whichever column it fell in
    var BANDISH = /^(very high|borderline high|borderline|high|low|desirable|optimal|near optimal|above optimal|normal|male|female|adult|child|children|upto|up to|risk)\b[^A-Za-z0-9]{0,4}[:\-]|^[<>\u2264\u2265]/i, prev = null, merged = [];
    tests.forEach(function (t) {
      if (!t.aside && !t.analyte && BANDISH.test(String(t.name).trim()) && prev && prev.page === t.page && (prev.ref || prev.analyte)) {
        prev.ref = cleanRef([prev.ref, t.name, t.value, t.unit, t.ref].filter(Boolean).join(' ')); return;
      }
      merged.push(t); if (!t.aside) prev = t;
    });
    tests = merged;
    FUZZY = false;
    // a written report (no result rows) often prints its date as a bare date near the top: take the first one that is not a birth date
    if (!meta.date && !tests.length) guard(function () {
      pages.slice(0, 2).some(function (pg) { return joinWrapped(pg.rows).slice(0, 15).some(function (r) { var line = r.cells.map(function (c) { return c.text; }).join(' '); if (/\b(book\w*|appointment|scheduled?|printed|print|generated|downloaded?|due|next|follow[- ]?up|valid\w*|expir\w*)\b/i.test(line)) return false; var d = isoDate(line.replace(/\b(date of birth|d\.?o\.?b\.?|birth|born|valid\w*|expir\w*)\b\W{0,6}(\d{1,2}\s*[\/\-. ]\s*\w{1,9}\s*[\/\-. ]\s*\d{2,4}|\d{4}\s*[\/\-.]\s*\d{1,2}\s*[\/\-.]\s*\d{1,2})/gi, ' ')); if (d) { meta.date = d; meta.dateFrom = line; return true; } return false; }); });
    });
    return { meta: meta, tests: tests, aside: asideN };
  }


  /* A written report (ultrasound, culture, X-ray ...) is kept word for word as "heading: text" pairs. Nothing is read into it. */
  var FD_SKIP = /^(patient|name|age|sex|gender|dr\b|ref\b|ref\.|referred|referring|barcode|sid\b|uhid|mobile|phone|address|email|registered|collected|collection|sample (collected|received|id)|received|reported|printed|page\b|date|dated|time|lab (no|id)|booking|accession|visit|mr no|mrn|ip no|op no|\*+\s*end of report|end of report|-+\s*end)/i;
  function findingsOf(pages, cls) {
    var out = [], cur = null, titled = false;
    function push() {
      if (cur && cur.t.trim()) out.push({ h: cur.h.slice(0, 60), t: cur.t.replace(/\s+/g, ' ').trim().slice(0, 1500) });
      else if (cur && cur.h && !titled) { titled = true; out.unshift({ h: '', t: cur.h.slice(0, 120), ti: 1 }); }   // the printed title of the report
      cur = null;
    }
    pages.forEach(function (pg) {
      var c = (cls || []).filter(function (x) { return x.page === pg.page; })[0];
      if (!c || c.kind !== 'findings') return;
      joinWrapped(pg.rows).forEach(function (r) {
        var cells = r.cells.map(function (x) { return x.text.trim(); }).filter(Boolean), line = cells.join(' ').replace(/\s+/g, ' ').trim(), m;
        if (!line || FD_SKIP.test(line) || /^[\*\-_=\s]+$/.test(line)) return;
        if (cells.length >= 2 && cells[0].length <= 40 && !/\d{3,}/.test(cells[0]) && /[A-Za-z]{3}/.test(cells[0])) { push(); cur = { h: cells[0].replace(/\s*:\s*$/, ''), t: cells.slice(1).join(' ') }; return; }
        if ((m = line.match(/^([A-Za-z][A-Za-z0-9 \/&()'.,\-]{1,40}?)\s*:\s*(.*)$/))) { push(); cur = { h: m[1].trim(), t: m[2] }; return; }
        if (line.length <= 50 && /[A-Z]{3}/.test(line) && line === line.toUpperCase() && !/\d{4,}/.test(line)) { push(); cur = { h: line.replace(/\s*:\s*$/, ''), t: '' }; return; }
        if (cur) cur.t += ' ' + line;
      });
      push();
    });
    return out.slice(0, 60);
  }

  /* A forgiving reading of one printed line, used when the person taps a line that the strict reader left out.
     Always returns something: name, first result-like word or number, then unit, range and method from what follows. */
  function looseRow(cells) {
    var tx = (cells || []).map(function (c) { return String(c.text || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (tx.length < 3) tx = tx.join(' ').replace(/(\d)\s*[-\u2013]\s*(\d)/g, '$1-$2').split(/\s+/).filter(Boolean);
    function resultLike(t) { return NUM.test(t) || CRANGE.test(t) || QUAL.test(t) || qualWord(t); }
    var vi = -1, i;
    for (i = 1; i < tx.length; i++) if (resultLike(tx[i])) { vi = i; break; }
    if (vi < 0) vi = tx.length > 1 ? 1 : -1;
    if (vi < 0) return { name: tx.join(' '), value: '', unit: '', ref: '', method: '' };
    var out = { name: tx.slice(0, vi).join(' '), value: tx[vi], unit: '', ref: '', method: '' }, rest = tx.slice(vi + 1), left = [];
    rest.forEach(function (t) {
      if (!out.unit && (/^\/?[HL]PF$/i.test(t) || (UNIT.test(t) && !NUM.test(t) && !resultLike(t) && !isMethod(t) && /[\/%]|^(fl|pg|iu|mg|g|ng|u)/i.test(t)))) { out.unit = /^[HL]PF$/i.test(t) ? '/' + t.toUpperCase() : t; return; }
      if (!out.ref && (RANGE_IN.test(t) || resultLike(t) || /^[<>]/.test(t))) { out.ref = cleanRef(t); return; }
      left.push(t);
    });
    out.method = left.join(' ').slice(0, 60);
    return out;
  }
  /* One line the person chose to add: run it through the same reading as any other row (typo tidy, unit tidy, reading-confidence checks),
     keeping it even when the reader would normally have set such a line aside. Returns the row as read, or null. */
  function checkLine(cells, flags, cols) {
    flags = flags || {};
    var P = [{ page: 1, keepAll: true, ocr: flags.ocr || null, pictureText: !!flags.pictureText, rows: [{ y: 20, h: 8, cells: cells.map(function (c) { return { x: c.x, x2: c.x2, text: c.text, b: c.b, vf: c.vf }; }) }] }];
    try { var ex = extract(P, null, [1], cols || null); return ex && ex.tests && ex.tests[0] || null; } catch (e) { return null; }
  }
  root.LabParse = { checkLine: checkLine, looseRow: looseRow, findingsOf: findingsOf, panelFor: panelFor, isPanelHeading: isPanelHeading, judge: judge, proseRef: proseRef, isUnitOk: isUnitOk, nameFragment: nameFragment, classifyPages: classifyPages, topicOfAnalyte: topicOfAnalyte, guessCols: guessCols, pageScore: pageScore, pickPages: pickPages, rowsFromItems: rowsFromItems, extract: extract, statusFor: statusFor, matchAnalyte: matchAnalyte, norm: norm, isoDate: isoDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.LabParse;
})(typeof window !== 'undefined' ? window : globalThis);
