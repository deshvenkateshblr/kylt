#!/usr/bin/env python3
"""Makes fake lab reports (no real people or labs' real layouts copied) in three different styles, to test the parser.
All names, ids and values are invented."""
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
os.makedirs(OUT, exist_ok=True)
W, H = A4

def header(c, lab, y=H - 50):
    c.setFont('Helvetica-Bold', 14); c.drawString(40, y, lab)
    c.setFont('Helvetica', 9)
    c.drawString(40, y - 16, 'Patient Name : Test Person      Age/Gender : 45 Years / Male')
    c.drawString(40, y - 28, 'Lab Visit ID : ZZ0000123      Collection Date : 12/03/2026')
    c.drawString(40, y - 40, 'Referred by : Dr Sample      Address : 12 Example Road, Nowhere 560001')

# ---- A: four columns, section titles, sex-specific refs on wrapped lines, banded refs, comments ----
def summary_pages(c, n=3):
    texts = [
        'Doctor Summary', 'Overall your results are mostly in the expected range. A few values deserve attention.',
        'Your HbA1c of 5.9 percent is a little above 5.7, which is the usual upper limit for most adults.',
        'LDL cholesterol was 142 against a goal below 100. Triglycerides were 180. Please repeat after 8 weeks.',
        'Walk 30 minutes a day, 5 days a week, and reduce sugar. Vitamin D 18.2 is low; sunlight 20 minutes helps.',
        'Call us on 1800 000 0000 between 8 and 6 for any questions about this report.']
    for i in range(n):
        c.setFont('Helvetica-Bold', 22 if i == 0 else 14); c.drawString(40, H - 60, 'Doctor Summary' if i == 0 else 'Health Report - Summary page %d' % (i + 1))
        if i == 0:
            c.setFont('Helvetica', 9)
            for j, (t, v, u, r) in enumerate([('Haemoglobin', '12.1', 'g/dL', '13.0 - 17.0'), ('LDL Cholesterol', '142', 'mg/dL', '< 100'), ('HbA1c', '5.9', '%', '< 5.7')]):
                y = H - 330 - j * 16; c.drawString(40, y, t); c.drawString(200, y, v); c.drawString(250, y, u); c.drawString(320, y, r)
        c.setFont('Helvetica', 10)
        for j, t in enumerate(texts): c.drawString(40, H - 100 - j * 22, t)
        c.showPage()

def style_f_echo(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 15); c.drawString(40, H - 60, 'Sample Cardiac Centre - 2D Echocardiography with Colour Doppler')
    c.setFont('Helvetica', 10)
    lines = ['Patient Name : Test Person     Age/Sex : 45 / M     Date : 14/03/2026',
      'Left ventricle: normal size, LVEDD 48 mm, LVESD 30 mm. No regional wall motion abnormality.',
      'Left ventricular ejection fraction (LVEF) 60 percent.',
      'Mitral valve: normal, trivial regurgitation. Aortic valve: trileaflet, normal.',
      'Left atrium and right ventricle are normal. No pericardial effusion.',
      'Doppler: no significant gradient across any valve.',
      'Impression: Normal study. Good LV systolic function.']
    for i, t in enumerate(lines): c.drawString(40, H - 100 - i * 20, t)
    c.save()

