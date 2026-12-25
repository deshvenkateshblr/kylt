# KYLT: "My lab reports"

A private, in-browser organiser for medical lab reports. Add reports (PDF or photo), check what was read against the page, keep them in one file, and see the latest value of each test and its trend. Version 0.22.18.

## What it does

- **Reads reports** from PDF (typed text or scanned) and from photos. Pulls test name, value, unit, the report's own printed range, the report's own mark (H, L, arrow, bold), date, lab and panel.
- **Written reports** (ultrasound, culture, imaging) are kept as text, not as values.
- **Check page by page**: the page picture sits beside the rows. Every row can be edited. Lines the reader saw but did not turn into a test are listed under the page ("Make it a row" or "Ignore").
- **Latest by test**, a trend line per test, pinned tests first, and a full-screen swipe deck (one test per card) for doctor visits.
- **Duplicate detection** when the same report is added twice.
- **Reading report**: an editable, privacy-masked text describing what was and was not read, to send for improving the reader.
- **`.kylt` file**: all reports, values, pins and learned corrections in one zip. Opening one merges it. Export to KYH goes by a JSON file.
- **Anonymous visit counter** (`js/counter.js`, separate thread of work). Nothing from reports is sent.

## How it differs from a generic PDF reader

A PDF reader only shows the page. KYLT turns each report into rows (test, value, unit, the report's printed range, the report's own mark), keeps them, and joins them across reports.

**What it adds**
- Rows per report, with the page picture beside them for checking.
- Latest value and trend per test across reports. This works because "Hb", "Haemoglobin" and "HEMOGLOBIN (COLORIMETRIC)" are recognised as one test.
- OCR for scans and photos, with every number read a second time and doubtful ones held for the person to confirm.
- Learning from corrections: a line made into a row is remembered per lab and applied to later reports (stored in the `.kylt` file).

**What it knows about tests**
- A built-in list of about 200 common tests, each with aliases, a usual unit and a panel. Used to match names, repair OCR typos (`TYMPHOCYTES` becomes `LYMPHOCYTES`), group tests into panels and choose result pages.
- Typical printed scales for common blood-count tests, used only to notice a probable misread (such as `77.7` for `11.7`, or a lost decimal point). The result is "reading confidence is low, please double check" with likely digits offered as equal choices, never a statement that a value is abnormal.

**What it does not do**
- It does not judge values. Status comes only from the report's own mark (H, L, arrow, bold). If the report does not mark a value, no status is shown.
- It does not show its own reference ranges. It shows the range the lab printed, and questions it only when it looks misread.
- It has no medical reasoning: no links between tests, no patterns, no advice.
- Tests outside its list are kept as printed and read by layout alone, so they are more likely to be missed or misplaced.

In short: it knows test names well enough to recognise, tidy and track them, and knows ranges only well enough to doubt a misread. The medical meaning is left to the report and the doctor.

## Design rules

1. **Nothing is uploaded.** No server. Reading runs in the browser; the only storage is IndexedDB (`labbinder_v1`) plus files the person saves.
2. **No interpretation.** Status comes only from the report's own marks. The app never says a value is in or out of range, normal or abnormal. When the reading may be wrong it says "Reading confidence is low, please double check" and asks the person to choose.
3. **Nothing is changed silently.** Typo fixes and range corrections are recorded and shown ("was ..."). Anything doubtful is held until the person taps a choice. Equal-weight buttons, no pre-approved answer.
4. **Plain, calm UI**: phone-friendly, no pop-ups or modals, counts incidental.
5. **Reset touches only this app's storage**, because all apps share one browser origin.

## Architecture

| Part | File | Role |
|---|---|---|
| Page and UI | `index.html`, `js/labs.js`, `labs.css` | Screens, check page, swipe deck, learn memory, reading report |
| Parser | `js/labs-parse.js` | Text items to rows, page classification, column detection, row splitting, typo tidy, guardrails |
| Picture reading | `js/labs-ocr.js` | Tesseract OCR, second digit read, tilt, bold-ink check |
| Bundle | `js/labs-binder.js` | `.kylt` zip build/open |
| KYH bridge | `js/labs-bridge.js` | JSON hand-off |
| Reference data | `js/data.labs.js` | Known test names, aliases, units, topics |
| Libraries (vendored) | `vendor/` | pdf.js, fflate, Tesseract.js |

