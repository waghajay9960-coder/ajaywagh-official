#!/usr/bin/env python3
"""Stamp Title/Author/Subject into the PDFs written by build/briefs.js (reads documents/*.meta.json). Requires pypdf."""
import json, glob, os
from pypdf import PdfReader, PdfWriter
os.chdir(os.path.join(os.path.dirname(__file__), '..', 'documents'))
for m in glob.glob('*.meta.json'):
    f = m[:-10]; meta = json.load(open(m))
    w = PdfWriter(clone_from=PdfReader(f))
    w.add_metadata({'/Title': meta['title'], '/Author': meta['author'], '/Subject': meta['subject'], '/Creator': 'ajaywagh.com'})
    w.write(f); os.remove(m); print('stamped', f)
