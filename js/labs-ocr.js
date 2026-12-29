/* OCR for scans and photos. Runs in the browser (Tesseract.js, WebAssembly); nothing is uploaded.
   Everything it needs sits in vendor/ocr/ and loads only when a picture or scanned page is read.
   It turns recognised words into the same "items" pdf.js gives for a text PDF, so the parser does not change. */
(function (root) {
  'use strict';
  var TARGET_W = 2000, worker = null, loading = null, digitW = null, chain = Promise.resolve(), onLog = null;

  function abs(p) { return new URL(p, document.baseURI).href; }
  function loadScript(src) {
    return new Promise(function (ok, bad) {
      if (root.Tesseract) return ok();
      var s = document.createElement('script'); s.src = src; s.onload = function () { ok(); }; s.onerror = function () { bad(new Error('OCR files could not be loaded')); };
      document.head.appendChild(s);
    });
  }
  function makeWorker() {
    return loadScript('vendor/ocr/tesseract.min.js?v=5.1.1').then(function () {
      return root.Tesseract.createWorker('eng', 1, {
        workerPath: abs('vendor/ocr/worker.min.js'), corePath: abs('vendor/ocr'), langPath: abs('vendor/ocr/lang'),
        gzip: true, workerBlobURL: false, cacheMethod: 'none', logger: function (m) { if (onLog) onLog(m); }
      });
    });
  }
  /* a second reader that only knows digits and the point, for the one-cell second look; the main reader's settings are never changed */
  function getDigitWorker() {
    if (!digitW) digitW = makeWorker().then(function (w) { return w.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '7' }).then(function () { return w; }); }).catch(function (e) { digitW = null; throw e; });
    return digitW;
  }
  var rangeW = null;
  function getRangeWorker() {
    if (!rangeW) rangeW = makeWorker().then(function (w) { return w.setParameters({ tessedit_char_whitelist: '0123456789.-', tessedit_pageseg_mode: '7' }).then(function () { return w; }); }).catch(function () { rangeW = null; return null; });
    return rangeW;
  }
  function getWorker() {
    if (worker) return Promise.resolve(worker);
    if (loading) return loading;
    loading = loadScript('vendor/ocr/tesseract.min.js?v=5.1.1').then(function () {
      return root.Tesseract.createWorker('eng', 1, {
        workerPath: abs('vendor/ocr/worker.min.js'), corePath: abs('vendor/ocr'), langPath: abs('vendor/ocr/lang'),
        gzip: true, workerBlobURL: false, cacheMethod: 'none',
        logger: function (m) { if (onLog) onLog(m); }
      });
    }).then(function (w) {
      return w.setParameters({ preserve_interword_spaces: '1' }).then(function () { worker = w; return w; });
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  /* grey, then stretch contrast between the 1st and 99th percentile of brightness, so faint or unevenly lit photos read better */
  /* uneven light (a photo of paper): divide each pixel by the local background brightness, so shadows and a darker side do not turn text grey */
  function flatten(d, w, h, hist) {
    var r = Math.max(8, Math.round(w / 45)), W = w + 1, I = new Float64Array(W * (h + 1)), x, y, i;
    for (y = 0; y < h; y++) { var row = 0; for (x = 0; x < w; x++) { row += d[(y * w + x) * 4]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + row; } }
    hist.fill(0);
    var out = new Uint8Array(w * h);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      var m = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
      i = (y * w + x) * 4; out[y * w + x] = Math.min(255, d[i] * 235 / Math.max(40, m)) | 0;
    }
    ruleOut(out, w, h);
    for (i = 0; i < w * h; i++) { d[i * 4] = out[i]; hist[out[i]]++; }
  }
  /* table rules: a dark line much longer than any letter is painted out, so it cannot swallow a decimal point or glue a row to the next */
  function ruleOut(o, w, h) {
    var T = 150, minH = Math.round(w / 22), minV = Math.round(w / 40), x, y, s, k;
    for (y = 0; y < h; y++) { s = -1; for (x = 0; x <= w; x++) { var dk = x < w && o[y * w + x] < T; if (dk && s < 0) s = x; else if (!dk && s >= 0) { if (x - s >= minH) for (k = s; k < x; k++) o[y * w + k] = 255; s = -1; } } }
    for (x = 0; x < w; x++) { s = -1; for (y = 0; y <= h; y++) { var dv = y < h && o[y * w + x] < T; if (dv && s < 0) s = y; else if (!dv && s >= 0) { if (y - s >= minV) for (k = s; k < y; k++) o[k * w + x] = 255; s = -1; } } }
  }
  function prepare(src, sw, sh, norm) {
    var k = Math.max(0.5, Math.min(3, TARGET_W / sw)), w = Math.round(sw * k), h = Math.round(sh * k);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h);
    var im = cx.getImageData(0, 0, w, h), d = im.data, hist = new Uint32Array(256), i, g;
    for (i = 0; i < d.length; i += 4) { g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
    if (norm) flatten(d, w, h, hist);
    var tot = w * h, lo = 0, hi = 255, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= tot * 0.01) { lo = i; break; } }
    acc = 0; for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= tot * 0.01) { hi = i; break; } }
    var span = Math.max(40, hi - lo);
    for (i = 0; i < d.length; i += 4) { g = Math.max(0, Math.min(255, ((d[i] - lo) * 255 / span) | 0)); d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
    cx.putImageData(im, 0, 0);
    return cv;
  }

  function wordsOf(data) {
    var out = [];
    (data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) { out.push(w); }); }); }); });
    return out;
  }

  /* A small decimal point is the first thing OCR loses ("4.57" comes out "457"). When a whole number sits on a row whose printed
     range has decimals and is far above that range, that one cell is read again from the picture, enlarged, digits and point only.
     The new reading is used only if it has the same digits plus the point; nothing is guessed from the range. */
  function recheck(ws, prep) {
    var todo = ws.filter(function (x) {
      var t = (x.text || '').trim().replace(/[#*]+$/, ''); if (!/^\d{2,4}$/.test(t)) return false;
      var h = x.bbox.y1 - x.bbox.y0, bl = x.baseline && x.baseline.has_baseline ? x.baseline.y1 : x.bbox.y1, hi = 0;
      ws.forEach(function (o) {
        if (o === x) return; var ob = o.baseline && o.baseline.has_baseline ? o.baseline.y1 : o.bbox.y1; if (Math.abs(ob - bl) >= h * 0.6) return;
        (String(o.text || '').match(/\d+\.\d+/g) || []).forEach(function (m) { hi = Math.max(hi, parseFloat(m)); });
      });
      return hi > 0 && Number(t) > hi * 3;
    });
    if (!todo.length) return Promise.resolve();
    var p = getDigitWorker();
    todo.forEach(function (x) {
      p = p.then(function (w) {
        var b = x.bbox, k = 4, pad = 14, cw = (b.x1 - b.x0 + pad * 2) * k, ch = (b.y1 - b.y0 + pad * 2) * k, cv = document.createElement('canvas');
        cv.width = cw + 80; cv.height = ch + 80; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        cx.imageSmoothingQuality = 'high'; cx.drawImage(prep, b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2, 40, 40, cw, ch);
        return w.recognize(cv).then(function (r) {
          var t = String(r.data.text || '').replace(/\s+/g, ''), o = (x.text || '').trim(), suf = (o.match(/[#*]+$/) || [''])[0], core = o.slice(0, o.length - suf.length);
          if (/^\d+\.\d+$/.test(t) && t.replace('.', '') === core) { x.text = t + suf; x.rechecked = true; x.reOrig = core; }
        }).then(function () { cv.width = cv.height = 0; return w; }, function () { cv.width = cv.height = 0; return w; });
      });
    });
    return p.then(function () {}, function () {});
  }

  /* Every number that could be a result is read a second time from an enlarged crop of the picture (digits and point only). If the two
     readings differ, or the first was not sure, the word is marked for checking: the person must look at it and confirm it (1 and 7, 3 and 8,
     0 and 6 are easy to mix up, even when the page is perfectly clear to the eye). Nothing is changed here; the first reading is kept. */
  /* the numbers on a page that could be results: a number is left out only when it is the end of a printed range, that is, it sits directly beside a
     dash that has a number on its other side ("11.2 - 14.4"). A result next to a stray dash ("13.1 - g/dL") stays in. */
  function resultWords(ws) {
    var core = function (x) { return String(x.text || '').trim().replace(/[#*]+$/, '').trim(); };
    var isNum = function (x) { return /^[<>]?\d{1,6}(?:[.,]\d{1,4})?$/.test(core(x)); };
    var base = function (o) { return o.baseline && o.baseline.has_baseline ? o.baseline.y1 : o.bbox.y1; };
    var ends = [];
    ws.forEach(function (o) {
      if (!/^(-|\u2013|\u2014|to)$/i.test(String(o.text || '').trim())) return;
      var h = o.bbox.y1 - o.bbox.y0, line = ws.filter(function (x) { return x !== o && Math.abs(base(x) - base(o)) < h * 0.6; });
      var L = line.filter(function (x) { return x.bbox.x1 <= o.bbox.x0 + h * 0.3 && o.bbox.x0 - x.bbox.x1 < h * 3; }).sort(function (a, c) { return c.bbox.x1 - a.bbox.x1; })[0];
      var R = line.filter(function (x) { return x.bbox.x0 >= o.bbox.x1 - h * 0.3 && x.bbox.x0 - o.bbox.x1 < h * 3; }).sort(function (a, c) { return a.bbox.x0 - c.bbox.x0; })[0];
      if (L && R && isNum(L) && isNum(R)) { ends.push(L); ends.push(R); }
    });
    return ws.filter(function (x) { return isNum(x) && ends.indexOf(x) < 0; });
  }
  function verifyNumbers(ws, prep) {
    var core = function (x) { return String(x.text || '').trim().replace(/[#*]+$/, '').trim(); };
    var todo = resultWords(ws);
    if (!todo.length) return Promise.resolve();
    var p = getDigitWorker();
    todo.forEach(function (x) {
      p = p.then(function (w) {
        var b = x.bbox, k = 4, pad = 14, cw = (b.x1 - b.x0 + pad * 2) * k, ch = (b.y1 - b.y0 + pad * 2) * k, cv = document.createElement('canvas');
        cv.width = cw + 80; cv.height = ch + 80; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        cx.imageSmoothingQuality = 'high'; cx.drawImage(prep, b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2, 40, 40, cw, ch);
        return w.recognize(cv).then(function (r) {
          var t2 = String(r.data.text || '').replace(/\s+/g, '').replace(/,/g, '.'), c1 = core(x).replace(/[<>]/g, '').replace(/,/g, '.'), alt = /^\d+(?:\.\d+)?$/.test(t2) && t2 !== c1 ? t2 : (x.reOrig && x.reOrig !== c1 ? x.reOrig : '');
          if (alt || x.confidence < 80) {
            var sm = document.createElement('canvas'), sc = 2; sm.width = Math.round((b.x1 - b.x0 + 24) * sc); sm.height = Math.round((b.y1 - b.y0 + 24) * sc);
            sm.getContext('2d').drawImage(prep, b.x0 - 12, b.y0 - 12, b.x1 - b.x0 + 24, b.y1 - b.y0 + 24, 0, 0, sm.width, sm.height);
            x.vf = { alt: alt, conf: Math.round(x.confidence), crop: sm.toDataURL('image/png') };
          }
        }).then(function () { cv.width = cv.height = 0; return w; }, function () { cv.width = cv.height = 0; return w; });
      });
    });
    return p.then(function () {}, function () {});
  }

  /* A printed range such as "13.5 - 17.5" is read a second time from an enlarged crop (digits, point and dash only). A lost decimal point or a
     digit that changed marks the range for checking (x.rv); the reading is never changed, and nothing is judged against any value. */
  function verifyRanges(ws, prep) {
    var RG = /^\d{1,4}(?:\.\d{1,3})?\s*[-\u2013\u2014]\s*\d{1,4}(?:\.\d{1,3})?$/;
    var todo = ws.filter(function (x) { return RG.test(String(x.text || '').trim()); });
    if (!todo.length) return Promise.resolve();
    var p = getRangeWorker();
    todo.forEach(function (x) {
      p = p.then(function (w) {
        if (!w) return w;
        var b = x.bbox, k = 4, pad = 14, cw = (b.x1 - b.x0 + pad * 2) * k, ch = (b.y1 - b.y0 + pad * 2) * k, cv = document.createElement('canvas');
        cv.width = cw + 80; cv.height = ch + 80; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
        cx.imageSmoothingQuality = 'high'; cx.drawImage(prep, b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2, 40, 40, cw, ch);
        return w.recognize(cv).then(function (r) {
          var norm = function (v) { return String(v).replace(/[\s\u2013\u2014]/g, function (c) { return /\s/.test(c) ? '' : '-'; }); };
          var t2 = norm(r.data.text || ''), c1 = norm(x.text || '');
          var dots = function (v) { return (v.match(/\./g) || []).length; };
          /* the second reading dropping points the first one saw is not a doubt: the small crop loses points more often than the full page does */
          if (RG.test(t2) && t2 !== c1 && !(t2.replace(/\./g, '') === c1.replace(/\./g, '') && dots(t2) < dots(c1))) { var m = t2.match(/^([\d.]+)-([\d.]+)$/); x.rv = { alt: m ? m[1] + ' - ' + m[2] : t2, conf: Math.round(x.confidence) }; }
          else if (x.confidence < 70) x.rv = { alt: '', conf: Math.round(x.confidence) };
        }).then(function () { cv.width = cv.height = 0; return w; }, function () { cv.width = cv.height = 0; return w; });
      });
    });
    return p.then(function () {}, function () {});
  }

  /* the tilt of the text, from the baselines Tesseract found: the middle of many slopes, so a few odd words do not matter */
  function slopeOf(ws) {
    var v = [];
    ws.forEach(function (w) { var b = w.baseline; if (b && b.has_baseline && b.x1 - b.x0 >= 60 && w.confidence > 60) v.push((b.y1 - b.y0) / (b.x1 - b.x0)); });
    if (v.length < 12) return 0;
    v.sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)];
  }

  /* draw a page (pdf.js page or an image page) to a canvas, read it, return items in the page's own units (y up).
     A tilted photo is straightened first (the picture is redrawn level, so the page view and the highlights agree). */

  /* A scan that carries another program's text layer: every number in that layer is read a second time from the picture itself
     (enlarged, digits and point only). If the two differ only in digits that are easy to mix up (1/7, 3/8, 0/6, 5/6, 6/8, 0/8, 4/9),
     the number is marked for checking, exactly as for a picture we read ourselves. Nothing is changed. */
  /* digits a picture mixes up, each with every digit it can be taken for (a plain object literal would lose the repeated keys) */
  var PAIRS = {}; [['1', '7'], ['3', '8'], ['0', '6'], ['5', '6'], ['6', '8'], ['0', '8'], ['4', '9']].forEach(function (p) { PAIRS[p[0]] = (PAIRS[p[0]] || '') + p[1]; PAIRS[p[1]] = (PAIRS[p[1]] || '') + p[0]; });
  function confusable(a, b) {
    a = String(a).replace(/[<>]/g, ''); b = String(b); if (a === b) return false;
    /* a lost or added decimal point (457 for 4.57) is a doubtful reading too */
    if (a.length !== b.length) return a.replace(/\./g, '') === b.replace(/\./g, '') && a.replace(/[^.]/g, '').length !== b.replace(/[^.]/g, '').length;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i] && !((PAIRS[a[i]] || '').indexOf(b[i]) >= 0)) return false;
    return true;
  }
  /* Bold in a picture: the mean stroke width of each value word (mean horizontal ink run, relative to the word's height), compared with the other values on the same page.
     A word clearly heavier than the page's typical value is marked bold, which the parser reads as the report's own highlight (only when it is a minority). */
  function inkBold(ws, prep) {
    try {
      var cx = prep.getContext('2d', { willReadFrequently: true }), W = prep.width, H = prep.height, num = [], alp = [];
      ws.forEach(function (x) {
        var t = String(x.text || '').trim().replace(/[#*]+$/, ''), b = x.bbox; if (!b) return;
        var isN = /^[<>]?\d{1,6}(?:[.,]\d{1,4})?(?:\s*[-\u2013]\s*\d+)?$/.test(t), isA = /^(absent|present|nil|trace|clear|negative|positive|reactive|non-?reactive)$/i.test(t);
        if (!isN && !isA) return;
        var alnum = t.replace(/[^A-Za-z0-9]/g, '').length, h = b.y1 - b.y0; if (alnum < 2 || h < 8) return;
        var x0 = Math.max(0, Math.floor(b.x0)), y0 = Math.max(0, Math.floor(b.y0)), w = Math.min(W, Math.ceil(b.x1)) - x0, hh = Math.min(H, Math.ceil(b.y1)) - y0; if (w < 4 || hh < 4) return;
        var d = cx.getImageData(x0, y0, w, hh).data, runs = 0, tot = 0, r, xx, yy;
        /* only stroke-sized runs count: the flat bars of a 5, 7, 2 or 3 are much wider than a stem and would make those digits look bold next to a page of 0s and 1s */
        var top = -1, bot = -1; for (yy = 0; yy < hh; yy++) for (xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4] < 110) { if (top < 0) top = yy; bot = yy; break; }
        if (top < 0) return; hh = bot - top + 1; /* the height of the ink itself, whatever the box around it */
        var maxRun = hh * 0.4;
        for (yy = top; yy < top + hh; yy++) { r = 0; for (xx = 0; xx <= w; xx++) { if (xx < w && d[(yy * w + xx) * 4] < 110) r++; else { if (r && r <= maxRun) { runs++; tot += r; } r = 0; } } }
        if (runs < 6) return;
        var th = (tot / runs) / hh; /* mean width of a stroke across the word, relative to its height */
        (isN ? num : alp).push({ x: x, th: th });
      });
      [num, alp].forEach(function (l) {
        if (l.length < 4) return;
        var s = l.map(function (q) { return q.th; }).sort(function (a, b) { return a - b; }), med = s[s.length >> 1];
        var hot = l.filter(function (q) { return q.th > med * 1.3; });
        if (hot.length > l.length * 0.4) return;
        hot.forEach(function (q) { q.x.bold = true; q.x.bwhy = 'picture ink ' + (q.th / med).toFixed(2) + 'x the page median'; });
      });
    } catch (e) { /* bold is only a hint; never block reading */ }
  }

  function crossRead(pg, items) {
    var cand = items.filter(function (it) { return /^[<>]?\d{1,6}(?:[.,]\d{1,4})?$/.test(String(it.str || '').trim()); });
    if (!cand.length) return Promise.resolve(items);
    var v1 = pg.getViewport({ scale: 1 }), pw = v1.width, ph = v1.height, sc = Math.max(1, Math.min(4, TARGET_W / pw));
    var vp = pg.getViewport({ scale: sc }), cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    return pg.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
      var prep = prepare(cv, cv.width, cv.height), sx = pw / prep.width, sy = ph / prep.height;
      var ws = items.map(function (it) {
        var h = it.height || Math.abs(it.transform[3]) || 9, tx = it.transform[4], ty = it.transform[5];
        var b = { x0: tx / sx, x1: (tx + (it.width || 0)) / sx, y0: (ph - ty - h * 0.85) / sy, y1: (ph - ty + h * 0.2) / sy };
        return { text: String(it.str || ''), bbox: b, confidence: 100, it: it };
      });
      return verifyNumbers(ws, prep).then(function () {
        /* when the page's own fonts already separate bold from regular (some items bold, some not), the fonts are the better witness and the ink guess is not used */
        var fb = 0, fr = 0; items.forEach(function (q) { if (q.bold) fb++; else if (String(q.str || '').trim()) fr++; });
        if (!(fb > 0 && fr > 0)) inkBold(ws, prep);
        ws.forEach(function (w) { if (w.bold && !w.it.bold) { w.it.bold = true; w.it.bwhy = w.bwhy; } });
        ws.forEach(function (w) { if (w.vf && w.vf.alt && confusable(String(w.it.str).trim(), w.vf.alt)) w.it.vf = w.vf; });
        prep.width = prep.height = 0; cv.width = cv.height = 0;
        return items;
      });
    }).then(function (r) { return r; }, function () { return items; });
  }

  function pageItems(pg, onProgress) {
    function pass1(norm) {
      var v1 = pg.getViewport({ scale: 1 }), pw = v1.width, ph = v1.height, sc = Math.max(1, Math.min(4, TARGET_W / pw));
      var vp = pg.getViewport({ scale: sc }), cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      return pg.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
        var prep = prepare(cv, cv.width, cv.height, norm);
        return getWorker().then(function (w) {
          onLog = function (m) { if (onProgress && m && m.status === 'recognizing text') onProgress(m.progress || 0); };
          return w.recognize(prep, {}, { blocks: true });
        }).then(function (res) { var ws = wordsOf(res.data); return recheck(ws, prep).then(function () { return verifyNumbers(ws, prep); }).then(function () { return verifyRanges(ws, prep); }).then(function () { inkBold(ws, prep); return { ws: ws, prep: prep, pw: pw, ph: ph }; }); });
      });
    }
    /* a photo taken in uneven light, or with table rules over the text, is often read badly: if the first reading is poor, the page is read again
       with the light levelled and the rules painted out, and whichever reading found more numbers is kept */
    function nums(r) { return r.ws.filter(function (w) { return w.confidence >= 50 && /\d/.test(w.text || ''); }).length; }
    function pass() {
      return pass1(false).then(function (r) {
        if (r.ws.length && (r.ws.reduce(function (a, w) { return a + w.confidence; }, 0) / r.ws.length) >= 70) return r;
        return pass1(true).then(function (r2) { return nums(r2) > nums(r) ? r2 : r; }, function () { return r; });
      });
    }
    var run = chain.then(pass).then(function (r) {
      var slope = slopeOf(r.ws);
      if (pg.setSkew && !pg.skewed && Math.abs(slope) > 0.004) { pg.setSkew(slope); return pass(); }
      r.slope = pg.setSkew ? 0 : slope; return r;
    }).then(function (r) {
      var sx = r.pw / r.prep.width, sy = r.ph / r.prep.height, mid = r.prep.width / 2, items = [], sum = 0, n = 0, low = 0;
      r.ws.forEach(function (w) {
        var t = (w.text || '').trim(); if (!t || w.confidence < 15) return;
        var b = w.bbox, bl = w.baseline && w.baseline.has_baseline ? (w.baseline.y0 + w.baseline.y1) / 2 : b.y1;
        if (r.slope) bl -= r.slope * ((b.x0 + b.x1) / 2 - mid); /* a scan that cannot be redrawn level: row positions are levelled instead */
        n++; sum += w.confidence; if (w.confidence < 60) low++;
        /* the printed baseline groups words of one row far better than the box bottom, which drops for g, y, p and brackets */
        items.push({ str: t, transform: [1, 0, 0, 1, b.x0 * sx, r.ph - bl * sy], width: (b.x1 - b.x0) * sx, height: (b.y1 - b.y0) * sy, conf: w.confidence, vf: w.vf || null, rv: w.rv || null, bold: !!w.bold });
      });
      try { r.prep.width = r.prep.height = 0; } catch (e) { /* memory is released as soon as the words are read */ }
      return { items: items, conf: n ? Math.round(sum / n) : 0, low: low, n: n };
    });
    chain = run.then(function () {}, function () {});
    return run;
  }

  /* a picture, presented the way pdf.js presents a one-page document, so the page viewer and the parser can use it unchanged */
  function imageDoc(buf, type) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(new Blob([buf], { type: type || 'image/jpeg' })), im = new Image();
      im.onload = function () {
        var W = im.naturalWidth, H = im.naturalHeight;
        function vpFor(s) {
          return {
            width: W * s, height: H * s, viewBox: [0, 0, W, H], scale: s,
            convertToViewportRectangle: function (r) { return [r[0] * s, (H - r[1]) * s, r[2] * s, (H - r[3]) * s]; },
            convertToPdfPoint: function (x, y) { return [x / s, H - y / s]; }
          };
        }
        var skew = 0;
        var page = {
          setSkew: function (sl) { skew = sl; page.skewed = true; },
          getViewport: function (o) { return vpFor(o.scale); },
          getTextContent: function () { return Promise.resolve({ items: [] }); },
          render: function (o) {
            var cx = o.canvasContext, t = o.transform, vw = o.viewport.width, vh = o.viewport.height; if (t) cx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]);
            if (skew) { cx.save(); cx.fillStyle = '#fff'; cx.fillRect(0, 0, vw, vh); cx.translate(vw / 2, vh / 2); cx.rotate(-Math.atan(skew)); cx.translate(-vw / 2, -vh / 2); }
            cx.drawImage(im, 0, 0, vw, vh); if (skew) cx.restore(); if (t) cx.setTransform(1, 0, 0, 1, 0, 0);
            return { promise: Promise.resolve(), cancel: function () {} };
          }
        };
        ok({ numPages: 1, isImage: true, getPage: function () { return Promise.resolve(page); } });
      };
      im.onerror = function () { bad(new Error('This picture could not be opened')); };
      im.src = url;
    });
  }

  /* several pictures of one report become one PDF (one picture per page), so the report is a single file everywhere else */
  function imagesToPdf(files) {
    function load(f) {
      return f.arrayBuffer().then(function (buf) {
        return new Promise(function (ok, bad) {
          var url = URL.createObjectURL(new Blob([buf], { type: f.type || 'image/jpeg' })), im = new Image();
          im.onload = function () {
            var k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
            var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
            URL.revokeObjectURL(url);
            cv.toBlob(function (bl) { bl.arrayBuffer().then(function (ab) { ok({ w: w, h: h, bytes: new Uint8Array(ab) }); }); }, 'image/jpeg', 0.85);
          };
          im.onerror = function () { bad(new Error('A picture could not be opened')); };
          im.src = url;
        });
      });
    }
    return Promise.all(files.map(load)).then(function (pics) {
      var enc = new TextEncoder(), parts = [], off = 0, offs = [], N = 2 + pics.length * 3;
      function push(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.length; }
      push('%PDF-1.4\n');
      offs[1] = off; push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
      offs[2] = off; push('2 0 obj\n<< /Type /Pages /Count ' + pics.length + ' /Kids [' + pics.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>\nendobj\n');
      pics.forEach(function (p, i) {
        var pg = 3 + i * 3, ct = pg + 1, im = pg + 2, wp = 595, hp = Math.round(595 * p.h / p.w * 100) / 100, cs = 'q ' + wp + ' 0 0 ' + hp + ' 0 0 cm /Im0 Do Q';
        offs[pg] = off; push(pg + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wp + ' ' + hp + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>\nendobj\n');
        offs[ct] = off; push(ct + ' 0 obj\n<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream\nendobj\n');
        offs[im] = off; push(im + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.bytes.length + ' >>\nstream\n'); push(p.bytes); push('\nendstream\nendobj\n');
      });
      var xr = off; push('xref\n0 ' + (N + 1) + '\n0000000000 65535 f \n');
      for (var n = 1; n <= N; n++) push(('0000000000' + offs[n]).slice(-10) + ' 00000 n \n');
      push('trailer\n<< /Size ' + (N + 1) + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF\n');
      var out = new Uint8Array(off), at = 0; parts.forEach(function (b) { out.set(b, at); at += b.length; });
      return out.buffer;
    });
  }

  root.LabOcr = { imagesToPdf: imagesToPdf, pageItems: pageItems, crossRead: crossRead, confusable: confusable, inkBold: inkBold, resultWords: resultWords, imageDoc: imageDoc, prepare: prepare, worker: getWorker };
})(window);
