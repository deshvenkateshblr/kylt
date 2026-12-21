# KYLT: lab binder (stand-alone)

Keeps lab reports in one place, reads the values from the PDFs in the browser (nothing is uploaded), and lets the person check every value beside the page. Values and the original files stay in the browser (IndexedDB) and travel in a `.kylt` bundle (a zip: `labs.json`, `manifest.json`, `values.csv`, `index.csv`, `index.json`, `reports/`). `index.csv` lists every report by date, oldest first, with its file name, size, page count, value count and a SHA-256 fingerprint.

This repository is the whole tool: serve its root as a static site. It began as the `labs/` module of the KYH repository, with its history kept. Bundles keep the manifest type `kyh-labs` so files saved earlier still open.

```
kylt/
  index.html          page shell
  labs.css            all styles
  js/data.labs.js     118 known tests (names as Indian labs print them, plain-language notes) and 30 page topics
  js/labs-parse.js    text rows, page classification, column guess; the status is only what the report itself marks
  js/labs-binder.js   file + value storage, .kylt zip save/open
  js/labs.js          screens
  js/labs-ocr.js      reads pictures and scanned pages (OCR) into the same text rows a PDF gives
  vendor/             pdf.js 3.11.174, fflate 0.8.2 (licenses included)
  vendor/ocr/         Tesseract.js 5.1.1 (worker, WebAssembly core, English data); loaded only when a picture or scan is read
  tests/              fake sample reports, generator, browser test
```

Pictures and scans: JPG/PNG files and PDFs with no text are read by OCR in the browser (nothing leaves it; about 10 MB of files in `vendor/ocr/`, fetched only when needed). A tilted photo is straightened first and rows are rebuilt from word positions. A whole number far above a range printed with decimals is read again from the picture, enlarged, digits only; it is accepted only if it is the same digits plus the point. If it is still doubtful it is kept exactly as read, gets no status, and the row asks you to check the page (nothing is guessed). Several pictures chosen together become the pages of one report (one PDF is stored), and the reading report states that OCR was used with its confidence. Expect more rows to need checking than with a text PDF.

Run the test: `python3 tests/test_labs.py` (needs `playwright`; it serves the repo root on its own).
Regenerate the OCR pictures: `python3 tests/make_ocr_images.py` (needs `pdftoppm`, Pillow, numpy).
Regenerate sample PDFs: `python3 tests/make_sample_labs.py` (needs `reportlab`).

Adding reports: the first block on the page keeps report files with a date (and optional lab), no reading needed; the date and lab are prefilled from the report text when a text PDF shows them (never from the file name; a report with no readable date asks for it to be typed). "Save all as .kylt" packs every file with `index.csv` (date-ordered).

Reading values: every row is judged on the shape of its text (sentence-like name, a "unit" that is a word, a range column that is a sentence, a notes or interpretation heading above it). Rows that look like notes are kept but switched off with the reason shown, and a page holding only such lines is skipped. Range lines printed on their own row (`High: >/= 240`) join the test above. The page reports its own check, and "Copy a reading report (no values)" gives a structure-only description (letters and digits replaced by shapes) that can be sent for troubleshooting without any health data.

Page order: 1. add reports (each with a date; for text PDFs the date, lab and section headings are read from the whole file and can be edited), 2. your reports with filters, a Read values button per file and the .kylt save, 3. read a new report. Pressing Read values on a kept file reads it and updates that entry (it does not add a second one).

Reading report: after reading a report (final review screen, and later from the list) the person can open a plain-text report of what the page read right and what they corrected, per section as printed on the report, plus pages and columns. It shows shapes only by default; an option adds the actual names, values and ranges. The whole text is in an editable box; it is only copied or downloaded, never sent, and is kept in this browser (field `a` of the report) but not written into the .kylt bundle.

Absolute counts (neutrophils, lymphocytes, eosinophils, monocytes, basophils) are tests of their own from 0.4.0, apart from the percentage ones.

Limits: text PDFs only (no OCR); scans and photos show the page and the values are typed in. General information, not a diagnosis.


## Status rule

Nothing is interpreted beyond what the report says. A value gets a status only when the report marks it: H, L, HH, LL, High, Low, an arrow, or a # or * mark (shown as Highlighted, since the report does not say which side). Numbers are never compared with the printed range, and word results (Positive, Normal...) get no status of their own. No mark on the report means no status. Values read by OCR that look like a lost decimal point are kept as read and flagged for checking. Results saved by earlier versions keep the status they were saved with until Read again.

## Scans and pictures: spelling and layout

On pages read by OCR a test name is also matched with T, I, L and 1 treated alike (and O/0, S/5, B/8), so `IOIAL`, `TYMPHOCYTES` and `VOTUME` still find their tests; the printed name is left as read. A name wrapped over two lines (open bracket, then the closing line) is joined. A short plain name with a result printed as a word (ABSENT, PRESENT, TRACE, Pale Yellow...) is kept as a result even for tests that are not on the known list; the expected word goes in the range column. A number with a mark stuck to it (`25.84 #`) is still a number, so such a page is not skipped. The reading report lists every page that was not read as results, with the reason and how many lines had a number and a unit or range.

## Unsure numbers must be confirmed

On pages read by OCR every number that could be a result is read a second time from an enlarged crop of the picture. If the two readings differ, or the first was not sure, the row shows the number as it looks on the page, both readings as buttons (plus the option to type it), and cannot be ticked until the person picks or types: 1 and 7, 3 and 8, 0 and 6 are easy to mix up even when the page is clear. Tick all skips those rows. The reading report counts them and how many you changed.

