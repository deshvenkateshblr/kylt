/* Lab binder: keeps the original report files in this browser (IndexedDB) and packs them with the confirmed
   values into one .kylt file (a normal zip). Nothing is uploaded. */
(function (root) {
  'use strict';
  var DB = 'labbinder_v1', STORE = 'files', META = 'meta', mem = {}, memMeta = null;
  function open() {
    return new Promise(function (res, rej) {
      try {
        var q = indexedDB.open(DB, 1);
        q.onupgradeneeded = function () { q.result.createObjectStore(STORE); q.result.createObjectStore(META); };
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      } catch (e) { rej(e); }
    });
  }
  function tx(mode, fn, store) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store || STORE, mode), out = fn(t.objectStore(store || STORE));
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); db.close(); };
        t.onerror = t.onabort = function () { rej(t.error); db.close(); };
      });
    });
  }
  var api0 = { onWriteFail: null };
  /* resolves true when the file was kept in this browser; false (and onWriteFail is called) when storage refused it, e.g. full or private mode */
  function put(id, rec) { mem[id] = rec; return tx('readwrite', function (s) { return s.put(rec, id); }).then(function () { return true; }, function () { try { if (api0.onWriteFail) api0.onWriteFail(); } catch (e) {} return false; }); }
  function get(id) { if (mem[id]) return Promise.resolve(mem[id]); return tx('readonly', function (s) { return s.get(id); }).catch(function () { return null; }); }
  function del(id) { delete mem[id]; return tx('readwrite', function (s) { return s.delete(id); }).catch(function () {}); }
  function keys() { return tx('readonly', function (s) { return s.getAllKeys(); }).then(function (k) { return (k || []).concat(Object.keys(mem)); }).catch(function () { return Object.keys(mem); }); }

  function saveMeta(m) { memMeta = m; return tx('readwrite', function (s) { return s.put(m, 'state'); }, META).then(function () { return true; }, function () { return false; }); }
  function loadMeta() { return tx('readonly', function (s) { return s.get('state'); }, META).then(function (m) { return m || memMeta; }).catch(function () { return memMeta; }); }
  var EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
  function safe(s) { return String(s || '').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40); }
  function fileName(rep, names) {
    var rec = names && names.rec, ext = rec ? (EXT[rec.type] || (rec.name.split('.').pop() || 'pdf').toLowerCase()) : 'pdf';
    var tests = (names && names.tests || []).slice(0, 3).map(safe).filter(Boolean).join('+');
    return [rep.date || 'undated', safe(rep.lab), tests, rep.id].filter(Boolean).join('_') + '.' + ext;
  }
  function csv(reports, results, pins) {
    var byR = {}; reports.forEach(function (r) { byR[r.id] = r; });
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+@\t\r]|^-(?!\d)/.test(v)) v = "'" + v; /* a spreadsheet must not run text as a formula */ return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = ['date,lab,panel,test,value,unit,printed range,method,status' + (pins ? ',pinned' : '')];
    results.slice().sort(function (a, b) { return (a.d || '').localeCompare(b.d || '') || (a.n || '').localeCompare(b.n || ''); }).forEach(function (x) {
      var r = byR[x.r] || {}; lines.push([x.d, r.lab, x.p, x.n, x.v, x.u, x.f, x.m, x.s].concat(pins ? [pins.indexOf(x.k || ('n:' + String(x.n || '').toLowerCase())) >= 0 ? 'yes' : ''] : []).map(q).join(','));
    });
    return lines.join('\n');
  }
  function sha(bytes) {
    try { return crypto.subtle.digest('SHA-256', bytes).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }).catch(function () { return ''; }); }
    catch (e) { return Promise.resolve(''); }
  }
  /* one line per report, oldest first: what a person needs to find the right file without opening the bundle */
  function indexRows(items, res, names, hashes) {
    return items.map(function (it, i) {
      var r = it.r, n = res.filter(function (x) { return x.r === r.id; }).length;
      return { date: r.date || '', lab: r.lab || '', topics: r.t || '', headings: r.h || '', file: names[r.id] || '', original_name: it.rec ? it.rec.name || '' : '', size_bytes: it.rec ? it.rec.bytes.byteLength : '', pages: r.pg || '', values: n, sha256: hashes[i] || '' };
    }).sort(function (a, b) { return a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab); });
  }
  function indexCsv(rows) {
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+@\t\r]|^-(?!\d)/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var cols = ['date', 'lab', 'topics', 'headings', 'file', 'original_name', 'size_bytes', 'pages', 'values', 'sha256'];
    return [cols.join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return q(r[c]); }).join(','); })).join('\n');
  }
  /* reports: chosen report objects. withData: include labs.json so this page can open it again (.kylt). */
  function buildZip(reports, results, withData, pins, learn) {
    var ids = {}; reports.forEach(function (r) { ids[r.id] = 1; });
    var res = results.filter(function (x) { return ids[x.r]; });
    return Promise.all(reports.map(function (r) { return get(r.id).then(function (rec) { return { r: r, rec: rec }; }); })).then(function (items) {
      return Promise.all(items.map(function (it) { return it.rec ? sha(it.rec.bytes) : ''; })).then(function (hashes) { return build(items, hashes); });
    });
    function build(items, hashes) {
      var files = {}, index = {};
      items.forEach(function (it) {
        if (!it.rec) return;
        var tests = res.filter(function (x) { return x.r === it.r.id; }).map(function (x) { return x.n; });
        var nm = fileName(it.r, { rec: it.rec, tests: tests });
        files['reports/' + nm] = [new Uint8Array(it.rec.bytes), { level: 0 }];
        index[it.r.id] = 'reports/' + nm;
      });
      files['values.csv'] = fflate.strToU8(csv(reports, res, pins));
      var irows = indexRows(items, res, index, hashes);
      files['index.csv'] = fflate.strToU8(indexCsv(irows));
      files['index.json'] = fflate.strToU8(JSON.stringify(irows, null, 1));
      if (withData) {
        files['manifest.json'] = fflate.strToU8(JSON.stringify({ type: 'kyh-labs', version: 1, created: new Date().toISOString(), files: index }, null, 1));
        files['labs.json'] = fflate.strToU8(JSON.stringify({ reports: reports.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== 'a') o[k] = r[k]; }); return o; }), results: res, pins: pins || [], learn: learn || [] }));
      }
      var missing = reports.length - Object.keys(index).length;
      return { blob: new Blob([fflate.zipSync(files)], { type: 'application/octet-stream' }), count: Object.keys(index).length, missing: missing };
    }
  }
  /* open a .kylt: returns { labs, files:{id:{name,type,bytes}} } */
  function readKylt(file) {
    return file.arrayBuffer().then(function (buf) {
      if (buf.byteLength > 150 * 1024 * 1024) throw new Error('too big');
      var tot = 0, cnt = 0;
      var z = fflate.unzipSync(new Uint8Array(buf), { filter: function (f) { cnt++; tot += f.originalSize || 0; if (cnt > 5000 || tot > 600 * 1024 * 1024) throw new Error('too big'); return true; } });
      if (!z['manifest.json'] || !z['labs.json']) throw new Error('not kylt');
      var man = JSON.parse(fflate.strFromU8(z['manifest.json']));
      if (man.type !== 'kyh-labs') throw new Error('not kylt');
      var labs = JSON.parse(fflate.strFromU8(z['labs.json'])), out = {};
      Object.keys(man.files || {}).forEach(function (id) {
        var p = man.files[id], b = z[p]; if (!b) return;
        var ext = p.split('.').pop().toLowerCase(), type = ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        out[id] = { name: p.split('/').pop(), type: type, bytes: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
      });
      return { labs: labs, files: out };
    });
  }
  /* erase everything this app keeps in the browser: the whole database is deleted (not just emptied), so nothing is left behind.
     Only this app's own storage is touched; the site may share its address with other apps. */
  function eraseAll() {
    mem = {}; memMeta = null;
    try { ['localStorage', 'sessionStorage'].forEach(function (k) { var st = root[k], del = []; for (var i = 0; i < st.length; i++) { var key = st.key(i); if (/^(labbinder|kylt)/i.test(key) && key !== 'kylt_nocount') del.push(key); } del.forEach(function (key) { st.removeItem(key); }); }); } catch (e) {}
    return new Promise(function (res) {
      try {
        var q = indexedDB.deleteDatabase(DB), done = false, fin = function () { if (!done) { done = true; res(); } };
        q.onsuccess = fin; q.onerror = fin; q.onblocked = function () { setTimeout(fin, 1500); };
      } catch (e) { res(); }
    });
  }
  root.LabBinder = api0; Object.assign(api0, { eraseAll: eraseAll, saveMeta: saveMeta, loadMeta: loadMeta, put: put, get: get, del: del, keys: keys, buildZip: buildZip, csv: csv, indexRows: indexRows, readKylt: readKylt, fileName: fileName });
})(window);
