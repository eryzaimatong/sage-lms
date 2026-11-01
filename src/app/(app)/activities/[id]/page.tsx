import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { ButtonLink, Card, StatusChip } from "@/components/ui";
import {
  ACTIVITY_SELECT,
  SUBMISSION_SELECT,
  applyLatePenalty,
  daysLate,
  fileSize,
  isGraded,
  statusOf,
  type Activity,
  type Submission,
} from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META } from "@/lib/course";
import { formatDue } from "@/lib/queries";
import { PublishToggle, WorkPanel } from "./work-panel";

type Criterion = { id: string; label: string; points: number; position: number };
type ReviewRow = { question_id: string; position: number; prompt: string; options: string[]; points: number; choice_index: number | null; answer_index: number | null; explanation: string | null };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await requireProfile();
  const { data } = await supabase.from("activities").select("title").eq("id", id).maybeSingle<{ title: string }>();
  return { title: data?.title ?? "Activity" };
}

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile();
  const { data: a } = await supabase.from("activities").select(ACTIVITY_SELECT).eq("id", id).maybeSingle<Activity>();
  if (!a || !a.course) notFound();

  const { count: teachCount } = await supabase
    .from("sections")
    .select("id", { count: "exact", head: true })
    .eq("course_id", a.course_id)
    .eq("instructor_id", profile.id);
  const teaches = (teachCount ?? 0) > 0 || profile.role === "admin";

  const [{ data: rubric }, { count: questionCount }] = await Promise.all([
    supabase.from("rubric_criteria").select("id, label, points, position").eq("activity_id", id).order("position").returns<Criterion[]>(),
    supabase.from("quiz_questions").select("id", { count: "exact", head: true }).eq("activity_id", id),
  ]);

  const meta = ACTIVITY_META[a.type];
  const isQuiz = a.type === "quiz";

  let sub: Submission | null = null;
  let files: { id: string; name: string; size: string; url: string | null }[] = [];
  let earned = new Map<string, number>();
  let review: ReviewRow[] = [];
  let stats = { submitted: 0, graded: 0 };

  if (teaches) {
    const { data: subs } = await supabase.from("submissions").select("status").eq("activity_id", id).returns<{ status: string }[]>();
    stats = {
      submitted: (subs ?? []).filter((s) => s.status === "submitted").length,
      graded: (subs ?? []).filter((s) => s.status === "graded" || s.status === "returned").length,
    };
  } else {
    const { data } = await supabase.from("submissions").select(SUBMISSION_SELECT).eq("activity_id", id).eq("student_id", profile.id).maybeSingle<Submission>();
    sub = data;
    if (sub) {
      const [{ data: fileRows }, { data: scores }] = await Promise.all([
        supabase.from("submission_files").select("id, storage_path, file_name, size_bytes").eq("submission_id", sub.id).returns<{ id: string; storage_path: string; file_name: string; size_bytes: number | null }[]>(),
        supabase.from("rubric_scores").select("criterion_id, points").eq("submission_id", sub.id).returns<{ criterion_id: string; points: number }[]>(),
      ]);
      const signed = fileRows?.length ? (await supabase.storage.from("submissions").createSignedUrls(fileRows.map((f) => f.storage_path), 3600)).data : [];
      files = (fileRows ?? []).map((f, i) => ({ id: f.id, name: f.file_name, size: fileSize(f.size_bytes), url: signed?.[i]?.signedUrl ?? null }));
      earned = new Map((scores ?? []).map((s) => [s.criterion_id, Number(s.points)]));
      if (isQuiz && isGraded(sub)) {
        const { data: rows } = await supabase.rpc("quiz_review", { p_activity: id });
        review = (rows as ReviewRow[] | null) ?? [];
      }
    }
  }

  const status = statusOf(a, sub);
  const late = sub?.submitted_at ? daysLate(a.due_at, sub.submitted_at) : 0;
  const finalScore = sub?.score != null ? (isQuiz ? Number(sub.score) : applyLatePenalty(Number(sub.score), a, sub.submitted_at)) : null;

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href={teaches ? "/teach/submissions" : "/activities"} className="font-semibold text-ink-2 hover:text-jade-strong">
          {teaches ? "Submissions" : "Activities"}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <Link href={`/courses/${a.course.id}`} className="font-semibold text-ink-2 hover:text-jade-strong">
          {a.course.title}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>{a.title.split(" · ")[0]}</span>
      </nav>

      <div>
        <div className="mb-2 flex flex-wrap gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-semibold ${meta.tint}`}>{meta.label}</span>
          {!teaches && <StatusChip status={status} />}
          {teaches && !a.published_at && <span className="rounded-full bg-gold-soft px-2.5 py-[3px] text-xs font-semibold text-gold">Draft</span>}
        </div>
        <h1 className="text-[30px] font-bold leading-tight max-sm:text-2xl">{a.title}</h1>
        <p className="mt-1 text-ink-2">
          {a.course.code} · {a.course.title}
          {a.published_at && ` · posted ${formatDue(a.published_at)}`}
        </p>
      </div>

      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_330px]">
        <div className="grid min-w-0 gap-[22px]">
          <Card>
            <h2 className="mb-2 text-[15px] font-semibold">Instructions</h2>
            <p className="max-w-[70ch] whitespace-pre-line text-[14.5px] text-ink-2">{a.instructions || "No instructions were added."}</p>
            {isQuiz && (
              <p className="mt-3 text-[13.5px] text-ink-3">
                {questionCount ?? 0} questions · {a.points} points{a.time_limit_minutes ? ` · ${a.time_limit_minutes}-minute limit` : ""} · one attempt
              </p>
            )}
          </Card>

          {!!rubric?.length && (
            <Card>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">Rubric</h2>
                <span className="font-mono text-[13px] text-ink-3">{a.points} points</span>
              </div>
              <table className="w-full text-[14px]">
                <tbody>
                  {rubric.map((r) => (
                    <tr key={r.id} className="border-t border-line first:border-0">
                      <td className="py-2.5 pr-3">{r.label}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {earned.has(r.id) ? `${earned.get(r.id)} / ` : ""}
                        {r.points} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {review.length > 0 && (
            <section className="grid gap-3.5" aria-label="Answer review">
              {review.map((q, i) => {
                const right = q.choice_index != null && q.choice_index === q.answer_index;
                return (
                  <Card key={q.question_id} className="grid gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Question {i + 1}</span>
                      <StatusChip status={right ? "graded" : "missing"} label={right ? `Correct · ${q.points} pts` : "Incorrect · 0 pts"} />
                    </div>
                    <p className="font-display text-[17px] font-semibold leading-snug">{q.prompt}</p>
                    <ul className="grid gap-2">
                      {q.options.map((o, k) => {
                        const isAnswer = k === q.answer_index;
                        const picked = k === q.choice_index;
                        return (
                          <li
                            key={k}
                            className={`flex items-center gap-3 rounded-sm border-[1.5px] px-3.5 py-2.5 font-semibold ${
                              isAnswer ? "border-jade bg-jade-soft" : picked ? "border-red bg-red-soft" : "border-line"
                            }`}
                          >
                            <span className="grid size-7 flex-none place-items-center rounded-md border border-line bg-surface font-mono text-xs">{"ABCD"[k]}</span>
                            {o}
                            {picked && <span className="ml-auto text-xs font-semibold text-ink-3">Your answer</span>}
                          </li>
                        );
                      })}
                    </ul>
                    {q.explanation && <p className="text-[13.5px] text-ink-2">{q.explanation}</p>}
                  </Card>
                );
              })}
            </section>
          )}
        </div>

        <aside className="grid gap-[22px]">
          <Card>
            <dl className="grid gap-3 text-[13.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-3">Due</dt>
                <dd className="text-right font-bold">{a.due_at ? formatDue(a.due_at) : "No due date"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-3">Points</dt>
                <dd className="font-mono font-bold">{a.points}</dd>
              </div>
              {!isQuiz && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">Late work</dt>
                  <dd className="text-right font-bold">
                    {Number(a.late_penalty_per_day) >= 100 ? "Not accepted" : Number(a.late_penalty_per_day) === 0 ? "No penalty" : `−${Number(a.late_penalty_per_day)}% per day`}
                  </dd>
                </div>
              )}
              {isQuiz && a.time_limit_minutes && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-3">Time limit</dt>
                  <dd className="font-bold">{a.time_limit_minutes} minutes</dd>
                </div>
              )}
            </dl>
          </Card>

          {teaches ? (
            <Card className="grid gap-3">
              <h2 className="text-[17px] font-semibold">Your class</h2>
              <p className="text-[13.5px] text-ink-2">
                {stats.submitted} waiting to be graded · {stats.graded} graded
              </p>
              <ButtonLink href={`/teach/submissions?activity=${a.id}`} icon="inbox">
                Open gradebook
              </ButtonLink>
              <ButtonLink href={`/teach/activities/${a.id}/edit`} variant="secondary" icon="pen">
                Edit or delete
              </ButtonLink>
              <PublishToggle activityId={a.id} published={Boolean(a.published_at)} />
            </Card>
          ) : isQuiz ? (
            <Card className="grid gap-3">
              <h2 className="text-[17px] font-semibold">Your attempt</h2>
              {isGraded(sub) ? (
                <ScoreBlock score={finalScore ?? 0} points={a.points} feedback={sub?.feedback ?? null} />
              ) : (
                <>
                  <p className="text-[13.5px] text-ink-2">
                    {sub?.started_at
                      ? "You started this quiz. The timer kept running while you were away."
                      : a.time_limit_minutes
                        ? `You'll have ${a.time_limit_minutes} minutes once you start. Answers left blank count as wrong.`
                        : "Answer every question, then submit. You get one attempt."}
                  </p>
                  <ButtonLink href={`/activities/${a.id}/quiz`} icon="play">
                    {sub?.started_at ? "Resume quiz" : "Start quiz"}
                  </ButtonLink>
                </>
              )}
            </Card>
          ) : (
            <Card className="grid gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[17px] font-semibold">Your work</h2>
                <StatusChip status={status} />
              </div>
              {isGraded(sub) ? (
                <>
                  <ScoreBlock score={finalScore ?? 0} points={a.points} feedback={sub?.feedback ?? null} />
                  {late > 0 && Number(a.late_penalty_per_day) > 0 && (
                    <p className="text-xs text-ink-3">
                      Turned in {late} {late === 1 ? "day" : "days"} late · {Number(sub!.score)} before the late penalty
                    </p>
                  )}
                  <FileList files={files} />
                  {sub?.body && <p className="whitespace-pre-line rounded-sm bg-surface-2 p-3 text-[13.5px] text-ink-2">{sub.body}</p>}
                </>
              ) : (
                <WorkPanel
                  activityId={a.id}
                  studentId={profile.id}
                  textOnly={a.type === "discussion"}
                  status={sub?.status ?? null}
                  submittedAt={sub?.submitted_at ?? null}
                  late={late}
                  initialBody={sub?.body ?? ""}
                  files={files}
                />
              )}
            </Card>
          )}
        </aside>
      </div>
    </>
  );
}

function ScoreBlock({ score, points, feedback }: { score: number; points: number; feedback: string | null }) {
  const pct = points ? Math.round((score / points) * 100) : 0;
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-4">
        <div
          className="grid size-[84px] place-items-center rounded-full"
          style={{ background: `conic-gradient(var(--jade) ${pct}%, var(--surface-2) 0)` }}
          aria-label={`${pct} percent`}
        >
          <span className="grid size-[66px] place-items-center rounded-full bg-surface font-display text-lg font-bold">{pct}%</span>
        </div>
        <div>
          <p className="font-mono text-xl font-semibold">
            {score} / {points}
          </p>
          <p className="text-[13px] text-ink-3">points</p>
        </div>
      </div>
      {feedback && (
        <div className="rounded-sm border-l-[3px] border-jade bg-jade-soft px-3 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-jade-strong">Feedback</p>
          <p className="whitespace-pre-line text-[13.5px]">{feedback}</p>
        </div>
      )}
    </div>
  );
}

function FileList({ files }: { files: { id: string; name: string; size: string; url: string | null }[] }) {
  if (!files.length) return null;
  return (
    <ul className="grid gap-2">
      {files.map((f) => (
        <li key={f.id}>
          <a href={f.url ?? undefined} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-sm border border-line px-3 py-2.5 hover:border-jade">
            <Icon name="file" size={17} className="text-ink-3" />
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{f.name}</span>
            <span className="text-xs text-ink-3">{f.size}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
