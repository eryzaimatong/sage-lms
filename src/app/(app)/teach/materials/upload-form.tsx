"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextField } from "@/components/form";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { deleteMaterial, registerMaterial } from "./actions";

export type TeachingCourse = { id: string; code: string; title: string; modules: { id: string; title: string; position: number }[] };

const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = ".pptx,.ppt,.pdf";

function titleFromFile(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

async function countPdfPages(file: File) {
  try {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    return doc.numPages;
  } catch {
    return null;
  }
}

export function UploadForm({ courses, defaultCourse, defaultModule }: { courses: TeachingCourse[]; defaultCourse?: string; defaultModule?: string }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState(courses.some((c) => c.id === defaultCourse) ? defaultCourse! : (courses[0]?.id ?? ""));
  const modules = useMemo(() => courses.find((c) => c.id === courseId)?.modules ?? [], [courses, courseId]);
  const [moduleId, setModuleId] = useState(modules.some((m) => m.id === defaultModule) ? defaultModule! : (modules[0]?.id ?? ""));
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [allowDownload, setAllowDownload] = useState(true);
  const [publish, setPublish] = useState<"now" | "schedule" | "draft">("now");
  const [publishAt, setPublishAt] = useState("");
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  function pick(f: File | undefined | null) {
    setError(null);
    if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["pptx", "ppt", "pdf"].includes(ext)) return setError("Choose a PowerPoint (.pptx) or PDF file.");
    if (f.size > MAX_BYTES) return setError("That file is over 50 MB. Compress the images in PowerPoint, or export it as PDF.");
    setFile(f);
    if (!title) setTitle(titleFromFile(f.name));
  }

  function changeCourse(id: string) {
    setCourseId(id);
    setModuleId(courses.find((c) => c.id === id)?.modules[0]?.id ?? "");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Choose the slides to upload.");
    if (!moduleId) return setError("This course has no modules yet. Add one from the course page first.");
    if (publish === "schedule" && !publishAt) return setError("Pick when the slides should appear.");

    const ext = file.name.split(".").pop()!.toLowerCase();
    const path = `${courseId}/${crypto.randomUUID()}.${ext}`;
    const supabase = createClient();

    setStage("Uploading…");
    const { error: upErr } = await supabase.storage.from("materials").upload(path, file, {
      contentType: file.type || (ext === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
      upsert: false,
    });
    if (upErr) {
      setStage(null);
      return setError(upErr.message.includes("exceeded") ? "That file is too large for storage." : "The upload failed. Check your connection and try again.");
    }

    setStage(ext === "pdf" ? "Counting slides…" : "Reading slides and speaker notes…");
    const slideCount = ext === "pdf" ? await countPdfPages(file) : null;
    const result = await registerMaterial({
      courseId,
      moduleId,
      title,
      storagePath: path,
      slideCount,
      allowDownload,
      publishAt: publish === "now" ? "now" : publish === "schedule" ? new Date(`${publishAt}:00+08:00`).toISOString() : null,
    });

    if (!result.ok) {
      await supabase.storage.from("materials").remove([path]);
      setStage(null);
      return setError(result.error);
    }
    setStage("Done. Opening the slides…");
    router.push(`/courses/${courseId}/materials/${result.materialId}`);
  }

  if (!courses.length) {
    return <p className="text-ink-2">You aren&apos;t teaching any classes yet. Create one from Classes → New class, then upload its slides here.</p>;
  }

  const busy = stage !== null && !stage.startsWith("Done");

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label
        htmlFor="file"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={`grid cursor-pointer justify-items-center gap-2 rounded-md border-[1.5px] border-dashed px-6 py-10 text-center transition ${
          dragging ? "border-jade bg-jade-soft" : "border-line-2 bg-surface-2 hover:border-jade"
        }`}
      >
        <span className="grid size-[46px] place-items-center rounded-md border border-line bg-surface text-jade">
          <Icon name={file ? "file" : "upload"} size={22} />
        </span>
        {file ? (
          <>
            <b className="max-w-full truncate">{file.name}</b>
            <span className="text-[13px] text-ink-3">{(file.size / 1024 / 1024).toFixed(1)} MB · click to choose a different file</span>
          </>
        ) : (
          <>
            <b>Drop your .pptx or .pdf here</b>
            <span className="text-[13px] text-ink-3">or click to browse · up to 50 MB</span>
          </>
        )}
      </label>
      <input id="file" type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />

      <TextField id="title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lesson 3 · Routing, translation and endpoints" required />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="course" label="Course" value={courseId} onChange={(e) => changeCourse(e.target.value)}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} · {c.title}
            </option>
          ))}
        </SelectField>
        <SelectField id="module" label="Module" value={moduleId} onChange={(e) => setModuleId(e.target.value)} disabled={!modules.length}>
          {modules.length ? (
            modules.map((m) => (
              <option key={m.id} value={m.id}>
                M{m.position} · {m.title}
              </option>
            ))
          ) : (
            <option value="">No modules yet</option>
          )}
        </SelectField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="publish" label="Visible to students" value={publish} onChange={(e) => setPublish(e.target.value as typeof publish)}>
          <option value="now">Right away</option>
          <option value="schedule">On a date</option>
          <option value="draft">Not yet (save as draft)</option>
        </SelectField>
        {publish === "schedule" && <TextField id="publish_at" label="Publish on (PHT)" type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} />}
      </div>

      <label className="flex items-center justify-between gap-3 rounded-sm border border-line px-3.5 py-3">
        <span>
          <b className="block text-[13.5px]">Allow download</b>
          <span className="text-xs text-ink-3">Students can save the original file</span>
        </span>
        <input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} className="size-[18px] accent-[var(--jade)]" />
      </label>

      <FormMessage error={error ?? undefined} notice={stage && !busy ? stage : undefined} />
      <div className="flex items-center justify-end gap-3">
        {busy && <span className="text-[13px] text-ink-3" aria-live="polite">{stage}</span>}
        <Button type="submit" icon="upload" disabled={busy}>
          {busy ? "Working…" : publish === "draft" ? "Save draft" : "Publish slides"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteMaterialButton({ id, title }: { id: string; title: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!confirming)
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-[12.5px] font-semibold text-ink-3 hover:text-red">
        Remove
      </button>
    );
  return (
    <span className="flex items-center gap-2 text-[12.5px]">
      {error && <span className="text-red">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await deleteMaterial(id);
            if (r.error) setError(r.error);
          })
        }
        className="font-bold text-red"
        aria-label={`Confirm removing ${title}`}
      >
        {pending ? "Removing…" : "Remove for everyone"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="font-semibold text-ink-3">
        Cancel
      </button>
    </span>
  );
}
