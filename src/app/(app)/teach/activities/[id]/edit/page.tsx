import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { Card, PageHeader } from "@/components/ui";
import { ACTIVITY_SELECT, type Activity } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { EditActivityForm } from "./edit-form";

export const metadata: Metadata = { title: "Edit activity" };

/** "2026-11-03T23:59" in Philippine time, for a datetime-local input. */
function toLocalPht(iso: string | null) {
  if (!iso) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export default async function EditActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile();
  const { data: a } = await supabase.from("activities").select(ACTIVITY_SELECT).eq("id", id).maybeSingle<Activity>();
  if (!a || !a.course) notFound();

  const { count } = await supabase.from("sections").select("id", { count: "exact", head: true }).eq("course_id", a.course_id).eq("instructor_id", profile.id);
  if (!count && profile.role !== "admin") notFound();

  const [{ data: modules }, { count: subCount }] = await Promise.all([
    supabase.from("modules").select("id, title, position").eq("course_id", a.course_id).order("position").returns<{ id: string; title: string; position: number }[]>(),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("activity_id", id),
  ]);

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href={`/activities/${a.id}`} className="font-semibold text-ink-2 hover:text-jade-strong">
          {a.title.split(" · ")[0]}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>Edit</span>
      </nav>
      <PageHeader title="Edit activity" description={`${a.course.code} · ${a.points} points. Points, rubric and quiz questions can't change after creation, so existing grades stay valid.`} />
      <Card className="max-w-[860px]">
        <EditActivityForm
          activity={{
            id: a.id,
            type: a.type,
            title: a.title,
            instructions: a.instructions ?? "",
            moduleId: a.module_id ?? "",
            dueAt: toLocalPht(a.due_at),
            latePenalty: Number(a.late_penalty_per_day),
            timeLimit: a.time_limit_minutes,
          }}
          modules={modules ?? []}
          submissionCount={subCount ?? 0}
        />
      </Card>
    </>
  );
}
