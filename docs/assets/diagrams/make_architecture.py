"""Generates sage-architecture.svg (system architecture and data flow)."""
from pathlib import Path

def rect(x, y, w, h, fill="#ffffff", stroke="#44515c", sw=1.6, rx=8, dash=""):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'
def text(x, y, s, size=17, weight=400, fill="#1c2630", anchor="start"):
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{s}</text>'
def arrow(pts, label=None, lx=0, ly=0, dash=""):
    d = "M" + " L".join(f"{x} {y}" for x, y in pts)
    s = f' stroke-dasharray="{dash}"' if dash else ""
    out = f'<path d="{d}" fill="none" stroke="#33414d" stroke-width="2"{s} marker-end="url(#a)"/>'
    if label:
        out += f'<rect x="{lx-4}" y="{ly-15}" width="{len(label)*7.6+8:.0f}" height="21" fill="#ffffff" opacity="0.92"/>' + text(lx, ly, label, 14, 400, "#33414d")
    return out

o = []
# People
o.append(text(30, 40, "People", 15, 700, "#44515c"))
for i, r in enumerate(["Student", "Instructor", "Administrator"]):
    y = 55 + i * 78
    o.append(rect(30, y, 150, 56, "#eef6f4", "#0f5c50"))
    o.append(text(105, y + 34, r, 17, 700, "#0f5c50", "middle"))

# Browser
o.append(rect(250, 30, 270, 380, "#f6f8fa", "#44515c", 1.8, 10))
o.append(text(270, 60, "Browser", 18, 700))
for i, (t, s) in enumerate([("Client components", "forms, quiz runner, uploads"), ("Slide viewer", "pdf.js for PDF decks"), ("Theme and notifications", "light/dark, bell, local state")]):
    y = 80 + i * 98
    o.append(rect(270, y, 230, 82, "#ffffff", "#7b8a96"))
    o.append(text(285, y + 32, t, 16, 700)); o.append(text(285, y + 58, s, 14, 400, "#44515c"))
o.append(rect(270, 360, 230, 36, "#fff4e0", "#a8741a", 1.4))
o.append(text(385, 384, "Office web viewer (.pptx)", 14, 700, "#6a4d00", "middle"))

# Next.js
o.append(rect(610, 30, 300, 380, "#f6f8fa", "#44515c", 1.8, 10))
o.append(text(630, 60, "Next.js 15 application", 18, 700)); o.append(text(630, 82, "hosted on Vercel", 14, 400, "#44515c"))
for i, (t, s) in enumerate([("Middleware", "refreshes session, sign-in gate"), ("Server components", "pages: read data per role"), ("Server actions", "forms: write data, validate"), ("Route handlers", "email callback, CSV export")]):
    y = 100 + i * 76
    o.append(rect(630, y, 260, 64, "#ffffff", "#7b8a96"))
    o.append(text(645, y + 28, t, 16, 700)); o.append(text(645, y + 50, s, 14, 400, "#44515c"))

# Supabase
o.append(rect(1000, 30, 330, 380, "#f1f8f5", "#0f5c50", 1.8, 10))
o.append(text(1020, 60, "Supabase project", 18, 700, "#0f5c50"))
sb = [("Auth", "email and password, PKCE sessions"), ("Postgres", "tables with row-level security,"), ("Storage", "private buckets: materials, submissions")]
for i, (t, s) in enumerate(sb):
    y = 80 + i * 104
    h = 90
    o.append(rect(1020, y, 290, h, "#ffffff", "#0f5c50", 1.4))
    o.append(text(1035, y + 30, t, 16, 700, "#0f5c50")); o.append(text(1035, y + 54, s, 14, 400, "#33414d"))
o.append(text(1035, 80 + 104 + 72, "RPC functions, private schema", 14, 400, "#33414d"))
o.append(text(1035, 80 + 208 + 72, "signed links valid for one hour", 14, 400, "#33414d"))

# External
o.append(rect(610, 470, 300, 84, "#fff4e0", "#a8741a", 1.4, 8))
o.append(text(760, 505, "Microsoft Office web viewer", 16, 700, "#6a4d00", "middle")); o.append(text(760, 530, "renders .pptx from a signed link", 14, 400, "#6a4d00", "middle"))
o.append(rect(1000, 470, 330, 84, "#ffffff", "#7b8a96", 1.4, 8, "6 4"))
o.append(text(1165, 505, "Email delivery", 16, 700, "#33414d", "middle")); o.append(text(1165, 530, "confirmation and password reset", 14, 400, "#33414d", "middle"))

# Arrows
o.append(arrow([(180, 83), (250, 83)]))
o.append(arrow([(180, 161), (215, 161), (215, 130), (250, 130)]))
o.append(arrow([(180, 239), (215, 239), (215, 180), (250, 180)]))
o.append(arrow([(520, 140), (610, 140)], "HTTPS", 540, 130))
o.append(arrow([(910, 140), (1000, 140)], "supabase-js", 915, 130))
o.append(arrow([(520, 330), (560, 330), (560, 610), (955, 610), (955, 332), (1020, 332)], "uploads and signed links", 585, 602))
o.append(arrow([(385, 396), (385, 512), (610, 512)], "signed link", 400, 502))
o.append(arrow([(1165, 410), (1165, 470)], None, 0, 0, "6 4"))
o.append(text(30, 664, "Row-level security in Postgres limits every query to what the signed-in person may see.", 14, 400, "#44515c"))
o.append(text(30, 640, "Server components, actions and route handlers call Supabase with the visitor's own session, never a service key.", 14, 400, "#44515c"))

defs = '<defs><marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0 0 L10 4 L0 8 Z" fill="#33414d"/></marker></defs>'
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="690" viewBox="0 0 1360 690" font-family="Arial, Helvetica, sans-serif">'
       f'<rect width="100%" height="100%" fill="#ffffff"/>{defs}' + "".join(o) + "</svg>")
Path(__file__).with_name("sage-architecture.svg").write_text(svg, encoding="utf-8")
print("ok")