## Trends and pinned tests (0.9.0)
- Each test shows its numbers by date (newest first), with the report's own mark for each date. "Up from / down from / same as" is plain arithmetic on the two newest numbers; it says nothing about meaning.
- Tests with a different newest number are listed under "N tests have a different number from the earlier date".
- Importance is the person's choice: the star pins a test to "Pinned by you" at the top, whatever the marks. Pins live in the browser database and travel inside the .kylt file (`labs.json`, `pins`). There is no built-in ranking.

## Filters on the values (0.10.0)
Report dates (ticked from the list of the reports' own dates), panel and test or lab pick which values count; "On the report" (Highlighted, High, Low, Highlighted with no direction, In range, Not highlighted) picks which tests show, judged on each test's newest value in that window. Pinned only is also a filter. Marks are the report's own; nothing is compared. The CSV button exports exactly the values shown. Filters live in memory only and are cleared by Reset data.

## Bridge to KYH (0.11.0)
- `js/data.diagnostics.js` is a copy of KYH's `shared/data.diagnostics.js` (the list of tests). Refresh it by copying the file over.
- `js/labs-bridge.js` (`LabBridge`) matches stored values to those tests through `LAB_ANALYTES[].test` (and written reports through `LAB_TOPICS[].test`). `latest(state)` returns, per test: the kylt panel names, the newest report date with a plain label (this week, within a month / 3 months / 6 months / a year / 2 years, over 2 years ago; plain date arithmetic), the report's own marks counted, and a factual summary. Values matching no KYH test are listed separately, nothing is dropped.
- Analytes that only resemble a KYH test (PT, INR, aPTT, AFP, CEA, CA 19-9, amylase, lipase, vitamin B6, vitamin C) are deliberately not matched, so a test is never shown as done when a different one was.
- `LabBridge.fromBrowser()` reads the same IndexedDB, so a KYH page on the same origin can call it (load `data.labs.js`, `data.diagnostics.js`, `labs-binder.js`, `labs-bridge.js`).
- On the page: "Latest by test", under the Show bar; it follows the filters.

## Share with KYH (0.12.0)
"Share with KYH (JSON)" (in "Latest by test") saves `kylt-for-kyh-YYYY-MM-DD.json`, schema `kylt-bridge/1`: `{schema, made, from, tests:[{test, kind:'values'|'report', date, panels[], n, marks:{high,low,abnormal,normal,none}, marked:[{name,v,u,s}]}]}`. No report files, no lab name, no report ids, no patient details; it covers all reports whatever the filters. KYH imports it on its Tests page. The Test filter now lists KYH test names (values that match none are "Other"). `data.diagnostics.js` is refreshed from KYH.

## Tabs, range bars (0.13.0)
Step 3 has three tabs: Reports (the list, saving), Latest by test (one card per KYH test) and All values (pinned, marked, changes, cards, CSV). The Show filters sit above the tabs and apply to all three. On a test card each value the report marked High, Low or Highlighted gets a bar: the range the report printed (only a plain `a-b`, `<a` or `>a` is drawn; wordier ranges are shown as text) and a marker where the value sits. Nothing is judged: the marker colour follows the report's own mark. The other values of the test are listed with their printed range and are not labelled normal unless the report printed an In range mark. The same test read twice on one date (two pages, two copies) is shown once, keeping the copy with the most specific mark.

## Phone: checking a page (0.13.1)
At phone width (under 1000 px) the check page keeps the picture of the page fixed at the top with a "this row" panel under it: row number, test name, value, unit, the printed range, and four buttons (previous, "Matches the page", next, Edit). The list below is read-only, so tapping the page or a row only selects it (orange on the page and in the list) and never opens the keyboard. Edit makes just that row editable and puts the cursor in the result; moving to another row ends editing. Method and status columns are hidden on a phone. Desktop is unchanged: two panes, fields directly editable.

## Visit counter (0.18.0)
`js/counter.js` counts visits anonymously through GoatCounter, the same design as KYH, KYF and KYT: no cookies, no personal data, live only on `vividnova.com` (localhost and previews send nothing), silent for Do Not Track, Global Privacy Control and the person's own switch ("Do not count my visits" in the first page's Your data panel, stored as `kylt_nocount`).
- **Sends:** the page path (never anything after `?` or `#`), the page title, the referring site's address, and two tap names: `file/save` and `file/open` (a .kylt bundle saved or opened).
- **Never sends:** reports, values, test names, dates, lab names, file names or contents. Reading a report is deliberately not counted: a page view is enough, and what someone reads says something about their health care.
- **Site:** `CODE` at the top of the file (`vividnova`, shared with the other Vividnova apps; KYLT paths start `/kylt/`). Empty it to switch off. Dashboard: `https://<code>.goatcounter.com`.
- **Test:** `python3 tests/test_counter.py`. The tests set `KYLT_COUNTER_CODE` and `KYLT_COUNTER_ANYHOST`; real visitors never do. `test_labs.py` still proves nothing is requested from outside the folder, because the counter is silent off the live site.

## Many files at once (0.19.0)
Choosing more than one file in "Read lab report or images" asks first: separate reports, or the pages of one report (offered only for pictures, up to 20). Separate reports go through the "Add several reports with dates" list, looked at one file at a time with progress (never all at once, which froze the page). Reports added without values are announced above the list with "Read the next one". Messages also appear as a short banner at the bottom of the screen, so they are seen wherever the page is scrolled.
