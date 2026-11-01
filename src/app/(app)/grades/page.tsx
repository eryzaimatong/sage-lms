import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { applyLatePenalty, equivalent, getStudentActivities, isGraded } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { getMySections } from "@/lib/queries";

export const metadata: Metadata = { title: "Grades" };

export default async function GradesPage() {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "student") redirect("/teach/submissions");

  const [sections, activities] = await Promise.all([getMySections(supabase, profile), getStudentActivities(supabase, profile.id)]);

  const rows = sections
    .map((s) => {
      const acts = activities.filter((a) => a.course_id === s.course.id);
      const graded = acts.filter((a) => isGraded(a.submission));
      const earned = graded.reduce(
        (sum, a) => sum + (a.type === "quiz" ? Number(a.submission!.score) : applyLatePenalty(Number(a.submission!.score), a, a.submission!.submitted_at)),
        0,
      );
      const possible = graded.reduce((sum, a) => sum + a.points, 0);
      const pct = possible ? Math.round((earned / possible) * 1000) / 10 : null;
      return { s, graded, earned, possible, pct, missing: acts.filter((a) => a.status === "missing").length, pending: acts.filter((a) => a.status === "submitted").length };
    })
    .sort((a, b) => a.s.course.code.localeCompare(b.s.course.code));

  const counted = rows.filter((r) => r.pct != null);
  const units = counted.reduce((sum, r) => sum + Number(r.s.course.units), 0);
  const gwa = units ? counted.reduce((sum, r) => sum + Number(equivalent(r.pct!)) * Number(r.s.course.units), 0) / units : null;

  return (
    <>
      <PageHeader
        title="Grades"
        description="First Semester, A.Y. 2026–2027 · running grades from graded work so far"
        actions={
          gwa != null ? (
            <span className="rounded-full bg-jade-soft px-3.5 py-1.5 text-[13px] font-semibold text-jade-strong">
              GWA <b className="ml-1 font-mono">{gwa.toFixed(2)}</b>
            </span>
          ) : null
        }
      />

      {!rows.length ? (
        <EmptyState icon="chart" title="No courses yet">
          Join your classes from My courses, and your grades build up here as work is graded.
        </EmptyState>
      ) : (
        <>
          {counted.length > 0 && (
            <Card>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold">Current standing by course</h2>
                <span className="text-xs text-ink-3">Passing: 75%</span>
              </div>
              <ul className="grid gap-3">
                {counted.map((r) => (
                  <li key={r.s.section_id} className="grid grid-cols-[minmax(0,200px)_minmax(0,1fr)_56px] items-center gap-3 max-sm:grid-cols-[minmax(0,1fr)_56px]">
                    <span className="truncate text-[13px] font-semibold text-ink-2 max-sm:col-span-2">{r.s.course.title}</span>
                    <span className="relative h-5 overflow-hidden rounded-md bg-surface-2">
                      <i className="absolute inset-y-0 left-0 rounded-md bg-jade" style={{ width: `${Math.min(100, r.pct!)}%` }} />
                      <i className="absolute inset-y-0 w-0 border-l-2 border-dashed border-red" style={{ left: "75%" }} aria-hidden="true" />
                    </span>
                    <span className="text-right font-mono text-[13px] font-semibold">{r.pct}%</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
              <thead>
                <tr className="bg-surface-2 text-left text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
                  <th className="px-4 py-3 font-bold">Course</th>
                  <th className="px-4 py-3 font-bold">Units</th>
                  <th className="px-4 py-3 font-bold">Graded work</th>
                  <th className="px-4 py-3 font-bold">Current</th>
                  <th className="px-4 py-3 font-bold">Equivalent</th>
                  <th className="px-4 py-3 font-bold">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.s.section_id} className="border-t border-line">
                    <td className="px-4 py-3">
                      <Link href={`/courses/${r.s.course.id}`} className="block font-bold hover:text-jade-strong">
                        {r.s.course.title}
                      </Link>
                      <span className="font-mono text-xs text-ink-3">{r.s.course.code}</span>
                    </td>
                    <td className="px-4 py-3 font-mono">{Number(r.s.course.units).toFixed(1)}</td>
                    <td className="px-4 py-3 font-mono">{r.possible ? `${Math.round(r.earned * 100) / 100} / ${r.possible}` : "—"}</td>
                    <td className="px-4 py-3 font-mono">{r.pct != null ? `${r.pct}%` : "—"}</td>
                    <td className="px-4 py-3">
                      {r.pct != null ? (
                        <span className={`rounded-full px-2.5 py-[3px] font-mono text-xs font-semibold ${r.pct >= 75 ? "bg-jade-soft text-jade-strong" : "bg-red-soft text-red"}`}>
                          {equivalent(r.pct)}
                        </span>
                      ) : (
                        <span className="text-ink-3">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px]">
                      {r.missing > 0 ? (
                        <span className="font-semibold text-red">{r.missing} missing</span>
                      ) : r.pct == null ? (
                        <span className="text-ink-3">No graded work yet</span>
                      ) : r.pct >= 75 ? (
                        "On track"
                      ) : (
                        <span className="font-semibold text-red">At risk</span>
                      )}
                      {r.pending > 0 && <span className="text-ink-3"> · {r.pending} awaiting grade</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12.5px] text-ink-3">
            Equivalents use the 1.00–5.00 scale: 97–100 = 1.00, 94–96 = 1.25, 91–93 = 1.50, 88–90 = 1.75, 85–87 = 2.00, 82–84 = 2.25, 79–81 = 2.50, 76–78 = 2.75, 75 = 3.00, below 75 =
            5.00. Late penalties are already applied. Only graded work counts; missing work counts once your instructor records a grade for it. Final grades come from your instructors and the Registrar.
          </p>
        </>
      )}
    </>
  );
}
