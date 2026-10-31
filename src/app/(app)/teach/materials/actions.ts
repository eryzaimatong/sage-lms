"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { readPptx } from "@/lib/pptx";

const ALLOWED = ["pdf", "pptx", "ppt"];

export type RegisterInput = {
  courseId: string;
  moduleId: string;
  title: string;
  storagePath: string;
  slideCount: number | null;
  allowDownload: boolean;
  /** ISO time to publish, "now", or null to keep it as a draft. */
  publishAt: string | null;
};

export type RegisterResult = { ok: true; materialId: string; slideCount: number | null; notesFound: number } | { ok: false; error: string };

/** Records an uploaded deck. The file itself was uploaded straight from the browser to the private "materials" bucket. */
export async function registerMaterial(input: RegisterInput): Promise<RegisterResult> {
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") return { ok: false, error: "Only instructors can upload slides." };

  const title = input.title.trim();
  const ext = input.storagePath.split(".").pop()?.toLowerCase() ?? "";
  if (!title) return { ok: false, error: "Give the slides a title." };
  if (!ALLOWED.includes(ext) || !input.storagePath.startsWith(`${input.courseId}/`)) return { ok: false, error: "Upload a .pptx or .pdf file." };

  const { data: mod } = await supabase.from("modules").select("id, course_id").eq("id", input.moduleId).maybeSingle<{ id: string; course_id: string }>();
  if (!mod || mod.course_id !== input.courseId) return { ok: false, error: "Pick a module from this course." };

  let slideCount = input.slideCount;
  let notes: string[] | null = null;
  if (ext === "pptx") {
    const { data: file, error } = await supabase.storage.from("materials").download(input.storagePath);
    if (error || !file) return { ok: false, error: "The upload finished but the file couldn't be read back. Try again." };
    try {
      const parsed = await readPptx(await file.arrayBuffer());
      slideCount = parsed.slideCount;
      notes = parsed.notes;
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "This PowerPoint file couldn't be read." };
    }
  }

  const { data: last } = await supabase
    .from("materials")
    .select("position")
    .eq("module_id", input.moduleId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle<{ position: number }>();

  const publishedAt = input.publishAt === "now" ? new Date().toISOString() : input.publishAt;
  const { data: row, error } = await supabase
    .from("materials")
    .insert({
      module_id: input.moduleId,
      kind: "slides",
      title,
      storage_path: input.storagePath,
      slide_count: slideCount,
      speaker_notes: notes,
      allow_download: input.allowDownload,
      position: (last?.position ?? 0) + 1,
      published_at: publishedAt,
      created_by: profile.id,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !row) return { ok: false, error: "Only this course's instructor can add slides to it." };

  revalidatePath(`/courses/${input.courseId}`);
  revalidatePath("/teach/materials");
  return { ok: true, materialId: row.id, slideCount, notesFound: notes?.filter((n) => n.trim()).length ?? 0 };
}

export async function deleteMaterial(materialId: string): Promise<{ error?: string }> {
  const { supabase } = await requireProfile();
  const { data: mat } = await supabase
    .from("materials")
    .select("id, storage_path, module:modules(course_id)")
    .eq("id", materialId)
    .maybeSingle<{ id: string; storage_path: string | null; module: { course_id: string } | null }>();
  if (!mat) return { error: "Those slides were already removed." };

  const { error } = await supabase.from("materials").delete().eq("id", materialId);
  if (error) return { error: "Only this course's instructor can remove these slides." };
  if (mat.storage_path) await supabase.storage.from("materials").remove([mat.storage_path]);

  revalidatePath("/teach/materials");
  if (mat.module) revalidatePath(`/courses/${mat.module.course_id}`);
  return {};
}
