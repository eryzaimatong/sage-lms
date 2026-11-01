import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { ButtonLink, EmptyState, PageHeader, StatusChip, buttonClass } from "@/components/ui";
import { applyLatePenalty, daysLate, statusOf } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META, initials } from "@/lib/course";
import { formatDue } from "@/lib/queries";
import { getTeachingData, studentsFor } from "@/lib/teaching";

export const metadata: Metadata = { title: "Submissions" };

export default async function SubmissionsPage({ searchParams }: { searchParams: Promise<{ activity?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") redirect("/activities");
  const { activity: activityId } = await searchParams;

  const data = await getTeachingData(supabase, profile.id);
  const activity = data.activities.find((a) => a.id === activityId);

  if (!activity) {
    const rows = data.activities
      .map((a) => {
        const roster = studentsFor(a, data);
        const subs = data.submissions.filter((s) => s.activity_id === a.id && roster.some((r) => r.id === s.student_id));
        return {
          a,
          total: roster.length,
          waiting: subs.filter((s) => s.status === "submitted").length,
          graded: subs.filter((s) => s.status === "graded" || s.status === "returned").length,
        };
      })
      .sort((x, y) => y.waiting - x.waiting || (y.a.due_at ?? "").localeCompare(x.a.due_at ?? ""));

    return (
      <>
        <PageHeader
          title="Submissions"
          description="Everything your students turned in, with the work that needs grading first."
          actions={
            <ButtonLink href="/teach/activities/new" icon="plus">
              New activity
            </ButtonLink>
          }
        />
        {rows.length ? (
          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
              <thead>
                <tr className="bg-surface-2 text-left text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
                  <th className="px-4 py-3 font-bold">Activity</th>
                  <th className="px-4 py-3 font-bold">Due</th>
                  <th className="px-4 py-3 font-bold">To grade</th>
                  <th className="px-4 py-3 font-bold">Graded</th>
                  <th className="px-4 py-3 font-bold">Students</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ a, total, waiting, graded }) => {
                  const meta = ACTIVITY_META[a.type];
                  return (
                    <tr key={a.id} className="border-t border-line hover:bg-surface-2">
                      <td className="px-4 py-3">
                        <Link href={`/teach/submissions?activity=${a.id}`} className="flex items-center gap-3">
                          <span className={`grid size-[34px] flex-none place-items-center rounded-sm ${meta.tint}`}>
                            <Icon name={meta.icon} size={16} />
                          </span>
                          <span>
                            <b className="block hover:text-jade-strong">{a.title}</b>
                            <span className="font-mono text-xs text-ink-3">
                              {a.course?.code}
                              {!a.published_at && " · draft"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3">{a.due_at ? formatDue(a.due_at) : "—"}</td>
                      <td className="px-4 py-3">{waiting ? <StatusChip status="submitted" label={`${waiting} waiting`} /> : <span className="text-ink-3">—</span>}</td>
                      <td className="px-4 py-3 font-mono">{graded}</td>
                      <td className="px-4 py-3 font-mono">{total}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon="inbox" title="No activities yet">
            Create an activity for one of your classes, and students&apos; work will collect here.
          </EmptyState>
        )}
      </>
    );
  }

  const roster = studentsFor(activity, data);
  const subs = new Map(data.submissions.filter((s) => s.activity_id === activity.id).map((s) => [s.student_id, s]));
  const meta = ACTIVITY_META[activity.type];

  return (
    <>
      <nav className="flex items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href="/teach/submissions" className="font-semibold text-ink-2 hover:text-jade-strong">
          Submissions
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>{activity.title.split(" · ")[0]}</span>
      </nav>
      <PageHeader
        title={activity.title}
        description={`${activity.course?.code} · ${meta.label} · ${activity.points} points${activity.due_at ? ` · due ${formatDue(activity.due_at)}` : ""}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/teach/submissions/export?activity=${activity.id}`} className={buttonClass("secondary")}>
              <Icon name="download" size={16} />
              Download CSV
            </a>
            <ButtonLink href={`/activities/${activity.id}`} variant="secondary">
              View activity
            </ButtonLink>
          </div>
        }
      />
      {roster.length ? (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[820px] border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-surface-2 text-left text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
                <th className="px-4 py-3 font-bold">Student</th>
                <th className="px-4 py-3 font-bold">Section</th>
                <th className="px-4 py-3 font-bold">Turned in</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Score</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {roster.map((st) => {
                const sub = subs.get(st.id);
                const status = statusOf(activity, sub);
                const late = daysLate(activity.due_at, sub?.submitted_at ?? null);
                const shown = sub?.score != null ? (activity.type === "quiz" ? Number(sub.score) : applyLatePenalty(Number(sub.score), activity, sub.submitted_at)) : null;
                return (
                  <tr key={st.id} className="border-t border-line hover:bg-surface-2">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-7 place-items-center rounded-md bg-gradient-to-br from-[#14b190] to-[#0d3a39] text-[10px] font-bold text-white">
                          {initials(st.full_name)}
                        </span>
                        <span>
                          <b className="block">{st.full_name}</b>
                          {st.student_number && <span className="font-mono text-[11.5px] text-ink-3">{st.student_number}</span>}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{st.section_name}</td>
                    <td className="px-4 py-3">
                      {sub?.submitted_at ? formatDue(sub.submitted_at) : "—"}
                      {late > 0 && <span className="ml-1.5 text-xs font-semibold text-red">{late}d late</span>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={status} />
                    </td>
                    <td className="px-4 py-3 font-mono">{shown != null ? `${shown} / ${activity.points}` : "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <ButtonLink href={`/teach/submissions/${activity.id}/${st.id}`} variant={status === "submitted" ? "primary" : "secondary"} size="sm">
                        {status === "graded" ? "Edit grade" : status === "submitted" ? "Grade" : "Open"}
                      </ButtonLink>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon="users" title="No students in this class yet">
          Share the class code and passcode from the course&apos;s People tab.
        </EmptyState>
      )}
    </>
  );
}
