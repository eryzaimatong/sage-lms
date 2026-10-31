"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextArea, TextField } from "@/components/form";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { ACTIVITY_META, type ActivityType } from "@/lib/course";
import { createActivity } from "../actions";

export type TeachingClass = {
  id: string;
  code: string;
  title: string;
  modules: { id: string; title: string; position: number }[];
  sections: { id: string; name: string }[];
};

type Question = { prompt: string; options: string[]; answer: number; explanation: string; points: number };

const TYPES: { id: ActivityType; hint: string }[] = [
  { id: "assignment", hint: "File or text submission" },
  { id: "quiz", hint: "Auto-graded, timed" },
  { id: "lab", hint: "Hands-on, rubric graded" },
  { id: "discussion", hint: "Written response" },
];

const blankQuestion = (): Question => ({ prompt: "", options: ["", "", "", ""], answer: 0, explanation: "", points: 1 });

export function ActivityBuilder({ classes, defaultCourse, defaultModule }: { classes: TeachingClass[]; defaultCourse?: string; defaultModule?: string }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(classes.some((c) => c.id === defaultCourse) ? defaultCourse! : (classes[0]?.id ?? ""));
  const current = useMemo(() => classes.find((c) => c.id === courseId), [classes, courseId]);
  const [moduleId, setModuleId] = useState(current?.modules.some((m) => m.id === defaultModule) ? defaultModule! : "");
  const [sectionIds, setSectionIds] = useState<string[]>(current?.sections.map((s) => s.id) ?? []);
  const [type, setType] = useState<ActivityType>("assignment");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [latePenalty, setLatePenalty] = useState(10);
  const [timeLimit, setTimeLimit] = useState(15);
  const [points, setPoints] = useState(50);
  const [rubric, setRubric] = useState([
    { label: "Correctness", points: 20 },
    { label: "Completeness", points: 15 },
    { label: "Clarity", points: 15 },
  ]);
  const [questions, setQuestions] = useState<Question[]>([blankQuestion()]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const rubricTotal = rubric.reduce((s, r) => s + (Number(r.points) || 0), 0);
  const quizTotal = questions.reduce((s, q) => s + (Number(q.points) || 0), 0);
  const total = type === "quiz" ? quizTotal : rubric.length ? rubricTotal : points;

  function changeCourse(id: string) {
    setCourseId(id);
    const c = classes.find((x) => x.id === id);
    setModuleId("");
    setSectionIds(c?.sections.map((s) => s.id) ?? []);
  }

  const setQ = (i: number, patch: Partial<Question>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  async function save(publish: boolean) {
    setError(null);
    setSaving(true);
    const result = await createActivity({
      courseId,
      moduleId: moduleId || null,
      sectionIds,
      type,
      title,
      instructions,
      points: total,
      dueAt,
      latePenalty,
      timeLimit: type === "quiz" ? timeLimit : null,
      publish,
      rubric: type === "quiz" ? [] : rubric,
      questions: type === "quiz" ? questions : [],
    });
    if (!result.ok) {
      setSaving(false);
      setError(result.error);
      return;
    }
    router.push(`/activities/${result.id}`);
  }

  if (!classes.length) return <p className="text-ink-2">You aren&apos;t teaching any classes yet. Create one from Classes → New class first.</p>;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(true);
      }}
      className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_320px]"
    >
      <div className="grid min-w-0 gap-[22px]">
        <section className="grid gap-4 rounded-md border border-line bg-surface p-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Activity type">
            {TYPES.map((t) => {
              const meta = ACTIVITY_META[t.id];
              const on = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setType(t.id)}
                  className={`grid gap-1.5 rounded-md border-[1.5px] p-3 text-left ${on ? "border-jade bg-jade-soft" : "border-line bg-surface hover:border-line-2"}`}
                >
                  <span className={`grid size-[30px] place-items-center rounded-sm ${meta.tint}`}>
                    <Icon name={meta.icon} size={16} />
                  </span>
                  <b className="text-[13.5px]">{meta.label}</b>
                  <span className="text-[11.5px] text-ink-3">{t.hint}</span>
                </button>
              );
            })}
          </div>

          <TextField id="title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Activity 3 · Message routing exercise" required />
          <TextArea
            id="instructions"
            label="Instructions"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="What students should do, what to submit, and how it will be graded."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField id="course" label="Course" value={courseId} onChange={(e) => changeCourse(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.title}
                </option>
              ))}
            </SelectField>
            <SelectField id="module" label="Module (optional)" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
              <option value="">Not in a module</option>
              {current?.modules.map((m) => (
                <option key={m.id} value={m.id}>
                  M{m.position} · {m.title}
                </option>
              ))}
            </SelectField>
            <TextField id="due" label="Due (Philippine time)" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            {type === "quiz" ? (
              <TextField id="limit" label="Time limit (minutes)" type="number" min={1} max={240} value={timeLimit} onChange={(e) => setTimeLimit(Number(e.target.value))} />
            ) : (
              <SelectField id="late" label="Late work" value={latePenalty} onChange={(e) => setLatePenalty(Number(e.target.value))}>
                <option value={10}>−10% per day late</option>
                <option value={5}>−5% per day late</option>
                <option value={0}>No penalty</option>
                <option value={100}>Not accepted (0 points)</option>
              </SelectField>
            )}
          </div>
        </section>

        {type === "quiz" ? (
          <section className="grid gap-4 rounded-md border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">Questions</h2>
              <span className="font-mono text-sm">{quizTotal} pts</span>
            </div>
            {questions.map((q, i) => (
              <fieldset key={i} className="grid gap-3 rounded-md border border-line p-4">
                <div className="flex items-center justify-between">
                  <legend className="text-xs font-bold uppercase tracking-[0.09em] text-ink-3">Question {i + 1}</legend>
                  {questions.length > 1 && (
                    <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} className="text-[12.5px] font-semibold text-ink-3 hover:text-red">
                      Remove
                    </button>
                  )}
                </div>
                <TextArea id={`q${i}`} label="Prompt" value={q.prompt} onChange={(e) => setQ(i, { prompt: e.target.value })} rows={2} />
                <div className="grid gap-2" role="radiogroup" aria-label={`Correct answer for question ${i + 1}`}>
                  {q.options.map((o, k) => (
                    <div key={k} className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name={`answer-${i}`}
                        checked={q.answer === k}
                        onChange={() => setQ(i, { answer: k })}
                        aria-label={`Choice ${"ABCD"[k]} is correct`}
                        className="size-[18px] accent-[var(--jade)]"
                      />
                      <span className="w-5 font-mono text-xs text-ink-3">{"ABCD"[k]}</span>
                      <input
                        value={o}
                        onChange={(e) => setQ(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })}
                        placeholder={k < 2 ? `Choice ${"ABCD"[k]}` : `Choice ${"ABCD"[k]} (optional)`}
                        aria-label={`Choice ${"ABCD"[k]}`}
                        className="w-full rounded-sm border border-line-2 bg-surface px-3 py-2 outline-none focus:border-jade"
                      />
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px]">
                  <TextField id={`e${i}`} label="Explanation shown after submitting" value={q.explanation} onChange={(e) => setQ(i, { explanation: e.target.value })} />
                  <TextField id={`p${i}`} label="Points" type="number" min={1} value={q.points} onChange={(e) => setQ(i, { points: Number(e.target.value) })} />
                </div>
              </fieldset>
            ))}
            <div>
              <Button type="button" variant="secondary" size="sm" icon="plus" onClick={() => setQuestions((qs) => [...qs, blankQuestion()])}>
                Add question
              </Button>
            </div>
          </section>
        ) : (
          <section className="grid gap-3 rounded-md border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">Rubric</h2>
              <span className="font-mono text-sm">{rubric.length ? `${rubricTotal} pts` : ""}</span>
            </div>
            {rubric.map((r, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_90px_36px] gap-2">
                <input
                  value={r.label}
                  onChange={(e) => setRubric((rs) => rs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  aria-label={`Criterion ${i + 1}`}
                  className="rounded-sm border border-line-2 bg-surface px-3 py-2 outline-none focus:border-jade"
                />
                <input
                  type="number"
                  min={1}
                  value={r.points}
                  onChange={(e) => setRubric((rs) => rs.map((x, j) => (j === i ? { ...x, points: Number(e.target.value) } : x)))}
                  aria-label={`Points for criterion ${i + 1}`}
                  className="rounded-sm border border-line-2 bg-surface px-3 py-2 font-mono outline-none focus:border-jade"
                />
                <button type="button" onClick={() => setRubric((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove criterion ${i + 1}`} className="grid place-items-center rounded-sm border border-line text-ink-3 hover:text-red">
                  <Icon name="trash" size={15} />
                </button>
              </div>
            ))}
            {!rubric.length && (
              <div className="max-w-[200px]">
                <TextField id="points" label="Total points" type="number" min={1} value={points} onChange={(e) => setPoints(Number(e.target.value))} />
              </div>
            )}
            <div>
              <Button type="button" variant="secondary" size="sm" icon="plus" onClick={() => setRubric((rs) => [...rs, { label: "", points: 5 }])}>
                Add criterion
              </Button>
            </div>
          </section>
        )}
      </div>

      <aside className="grid gap-[22px]">
        <section className="grid gap-3 rounded-md border border-line bg-surface p-5">
          <h2 className="text-[17px] font-semibold">Assign to</h2>
          {current?.sections.map((s) => (
            <label key={s.id} className="flex items-center gap-2.5 text-[13.5px]">
              <input
                type="checkbox"
                checked={sectionIds.includes(s.id)}
                onChange={(e) => setSectionIds((ids) => (e.target.checked ? [...ids, s.id] : ids.filter((x) => x !== s.id)))}
                className="size-[18px] accent-[var(--jade)]"
              />
              {s.name}
            </label>
          ))}
        </section>
        <section className="grid gap-2 rounded-md border border-line bg-surface p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-3">Summary</p>
          <p className="text-lg font-semibold leading-snug">{title || "Untitled activity"}</p>
          <p className="text-[13px] text-ink-3">
            {ACTIVITY_META[type].label} · {total} points
            {type === "quiz" ? ` · ${timeLimit} min` : ""}
          </p>
          <FormMessage error={error ?? undefined} />
          <div className="mt-2 grid gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Publish to students"}
            </Button>
            <Button type="button" variant="secondary" disabled={saving} onClick={() => save(false)}>
              Save as draft
            </Button>
          </div>
        </section>
      </aside>
    </form>
  );
}
