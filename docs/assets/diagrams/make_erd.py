"""Generates sage-erd.svg from the table definitions in supabase/migrations (key columns only)."""
from pathlib import Path

W, H_ROW, PAD = 250, 25, 12
BOXES = {
    # name: (x, y, [(column, tag)], private?)
    "profiles": (20, 20, [("id", "PK"), ("full_name", ""), ("student_number", "UQ"), ("program", ""), ("role", "")], False),
    "sections": (330, 20, [("id", "PK"), ("course_id", "FK"), ("name", ""), ("term", ""), ("instructor_id", "FK"), ("schedule", ""), ("join_code", "UQ"), ("enrollment_open", "")], False),
    "courses": (640, 20, [("id", "PK"), ("code", "UQ"), ("title", ""), ("description", ""), ("units", "")], False),
    "modules": (950, 20, [("id", "PK"), ("course_id", "FK"), ("position", ""), ("title", ""), ("opens_at", "")], False),
    "enrollments": (20, 330, [("section_id", "PK FK"), ("student_id", "PK FK"), ("enrolled_at", "")], False),
    "section_passcodes": (330, 330, [("section_id", "PK FK"), ("passcode_hash", "")], True),
    "announcements": (640, 260, [("id", "PK"), ("course_id", "FK"), ("section_id", "FK"), ("author_id", "FK"), ("body", "")], False),
    "materials": (950, 260, [("id", "PK"), ("module_id", "FK"), ("kind", ""), ("title", ""), ("storage_path", ""), ("slide_count", ""), ("published_at", "")], False),
    "submissions": (20, 560, [("id", "PK"), ("activity_id", "FK"), ("student_id", "FK"), ("status", ""), ("submitted_at", ""), ("score", ""), ("feedback", ""), ("graded_by", "FK")], False),
    "activity_sections": (330, 560, [("activity_id", "PK FK"), ("section_id", "PK FK")], False),
    "activities": (640, 520, [("id", "PK"), ("course_id", "FK"), ("module_id", "FK"), ("type", ""), ("title", ""), ("points", ""), ("due_at", ""), ("late_penalty_per_day", ""), ("time_limit_minutes", ""), ("published_at", "")], False),
    "rubric_criteria": (950, 560, [("id", "PK"), ("activity_id", "FK"), ("label", ""), ("points", "")], False),
    "submission_files": (20, 900, [("id", "PK"), ("submission_id", "FK"), ("storage_path", ""), ("file_name", "")], False),
    "quiz_responses": (330, 840, [("submission_id", "PK FK"), ("question_id", "PK FK"), ("choice_index", "")], False),
    "rubric_scores": (330, 1000, [("submission_id", "PK FK"), ("criterion_id", "PK FK"), ("points", "")], False),
    "quiz_questions": (640, 880, [("id", "PK"), ("activity_id", "FK"), ("prompt", ""), ("options", ""), ("points", "")], False),
    "quiz_answer_keys": (950, 880, [("question_id", "PK FK"), ("answer_index", ""), ("explanation", "")], False),
}

def height(cols): return 36 + H_ROW * len(cols) + 6
def box(name):
    x, y, cols, _ = BOXES[name]
    return x, y, W, height(cols)
def side(name, where, t=0.5):
    x, y, w, h = box(name)
    return {"l": (x, y + h * t), "r": (x + w, y + h * t), "t": (x + w * t, y), "b": (x + w * t, y + h)}[where]

