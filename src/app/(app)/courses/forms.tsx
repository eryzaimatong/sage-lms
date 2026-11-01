"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextArea, TextField } from "@/components/form";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import {
  addModule,
  deleteAnnouncement,
  deleteModule,
  renameModule,
  createClass,
  joinClass,
  postAnnouncement,
  regenerateCode,
  removeStudent,
  setEnrollmentOpen,
  setPasscode,
  type FormState,
} from "./actions";

const codeInput =
  "w-full rounded-sm border border-line-2 bg-surface px-[13px] py-[11px] font-mono uppercase tracking-[0.12em] outline-none focus:border-jade focus:ring-3 focus:ring-jade/20";

export function JoinClassForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(joinClass, {});
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-[160px] flex-1">
          <TextField id="code" label="Class code" placeholder="SIA301" autoComplete="off" required className={codeInput} />
        </div>
        <div className="min-w-[180px] flex-1">
          <TextField id="passcode" label="Class passcode" type="password" autoComplete="off" required />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Joining…" : "Join class"}
        </Button>
      </div>
      <FormMessage error={state.error} />
    </form>
  );
}

/** Instructor controls for one section: who can join, and with what. */
export function ClassAccess({ section }: { section: { id: string; name: string; join_code: string; enrollment_open: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setPasscode, {});
  const ref = useResetOnNotice(state);
  const [msg, setMsg] = useState<FormState>({});
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<FormState>) => start(async () => setMsg(await fn()));

  return (
    <div className="grid gap-4 rounded-md border border-line bg-surface-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-ink-2">
          Class code <CopyCode code={section.join_code} />
          <button type="button" disabled={busy} onClick={() => run(() => regenerateCode(section.id))} className="font-semibold text-jade-strong hover:underline disabled:opacity-50">
            Get a new code
          </button>
        </div>
        <label className="flex items-center gap-2.5 text-[13px] font-semibold">
          <input
            type="checkbox"
            checked={section.enrollment_open}
            disabled={busy}
            onChange={(e) => run(() => setEnrollmentOpen(section.id, e.target.checked))}
            className="size-[18px] accent-[var(--jade)]"
          />
          Accepting new students
        </label>
      </div>
      <form ref={ref} action={action} className="flex flex-wrap items-end gap-2.5">
        <input type="hidden" name="section_id" value={section.id} />
        <div className="min-w-[200px] flex-1">
          <TextField id={`passcode-${section.id}`} name="passcode" label="New passcode" type="text" autoComplete="off" minLength={6} placeholder="At least 6 characters" required />
        </div>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving…" : "Change passcode"}
        </Button>
      </form>
      <FormMessage error={state.error ?? msg.error} notice={state.notice ?? msg.notice} />
      <p className="text-xs text-ink-3">
        Students need both the code and the passcode. After 5 wrong tries, a student must wait 15 minutes. Changing them doesn&apos;t remove anyone already enrolled.
      </p>
    </div>
  );
}

export function RemoveStudentButton({ sectionId, studentId, name }: { sectionId: string; studentId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();
  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} aria-label={`Remove ${name}`} className="text-ink-3 hover:text-red">
        <Icon name="x" size={13} />
      </button>
    );
  return (
    <span className="flex items-center gap-1.5 text-xs">
      <button type="button" disabled={busy} onClick={() => start(async () => void (await removeStudent(sectionId, studentId)))} className="font-bold text-red">
        {busy ? "Removing…" : "Remove"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-ink-3">
        Keep
      </button>
    </span>
  );
}

/** Clears the form after a successful post so the next one starts empty. */
function useResetOnNotice(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.notice) ref.current?.reset();
  }, [state]);
  return ref;
}

