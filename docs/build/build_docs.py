#!/usr/bin/env python
"""Builds the PDF and DOCX editions of the Sage documents from their Markdown sources.

    python docs/build/build_docs.py              build both documents, both formats
    python docs/build/build_docs.py audit pdf    one document, one format

Requirements: Python 3.10+ with mistune, beautifulsoup4, python-docx, pymupdf and pillow, plus the project's Playwright
Chromium (npx playwright install chromium). Fonts: Arial for all text, Consolas for code (both ship with Windows).

The Markdown files start with a cover block that ends at the first horizontal rule. The cover page is generated from the
document settings below, so the front page is the same in both formats. Headings: "##" becomes Heading 1, "###" Heading 2
and "####" Heading 3. A paragraph that holds only an image, followed by an italic line starting with "Figure", becomes a
numbered figure with its caption.
"""
from __future__ import annotations

import datetime
import html
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import pymupdf as fitz  # PyMuPDF
import mistune
from bs4 import BeautifulSoup
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Emu, Inches, Pt, RGBColor
from PIL import Image

DOCS_DIR = Path(__file__).resolve().parent.parent
ROOT = DOCS_DIR.parent
AUTHOR = "Eryza Mae C. Imatong"
FONT = "Arial"
MONO = "Consolas"
TODAY = datetime.date.today()
DATE_TEXT = f"{TODAY.day} {TODAY.strftime('%B %Y')}"
ARIAL_TTF = Path("C:/Windows/Fonts/arial.ttf")

DOCUMENTS = {
    "documentation": {
        "md": "SAGE_COMPLETE_DOCUMENTATION.md",
        "subtitle": "Complete Project Documentation & User Guide",
        "footer": "SAGE: Complete Project Documentation & User Guide",
        "pdf": "SAGE_COMPLETE_DOCUMENTATION.pdf",
        "docx": "SAGE_COMPLETE_DOCUMENTATION.docx",
    },
    "audit": {
        "md": "SAGE_PROJECT_AUDIT.md",
        "subtitle": "Project Completion Audit",
        "footer": "SAGE: Project Completion Audit",
        "pdf": "SAGE_PROJECT_AUDIT.pdf",
        "docx": "SAGE_PROJECT_AUDIT.docx",
    },
}

markdown = mistune.create_markdown(renderer="ast", plugins=["table"])
FORCE_BREAK: set[str] = set()  # captions ("Figure 12.") whose figure must start on a new page


def load_tokens(md_path: Path) -> list[dict]:
    # The parser emits a blank_line token between blocks; drop them so an image and its caption line are neighbours.
    tokens = [t for t in markdown(md_path.read_text(encoding="utf-8")) if t["type"] != "blank_line"]
    for i, t in enumerate(tokens):
        if t["type"] == "thematic_break":
            return tokens[i + 1 :]
    raise SystemExit(f"{md_path.name}: no horizontal rule after the cover block")


def plain(children) -> str:
    out = []
    for c in children or []:
        if c["type"] in ("text", "codespan"):
            out.append(c["raw"] if "raw" in c else c.get("text", ""))
        elif c["type"] in ("softbreak", "linebreak"):
            out.append(" ")
        else:
            out.append(plain(c.get("children")))
    return "".join(out)


