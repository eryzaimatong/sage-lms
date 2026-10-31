"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextArea, TextField } from "@/components/form";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { addModule, createClass, joinClass, postAnnouncement, type FormState } from "./actions";

export function JoinClassForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(joinClass, {});
  return (
    <form action={action} className="grid gap-3">
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-[180px] flex-1">
          <TextField id="code" label="Class code" placeholder="SIA31A" autoComplete="off" required className="w-full rounded-sm border border-line-2 bg-surface px-[13px] py-[11px] font-mono uppercase tracking-[0.12em] outline-none focus:border-jade focus:ring-3 focus:ring-jade/20" />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Joining…" : "Join class"}
        </Button>
      </div>
      <FormMessage error={state.error} />
    </form>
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
