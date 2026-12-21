/* KYLT visit counter: anonymous, cookie-free, and live only on vividnova.com.

   What it sends (to GoatCounter, a hosted counter that stores no personal data): the page name (never the part after # or ?),
   the page title, the site you came from (its address only) and, for two taps, an event name: "file/save" and "file/open"
   (a .kylt bundle saved or opened).
   What it never sends: reports, lab values, test names, dates, lab names, file names, file contents, or anything typed.
   No cookies, and nothing stored to follow anyone. It stays silent when the browser says Do Not Track or Global Privacy
   Control, and when the person turns it off with the button in the "Your data" section of the first page.
   It does not count reading a report or any other step: those say something about a person's health care, and a visit is enough.

   To change or switch off: CODE below is the GoatCounter site (shared with the other Vividnova apps, whose paths start /kylt/,
   /kyh/, /kyf/ ...). Empty it to switch the counter off. Dashboard: https://<code>.goatcounter.com */
(function () {
  'use strict';
  var CODE = 'vividnova';
  CODE = window.KYLT_COUNTER_CODE || CODE;                 /* the tests set this; real visitors never do */
  window.KYLT_COUNT = function () {};                      /* safe no-op until the counter is on */
  window.KYLT_COUNT_MOUNT = function () {};
  if (!CODE) return;

  function off() {
    try { if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return true; } catch (e) {}
    try { if (localStorage.getItem('kylt_nocount') === '1') return true; } catch (e) {}
    return false;
  }
  var host = location.hostname;
  var live = window.KYLT_COUNTER_ANYHOST || host === 'vividnova.com' || host === 'www.vividnova.com';   /* not on localhost or previews */

  function send(path, title, isEvent) {
    if (!live || off()) return;
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).origin : ''; } catch (e) {}
    if (ref === location.origin) ref = '';
    var u = 'https://' + CODE + '.goatcounter.com/count?p=' + encodeURIComponent(path) + '&t=' + encodeURIComponent(title || '') +
      (isEvent ? '&e=true' : '') + (ref ? '&r=' + encodeURIComponent(ref) : '') + '&rnd=' + Math.random().toString(36).slice(2, 8);
    try { var img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = u; } catch (e) {}
  }
  function clean(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\/-]/g, '').slice(0, 60); }
  window.KYLT_COUNT = function (name) { var n = clean(name); if (n) send('event/' + n, n, true); };

  /* one page view per load: the path only */
  send(location.pathname || '/', document.title, false);

  /* The "Do not count my visits" switch. labs.js calls this with the (empty) element each time the first page is drawn. */
  window.KYLT_COUNT_MOUNT = function (box) {
    if (!box) return;
    function paint() {
      var no = false;
      try { no = localStorage.getItem('kylt_nocount') === '1'; } catch (e) {}
      box.innerHTML = '';
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'count-toggle'; b.className = 'lp-linkbtn';
      b.textContent = no ? 'Counting is off on this device. Turn it on' : 'Do not count my visits';
      b.addEventListener('click', function () {
        try { if (no) localStorage.removeItem('kylt_nocount'); else localStorage.setItem('kylt_nocount', '1'); } catch (e) {}
        paint();
      });
      box.appendChild(b);
    }
    paint();
  };
})();