def slug(text: str, used: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "section"
    s, n = base, 2
    while s in used:
        s, n = f"{base}-{n}", n + 1
    used.add(s)
    return s


def is_figure(tokens: list[dict], i: int):
    """(image token, caption text) when tokens[i] is an image paragraph followed by a 'Figure n.' caption line."""
    t = tokens[i]
    if t["type"] != "paragraph" or len(t["children"]) != 1 or t["children"][0]["type"] != "image":
        return None
    caption = ""
    if i + 1 < len(tokens) and tokens[i + 1]["type"] == "paragraph":
        nxt = tokens[i + 1]["children"]
        if len(nxt) == 1 and nxt[0]["type"] == "emphasis" and plain(nxt[0]["children"]).startswith("Figure "):
            caption = plain(nxt[0]["children"])
    return t["children"][0], caption


# --------------------------------------------------------------------------------------------------------- PDF

CSS = f"""
@page {{ size: A4; margin: 1in; }}
* {{ box-sizing: border-box; }}
body {{ font-family: {FONT}, sans-serif; font-size: 11pt; line-height: 1.4; color: #111; margin: 0; }}
h1, h2, h3 {{ font-family: {FONT}, sans-serif; font-weight: 700; color: #000; break-after: avoid; page-break-after: avoid; }}
h1 {{ font-size: 16pt; margin: 0 0 14pt; padding-bottom: 5pt; border-bottom: 1pt solid #888; break-before: page; }}
h2 {{ font-size: 13pt; margin: 20pt 0 7pt; }}
h3 {{ font-size: 11.5pt; margin: 14pt 0 5pt; }}
p {{ margin: 0 0 8pt; orphans: 3; widows: 3; }}
ul, ol {{ margin: 0 0 8pt; padding-left: 22pt; }}
li {{ margin: 0 0 3pt; }}
a {{ color: #0b3d91; text-decoration: none; }}
code {{ font-family: {MONO}, monospace; font-size: 9.5pt; background: #f1f1f1; padding: 0 2pt; }}
pre {{ font-family: {MONO}, monospace; font-size: 8.5pt; line-height: 1.35; background: #f4f4f4; border: 0.5pt solid #bbb;
      padding: 7pt 9pt; margin: 0 0 10pt; white-space: pre-wrap; word-break: break-word; break-inside: avoid; }}
pre code {{ background: none; padding: 0; font-size: inherit; }}
table {{ width: 100%; border-collapse: collapse; margin: 4pt 0 12pt; font-size: 9.5pt; line-height: 1.3; }}
thead {{ display: table-header-group; }}
table.keep {{ break-inside: avoid; page-break-inside: avoid; }}
th, td {{ border: 0.5pt solid #999; padding: 4pt 6pt; vertical-align: top; text-align: left; overflow-wrap: break-word; }}
td code {{ overflow-wrap: anywhere; }}
th {{ background: #e6e6e6; font-weight: 700; }}
tr {{ break-inside: avoid; }}
figure {{ display: flex; flex-direction: column; align-items: center; margin: 10pt 0 14pt; text-align: center; break-inside: avoid; page-break-inside: avoid; }}
figure img {{ display: block; margin: 0 auto; max-width: 100%; max-height: 8.2in; border: 0.5pt solid #bbb; break-after: avoid; page-break-after: avoid; }}
figure.narrow img {{ max-width: 2.3in; }}
figure.pagebreak {{ break-before: page; page-break-before: always; }}
figcaption {{ font-size: 9.5pt; margin-top: 5pt; color: #222; break-before: avoid; page-break-before: avoid; }}
blockquote {{ margin: 0 0 8pt; padding: 2pt 0 2pt 10pt; border-left: 2pt solid #999; color: #222; }}
.cover {{ height: 9.6in; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; break-after: page; }}
.cover .rule {{ width: 2.2in; border-top: 1.5pt solid #000; margin: 18pt auto; }}
.cover h1.title {{ font-size: 28pt; letter-spacing: 6pt; border: 0; margin: 0; padding: 0; break-before: auto; }}
.cover .subtitle {{ font-size: 15pt; font-style: italic; margin: 0; }}
.cover .label {{ font-size: 11pt; margin: 0 0 4pt; }}
.cover .name {{ font-size: 16pt; font-weight: 700; margin: 0 0 26pt; }}
.cover .date {{ font-size: 11pt; margin: 0; }}
.toc h1 {{ break-before: auto; }}
.toc-row {{ display: flex; align-items: baseline; margin: 0 0 3pt; font-size: 10.5pt; }}
.toc-row.l1 {{ margin-top: 7pt; font-weight: 700; }}
.toc-row.l2 {{ padding-left: 18pt; }}
.toc-row a {{ color: #000; display: flex; width: 100%; align-items: baseline; }}
.toc-row .dots {{ flex: 1; border-bottom: 1pt dotted #777; margin: 0 4pt; transform: translateY(-2pt); }}
.toc-row .pg {{ min-width: 18pt; text-align: right; }}
"""


def inline_html(children) -> str:
    out = []
    for c in children or []:
        t = c["type"]
        if t == "text":
            out.append(html.escape(c["raw"]))
        elif t == "codespan":
            out.append(f"<code>{html.escape(c['raw'])}</code>")
        elif t == "strong":
            out.append(f"<strong>{inline_html(c['children'])}</strong>")
        elif t == "emphasis":
            out.append(f"<em>{inline_html(c['children'])}</em>")
        elif t == "link":
            out.append(f'<a href="{html.escape(c["attrs"]["url"])}">{inline_html(c["children"])}</a>')
        elif t in ("softbreak",):
            out.append(" ")
        elif t == "linebreak":
            out.append("<br>")
        elif t == "image":
            out.append(f'<img src="{html.escape(c["attrs"]["url"])}" alt="{html.escape(plain(c["children"]))}">')
        elif t == "inline_html":
            out.append(c["raw"])
    return "".join(out)


def block_html(tokens: list[dict], headings: list[dict], used: set[str], counter: list[int]) -> str:
    out: list[str] = []
    skip = False
    for i, t in enumerate(tokens):
        if skip:
            skip = False
            continue
        k = t["type"]
        if k == "heading":
            level = t["attrs"]["level"] - 1  # "##" -> h1
            text = plain(t["children"])
            sid = slug(text, used)
            headings.append({"level": level, "text": text, "id": sid})
            out.append(f'<h{level} id="{sid}">{inline_html(t["children"])}</h{level}>')
        elif k == "paragraph":
            fig = is_figure(tokens, i)
            if fig:
                img, caption = fig
                src = (DOCS_DIR / img["attrs"]["url"]).resolve()
                with Image.open(src) as im:
                    narrow = ' class="narrow"' if im.width < 700 else ""
                forced = " pagebreak" if any(caption.startswith(f) for f in FORCE_BREAK) else ""
                narrow = narrow.replace('class="narrow"', 'class="narrow' + forced + '"') if narrow else (f' class="{forced.strip()}"' if forced else "")
                out.append(f'<figure{narrow}><img src="{src.as_uri()}" alt="{html.escape(plain(img["children"]))}">'
                           f"<figcaption>{html.escape(caption)}</figcaption></figure>")
                skip = bool(caption)
            else:
                out.append(f"<p>{inline_html(t['children'])}</p>")
        elif k == "list":
            tag = "ol" if t["attrs"]["ordered"] else "ul"
            items = []
            for li in t["children"]:
                inner = []
                for b in li["children"]:
                    if b["type"] == "block_text":
                        inner.append(inline_html(b["children"]))
                    else:
                        inner.append(block_html([b], headings, used, counter))
                items.append(f"<li>{''.join(inner)}</li>")
            out.append(f"<{tag}>{''.join(items)}</{tag}>")
        elif k == "block_code":
            out.append(f"<pre><code>{html.escape(t['raw'].rstrip(chr(10)))}</code></pre>")
        elif k == "table":
            head, body = t["children"]
            def row(r, tag):
                cells = "".join(f"<{tag}>{inline_html(c['children'])}</{tag}>" for c in r["children"])
                return f"<tr>{cells}</tr>"
            hrow = "".join(row(r, "th") for r in [{"children": head["children"]}])
            brows = "".join(row(r, "td") for r in body["children"])
            keep = ' class="keep"' if len(body["children"]) <= 10 else ""  # short tables stay on one page
            out.append(f"<table{keep}><thead>{hrow}</thead><tbody>{brows}</tbody></table>")
        elif k == "block_quote":
            out.append(f"<blockquote>{block_html(t['children'], headings, used, counter)}</blockquote>")
        elif k in ("blank_line", "thematic_break"):
            continue
    return "".join(out)


def toc_html(headings: list[dict], pages: dict[str, int]) -> str:
    rows = []
    for h in headings:
        if h["level"] > 2:
            continue
        pg = pages.get(h["id"], "")
        rows.append(f'<div class="toc-row l{h["level"]}"><a href="#{h["id"]}"><span>{html.escape(h["text"])}</span>'
                    f'<span class="dots"></span><span class="pg">{pg}</span></a></div>')
    return '<div class="toc"><h1>Contents</h1>' + "".join(rows) + "</div>"


def cover_html(cfg: dict) -> str:
    return (f'<div class="cover"><h1 class="title">SAGE</h1><div class="rule"></div><p class="subtitle">{html.escape(cfg["subtitle"])}</p>'
            f'<div class="rule"></div><p class="label">Prepared by</p><p class="name">{AUTHOR}</p>'
            f'<p class="date">Documentation date: {DATE_TEXT}</p></div>')


def render_pdf(html_text: str, out_pdf: Path) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "doc.html"
        page.write_text(html_text, encoding="utf-8")
        script = Path(tmp) / "render.mjs"
        script.write_text(
            'import { chromium } from "@playwright/test";\n'
            'import { pathToFileURL } from "node:url";\n'
            "const [, , src, out] = process.argv;\n"
            "const b = await chromium.launch();\n"
            "const p = await b.newPage();\n"
            "await p.goto(pathToFileURL(src).href);\n"
            "await p.evaluate(() => document.fonts.ready);\n"
            "await p.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });\n"
            "await b.close();\n",
            encoding="utf-8",
        )
        local = ROOT / "zz-render-pdf.mjs"  # must sit inside the project so the Playwright package resolves
        local.write_text(script.read_text(encoding="utf-8"), encoding="utf-8")
        try:
            subprocess.run(["node", str(local), str(page), str(out_pdf)], check=True, cwd=ROOT)
        finally:
            local.unlink(missing_ok=True)


def find_pages(pdf: Path, headings: list[dict]) -> dict[str, int]:
    """Page number of each heading, found by its font size so the contents list (smaller text) is never mistaken for it."""
    sizes = {1: 16.0, 2: 13.0, 3: 11.5}
    doc = fitz.open(pdf)
    pages: dict[str, int] = {}
    cursor = 1
    for h in headings:
        probe = h["text"][:28].strip()
        for pno in range(cursor, len(doc)):
            found = False
            for block in doc[pno].get_text("dict")["blocks"]:
                for line in block.get("lines", []):
                    for span in line["spans"]:
                        if abs(span["size"] - sizes[h["level"]]) < 0.6 and span["text"].strip().startswith(probe):
                            found = True
            if found:
                pages[h["id"]] = pno + 1
                cursor = pno
                break
    return pages


def finish_pdf(pdf: Path, cfg: dict, headings: list[dict], pages: dict[str, int]) -> None:
    doc = fitz.open(pdf)
    font = "Arial"
    for pno in range(1, len(doc)):  # no footer on the cover
        page = doc[pno]
        r = page.rect
        page.insert_font(fontname=font, fontfile=str(ARIAL_TTF))
        page.draw_line((72, r.height - 56), (r.width - 72, r.height - 56), color=(0.6, 0.6, 0.6), width=0.5)
        page.insert_text((72, r.height - 40), cfg["footer"], fontname=font, fontsize=8.5, color=(0.25, 0.25, 0.25))
        label = f"Page {pno + 1}"
        w = fitz.get_text_length(label, fontname="helv", fontsize=8.5)
        page.insert_text((r.width - 72 - w - 1, r.height - 40), label, fontname=font, fontsize=8.5, color=(0.25, 0.25, 0.25))
    toc = [[h["level"], h["text"], pages[h["id"]]] for h in headings if h["id"] in pages]
    if toc:
        doc.set_toc(toc)
    doc.set_metadata({"title": f"SAGE: {cfg['subtitle']}", "author": AUTHOR, "subject": "Sage learning management system", "creator": "Sage documentation build"})
    out = pdf.with_suffix(".tmp.pdf")
    doc.save(out, garbage=3, deflate=True)
    doc.close()
    out.replace(pdf)


def build_pdf(name: str) -> Path:
    cfg = DOCUMENTS[name]
    tokens = load_tokens(DOCS_DIR / cfg["md"])
    headings: list[dict] = []
    body = block_html(tokens, headings, set(), [0])
    out_pdf = DOCS_DIR / cfg["pdf"]

    def page_html(pages):
        return f"<!doctype html><html lang='en'><head><meta charset='utf-8'><title>{html.escape(cfg['subtitle'])}</title><style>{CSS}</style></head><body>{cover_html(cfg)}{toc_html(headings, pages)}{body}</body></html>"

    FORCE_BREAK.clear()

    def stranded() -> list[str]:
        """Captions that landed on a page without their image, as 'Figure N.' prefixes."""
        doc = fitz.open(out_pdf)
        found = []
        for i in range(2, len(doc)):
            text = doc[i].get_text().strip()
            m = re.match(r"(Figure \d+\.)", text)
            if m and not doc[i].get_images():
                found.append(m.group(1))
        doc.close()
        return found

    for _ in range(6):  # a forced break can move later content, so check again until nothing is stranded
        body = block_html(tokens, [], set(), [0])
        render_pdf(page_html({}), out_pdf)
        pages = find_pages(out_pdf, headings)
        render_pdf(page_html(pages), out_pdf)
        pages2 = find_pages(out_pdf, headings)
        if pages2 != pages:
            render_pdf(page_html(pages2), out_pdf)
            pages = pages2
        bad = [f for f in stranded() if f not in FORCE_BREAK]
        if not bad:
            break
        FORCE_BREAK.update(bad)
    finish_pdf(out_pdf, cfg, headings, pages)
    print(f"{out_pdf.name}: {len(fitz.open(out_pdf))} pages, {len(pages)}/{sum(1 for h in headings)} headings located")
    return out_pdf


# -------------------------------------------------------------------------------------------------------- DOCX


def set_run_font(rpr, name=FONT):
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if rfonts.get(qn(attr)) is not None:
            del rfonts.attrib[qn(attr)]
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), name)


