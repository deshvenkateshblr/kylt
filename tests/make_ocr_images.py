#!/usr/bin/env python3
"""Makes the picture inputs for the OCR test from the fake report style_a_table.pdf: a clean picture, a phone-photo-like picture
(tilted, unevenly lit, a little blurred) and an image-only PDF. Needs pdftoppm and Pillow, and the numpy package."""
import os, subprocess, tempfile
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); FX = os.path.join(HERE, 'fixtures')
np.random.seed(5)
tmp = tempfile.mkdtemp()
subprocess.check_call(['pdftoppm', '-r', '130', '-png', '-f', '1', '-l', '1', os.path.join(FX, 'style_a_table.pdf'), os.path.join(tmp, 'c')])
subprocess.check_call(['pdftoppm', '-r', '200', '-png', '-f', '1', '-l', '1', os.path.join(FX, 'style_a_table.pdf'), os.path.join(tmp, 'p')])
clean = Image.open(os.path.join(tmp, 'c-1.png')).convert('RGB')
clean.save(os.path.join(FX, 'ocr_clean.png'))
clean.save(os.path.join(FX, 'ocr_scan.pdf'), resolution=130)
im = Image.open(os.path.join(tmp, 'p-1.png')).convert('RGB')
bg = Image.new('RGB', (im.width + 160, im.height + 160), (120, 115, 108)); bg.paste(im, (80, 80))
bg = bg.rotate(1.0, resample=Image.BICUBIC, fillcolor=(110, 108, 100))
a = np.asarray(bg).astype(float); h, w, _ = a.shape; yy, xx = np.mgrid[0:h, 0:w]
a = a * (0.78 + 0.22 * (xx / w) * (1 - 0.4 * yy / h))[..., None] + np.random.normal(0, 5, a.shape)
bg = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
bg = ImageEnhance.Contrast(bg).enhance(0.9).filter(ImageFilter.GaussianBlur(0.7))
bg.save(os.path.join(FX, 'ocr_photo.jpg'), quality=70)

# two pictures that are the two halves of one report (split just above the LIPID PROFILE heading), for the several-pictures test
y = int((234.82 - 8) * 130 / 72)
clean.crop((0, 0, clean.width, y)).save(os.path.join(FX, 'ocr_part1.png'))
clean.crop((0, y, clean.width, clean.height)).save(os.path.join(FX, 'ocr_part2.png'))