**Reading pipeline**

1. pdf.js gives text items with positions and font names. If a page has no text, or is one big picture with text over it, OCR (and a second read of every number) is used.
2. `rowsFromItems`: levels a tilted page, groups items into rows, joins wrapped lines.
3. `classifyPages` / `pickPages`: results pages vs. findings, notes, addresses.
4. `guessCols` / `headerCols`: finds Name, Result, Unit, Reference columns from the header words; falls back to token splitting per line.
5. `extract`: splits each row, `judge()` sets non-results aside, then name/unit/value tidy passes against known words.
6. Guardrails on picture pages: a number that may have a lost decimal point or confusable digits (1/7, 3/8, 0/6) is held for the person to confirm. Bold values (font names in PDFs, stroke width in pictures) become "Highlighted".
7. Corrections the person makes ("Make it a row") are remembered per lab and re-applied to later reports.

**Quality net**: `tests/test_labs.py` (about 320 browser checks), `test_layouts.py` (72 layout variations), `test_counter.py`. Version strings in `js/labs.js`, `version.txt` and `index.html` must match.

## Limitations: how it can fail on a report it has not seen

The reader is rule-based, tuned on a handful of real reports. Treat every new lab format as untested until its page is checked.

**Missed or wrong rows (most likely failure)**
- **Unfamiliar layouts**: two-column pages, results in boxes or cards, or a header with wording it does not know ("Referral Values" was missed until it was added). Columns may be misassigned, or whole rows dropped.
- **Wrapped or multi-line cells**: units, ranges or method names on a second line can be attached to the wrong row, or become a separate "unread" line. Joining only works for the patterns it knows.
- **Names it cannot place**: a test name with an unusual form, or a name read with typos beyond what the dictionary can repair, may be skipped or kept misspelled.
- **Tilted, curved or rotated scans** and photos taken at an angle break row grouping. Small tilt is levelled; large tilt or perspective is not.
- **Non-English or mixed-script reports**: not supported.
- **Page limits**: 80 MB per file and 150 pages. Very large files may be skipped.

**Wrong values (silent risk)**
- **OCR digit errors**: 1/7, 3/8, 0/6, lost decimal points. Held values are asked about, but a wrong digit that the second read repeats can pass without a prompt.
- **Wrong range read**: a misread printed range is only questioned if it looks implausible or differs between reads.
- **Units**: unknown or garbled units are kept as printed. OCR variations of µ and similar signs are tidied only for common units.
- **Over-correction**: the typo tidy replaces a word with the closest known one. A genuinely unusual test name can be changed to a similar known name. Changes are shown as "was ...", so look for them.
- **Hidden text layers** in scanned PDFs (text typed by another program's OCR) can disagree with the picture; the app cross-reads digits, but only numbers.

**Status and highlighting**
- Status is copied from the report's marks only. If a report marks abnormal values in a way not recognised (colour, a symbol, a column of words), nothing is shown. Colour alone is not detected.
- In pictures, bold detection is heuristic (stroke width against other values on the page). It can miss bold, or flag a heavy print. It needs at least four values on the page.
- "H" or "L" read from OCR may be wrongly read or missed.

**Report types**
- Findings reports (ultrasound, culture, imaging) are stored as text, not structured data.
- Dates, lab names and patient details are guessed from headers; a missing date means the report needs a date added by hand.
- Special results (ratios like 1:80, titres, "<0.5", ranges for each sex or age group, reference tables over several lines) may be read partly. Several reference ranges for one test are not modelled.
- Trends compare numbers only when units and names match.

**Platform**
- Works offline after load. Big files and OCR are slow on phones (about a minute per scanned page) and use much memory; very large phone fonts crowd the check screen.
- Data lives in the browser. Clearing site data deletes it unless a `.kylt` file was saved. There is no sync or backup; Google Drive is not built.
- All apps on the same domain share one origin.
- Learned corrections are matched by lab and a name or shape key. A lab that changes its layout may stop matching them. Up to 150 are kept.
- The app is not a medical device and gives no advice.

## Safe use

- Check every page: the green "checked" tick is the person's, not the reader's.
- Look at any "was ..." change, any held number, and the "lines not read as a test" list on every page.
- Send the reading report when a new lab misreads; the fix goes into the reader and the tests.