def style_font(style, size=None, bold=None, italic=None, color=(0, 0, 0), name=FONT):
    f = style.font
    f.name = name
    set_run_font(style.element.get_or_add_rPr(), name)
    if size:
        f.size = Pt(size)
    if bold is not None:
        f.bold = bold
    if italic is not None:
        f.italic = italic
    if color is not None:
        f.color.rgb = RGBColor(*color)


def para_format(style, before=0, after=6, line=1.15, keep_next=False, align=None):
    pf = style.paragraph_format
    pf.space_before, pf.space_after, pf.line_spacing = Pt(before), Pt(after), line
    pf.keep_with_next = keep_next
    if align is not None:
        pf.alignment = align


def shade(element_pr, fill):
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    element_pr.append(shd)


def add_field(paragraph, instr: str, placeholder: str = ""):
    def fld(kind):
        r = paragraph.add_run()
        c = OxmlElement("w:fldChar")
        c.set(qn("w:fldCharType"), kind)
        r._r.append(c)
        return r
    fld("begin")
    r = paragraph.add_run()
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = f" {instr} "
    r._r.append(it)
    fld("separate")
    paragraph.add_run(placeholder)
    fld("end")


def add_hyperlink(paragraph, url: str, text: str, bold=False, italic=False):
    rid = paragraph.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), rid)
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    set_run_font(rpr)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0B3D91")
    u = OxmlElement("w:u")
    u.set(qn("w:val"), "single")
    rpr.append(color)
    rpr.append(u)
    if bold:
        rpr.append(OxmlElement("w:b"))
    if italic:
        rpr.append(OxmlElement("w:i"))
    run.append(rpr)
    t = OxmlElement("w:t")
    t.text = text
    t.set(qn("xml:space"), "preserve")
    run.append(t)
    link.append(run)
    paragraph._p.append(link)