def style_g_method(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Sample Diagnostics - Biochemistry')
    c.setFont('Helvetica', 9); c.drawString(40, H - 68, 'Collection Date : 20/03/2026')
    heads = [(40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval'), (450, 'Method')]
    c.setFont('Helvetica-Bold', 9)
    for x, t in heads: c.drawString(x, H - 100, t)
    c.line(40, H - 104, 560, H - 104)
    c.setFont('Helvetica-Bold', 10); c.drawString(40, H - 122, 'LIVER FUNCTION TEST')
    c.setFont('Helvetica', 9)
    rows = [('Bilirubin - Total', '0.8', 'mg/dL', '0.3 - 1.2', 'Diazo'), ('SGPT (ALT)', '46', 'U/L', '< 41', 'Spectrophotometry'), ('Alkaline Phosphatase', '98', 'U/L', '40 - 129', 'Spectrophotometry'),
            ('Albumin', '4.4', 'g/dL', '3.5 - 5.2', 'BCG'), ('Globulin', '2.6', 'g/dL', '2.0 - 3.5', 'Calculated')]
    for i, row in enumerate(rows):
        y = H - 142 - i * 18
        for (x, _), v in zip(heads, row): c.drawString(x, y, v)
    c.setFont('Helvetica-Bold', 10); c.drawString(40, H - 262, 'URINE EXAMINATION')
    c.setFont('Helvetica', 9)
    for i, row in enumerate([('Pus Cells', '2', '/hpf', '0 - 5', 'Microscopy'), ('Specific Gravity', '1.015', '', '1.005 - 1.030', 'DHSS')]):
        y = H - 282 - i * 18
        for (x, _), v in zip(heads, row): c.drawString(x, y, v)
    c.save()

def style_a(path, lead=0):
    c = canvas.Canvas(path, pagesize=A4)
    if lead: summary_pages(c, lead)
    header(c, 'Sample Diagnostics (Tata 1mg style)')
    y = H - 120
    def head(y):
        c.setFont('Helvetica-Bold', 9)
        for x, t in ((40, 'Test Name'), (230, 'Result'), (300, 'Unit'), (370, 'Bio. Ref. Interval')): c.drawString(x, y, t)
        c.line(40, y - 4, 540, y - 4)
    def sec(y, t): c.setFont('Helvetica-Bold', 10); c.drawString(40, y, t)
    def row(y, n, r, u, ref, extra=None):
        c.setFont('Helvetica', 9); c.drawString(40, y, n); c.drawString(230, y, r); c.drawString(300, y, u); c.drawString(370, y, ref)
        if extra: c.drawString(370, y - 11, extra)
    head(y); y -= 22; sec(y, 'COMPLETE BLOOD COUNT (CBC)'); y -= 16
    row(y, 'Haemoglobin', '12.1', 'g/dL', 'Male: 13.0 - 17.0', 'Female: 12.0 - 15.0'); y -= 28
    row(y, 'Total Leucocyte Count (TLC)', '7.2', 'thou/cumm', '4.0 - 10.0'); y -= 16
    row(y, 'Platelet Count', '145', 'thou/cumm', '150 - 410'); y -= 16
    row(y, 'MCV', '78.4', 'fL', '83.0 - 101.0'); y -= 24
    sec(y, 'LIPID PROFILE'); y -= 16
    row(y, 'Cholesterol - Total', '214', 'mg/dL', 'Desirable: < 200', 'Borderline: 200 - 239'); y -= 28
    row(y, 'HDL Cholesterol', '38', 'mg/dL', '> 40'); y -= 16
    row(y, 'LDL Cholesterol', '142', 'mg/dL', '< 100'); y -= 16
    row(y, 'Triglycerides', '180', 'mg/dL', '< 150'); y -= 24
    sec(y, 'HbA1c'); y -= 16
    row(y, 'HbA1c', '5.9', '%', '< 5.7 Normal  5.7 - 6.4 Prediabetes  >= 6.5 Diabetes'); y -= 24
    c.setFont('Helvetica-Oblique', 8); c.drawString(40, y, 'Comments: HbA1c reflects average blood sugar over about three months.'); y -= 14
    c.setFont('Helvetica', 7); c.drawString(40, 40, 'Sample Diagnostics, No 607, Ground, 1st & 2nd Floor, 12 Example Road, Nowhere 560001')
    c.showPage()
    header(c, 'Sample Diagnostics (Tata 1mg style)'); y = H - 120; head(y); y -= 22
    sec(y, 'THYROID PROFILE'); y -= 16
    row(y, 'TSH', '6.8', 'uIU/mL', '0.35 - 4.94'); y -= 16
    row(y, 'Vitamin D (25-OH)', '18.2', 'ng/mL', 'Deficiency: <20 Insufficiency: 20-29 Sufficiency: 30-100'); y -= 24
    sec(y, 'URINE ROUTINE'); y -= 16
    row(y, 'Protein', 'Negative', '', 'Negative'); y -= 16
    row(y, 'Glucose', 'Negative', '', 'Negative')
    c.save()

# ---- B: Investigation | Result | Reference | Units, with H/L flag column and method lines ----
def style_b(path):
    c = canvas.Canvas(path, pagesize=A4)
    header(c, 'Example Path Labs (reference before units)')
    y = H - 120
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'INVESTIGATION'), (250, 'RESULT'), (310, 'FLAG'), (350, 'REFERENCE VALUE'), (470, 'UNITS')): c.drawString(x, y, t)
    c.line(40, y - 4, 540, y - 4); y -= 20
    def row(y, n, r, f, ref, u, method=None):
        c.setFont('Helvetica', 9); c.drawString(40, y, n); c.drawRightString(285, y, r); c.drawString(312, y, f); c.drawString(350, y, ref); c.drawString(470, y, u)
        if method: c.setFont('Helvetica-Oblique', 7.5); c.drawString(40, y - 9, method)
    row(y, 'Glucose - Fasting', '112', 'H', '70 - 99', 'mg/dL', '(Method: Hexokinase)'); y -= 26
    row(y, 'Creatinine, Serum', '0.9', '', '0.7 - 1.3', 'mg/dL', '(Method: Jaffe)'); y -= 26
    row(y, 'SGPT (ALT)', '62', 'H', '< 45', 'U/L'); y -= 18
    row(y, 'SGOT (AST)', '38', '', '< 40', 'U/L'); y -= 18
    row(y, 'Vitamin B12', '176', 'L', '211 - 911', 'pg/mL'); y -= 18
    row(y, 'Ferritin', '28', '', '30 - 400', 'ng/mL'); y -= 18
    row(y, 'Uric Acid', '7.4', 'H', '3.5 - 7.2', 'mg/dL'); y -= 18
    c.showPage(); c.save()

# ---- C: no ruling, header only on page 1, results continue on page 2 ----
def style_c(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Metro Sample Laboratory')
    c.setFont('Helvetica', 9); c.drawString(40, H - 66, 'Registered : 05-Mar-26   Reported : 06-Mar-26')
    y = H - 100
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'TEST NAME'), (260, 'VALUE'), (330, 'UNITS'), (400, 'REFERENCE RANGE')): c.drawString(x, y, t)
    y -= 22
    def row(n, r, u, ref):
        nonlocal y
        c.setFont('Helvetica', 9); c.drawString(40, y, n); c.drawString(260, y, r); c.drawString(330, y, u); c.drawString(400, y, ref); y -= 17
    row('Erythrocyte Sedimentation Rate (ESR)', '28', 'mm/hr', '0 - 15')
    row('C-Reactive Protein (CRP)', '4.2', 'mg/L', '< 5.0')
    row('Total Protein', '7.1', 'g/dL', '6.0 - 8.3')
    row('Albumin', '4.3', 'g/dL', '3.5 - 5.2')
    c.showPage()
    y = H - 60
    row('Sodium', '139', 'mmol/L', '136 - 145')
    row('Potassium', '5.4', 'mmol/L', '3.5 - 5.1')
    row('Calcium', '9.2', 'mg/dL', '8.6 - 10.2')
    c.save()

