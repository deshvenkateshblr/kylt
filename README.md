# Lab binder (stand-alone)

Keeps lab reports in one place, reads the values from the PDFs in the browser (nothing is uploaded), and lets the person check every value beside the page. Values and the original files stay in the browser (IndexedDB) and travel in a `.kylt` bundle (a zip: `labs.json`, `manifest.json`, `values.csv`, `index.csv`, `index.json`, `reports/`). `index.csv` lists every report by date, oldest first, with its file name, size, page count, value count and a SHA-256 fingerprint.

This folder does not depend on the rest of the repository. To use it elsewhere, copy `labs/` and serve it as a static site.

```
labs/
  index.html          page shell
  labs.css            all styles
  js/data.labs.js     118 known tests (names as Indian labs print them, plain-language notes) and 30 page topics
  js/labs-parse.js    text rows, page classification, column guess, status from the printed range
  js/labs-binder.js   file + value storage, .kylt zip save/open
  js/labs.js          screens
  vendor/             pdf.js 3.11.174, fflate 0.8.2 (licenses included)
  tests/              fake sample reports, generator, browser test
```

Run the test: `python3 labs/tests/test_labs.py` (needs `playwright`; it serves `labs/` on its own).
Regenerate sample PDFs: `python3 labs/tests/make_sample_labs.py` (needs `reportlab`).

Adding reports: the first block on the page keeps report files with a date (and optional lab), no reading needed; the date and lab are prefilled from the file when a text PDF shows them. "Save all as .kylt" packs every file with `index.csv` (date-ordered).

Reading values: every row is judged on the shape of its text (sentence-like name, a "unit" that is a word, a range column that is a sentence, a notes or interpretation heading above it). Rows that look like notes are kept but switched off with the reason shown, and a page holding only such lines is skipped. Range lines printed on their own row (`High: >/= 240`) join the test above. The page reports its own check, and "Copy a reading report (no values)" gives a structure-only description (letters and digits replaced by shapes) that can be sent for troubleshooting without any health data.

Limits: text PDFs only (no OCR); scans and photos show the page and the values are typed in. General information, not a diagnosis.