def add_inline(paragraph, children, bold=False, italic=False, size=None):
    for c in children or []:
        t = c["type"]
        if t == "text":
            r = paragraph.add_run(c["raw"])
            r.bold, r.italic = bold or None, italic or None
            if size:
                r.font.size = Pt(size)
        elif t == "codespan":
            r = paragraph.add_run(c["raw"])
            set_run_font(r._r.get_or_add_rPr(), MONO)
            r.font.size = Pt(9.5 if not size else size)
            r.bold, r.italic = bold or None, italic or None
        elif t == "strong":
            add_inline(paragraph, c["children"], True, italic, size)
        elif t == "emphasis":
            add_inline(paragraph, c["children"], bold, True, size)
        elif t == "link":
            add_hyperlink(paragraph, c["attrs"]["url"], plain(c["children"]), bold, italic)
        elif t == "softbreak":
            paragraph.add_run(" ")
        elif t == "linebreak":
            paragraph.add_run().add_break()


def make_docx_styles(doc: Document):
    styles = doc.styles
    # Document defaults use theme fonts; replace them so nothing falls back to Calibri.
    rpr_default = styles.element.find(qn("w:docDefaults")).find(qn("w:rPrDefault")).find(qn("w:rPr"))
    set_run_font(rpr_default)
    style_font(styles["Normal"], 11)
    para_format(styles["Normal"], 0, 6, 1.15)
    for name, size, before, after in (("Heading 1", 16, 0, 12), ("Heading 2", 13, 16, 6), ("Heading 3", 11.5, 12, 4)):
        style_font(styles[name], size, True)
        para_format(styles[name], before, after, 1.15, True)
    style_font(styles["Title"], 28, True)
    for name in ("List Bullet", "List Number", "List Bullet 2", "Caption", "Header", "Footer", "Table Grid", "TOC 1", "TOC 2", "TOC Heading"):
        try:
            s = styles[name]
        except KeyError:
            continue
        if name == "Table Grid":
            set_run_font(s.element.get_or_add_rPr())
        else:
            style_font(s, 9.5 if name in ("Caption", "Header", "Footer") else 11, None, None)
    para_format(styles["List Bullet"], 0, 3, 1.15)
    para_format(styles["List Number"], 0, 3, 1.15)
    cap = styles["Caption"]
    style_font(cap, 9.5, False, False)
    para_format(cap, 4, 12, 1.1, False, WD_ALIGN_PARAGRAPH.CENTER)
    from docx.enum.style import WD_STYLE_TYPE
    code = styles.add_style("Code Block", WD_STYLE_TYPE.PARAGRAPH)
    code.base_style = styles["Normal"]
    style_font(code, 8.5, name=MONO)
    para_format(code, 0, 0, 1.0)
    shade(code.element.get_or_add_pPr(), "F4F4F4")
    for name in ("TOC 1", "TOC 2"):
        try:
            para_format(styles[name], 4 if name == "TOC 1" else 0, 2, 1.1)
        except KeyError:
            pass
    # The built-in template also defines styles that this document never uses (Macro Text, HTML Code, Quote and so on).
    # Normalise every style so that no theme font or other typeface remains anywhere in the file.
    for rf in styles.element.iter(qn("w:rFonts")):
        for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
            if rf.get(qn(attr)) is not None:
                del rf.attrib[qn(attr)]
        for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
            rf.set(qn(attr), FONT)
    style_font(code, 8.5, name=MONO)  # the code style keeps its monospace face


