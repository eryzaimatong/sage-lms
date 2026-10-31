import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { Card, StatusChip } from "@/components/ui";
import { ACTIVITY_SELECT, SUBMISSION_SELECT, daysLate, fileSize, statusOf, type Activity, type Submission } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META } from "@/lib/course";
import { formatDue } from "@/lib/queries";
import { getTeachingData, studentsFor } from "@/lib/teaching";
import { GradeForm } from "./grade-form";

export const metadata: Metadata = { title: "Grade submission" };

type ReviewRow = { question_id: string; prompt: string; options: string[]; points: number; choice_index: number | null; answer_index: number | null };

export default async function GradePage({ params }: { params: Promise<{ activityId: string; studentId: string }> }) {
  const { activityId, studentId } = await params;
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") redirect("/activities");

  const { data: activity } = await supabase.from("activities").select(ACTIVITY_SELECT).eq("id", activityId).maybeSingle<Activity>();
  if (!activity) notFound();

  const teaching = await getTeachingData(supabase, profile.id);
  const roster = studentsFor(activity, teaching);
  const student = roster.find((s) => s.id === studentId);
  if (!student) notFound();

  const { data: sub } = await supabase.from("submissions").select(SUBMISSION_SELECT).eq("activity_id", activityId).eq("student_id", studentId).maybeSingle<Submission>();
  const [{ data: criteria }, filesRes, scoresRes] = await Promise.all([
    supabase.from("rubric_criteria").select("id, label, points").eq("activity_id", activityId).order("position").returns<{ id: string; label: string; points: number }[]>(),
    sub
      ? supabase.from("submission_files").select("id, storage_path, file_name, size_bytes").eq("submission_id", sub.id).returns<{ id: string; storage_path: string; file_name: string; size_bytes: number | null }[]>()
      : Promise.resolve({ data: [] as { id: string; storage_path: string; file_name: string; size_bytes: number | null }[] }),
    sub ? supabase.from("rubric_scores").select("criterion_id, points").eq("submission_id", sub.id).returns<{ criterion_id: string; points: number }[]>() : Promise.resolve({ data: [] }),
  ]);
  const files = filesRes.data ?? [];
  const signed = files.length ? (await supabase.storage.from("submissions").createSignedUrls(files.map((f) => f.storage_path), 3600)).data : [];

  let review: ReviewRow[] = [];
  if (activity.type === "quiz" && sub) {
    const { data } = await supabase.rpc("quiz_review", { p_activity: activityId, p_student: studentId });
    review = (data as ReviewRow[] | null) ?? [];
  }

  const idx = roster.findIndex((s) => s.id === studentId);
  const next = roster[idx + 1];
  const late = daysLate(activity.due_at, sub?.submitted_at ?? null);
  const meta = ACTIVITY_META[activity.type];

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href="/teach/submissions" className="font-semibold text-ink-2 hover:text-jade-strong">
          Submissions
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <Link href={`/teach/submissions?activity=${activity.id}`} className="font-semibold text-ink-2 hover:text-jade-strong">
          {activity.title.split(" · ")[0]}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>{student.full_name}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">
            {meta.label} · {activity.title}
          </p>
          <h1 className="mt-1 text-[28px] font-bold leading-tight">{student.full_name}</h1>
          <p className="mt-1 text-ink-2">
            {[student.student_number, student.section_name, sub?.submitted_at ? `turned in ${formatDue(sub.submitted_at)}` : "nothing turned in"].filter(Boolean).join(" · ")}
            {late > 0 && <span className="ml-1.5 font-semibold text-red">· {late} {late === 1 ? "day" : "days"} late</span>}
          </p>
        </div>
        <StatusChip status={statusOf(activity, sub)} />
      </div>

      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-[22px]">
          <Card className="grid gap-3">
            <h2 className="text-[15px] font-semibold">Submitted work</h2>
            {files.length ? (
              <ul className="grid gap-2">
                {files.map((f, i) => (
                  <li key={f.id}>
                    <a href={signed?.[i]?.signedUrl ?? undefined} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-sm border border-line px-3 py-2.5 hover:border-jade">
                      <Icon name="file" size={17} className="text-ink-3" />
                      <span className="min-w-0 flex-1 truncate font-semibold">{f.file_name}</span>
                      <span className="text-xs text-ink-3">{fileSize(f.size_bytes)}</span>
                      <Icon name="download" size={15} className="text-ink-3" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
            {sub?.body && <p className="whitespace-pre-line rounded-sm bg-surface-2 p-3.5 text-[14px]">{sub.body}</p>}
            {!files.length && !sub?.body && !review.length && <p className="text-ink-3">The student hasn&apos;t turned anything in. You can still record a grade, such as a zero for missing work.</p>}
            {review.length > 0 && (
              <ol className="grid gap-3">
                {review.map((q, i) => {
                  const right = q.choice_index != null && q.choice_index === q.answer_index;
                  return (
                    <li key={q.question_id} className="rounded-sm border border-line p-3.5">
                      <p className="text-[13.5px] font-semibold">
                        {i + 1}. {q.prompt}
                      </p>
                      <p className={`mt-1 text-[13px] ${right ? "text-jade-strong" : "text-red"}`}>
                        {q.choice_index != null ? `Answered ${"ABCD"[q.choice_index]}: ${q.options[q.choice_index]}` : "No answer"}
                        {!right && q.answer_index != null && ` · correct: ${"ABCD"[q.answer_index]}`}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>

        <Card>
          <GradeForm
            activityId={activity.id}
            studentId={student.id}
            points={activity.points}
            criteria={criteria ?? []}
            initialRubric={Object.fromEntries((scoresRes.data ?? []).map((s) => [s.criterion_id, Number(s.points)]))}
            initialScore={sub?.score != null ? Number(sub.score) : null}
            initialFeedback={sub?.feedback ?? ""}
            autoGraded={activity.type === "quiz"}
            latePenalty={late > 0 ? Math.min(100, late * Number(activity.late_penalty_per_day)) : 0}
            nextHref={next ? `/teach/submissions/${activity.id}/${next.id}` : `/teach/submissions?activity=${activity.id}`}
            nextLabel={next ? `Save and grade ${next.full_name.split(" ")[0]}` : "Save and finish"}
          />
        </Card>
      </div>
    </>
  );
}
