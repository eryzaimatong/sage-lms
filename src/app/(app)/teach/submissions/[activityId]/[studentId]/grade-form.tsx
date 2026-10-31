"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { gradeSubmission } from "../../actions";

export function GradeForm({
  activityId,
  studentId,
  points,
  criteria,
  initialRubric,
  initialScore,
  initialFeedback,
  autoGraded,
  latePenalty,
  nextHref,
  nextLabel,
}: {
  activityId: string;
  studentId: string;
  points: number;
  criteria: { id: string; label: string; points: number }[];
  initialRubric: Record<string, number>;
  initialScore: number | null;
  initialFeedback: string;
  autoGraded: boolean;
  latePenalty: number;
  nextHref: string;
  nextLabel: string;
}) {
  const router = useRouter();
  const [rubric, setRubric] = useState<Record<string, string>>(
    Object.fromEntries(criteria.map((c) => [c.id, initialRubric[c.id] != null ? String(initialRubric[c.id]) : ""])),
  );
  const [score, setScore] = useState(initialScore != null ? String(initialScore) : "");
  const [feedback, setFeedback] = useState(initialFeedback);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const total = criteria.length ? criteria.reduce((s, c) => s + (Number(rubric[c.id]) || 0), 0) : Number(score) || 0;
  const afterPenalty = Math.max(0, Math.round(total * (1 - latePenalty / 100) * 100) / 100);

  async function save(goNext: boolean) {
    setError(null);
    setSaved(false);
    setBusy(true);
    const result = await gradeSubmission({
      activityId,
      studentId,
      rubric: Object.fromEntries(Object.entries(rubric).map(([k, v]) => [k, Number(v)])),
      score: criteria.length ? total : Number(score),
      feedback,
    });
    setBusy(false);
    if (result.error) return setError(result.error);
    if (goNext) router.push(nextHref);
    else {
      setSaved(true);
      router.refresh();
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(true);
      }}
      className="grid gap-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold">{autoGraded ? "Score" : "Grade"}</h2>
        <span className="font-mono text-lg font-semibold">
          {total} / {points}
        </span>
      </div>

      {autoGraded && <p className="text-[13px] text-ink-3">Quizzes are graded automatically. You can adjust the score, for example after a disputed question.</p>}

      {criteria.length ? (
        <div className="grid gap-2.5 rounded-md border border-line p-3.5">
          {criteria.map((c) => (
            <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_84px] items-center gap-3">
              <label htmlFor={`c-${c.id}`} className="text-[13.5px]">
                {c.label} <span className="text-ink-3">/ {c.points}</span>
              </label>
              <input
                id={`c-${c.id}`}
                type="number"
                min={0}
                max={c.points}
                step={0.5}
                required
                value={rubric[c.id]}
                onChange={(e) => setRubric((r) => ({ ...r, [c.id]: e.target.value }))}
                className="w-full rounded-sm border border-line-2 bg-surface px-3 py-2 font-mono outline-none focus:border-jade"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-1.5">
          <label htmlFor="score" className="text-xs font-semibold text-ink-2">
            Points (out of {points})
          </label>
          <input
            id="score"
            type="number"
            min={0}
            max={points}
            step={0.5}
            required
            value={score}
            onChange={(e) => setScore(e.target.value)}
            className="w-full rounded-sm border border-line-2 bg-surface px-3 py-2.5 font-mono outline-none focus:border-jade"
          />
        </div>
      )}

      {latePenalty > 0 && (
        <p className="rounded-sm bg-red-soft px-3 py-2 text-[13px] text-red">
          Late penalty −{latePenalty}% applies automatically: the student sees {afterPenalty} / {points}.
        </p>
      )}

      <div className="grid gap-1.5">
        <label htmlFor="feedback" className="text-xs font-semibold text-ink-2">
          Feedback to the student
        </label>
        <textarea
          id="feedback"
          rows={5}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          className="w-full resize-y rounded-sm border border-line-2 bg-surface px-3 py-2.5 outline-none focus:border-jade focus:ring-3 focus:ring-jade/20"
        />
      </div>

      <FormMessage error={error ?? undefined} notice={saved ? "Grade saved. The student can see it now." : undefined} />
      <div className="grid gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : nextLabel}
        </Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => save(false)}>
          Save
        </Button>
      </div>
    </form>
  );
}