def docx_cover(doc: Document, cfg: dict):
    def line(text, size, bold=False, italic=False, before=0, after=0, font=FONT):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before, p.paragraph_format.space_after = Pt(before), Pt(after)
        r = p.add_run(text)
        r.font.size, r.bold, r.italic = Pt(size), bold, italic
        set_run_font(r._r.get_or_add_rPr(), font)
        return p
    line("", 11, before=150)
    t = line("SAGE", 28, True)
    t.runs[0].font.spacing = Pt(6) if hasattr(t.runs[0].font, "spacing") else None
    line("______", 12, before=6, after=6)
    line(cfg["subtitle"], 15, italic=True, after=6)
    line("______", 12, after=36)
    line("Prepared by", 11, after=4)
    line(AUTHOR, 16, True, after=26)
    line(f"Documentation date: {DATE_TEXT}", 11)
    doc.add_page_break()


def docx_toc(doc: Document, headings: list[dict]):
    h = doc.add_paragraph()
    r = h.add_run("Contents")
    r.bold, r.font.size = True, Pt(16)
    set_run_font(r._r.get_or_add_rPr())
    h.paragraph_format.space_after = Pt(12)
    p = doc.add_paragraph()
    add_field(p, 'TOC \\o "1-2" \\h \\z \\u', "")
    # Cached entries (Word replaces them with page numbers when it updates the field on opening).
    first = True
    for hd in headings:
        if hd["level"] > 2:
            continue
        q = doc.add_paragraph(style=f"TOC {hd['level']}" if f"TOC {hd['level']}" in [s.name for s in doc.styles] else "Normal")
        q.paragraph_format.left_indent = Inches(0.25) if hd["level"] == 2 else Inches(0)
        run = q.add_run(hd["text"])
        run.bold = hd["level"] == 1
    doc.add_page_break()


