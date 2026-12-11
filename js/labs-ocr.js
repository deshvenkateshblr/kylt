/* OCR for scans and photos. Runs in the browser (Tesseract.js, WebAssembly); nothing is uploaded.
   Everything it needs sits in vendor/ocr/ and loads only when a picture or scanned page is read.
   It turns recognised words into the same "items" pdf.js gives for a text PDF, so the parser does not change. */
(function (root) {
  'use strict';
  var TARGET_W = 2000, worker = null, loading = null, chain = Promise.resolve(), onLog = null;

  function abs(p) { return new URL(p, document.baseURI).href; }
  function loadScript(src) {
    return new Promise(function (ok, bad) {
      if (root.Tesseract) return ok();
      var s = document.createElement('script'); s.src = src; s.onload = function () { ok(); }; s.onerror = function () { bad(new Error('OCR files could not be loaded')); };
      document.head.appendChild(s);
    });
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
  function prepare(src, sw, sh) {
    var k = Math.max(0.5, Math.min(3, TARGET_W / sw)), w = Math.round(sw * k), h = Math.round(sh * k);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h);
    var im = cx.getImageData(0, 0, w, h), d = im.data, hist = new Uint32Array(256), i, g;
    for (i = 0; i < d.length; i += 4) { g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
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

  /* the tilt of the text, from the baselines Tesseract found: the middle of many slopes, so a few odd words do not matter */
  function slopeOf(ws) {
    var v = [];
    ws.forEach(function (w) { var b = w.baseline; if (b && b.has_baseline && b.x1 - b.x0 >= 60 && w.confidence > 60) v.push((b.y1 - b.y0) / (b.x1 - b.x0)); });
    if (v.length < 12) return 0;
    v.sort(function (a, b) { return a - b; }); return v[Math.floor(v.length / 2)];
  }

  /* draw a page (pdf.js page or an image page) to a canvas, read it, return items in the page's own units (y up).
     A tilted photo is straightened first (the picture is redrawn level, so the page view and the highlights agree). */
  function pageItems(pg, onProgress) {
    function pass() {
      var v1 = pg.getViewport({ scale: 1 }), pw = v1.width, ph = v1.height, sc = Math.max(1, Math.min(4, TARGET_W / pw));
      var vp = pg.getViewport({ scale: sc }), cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      return pg.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
        var prep = prepare(cv, cv.width, cv.height);
        return getWorker().then(function (w) {
          onLog = function (m) { if (onProgress && m && m.status === 'recognizing text') onProgress(m.progress || 0); };
          return w.recognize(prep, {}, { blocks: true });
        }).then(function (res) { return { ws: wordsOf(res.data), prep: prep, pw: pw, ph: ph }; });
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
        items.push({ str: t, transform: [1, 0, 0, 1, b.x0 * sx, r.ph - bl * sy], width: (b.x1 - b.x0) * sx, height: (b.y1 - b.y0) * sy, conf: w.confidence });
      });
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

  root.LabOcr = { pageItems: pageItems, imageDoc: imageDoc, prepare: prepare, worker: getWorker };
})(window);
