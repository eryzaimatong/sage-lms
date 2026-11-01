"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextArea, TextField } from "@/components/form";
import { Button } from "@/components/ui";
import type { ActivityType } from "@/lib/course";
import { deleteActivity, updateActivity } from "../../actions";

type Values = { id: string; type: ActivityType; title: string; instructions: string; moduleId: string; dueAt: string; latePenalty: number; timeLimit: number | null };

export function EditActivityForm({ activity, modules, submissionCount }: { activity: Values; modules: { id: string; title: string; position: number }[]; submissionCount: number }) {
  const router = useRouter();
  const [v, setV] = useState(activity);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");
  const set = (patch: Partial<Values>) => setV((x) => ({ ...x, ...patch }));
  const isQuiz = v.type === "quiz";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await updateActivity({ id: v.id, title: v.title, instructions: v.instructions, moduleId: v.moduleId || null, dueAt: v.dueAt, latePenalty: v.latePenalty, timeLimit: isQuiz ? v.timeLimit : null });
    setBusy(false);
    if (r.error) return setError(r.error);
    router.push(`/activities/${v.id}`);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const r = await deleteActivity(v.id);
    setBusy(false);
    if (r.error) return setError(r.error);
    router.push(r.courseId ? `/courses/${r.courseId}` : "/teach/submissions");
    router.refresh();
  }

  return (
    <div className="grid gap-8">
      <form onSubmit={save} className="grid gap-4">
        <TextField id="title" label="Title" value={v.title} onChange={(e) => set({ title: e.target.value })} required />
        <TextArea id="instructions" label="Instructions" value={v.instructions} onChange={(e) => set({ instructions: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField id="module" label="Module" value={v.moduleId} onChange={(e) => set({ moduleId: e.target.value })}>
            <option value="">Not in a module</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                M{m.position} · {m.title}
              </option>
            ))}
          </SelectField>
          <TextField id="due" label="Due (Philippine time)" type="datetime-local" value={v.dueAt} onChange={(e) => set({ dueAt: e.target.value })} />
          {isQuiz ? (
            <TextField id="limit" label="Time limit (minutes)" type="number" min={1} max={240} value={v.timeLimit ?? ""} onChange={(e) => set({ timeLimit: e.target.value ? Number(e.target.value) : null })} />
          ) : (
            <SelectField id="late" label="Late work" value={v.latePenalty} onChange={(e) => set({ latePenalty: Number(e.target.value) })}>
              <option value={10}>−10% per day late</option>
              <option value={5}>−5% per day late</option>
              <option value={0}>No penalty</option>
              <option value={100}>Not accepted (0 points)</option>
            </SelectField>
          )}
        </div>
        <FormMessage error={error ?? undefined} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>

      <section className="grid gap-3 rounded-md border border-red/40 bg-red-soft/40 p-4">
        <h2 className="text-[15px] font-semibold text-red">Delete this activity</h2>
        <p className="text-[13.5px] text-ink-2">
          {submissionCount
            ? `This also deletes ${submissionCount} student ${submissionCount === 1 ? "submission" : "submissions"}, their files and grades. It can't be undone.`
            : "No one has submitted anything yet. This can't be undone."}
        </p>
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="min-w-[220px] flex-1">
            <TextField id="confirm-delete" label='Type "delete" to confirm' value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} autoComplete="off" />
          </div>
          <button
            type="button"
            disabled={confirmDelete.trim().toLowerCase() !== "delete" || busy}
            onClick={remove}
            className="rounded-sm bg-red px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Delete activity
          </button>
        </div>
      </section>
    </div>
  );
}
