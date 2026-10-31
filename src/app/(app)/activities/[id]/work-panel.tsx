"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormMessage } from "@/components/auth-shell";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { setPublished } from "../../teach/activities/actions";
import { removeSubmissionFile, saveSubmission, unsubmit, type UploadedFile } from "../actions";

const MAX_BYTES = 25 * 1024 * 1024;

type ExistingFile = { id: string; name: string; size: string; url: string | null };

export function WorkPanel({
  activityId,
  studentId,
  textOnly,
  status,
  submittedAt,
  late,
  initialBody,
  files,
}: {
  activityId: string;
  studentId: string;
  textOnly: boolean;
  status: "draft" | "submitted" | "graded" | "returned" | null;
  submittedAt: string | null;
  late: number;
  initialBody: string;
  files: ExistingFile[];
}) {
  const router = useRouter();
  const [body, setBody] = useState(initialBody);
  const [pending, setPending] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const submitted = status === "submitted";

  function addFiles(list: FileList | null) {
    setError(null);
    const picked = Array.from(list ?? []);
    const tooBig = picked.find((f) => f.size > MAX_BYTES);
    if (tooBig) return setError(`${tooBig.name} is over 25 MB. Compress it or share a link in the text box instead.`);
    setPending((p) => [...p, ...picked]);
  }

  async function save(turnIn: boolean) {
    setError(null);
    setBusy(turnIn ? "Turning in…" : "Saving…");
    const supabase = createClient();
    const uploaded: UploadedFile[] = [];
    for (const f of pending) {
      const safe = f.name.replace(/[^\w.\- ]+/g, "_").slice(-120);
      const path = `${activityId}/${studentId}/${crypto.randomUUID()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("submissions").upload(path, f, { contentType: f.type || undefined });
      if (upErr) {
        await supabase.storage.from("submissions").remove(uploaded.map((u) => u.path));
        setBusy(null);
        return setError(`${f.name} couldn't be uploaded. Check your connection and try again.`);
      }
      uploaded.push({ path, name: f.name, size: f.size });
    }
    const result = await saveSubmission({ activityId, body, files: uploaded, turnIn });
    setBusy(null);
    if (result.error) {
      await supabase.storage.from("submissions").remove(uploaded.map((u) => u.path));
      return setError(result.error);
    }
    setPending([]);
    router.refresh();
  }

  function takeBack() {
    setError(null);
    start(async () => {
      const r = await unsubmit(activityId);
      if (r.error) setError(r.error);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-3">
      {submitted && (
        <p className="rounded-sm bg-sash-soft px-3 py-2.5 text-[13px] text-sash">
          Turned in{submittedAt ? ` ${new Date(submittedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" })}` : ""}
          {late > 0 ? ` · ${late} ${late === 1 ? "day" : "days"} late` : ""}. Unsubmit to make changes before it&apos;s graded.
        </p>
      )}

      {files.length > 0 && (
        <ul className="grid gap-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-sm border border-line px-3 py-2.5">
              <Icon name="file" size={17} className="text-ink-3" />
              <a href={f.url ?? undefined} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-[13.5px] font-semibold hover:text-jade-strong">
                {f.name}
              </a>
              <span className="text-xs text-ink-3">{f.size}</span>
              {!submitted && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() =>
                    start(async () => {
                      const r = await removeSubmissionFile(f.id, activityId);
                      if (r.error) setError(r.error);
                      router.refresh();
                    })
                  }
                  className="text-ink-3 hover:text-red"
                >
                  <Icon name="x" size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!submitted && !textOnly && (
        <>
          <label
            htmlFor="work-files"
            className="grid cursor-pointer justify-items-center gap-1.5 rounded-md border-[1.5px] border-dashed border-line-2 bg-surface-2 p-5 text-center hover:border-jade"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }}
          >
            <Icon name="upload" size={22} className="text-jade" />
            <b className="text-[13.5px]">Drop files or browse</b>
            <span className="text-xs text-ink-3">PDF, Word, PowerPoint, images or ZIP · up to 25 MB each</span>
          </label>
          <input id="work-files" type="file" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
          {pending.length > 0 && (
            <ul className="grid gap-1.5">
              {pending.map((f, i) => (
                <li key={i} className="flex items-center gap-2 text-[13px]">
                  <Icon name="file" size={15} className="text-jade" />
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <button type="button" onClick={() => setPending((p) => p.filter((_, j) => j !== i))} aria-label={`Don't attach ${f.name}`} className="text-ink-3 hover:text-red">
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {submitted ? (
        body && <p className="whitespace-pre-line rounded-sm bg-surface-2 p-3 text-[13.5px] text-ink-2">{body}</p>
      ) : (
        <div className="grid gap-1.5">
          <label htmlFor="work-body" className="text-xs font-semibold text-ink-2">
            {textOnly ? "Your response" : "Note to your instructor (optional)"}
          </label>
          <textarea
            id="work-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={textOnly ? 8 : 3}
            className="w-full resize-y rounded-sm border border-line-2 bg-surface px-3 py-2.5 outline-none focus:border-jade focus:ring-3 focus:ring-jade/20"
          />
        </div>
      )}

      <FormMessage error={error ?? undefined} />

      {submitted ? (
        <Button type="button" variant="secondary" onClick={takeBack}>
          Unsubmit
        </Button>
      ) : (
        <div className="grid gap-2">
          <Button type="button" onClick={() => save(true)} disabled={!!busy}>
            {busy === "Turning in…" ? busy : "Turn in"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => save(false)} disabled={!!busy}>
            {busy === "Saving…" ? busy : "Save draft"}
          </Button>
        </div>
      )}
    </div>
  );
}

export function PublishToggle({ activityId, published }: { activityId: string; published: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid gap-1.5">
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await setPublished(activityId, !published);
            if (r.error) setError(r.error);
            router.refresh();
          })
        }
      >
        {published ? "Unpublish (hide from students)" : "Publish to students"}
      </Button>
      {error && <p className="text-xs text-red">{error}</p>}
    </div>
  );
}
