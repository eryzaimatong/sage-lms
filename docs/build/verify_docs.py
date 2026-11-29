#!/usr/bin/env python
"""Checks the exported documents: fonts, page size, margins, cover page, contents and images.

    python docs/build/verify_docs.py
"""
from __future__ import annotations

import re
import sys
import zipfile
from pathlib import Path

import pymupdf
from docx import Document

DOCS = Path(__file__).resolve().parent.parent
NAMES = ["SAGE_COMPLETE_DOCUMENTATION", "SAGE_PROJECT_AUDIT"]
AUTHOR = "Eryza Mae C. Imatong"
ok = True


def check(label: str, condition: bool, detail: str = ""):
    global ok
    ok &= bool(condition)
    print(f"  [{'pass' if condition else 'FAIL'}] {label}" + (f": {detail}" if detail else ""))


def verify_pdf(path: Path, md_text: str):
    print(f"{path.name}")
    doc = pymupdf.open(path)
    check("A4 page size", all(abs(p.rect.width - 595.3) < 1 and abs(p.rect.height - 841.9) < 1 for p in doc), f"{doc.page_count} pages")
    fonts = {f[3].split("+")[-1] for p in doc for f in p.get_fonts()}
    allowed = lambda f: f.startswith(("Arial", "Consolas", "ArialMT"))
    check("fonts are Arial (and Consolas for code only)", all(allowed(f) for f in fonts), ", ".join(sorted(fonts)))
    cover = doc[0].get_text()
    check("cover page shows the author's name", AUTHOR in cover)
    check("cover page shows the documentation date", "Documentation date:" in cover)
    toc = doc.get_toc()
    check("PDF outline (bookmarks) present", len(toc) > 5, f"{len(toc)} entries")
    headings = len(re.findall(r"^## ", md_text, re.M)) + len(re.findall(r"^### ", md_text, re.M))
    check("every heading is in the outline", len(toc) >= headings, f"{len(toc)} of {headings}")
    page1 = doc[1].get_text()
    check("contents page has page numbers", bool(re.search(r"\n\d+\n", page1)))
    images = sum(len(p.get_images()) for p in doc)
    expected = len(re.findall(r"^!\[", md_text, re.M))
    check("all figures are embedded", images >= expected, f"{images} images, {expected} figures in the Markdown")
    orphans = [i + 1 for i in range(2, doc.page_count) if doc[i].get_text().strip().startswith("Figure ") and not doc[i].get_images()]
    check("no figure caption is separated from its image", not orphans, f"pages {orphans}" if orphans else "")
    footer_ok = all("Page" in doc[i].get_text()[-40:] for i in range(1, doc.page_count))
    check("page numbers on every page after the cover", footer_ok)
    margins = []
    for i in range(1, min(doc.page_count, 12)):
        blocks = [b for b in doc[i].get_text("blocks") if b[4].strip() and "Page " not in b[4] and "SAGE:" not in b[4]]
        if blocks:
            margins.append((min(b[0] for b in blocks), max(b[2] for b in blocks)))
    check("body text stays inside 1-inch margins", all(l >= 71 and r <= 595.3 - 71 for l, r in margins))


def verify_docx(path: Path, md_text: str):
    print(f"{path.name}")
    d = Document(path)
    sec = d.sections[0]
    check("A4 page size", abs(sec.page_width.inches - 8.27) < 0.02 and abs(sec.page_height.inches - 11.69) < 0.02)
    check("1-inch margins", all(abs(m.inches - 1.0) < 0.01 for m in (sec.left_margin, sec.right_margin, sec.top_margin, sec.bottom_margin)))
    texts = [p.text for p in d.paragraphs]
    check("cover page shows the author's name", AUTHOR in "\n".join(texts[:12]))
    z = zipfile.ZipFile(path)
    xml = {n: z.read(n).decode("utf8", "ignore") for n in z.namelist() if n.endswith(".xml")}
    fonts = set()
    theme_refs = 0
    for name in ("word/document.xml", "word/styles.xml", "word/footer1.xml", "word/footer2.xml"):
        if name in xml:
            for tag in re.findall(r"<w:rFonts [^>]*>", xml[name]):
                fonts.update(re.findall(r'w:(?:ascii|hAnsi|eastAsia|cs)="([^"]+)"', tag))
                theme_refs += len(re.findall(r"Theme=", tag))
    check("fonts are Arial (and Consolas for code only)", fonts <= {"Arial", "Consolas"}, ", ".join(sorted(fonts)))
    check("no theme fonts remain", theme_refs == 0)
    check("contents field present", "TOC \\o" in xml["word/document.xml"])
    check("Word is asked to refresh the contents", "updateFields" in xml["word/settings.xml"])
    check("page number field in the footer", any("PAGE" in v for k, v in xml.items() if "footer" in k))
    expected = len(re.findall(r"^!\[", md_text, re.M))
    check("all figures are embedded", len(d.inline_shapes) >= expected, f"{len(d.inline_shapes)} images, {expected} figures")
    check("tables are present", len(d.tables) >= len(re.findall(r"^\| --- ", md_text, re.M)), f"{len(d.tables)} tables")
    heads = [p for p in d.paragraphs if p.style.name.startswith("Heading")]
    expected_heads = len(re.findall(r"^#{2,4} ", md_text, re.M))
    check("every heading is a Word heading", len(heads) >= expected_heads, f"{len(heads)} of {expected_heads}")
    check("author in document properties", d.core_properties.author == AUTHOR)


def main():
    for n in NAMES:
        md = (DOCS / f"{n}.md").read_text(encoding="utf8")
        verify_pdf(DOCS / f"{n}.pdf", md)
        verify_docx(DOCS / f"{n}.docx", md)
        banned = [w for w in ("—", "–", "delve", "tapestry", "In today's") if w in md]
        check(f"{n}.md has no banned style markers", not banned, ", ".join(banned))
    print("ALL CHECKS PASSED" if ok else "SOME CHECKS FAILED")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