# ---- D: scanned-style: only a picture, no text layer ----
def style_d(path):
    from reportlab.lib.utils import ImageReader
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (900, 600), 'white'); d = ImageDraw.Draw(im)
    d.text((40, 40), 'SCANNED REPORT (picture only)', fill='black'); d.text((40, 90), 'Haemoglobin 12.1 g/dL 13.0-17.0', fill='black')
    c = canvas.Canvas(path, pagesize=A4); c.drawImage(ImageReader(im), 40, H - 460, width=500, height=333); c.save()


# ---- H: results table followed by notes, interpretation and guideline text (the kinds of line that look like results but are not) ----
def style_h_notes(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Sample Diagnostics - Clinical Laboratory')
    c.setFont('Helvetica', 9); c.drawString(40, H - 68, 'Collection Date : 02/04/2026')
    heads = [(40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval'), (460, 'Method')]
    c.setFont('Helvetica-Bold', 9)
    for x, t in heads: c.drawString(x, H - 100, t)
    c.line(40, H - 104, 560, H - 104)
    y = [H - 124]
    def sec(t): c.setFont('Helvetica-Bold', 10); c.drawString(40, y[0], t); y[0] -= 16
    def row(n, v, u, r, m=''):
        c.setFont('Helvetica', 9)
        for x, t in ((40, n), (230, v), (285, u), (340, r), (460, m)):
            if t: c.drawString(x, y[0], t)
        y[0] -= 15
    def line(t, x=40): c.setFont('Helvetica', 8.5); c.drawString(x, y[0], t); y[0] -= 12
    def cells(a, b, cc, d): 
        c.setFont('Helvetica', 8.5)
        for x, t in ((40, a), (230, b), (285, cc), (340, d)):
            if t: c.drawString(x, y[0], t)
        y[0] -= 12
    sec('HAEMATOLOGY')
    row('Haemoglobin', '13.4', 'g/dL', '13.0 - 17.0', 'Photometry')
    row('Erythrocyte Sedimentation Rate', '44', 'mm/hr', '0 - 19', 'Modified Westergren')
    line('Note: ESR is a non specific test and is raised in many conditions.')
    cells('Although a', 'normal', 'ESR', 'cannot be taken')
    cells('malignant disease', 'abnormal', 'test', '')
    line('as proof that no disease is present. A value of 20 mm/hr can occur in healthy older adults and needs review.')
    y[0] -= 6
    sec('LIPID PROFILE')
    row('Cholesterol - Total', '242', 'mg/dL', 'Low (desirable): <200', 'Enzymatic')
    line('Borderline: 200-239', 340)
    line('High: >/= 240 mg/dL', 340)
    row('Triglycerides', '108', 'mg/dL', 'Normal: <150', 'Glycerol phosphate oxidase')
    row('Cholesterol - HDL', '67', 'mg/dL', 'High risk <50 mg/dL', 'Accelerator selective')
    y[0] -= 6
    sec('LIVER FUNCTION TEST')
    row('Gamma Glutamyl Transferase', '21', 'U/L', '0 - 38', 'L-gamma glutamyl')
    line('SGOT/SGPT Ratio <1 in healthy individuals')
    line('(<1) seen in acute hepatitis, >1 indicates alcoholic liver disease')
    y[0] -= 6
    sec('Interpretation:')
    cells('Fasting plasma glucose', '126', 'mg/dL', 'or above, confirmed on repeat testing')
    cells('have it yet. A level of', '200', 'mg/dL', 'or above, confirmed by a second test')
    cells('Impaired glucose', '2', 'diabetes', 'but does not')
    c.showPage()
    # page 2: guideline text only, laid out in columns so that it looks like a table
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Sample Diagnostics - Clinical Laboratory')
    c.setFont('Helvetica-Bold', 11); c.drawString(40, H - 90, 'BIOCHEMISTRY')
    y[0] = H - 112
    sec('Risk stratification and targets (mg/dL)')
    cells('Low-risk group', '<100', '<130', '<90')
    cells('High-risk group', '<70', '<100', '<80')
    cells('Very high-risk group', '<50', '<80', '<65')
    cells('Screening of all adults', '20', 'years', 'for CVD risk factors')
    cells('(males', '<40', 'mg/dl', 'and females <50 mg/dl)')
    cells('initiated only after', '3', 'months', 'of unsuccessful lifestyle change')
    cells('years. Screening beyond', '2', 'yrs', 'is not recommended')
    c.showPage(); c.save()


# ---- I: CBC with units printed with spaces ("f L", "10^3/ µL") and a lipid block whose band lines each have their own cells ----
def style_i_spaced(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Sample Diagnostics - Pathology'); c.setFont('Helvetica', 9); c.drawString(40, H - 68, 'Collection Date : 05/04/2026')
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'Test Name'), (200, 'Result'), (250, 'Unit'), (310, 'Bio. Ref. Interval'), (455, 'Method')): c.drawString(x, H - 100, t)
    c.line(40, H - 104, 560, H - 104)
    y = [H - 124]
    def sec(t): c.setFont('Helvetica-Bold', 10); c.drawString(40, y[0], t); y[0] -= 16
    def row(n, v, u, r, m=''):
        c.setFont('Helvetica', 9)
        for x, t in ((40, n), (200, v), (250, u), (310, r), (455, m)):
            if t: c.drawString(x, y[0], t)
        y[0] -= 15
    def band(label, op, num, unit):
        c.setFont('Helvetica', 9)
        c.drawString(310, y[0], label); c.drawString(372, y[0], op); c.drawString(392, y[0], num); c.drawString(420, y[0], unit); y[0] -= 15
    sec('COMPLETE BLOOD COUNT')
    row('Platelet Count', '360', '10^3/ \u00b5L', '150 - 410', 'Impedance')
    row('MPV', '8.5', 'f L', '6.5 - 12', 'Calculated')
    row('PDW', '13.8', 'f L', '9 - 17', 'Calculated')
    row('Absolute Basophil Count', '0.05', '10^3/ \u00b5L', '0.02 - 0.1', 'Calculated')
    y[0] -= 8
    sec('LIPID PROFILE')
    row('Cholesterol - Total', '242', 'mg/dL', 'Low (desirable): <200', 'Enzymatic')
    band('Borderline:', '', '200-239', 'mg/dL')
    band('High:', '>/=', '240', 'mg/dL')
    row('Triglycerides', '108', 'mg/dL', 'Normal: <150', 'GPO')
    row('Cholesterol - LDL', '153', 'mg/dL', 'Desirable: <100', 'Calculated')
    band('Near optimal:', '', '100-129', 'mg/dL')
    band('Borderline high:', '', '130-159', 'mg/dL')
    band('High:', '>/=', '160', 'mg/dL')
    # a wider layout: the band lines start in the name column and are spaced further apart
    y[0] -= 10
    row('Cholesterol - HDL', '67', 'mg/dL', 'Low: <40', 'Accelerator selective')
    def band_wide(label, op, num, unit):
        c.setFont('Helvetica', 9); c.drawString(40, y[0], label); c.drawString(110, y[0], op); c.drawString(200, y[0], num); c.drawString(250, y[0], unit); y[0] -= 24
    band_wide('Borderline:', '', '40-59', 'mg/dL')
    band_wide('High:', '>/=', '60', 'mg/dL')
    row('Non HDL Cholesterol', '175', 'mg/dL', 'Desirable: <130', 'Calculated')
    y[0] -= 8
    sec('Physical & Chemical Examination')
    row('Colour', 'Pale yellow', '', 'Pale Yellow', 'Optical array')
    row('Appearance', 'Clear', '', 'Clear', 'Optical array')
    row('Specific gravity', '1.007', '', '1.000-1.030', 'Refractometry')
    row('Urobilinogen', 'Normal', '', 'Normal', 'Dipstick')
    row('Odour', 'Aromatic', '', 'Aromatic', 'Observation')
    c.save()

# ---- J: a date printed in a form the page does not recognise, next to a (fake) person's details ----
def style_j_nodate(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 13); c.drawString(40, H - 50, 'Sample Diagnostics - Pathology')
    c.setFont('Helvetica', 9)
    c.drawString(40, H - 68, 'Patient: Ravi Kumar Sharma   DOB 12 Mar 1985   Booked for the 4th of Sept 2026 at 08:15')
    c.drawString(40, H - 80, 'Sample drawn: Fourth September 2026')
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval')): c.drawString(x, H - 110, t)
    c.setFont('Helvetica', 9)
    for i, (n, v, u, r) in enumerate((('Haemoglobin', '13.4', 'g/dL', '13.0 - 17.0'), ('Glucose - Fasting', '82', 'mg/dL', '70 - 99'))):
        for x, t in ((40, n), (230, v), (285, u), (340, r)): c.drawString(x, H - 130 - 15 * i, t)
    c.save()


# ---- K: the date is only on a cover page that holds no results; the results page has none ----
def style_k_cover_date(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 14); c.drawString(40, H - 60, 'Sample Diagnostics - Health Report')
    c.setFont('Helvetica', 10); c.drawString(40, H - 90, 'Collected On : 02 Sep 2026   Reported On : 03 Sep 2026')
    c.drawString(40, H - 110, 'Your health summary is on the following pages.'); c.showPage()
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval')): c.drawString(x, H - 80, t)
    c.setFont('Helvetica', 9)
    for i, (n, v, u, r) in enumerate((('Haemoglobin', '13.4', 'g/dL', '13.0 - 17.0'), ('Glucose - Fasting', '82', 'mg/dL', '70 - 99'), ('Triglycerides', '108', 'mg/dL', '0 - 150'))):
        for x, t in ((40, n), (230, v), (285, u), (340, r)): c.drawString(x, H - 100 - 15 * i, t)
    c.showPage(); c.save()


# ---- L: the date label and the date are on two lines ("Sample collection date" above a large date) ----
def style_l_stacked_date(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica-Bold', 16); c.drawString(40, H - 70, 'Sample Diagnostics - Health Check')
    c.setFont('Helvetica', 11); c.drawString(40, H - 120, 'Sample collection date')
    c.setFont('Helvetica-Bold', 16); c.drawString(40, H - 142, '22/07/2026')
    c.setFont('Helvetica', 10); c.drawString(40, H - 190, 'Your results are on the following pages.'); c.showPage()
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval')): c.drawString(x, H - 80, t)
    c.setFont('Helvetica', 9)
    for i, (n, v, u, r) in enumerate((('Haemoglobin', '13.4', 'g/dL', '13.0 - 17.0'), ('Glucose - Fasting', '82', 'mg/dL', '70 - 99'), ('Triglycerides', '108', 'mg/dL', '0 - 150'))):
        for x, t in ((40, n), (230, v), (285, u), (340, r)): c.drawString(x, H - 100 - 15 * i, t)
    c.showPage(); c.save()


# ---- M: a report-generated date comes first on the page, and one line holds both dates; the collection date is the one wanted ----
def style_m_two_dates(path):
    c = canvas.Canvas(path, pagesize=A4)
    c.setFont('Helvetica', 10)
    c.drawString(40, H - 50, 'Report generated on : 25/07/2026')
    c.drawString(40, H - 70, 'Reported On : 24/07/2026     Collected On : 22/07/2026')
    c.drawString(40, H - 90, 'Registered On : 21/07/2026')
    c.setFont('Helvetica-Bold', 9)
    for x, t in ((40, 'Test Name'), (230, 'Result'), (285, 'Unit'), (340, 'Bio. Ref. Interval')): c.drawString(x, H - 130, t)
    c.setFont('Helvetica', 9)
    for i, (n, v, u, r) in enumerate((('Haemoglobin', '13.4', 'g/dL', '13.0 - 17.0'), ('Glucose - Fasting', '82', 'mg/dL', '70 - 99'), ('Triglycerides', '108', 'mg/dL', '0 - 150'))):
        for x, t in ((40, n), (230, v), (285, u), (340, r)): c.drawString(x, H - 150 - 15 * i, t)
    c.save()

style_a(os.path.join(OUT, 'style_a_table.pdf'))
style_a(os.path.join(OUT, 'style_e_summary_first.pdf'), lead=3)
style_g_method(os.path.join(OUT, 'style_g_method.pdf'))
style_f_echo(os.path.join(OUT, 'style_f_echo.pdf'))
style_b(os.path.join(OUT, 'style_b_flags.pdf'))
style_c(os.path.join(OUT, 'style_c_plain.pdf'))
style_d(os.path.join(OUT, 'style_d_scan.pdf'))
style_h_notes(os.path.join(OUT, 'style_h_notes.pdf'))
style_i_spaced(os.path.join(OUT, 'style_i_spaced.pdf'))
style_j_nodate(os.path.join(OUT, 'style_j_nodate.pdf'))
style_k_cover_date(os.path.join(OUT, 'style_k_cover_date.pdf'))
style_l_stacked_date(os.path.join(OUT, 'style_l_stacked_date.pdf'))
style_m_two_dates(os.path.join(OUT, 'style_m_two_dates.pdf'))
print('made', sorted(os.listdir(OUT)))