export function AnnouncementForm({ courseId, sections }: { courseId: string; sections: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(postAnnouncement, {});
  const ref = useResetOnNotice(state);
  return (
    <form ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="course_id" value={courseId} />
      <TextArea id="body" label="New announcement" placeholder="Lesson 3 slides are up. Please read them before Thursday's lab." required maxLength={2000} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        {sections.length > 1 ? (
          <div className="min-w-[200px]">
            <SelectField id="section_id" label="Send to">
              <option value="">All sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
          </div>
        ) : (
          <span />
        )}
        <Button type="submit" icon="megaphone" disabled={pending}>
          {pending ? "Posting…" : "Post announcement"}
        </Button>
      </div>
      <FormMessage error={state.error} notice={state.notice} />
    </form>
  );
}

export function AddModuleForm({ courseId }: { courseId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addModule, {});
  const ref = useResetOnNotice(state);
  return (
    <form ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="course_id" value={courseId} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <TextField id="title" label="Module title" placeholder="Enterprise Integration Patterns" required />
        <TextField id="opens_at" label="Opens on (optional)" type="datetime-local" hint="Students see it from this time." />
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" icon="plus" disabled={pending}>
          {pending ? "Adding…" : "Add module"}
        </Button>
      </div>
      <FormMessage error={state.error} notice={state.notice} />
    </form>
  );
}

export function CreateClassForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createClass, {});
  return (
    <form action={action} className="grid gap-4">
      <FormMessage error={state.error} />
      <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)_100px]">
        <TextField id="code" label="Course code" placeholder="COMP 20163" required />
        <TextField id="title" label="Course title" placeholder="Systems Integration and Architecture" required />
        <TextField id="units" label="Units" type="number" min={1} max={10} step={0.5} defaultValue={3} />
      </div>
      <TextArea id="description" label="Description (optional)" placeholder="What students learn in this course." />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField id="section" label="Section" placeholder="BSIT 3-1" required />
        <TextField id="schedule" label="Schedule" placeholder="Mon & Thu · 1:00–2:30 PM" />
        <TextField id="room" label="Room" placeholder="CL 204" />
      </div>
      <TextField id="passcode" label="Class passcode" autoComplete="off" minLength={6} required hint="Students type this with the class code to join. Share it only with your class." />
      <p className="text-[13px] text-ink-3">
        If the course code already exists without an instructor, you&apos;re assigned to it and keep its existing content.
      </p>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create class"}
        </Button>
      </div>
    </form>
  );
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-2 rounded-sm border border-line-2 bg-surface px-3 py-1.5 font-mono text-sm font-semibold tracking-[0.12em] hover:border-jade"
      aria-label={`Copy class code ${code}`}
    >
      {code}
      <span className="font-sans text-xs font-semibold tracking-normal text-ink-3">
        {copied ? "Copied" : <Icon name="copy" size={14} />}
      </span>
    </button>
  );
}

/** Rename or delete a module, inline under its contents. */
export function ModuleTools({ moduleId, title }: { moduleId: string; title: string }) {
  const [mode, setMode] = useState<"idle" | "rename" | "delete">("idle");
  const [value, setValue] = useState(title);
  const [msg, setMsg] = useState<FormState>({});
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<FormState>) =>
    start(async () => {
      const r = await fn();
      setMsg(r);
      if (!r.error) setMode("idle");
    });

  if (mode === "rename")
    return (
      <span className="flex flex-wrap items-center gap-2">
        <input
          aria-label="Module title"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="rounded-sm border border-line-2 bg-surface px-2.5 py-1.5 text-[13px] outline-none focus:border-jade"
        />
        <button type="button" disabled={busy} onClick={() => run(() => renameModule(moduleId, value))} className="text-[13px] font-bold text-jade-strong">
          Save
        </button>
        <button type="button" onClick={() => setMode("idle")} className="text-[13px] text-ink-3">
          Cancel
        </button>
      </span>
    );
  if (mode === "delete")
    return (
      <span className="flex flex-wrap items-center gap-2 text-[13px]">
        Delete this module?
        <button type="button" disabled={busy} onClick={() => run(() => deleteModule(moduleId))} className="font-bold text-red">
          {busy ? "Deleting…" : "Delete"}
        </button>
        <button type="button" onClick={() => setMode("idle")} className="text-ink-3">
          Keep
        </button>
      </span>
    );
  return (
    <span className="flex flex-wrap items-center gap-3 text-[13px]">
      <button type="button" onClick={() => setMode("rename")} className="inline-flex items-center gap-1.5 font-semibold text-ink-3 hover:text-ink">
        <Icon name="pen" size={14} /> Rename
      </button>
      <button type="button" onClick={() => setMode("delete")} className="inline-flex items-center gap-1.5 font-semibold text-ink-3 hover:text-red">
        <Icon name="trash" size={14} /> Delete
      </button>
      {msg.error && <span className="text-red">{msg.error}</span>}
    </span>
  );
}

export function DeleteAnnouncementButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();
  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-xs font-semibold text-ink-3 hover:text-red">
        Delete
      </button>
    );
  return (
    <span className="flex items-center gap-2 text-xs">
      <button type="button" disabled={busy} onClick={() => start(async () => void (await deleteAnnouncement(id)))} className="font-bold text-red">
        {busy ? "Deleting…" : "Delete for everyone"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-ink-3">
        Keep
      </button>
    </span>
  );
}