def add_picture(doc: Document, src: Path, narrow: bool):
    with Image.open(src) as im:
        w, h = im.size
    max_w = Inches(6.27)
    max_h = Inches(8.0)
    width = Inches(2.1) if narrow else max_w
    height = int(width * h / w)
    if height > max_h:
        height = max_h
        width = int(height * w / h)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.paragraph_format.space_before = Pt(6)
    p.add_run().add_picture(str(src), width=Emu(width), height=Emu(height))


def set_cell(cell, children, header: bool):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.1
    add_inline(p, children, bold=header, size=9.5)
    for r in p.runs:
        r.font.size = Pt(9.5)
    if header:
        shade(cell._tc.get_or_add_tcPr(), "E6E6E6")


def docx_blocks(doc: Document, tokens: list[dict], headings: list[dict], used: set[str], in_list: str | None = None):
    skip = False
    for i, t in enumerate(tokens):
        if skip:
            skip = False
            continue
        k = t["type"]
        if k == "heading":
            level = t["attrs"]["level"] - 1
            text = plain(t["children"])
            headings.append({"level": level, "text": text, "id": slug(text, used)})
            if level == 1 and len(headings) > 1:
                doc.add_page_break()
            p = doc.add_heading(level=min(level, 3))
            add_inline(p, t["children"])
        elif k == "paragraph":
            fig = is_figure(tokens, i)
            if fig:
                img, caption = fig
                src = (DOCS_DIR / img["attrs"]["url"]).resolve()
                with Image.open(src) as im:
                    narrow = im.width < 700
                add_picture(doc, src, narrow)
                cp = doc.add_paragraph(style="Caption")
                cp.add_run(caption)
                skip = bool(caption)
            else:
                p = doc.add_paragraph(style=in_list or "Normal")
                add_inline(p, t["children"])
        elif k == "list":
            style = "List Number" if t["attrs"]["ordered"] else "List Bullet"
            for li in t["children"]:
                for b in li["children"]:
                    if b["type"] == "block_text":
                        p = doc.add_paragraph(style=style)
                        add_inline(p, b["children"])
                    else:
                        docx_blocks(doc, [b], headings, used, style)
        elif k == "block_code":
            code = t["raw"].rstrip("\n").split("\n")
            for n, ln in enumerate(code):
                p = doc.add_paragraph(style="Code Block")
                p.paragraph_format.keep_together = True
                r = p.add_run(ln if ln else " ")
                set_run_font(r._r.get_or_add_rPr(), MONO)
                r.font.size = Pt(8.5)
            doc.add_paragraph().paragraph_format.space_after = Pt(2)
        elif k == "table":
            head, body = t["children"]
            rows = body["children"]
            ncols = len(head["children"])
            table = doc.add_table(rows=1 + len(rows), cols=ncols)
            table.style = "Table Grid"
            table.alignment = WD_TABLE_ALIGNMENT.CENTER
            for c, cell in enumerate(head["children"]):
                set_cell(table.rows[0].cells[c], cell["children"], True)
            for r, row in enumerate(rows, start=1):
                for c, cell in enumerate(row["children"]):
                    set_cell(table.rows[r].cells[c], cell["children"], False)
            trpr = table.rows[0]._tr.get_or_add_trPr()
            hdr = OxmlElement("w:tblHeader")
            trpr.append(hdr)
            for row in table.rows:
                cant = OxmlElement("w:cantSplit")
                row._tr.get_or_add_trPr().append(cant)
            doc.add_paragraph().paragraph_format.space_after = Pt(4)
        elif k == "block_quote":
            docx_blocks(doc, t["children"], headings, used, "Normal")


