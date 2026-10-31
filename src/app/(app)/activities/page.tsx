import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { EmptyState, PageHeader, StatusChip } from "@/components/ui";
import { getStudentActivities } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META } from "@/lib/course";
import { formatDue } from "@/lib/queries";

export const metadata: Metadata = { title: "Activities" };

const FILTERS = [
  { id: "all", label: "All" },
  { id: "todo", label: "To do" },
  { id: "submitted", label: "Submitted" },
  { id: "graded", label: "Graded" },
  { id: "missing", label: "Missing" },
] as const;

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "student") redirect("/teach/submissions");
  const { filter = "all" } = await searchParams;

  const all = await getStudentActivities(supabase, profile.id);
  const list = all.filter((a) =>
    filter === "todo" ? a.status === "not_started" || a.status === "in_progress" : filter === "all" ? true : a.status === filter,
  );
  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.id, f.id === "all" ? all.length : all.filter((a) => (f.id === "todo" ? a.status === "not_started" || a.status === "in_progress" : a.status === f.id)).length]),
  );

  return (
    <>
      <PageHeader title="Activities" description="Assignments, labs, quizzes and discussions across all your courses." />
      <nav className="flex flex-wrap gap-1.5" aria-label="Filter activities">
        {FILTERS.map((f) => (
          <Link
            key={f.id}
            href={f.id === "all" ? "/activities" : `/activities?filter=${f.id}`}
            aria-current={filter === f.id ? "page" : undefined}
            className={`rounded-full border px-3.5 py-[7px] text-[13px] font-semibold ${
              filter === f.id ? "border-ink bg-ink text-surface" : "border-line bg-surface text-ink-2 hover:border-line-2"
            }`}
          >
            {f.label} <span className="ml-1 font-mono text-[11px] opacity-70">{counts[f.id]}</span>
          </Link>
        ))}
      </nav>

      {list.length ? (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[720px] border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-surface-2 text-left text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
                <th className="px-4 py-3 font-bold">Activity</th>
                <th className="px-4 py-3 font-bold">Course</th>
                <th className="px-4 py-3 font-bold">Due</th>
                <th className="px-4 py-3 font-bold">Points</th>
                <th className="px-4 py-3 font-bold">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const meta = ACTIVITY_META[a.type];
                return (
                  <tr key={a.id} className="border-t border-line hover:bg-surface-2">
                    <td className="px-4 py-3">
                      <Link href={`/activities/${a.id}`} className="flex items-center gap-3">
                        <span className={`grid size-[34px] flex-none place-items-center rounded-sm ${meta.tint}`}>
                          <Icon name={meta.icon} size={16} />
                        </span>
                        <span>
                          <b className="block hover:text-jade-strong">{a.title}</b>
                          <span className="text-xs text-ink-3">{meta.label}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-semibold">{a.course?.title}</span>
                      <span className="font-mono text-xs text-ink-3">{a.course?.code}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{a.due_at ? formatDue(a.due_at) : "No due date"}</td>
                    <td className="px-4 py-3 font-mono">
                      {a.submission?.score != null && a.status === "graded" ? `${Number(a.submission.score)} / ` : ""}
                      {a.points}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={a.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon="clipboard" title={filter === "all" ? "No activities yet" : "Nothing here"}>
          {filter === "all" ? "Activities from your courses appear here once your instructors publish them." : "You're all caught up in this list."}
        </EmptyState>
      )}
    </>
  );
}
