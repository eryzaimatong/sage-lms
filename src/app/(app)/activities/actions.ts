"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";

type Result = { error?: string };

export type UploadedFile = { path: string; name: string; size: number };

/** Saves the student's work. Files were already uploaded from the browser to submissions/<activity>/<student>/. */
export async function saveSubmission(input: { activityId: string; body: string; files: UploadedFile[]; turnIn: boolean }): Promise<Result> {
  const { supabase, profile } = await requireProfile();
  const prefix = `${input.activityId}/${profile.id}/`;
  if (input.files.some((f) => !f.path.startsWith(prefix))) return { error: "Those files belong to a different submission." };

  const { data: act } = await supabase.from("activities").select("type").eq("id", input.activityId).maybeSingle<{ type: string }>();
  if (!act) return { error: "This activity isn't available to you." };
  if (act.type === "quiz") return { error: "Quizzes are submitted from the quiz page." };

  const body = input.body.trim() || null;
  const { data: existing } = await supabase
    .from("submissions")
    .select("id, status")
    .eq("activity_id", input.activityId)
    .eq("student_id", profile.id)
    .maybeSingle<{ id: string; status: string }>();
  if (existing && (existing.status === "graded" || existing.status === "returned")) return { error: "This was already graded, so it can't be changed." };

  if (input.turnIn) {
    const { count } = existing ? await supabase.from("submission_files").select("id", { count: "exact", head: true }).eq("submission_id", existing.id) : { count: 0 };
    if (!body && !input.files.length && !count) return { error: act.type === "discussion" ? "Write your response before turning it in." : "Attach a file or write something before turning it in." };
  }

  const { data: sub, error } = await supabase
    .from("submissions")
    .upsert(
      {
        activity_id: input.activityId,
        student_id: profile.id,
        body,
        status: input.turnIn ? "submitted" : "draft",
        submitted_at: input.turnIn ? new Date().toISOString() : null,
      },
      { onConflict: "activity_id,student_id" },
    )
    .select("id")
    .single<{ id: string }>();
  if (error || !sub) return { error: "Your work couldn't be saved. You may not be enrolled in this course." };

  if (input.files.length) {
    const { error: fErr } = await supabase
      .from("submission_files")
      .insert(input.files.map((f) => ({ submission_id: sub.id, storage_path: f.path, file_name: f.name, size_bytes: f.size })));
    if (fErr) return { error: "Your files uploaded but couldn't be attached. Try again." };
  }

  revalidatePath(`/activities/${input.activityId}`);
  revalidatePath("/activities");
  revalidatePath("/dashboard");
  return {};
}

export async function unsubmit(activityId: string): Promise<Result> {
  const { supabase, profile } = await requireProfile();
  const { error, count } = await supabase
    .from("submissions")
    .update({ status: "draft", submitted_at: null }, { count: "exact" })
    .eq("activity_id", activityId)
    .eq("student_id", profile.id)
    .eq("status", "submitted");
  if (error || !count) return { error: "It was already graded, so it can't be unsubmitted." };
  revalidatePath(`/activities/${activityId}`);
  revalidatePath("/activities");
  return {};
}

export async function removeSubmissionFile(fileId: string, activityId: string): Promise<Result> {
  const { supabase } = await requireProfile();
  const { data: file } = await supabase.from("submission_files").select("id, storage_path").eq("id", fileId).maybeSingle<{ id: string; storage_path: string }>();
  if (!file) return {};
  const { error } = await supabase.from("submission_files").delete().eq("id", fileId);
  if (error) return { error: "Graded work can't be changed." };
  await supabase.storage.from("submissions").remove([file.storage_path]);
  revalidatePath(`/activities/${activityId}`);
  return {};
}

export async function startQuiz(activityId: string): Promise<{ startedAt?: string; timeLimit?: number | null; status?: string; error?: string }> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("start_quiz", { p_activity: activityId });
  if (error || !data) return { error: "This quiz isn't open to you." };
  const d = data as { started_at: string; time_limit_minutes: number | null; status: string };
  return { startedAt: d.started_at, timeLimit: d.time_limit_minutes, status: d.status };
}

export async function submitQuiz(activityId: string, answers: Record<string, number>): Promise<Result & { score?: number }> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("submit_quiz", { p_activity_id: activityId, p_answers: answers });
  if (error) return { error: error.message.includes("already") ? "This quiz was already submitted." : "Your answers couldn't be submitted. Try again." };
  revalidatePath(`/activities/${activityId}`);
  revalidatePath("/activities");
  revalidatePath("/grades");
  return { score: Number(data) };
}
