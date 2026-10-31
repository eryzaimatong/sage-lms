"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FormMessage } from "@/components/auth-shell";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { startQuiz, submitQuiz } from "../../actions";

export type QuizQuestion = { id: string; position: number; prompt: string; options: string[]; points: number };

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function QuizRunner({ activityId, title, subtitle, questions }: { activityId: string; title: string; subtitle: string; questions: QuizQuestion[] }) {
  const router = useRouter();
  const storageKey = `sage-quiz-${activityId}`;
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [i, setI] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const submittedRef = useRef(false);

  // Start (or resume) the attempt on the server; the server's start time drives the timer.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setAnswers(JSON.parse(saved));
    } catch {}
    startQuiz(activityId).then((r) => {
      if (r.error) return setError(r.error);
      if (r.status && r.status !== "draft") return router.replace(`/activities/${activityId}`);
      if (r.timeLimit && r.startedAt) {
        setLimit(r.timeLimit);
        setDeadline(new Date(r.startedAt).getTime() + r.timeLimit * 60_000);
      }
      setReady(true);
    });
  }, [activityId, router, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {}
  }, [answers, storageKey]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    const r = await submitQuiz(activityId, answers);
    if (r.error && !r.error.includes("already")) {
      submittedRef.current = false;
      setSubmitting(false);
      return setError(r.error);
    }
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    router.replace(`/activities/${activityId}`);
    router.refresh();
  }, [activityId, answers, router, storageKey]);

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const s = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) submit();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline, submit]);

  if (!questions.length) return <p className="text-ink-2">This quiz has no questions yet.</p>;
  const q = questions[i];
  const answered = Object.keys(answers).length;
  const unanswered = questions.length - answered;

  return (
    <>
      <div>
        <h1 className="text-[28px] font-bold leading-tight max-sm:text-2xl">{title}</h1>
        <p className="mt-1 text-ink-2">{subtitle} · one attempt</p>
      </div>

      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_280px]">
        <section className="grid gap-[18px] rounded-md border border-line bg-surface p-5" aria-live="polite">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">
              Question {i + 1} of {questions.length}
            </span>
            <span className="rounded-full border border-line bg-surface-2 px-2.5 py-[3px] text-xs font-semibold text-ink-2">{q.points} points</span>
          </div>
          <h2 className="text-[21px] font-semibold leading-snug">{q.prompt}</h2>
          <div className="grid gap-2.5" role="radiogroup" aria-label={`Answer for question ${i + 1}`}>
            {q.options.map((o, k) => {
              const on = answers[q.id] === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!ready || submitting}
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: k }))}
                  className={`flex items-center gap-3.5 rounded-sm border-[1.5px] px-4 py-3.5 text-left font-semibold transition ${
                    on ? "border-jade bg-jade-soft" : "border-line bg-surface hover:border-line-2"
                  }`}
                >
                  <span className={`grid size-7 flex-none place-items-center rounded-md border font-mono text-xs ${on ? "border-jade bg-jade text-on-accent" : "border-line bg-surface-2"}`}>
                    {"ABCD"[k]}
                  </span>
                  {o}
                </button>
              );
            })}
          </div>
          <FormMessage error={error ?? undefined} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="secondary" disabled={i === 0} onClick={() => setI(i - 1)}>
              <Icon name="chevron" size={16} className="rotate-90" /> Previous
            </Button>
            {i < questions.length - 1 ? (
              <Button type="button" onClick={() => setI(i + 1)}>
                Next <Icon name="chevron" size={16} className="-rotate-90" />
              </Button>
            ) : confirm || unanswered === 0 ? (
              <Button type="button" onClick={submit} disabled={submitting || !ready}>
                {submitting ? "Submitting…" : unanswered ? `Submit with ${unanswered} blank` : "Submit quiz"}
              </Button>
            ) : (
              <Button type="button" onClick={() => setConfirm(true)}>
                Submit quiz
              </Button>
            )}
          </div>
        </section>

        <aside className="grid gap-[22px]">
          {limit !== null && left !== null && (
            <section className="grid gap-1.5 rounded-md border border-line bg-surface p-5">
              <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Time remaining</span>
              <span className={`font-mono text-3xl font-semibold tabular-nums ${left < 60 ? "text-red" : ""}`}>{mmss(left)}</span>
              <div className="h-1.5 overflow-hidden rounded-full border border-line bg-surface-2">
                <i className="block h-full bg-gradient-to-r from-jade to-glow" style={{ width: `${(left / (limit * 60)) * 100}%` }} />
              </div>
              <p className="text-xs text-ink-3">The quiz submits itself when time runs out.</p>
            </section>
          )}
          <section className="rounded-md border border-line bg-surface p-5">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Questions</p>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((qq, k) => (
                <button
                  key={qq.id}
                  type="button"
                  onClick={() => setI(k)}
                  aria-current={k === i}
                  aria-label={`Question ${k + 1}${answers[qq.id] !== undefined ? ", answered" : ""}`}
                  className={`aspect-square rounded-sm border font-mono font-semibold ${
                    answers[qq.id] !== undefined ? "border-jade bg-jade-soft text-jade-strong" : "border-line bg-surface"
                  } ${k === i ? "outline-2 outline-offset-1 outline-ink" : ""}`}
                >
                  {k + 1}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] text-ink-3">
              {answered} of {questions.length} answered
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