# Each relationship is a full polyline from the "one" side to the "many" side, with the cardinality labels.
EDGES = [
    ([(270, 100), (330, 100)], "1", "N"),                                          # profiles -> sections (instructor)
    ([(640, 100), (580, 100)], "1", "N"),                                          # courses -> sections
    ([(890, 100), (950, 100)], "1", "N"),                                          # courses -> modules
    ([(1075, 187), (1075, 260)], "1", "N"),                                        # modules -> materials
    ([(765, 187), (765, 260)], "1", "N"),                                          # courses -> announcements
    ([(145, 187), (145, 330)], "1", "N"),                                          # profiles -> enrollments
    ([(400, 262), (400, 300), (230, 300), (230, 330)], "1", "N"),                  # sections -> enrollments
    ([(500, 262), (500, 330)], "1", "1"),                                          # sections -> section_passcodes
    ([(330, 240), (305, 240), (305, 600), (330, 600)], "1", "N"),                  # sections -> activity_sections
    ([(580, 225), (605, 225), (605, 330), (640, 330)], "1", "N"),                  # sections -> announcements (optional)
    ([(640, 150), (622, 150), (622, 470), (700, 470), (700, 520)], "1", "N"),      # courses -> activities
    ([(640, 600), (580, 600)], "1", "N"),                                          # activities -> activity_sections
    ([(890, 600), (950, 600)], "1", "N"),                                          # activities -> rubric_criteria
    ([(765, 812), (765, 880)], "1", "N"),                                          # activities -> quiz_questions
    ([(890, 960), (950, 960)], "1", "1"),                                          # quiz_questions -> quiz_answer_keys
    ([(840, 520), (840, 495), (145, 495), (145, 560)], "1", "N"),                  # activities -> submissions
    ([(145, 802), (145, 900)], "1", "N"),                                          # submissions -> submission_files
    ([(270, 700), (310, 700), (310, 880), (330, 880)], "1", "N"),                  # submissions -> quiz_responses
    ([(640, 940), (580, 940)], "1", "N"),                                          # quiz_questions -> quiz_responses
    ([(270, 780), (290, 780), (290, 1040), (330, 1040)], "1", "N"),                # submissions -> rubric_scores
    ([(950, 680), (920, 680), (920, 1090), (580, 1090)], "1", "N"),                # rubric_criteria -> rubric_scores
]

def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;")

parts = []
maxx = max(b[0] for b in BOXES.values()) + W + 20
maxy = max(box(n)[1] + box(n)[3] for n in BOXES) + 90
for name, (x, y, cols, private) in BOXES.items():
    h = height(cols)
    head = "#2f4858" if private else "#0f5c50"
    parts.append(f'<rect x="{x}" y="{y}" width="{W}" height="{h}" rx="6" fill="#ffffff" stroke="#44515c" stroke-width="1.6"/>')
    parts.append(f'<path d="M{x} {y+36} V{y+6} Q{x} {y} {x+6} {y} H{x+W-6} Q{x+W} {y} {x+W} {y+6} V{y+36} Z" fill="{head}"/>')
    label = f"private.{name}" if private else name
    parts.append(f'<text x="{x+PAD}" y="{y+24}" font-size="17" font-weight="700" fill="#ffffff">{esc(label)}</text>')
    for i, (c, tag) in enumerate(cols):
        ty = y + 36 + H_ROW * i + 18
        parts.append(f'<text x="{x+PAD}" y="{ty}" font-size="15" fill="#1c2630">{esc(c)}</text>')
        if tag:
            parts.append(f'<text x="{x+W-PAD}" y="{ty}" font-size="12" font-weight="700" text-anchor="end" fill="#6a4d00">{tag}</text>')
        if i: parts.append(f'<line x1="{x+1}" y1="{y+36+H_ROW*i}" x2="{x+W-1}" y2="{y+36+H_ROW*i}" stroke="#e3e8ec"/>')

def lab(p, q, text):
    """Cardinality label next to point p, on the segment that runs towards q."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    n = (dx * dx + dy * dy) ** 0.5 or 1
    ux, uy = dx / n, dy / n
    x = p[0] + ux * 16 - uy * 12
    y = p[1] + uy * 16 + ux * 12 + 5
    return f'<text x="{x:.0f}" y="{y:.0f}" font-size="14" font-weight="700" fill="#b54800" text-anchor="middle">{text}</text>'

lines = []
for pts, la, lb in EDGES:
    d = "M" + " L".join(f"{x} {y}" for x, y in pts)
    lines.append(f'<path d="{d}" fill="none" stroke="#6b7a86" stroke-width="1.8"/>')
    lines.append(lab(pts[0], pts[1], la))
    lines.append(lab(pts[-1], pts[-2], lb))

note = ('<text x="20" y="%d" font-size="14" fill="#44515c">PK primary key, FK foreign key, UQ unique. Key columns only. '
        'The private schema also holds instructor_invites and join_attempts (not shown).</text>' % (maxy - 40))
note2 = '<text x="20" y="%d" font-size="14" fill="#44515c">profiles.id references auth.users.id (one profile per account). 1 = one, N = many.</text>' % (maxy - 18)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{maxx}" height="{maxy}" viewBox="0 0 {maxx} {maxy}" font-family="Arial, Helvetica, sans-serif">'
       f'<rect width="100%" height="100%" fill="#ffffff"/>' + "".join(lines) + "".join(parts) + note + note2 + "</svg>")
Path(__file__).with_name("sage-erd.svg").write_text(svg, encoding="utf-8")
print("sage-erd.svg", maxx, maxy)