def footer_with_page(section, text: str):
    section.different_first_page_header_footer = True
    p = section.footer.paragraphs[0]
    p.text = ""
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.27), alignment=2)  # right-aligned page number
    r = p.add_run(text + "\t" + "Page ")
    r.font.size = Pt(8.5)
    add_field(p, "PAGE", "2")
    for run in p.runs:
        run.font.size = Pt(8.5)
        set_run_font(run._r.get_or_add_rPr())


def build_docx(name: str) -> Path:
    cfg = DOCUMENTS[name]
    tokens = load_tokens(DOCS_DIR / cfg["md"])
    doc = Document()
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Inches(8.27), Inches(11.69)
    sec.left_margin = sec.right_margin = sec.top_margin = sec.bottom_margin = Inches(1)
    make_docx_styles(doc)
    docx_cover(doc, cfg)
    # Pass 1 collects the headings for the contents list; pass 2 writes the body.
    headings: list[dict] = []
    scratch = Document()
    make_docx_styles(scratch)
    docx_blocks(scratch, tokens, headings, set())
    docx_toc(doc, headings)
    docx_blocks(doc, tokens, [], set())
    footer_with_page(sec, cfg["footer"])
    # Ask Word to refresh the contents (page numbers) when the file is opened.
    settings = doc.settings.element
    upd = OxmlElement("w:updateFields")
    upd.set(qn("w:val"), "true")
    settings.append(upd)
    props = doc.core_properties
    props.title, props.author, props.subject = f"SAGE: {cfg['subtitle']}", AUTHOR, "Sage learning management system"
    props.last_modified_by = AUTHOR
    out = DOCS_DIR / cfg["docx"]
    doc.save(out)
    print(f"{out.name}: saved")
    return out


def main(argv: list[str]):
    names = [a for a in argv if a in DOCUMENTS] or list(DOCUMENTS)
    formats = [a for a in argv if a in ("pdf", "docx")] or ["pdf", "docx"]
    for n in names:
        if "docx" in formats:
            build_docx(n)
        if "pdf" in formats:
            build_pdf(n)


if __name__ == "__main__":
    main(sys.argv[1:])
