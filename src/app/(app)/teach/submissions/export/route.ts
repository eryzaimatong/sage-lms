import { NextResponse, type NextRequest } from "next/server";
import { applyLatePenalty, daysLate, statusOf } from "@/lib/activities";
import { createClient } from "@/lib/supabase/server";
import { getTeachingData, studentsFor } from "@/lib/teaching";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote everything and neutralise spreadsheet formulas (=, +, -, @) in student-entered text.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Gradebook as CSV: one activity (?activity=) or every activity in a course (?course=). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const activityId = request.nextUrl.searchParams.get("activity");
  const courseId = request.nextUrl.searchParams.get("course");
  const data = await getTeachingData(supabase, user.id);
  const acts = data.activities.filter((a) => (activityId ? a.id === activityId : a.course_id === courseId));
  if (!acts.length) return new NextResponse("Nothing to export.", { status: 404 });

  const rows: unknown[][] = [["Course", "Activity", "Points", "Student", "Student number", "Section", "Status", "Turned in", "Days late", "Raw score", "Score after late penalty", "Feedback"]];
  for (const a of acts) {
    for (const st of studentsFor(a, data)) {
      const sub = data.submissions.find((s) => s.activity_id === a.id && s.student_id === st.id);
      const raw = sub?.score != null ? Number(sub.score) : null;
      rows.push([
        a.course?.code,
        a.title,
        a.points,
        st.full_name,
        st.student_number,
        st.section_name,
        statusOf(a, sub).replace("_", " "),
        sub?.submitted_at ? new Date(sub.submitted_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" }) : "",
        daysLate(a.due_at, sub?.submitted_at ?? null) || "",
        raw ?? "",
        raw == null ? "" : a.type === "quiz" ? raw : applyLatePenalty(raw, a, sub!.submitted_at),
        sub?.feedback ?? "",
      ]);
    }
  }

  const name = (acts.length === 1 ? `${acts[0].course?.code} ${acts[0].title}` : `${acts[0].course?.code} gradebook`).replace(/[^\w\- ]+/g, "").trim();
  // Byte-order mark so Excel opens the UTF-8 file with ñ and other characters intact.
  return new NextResponse("﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
  });
}
