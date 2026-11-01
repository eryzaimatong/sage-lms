"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import type { ActivityType } from "@/lib/course";

export type NewActivity = {
  courseId: string;
  moduleId: string | null;
  sectionIds: string[];
  type: ActivityType;
  title: string;
  instructions: string;
  points: number;
  /** datetime-local value in Philippine time, or "" for no due date. */
  dueAt: string;
  latePenalty: number;
  timeLimit: number | null;
  publish: boolean;
  rubric: { label: string; points: number }[];
  questions: { prompt: string; options: string[]; answer: number; explanation: string; points: number }[];
};

export type CreateResult = { ok: true; id: string } | { ok: false; error: string };

const pht = (local: string) => new Date(`${local}:00+08:00`).toISOString();

export async function createActivity(input: NewActivity): Promise<CreateResult> {
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") return { ok: false, error: "Only instructors can create activities." };

  const title = input.title.trim();
  if (!title) return { ok: false, error: "Give the activity a title." };
  if (!input.sectionIds.length) return { ok: false, error: "Assign it to at least one section." };

  const rubric = input.rubric.filter((r) => r.label.trim() && r.points > 0);
  const questions = input.questions.map((q) => ({ ...q, prompt: q.prompt.trim(), options: q.options.map((o) => o.trim()).filter(Boolean) }));

  let points = input.points;
  if (input.type === "quiz") {
    if (!questions.length) return { ok: false, error: "Add at least one question to the quiz." };
    const bad = questions.findIndex((q) => !q.prompt || q.options.length < 2 || q.answer < 0 || q.answer >= q.options.length || q.points <= 0);
    if (bad >= 0) return { ok: false, error: `Question ${bad + 1} needs a prompt, at least two choices, a correct answer and points.` };
    points = questions.reduce((s, q) => s + q.points, 0);
  } else if (rubric.length) {
    points = rubric.reduce((s, r) => s + r.points, 0);
  }
  if (!Number.isFinite(points) || points <= 0 || points > 1000) return { ok: false, error: "Points should be between 1 and 1000." };

  const { data: act, error } = await supabase
    .from("activities")
    .insert({
      course_id: input.courseId,
      module_id: input.moduleId || null,
      type: input.type,
      title,
      instructions: input.instructions.trim() || null,
      points,
      due_at: input.dueAt ? pht(input.dueAt) : null,
      late_penalty_per_day: Math.min(100, Math.max(0, input.latePenalty)),
      time_limit_minutes: input.type === "quiz" ? input.timeLimit : null,
      published_at: input.publish ? new Date().toISOString() : null,
      created_by: profile.id,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !act) return { ok: false, error: "Only this course's instructor can add activities to it." };

  const fail = async (msg: string): Promise<CreateResult> => {
    await supabase.from("activities").delete().eq("id", act.id);
    return { ok: false, error: msg };
  };

  const { error: secErr } = await supabase.from("activity_sections").insert(input.sectionIds.map((section_id) => ({ activity_id: act.id, section_id })));
  if (secErr) return fail("Those sections don't belong to this course.");

  if (input.type !== "quiz" && rubric.length) {
    const { error: rErr } = await supabase
      .from("rubric_criteria")
      .insert(rubric.map((r, i) => ({ activity_id: act.id, position: i + 1, label: r.label.trim(), points: r.points })));
    if (rErr) return fail("The rubric couldn't be saved.");
  }

  if (input.type === "quiz") {
    for (const [i, q] of questions.entries()) {
      const { data: row, error: qErr } = await supabase
        .from("quiz_questions")
        .insert({ activity_id: act.id, position: i + 1, prompt: q.prompt, options: q.options, points: q.points })
        .select("id")
        .single<{ id: string }>();
      if (qErr || !row) return fail(`Question ${i + 1} couldn't be saved.`);
      const { error: kErr } = await supabase
        .from("quiz_answer_keys")
        .insert({ question_id: row.id, answer_index: q.answer, explanation: q.explanation.trim() || null });
      if (kErr) return fail(`The answer for question ${i + 1} couldn't be saved.`);
    }
  }

  revalidatePath(`/courses/${input.courseId}`);
  revalidatePath("/teach/submissions");
  return { ok: true, id: act.id };
}

export async function setPublished(activityId: string, publish: boolean): Promise<{ error?: string }> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase
    .from("activities")
    .update({ published_at: publish ? new Date().toISOString() : null })
    .eq("id", activityId)
    .select("course_id")
    .maybeSingle<{ course_id: string }>();
  if (error || !data) return { error: "Only this course's instructor can change that." };
  revalidatePath(`/activities/${activityId}`);
  revalidatePath(`/courses/${data.course_id}`);
  return {};
}

export type EditActivity = {
  id: string;
  title: string;
  instructions: string;
  moduleId: string | null;
  dueAt: string;
  latePenalty: number;
  timeLimit: number | null;
};

/** Edits an activity's details. Points, rubric and quiz questions stay as they are so existing grades remain valid. */
export async function updateActivity(input: EditActivity): Promise<{ error?: string }> {
  const { supabase } = await requireProfile();
  const title = input.title.trim();
  if (!title) return { error: "Give the activity a title." };
  if (input.timeLimit != null && (input.timeLimit < 1 || input.timeLimit > 240)) return { error: "Time limits are 1 to 240 minutes." };

  const { data, error } = await supabase
    .from("activities")
    .update({
      title,
      instructions: input.instructions.trim() || null,
      module_id: input.moduleId || null,
      due_at: input.dueAt ? pht(input.dueAt) : null,
      late_penalty_per_day: Math.min(100, Math.max(0, input.latePenalty)),
      time_limit_minutes: input.timeLimit,
    })
    .eq("id", input.id)
    .select("course_id")
    .maybeSingle<{ course_id: string }>();
  if (error || !data) return { error: "Only this course's instructor can edit it." };

  revalidatePath(`/activities/${input.id}`);
  revalidatePath(`/courses/${data.course_id}`);
  revalidatePath("/teach/submissions");
  return {};
}

/** Deletes an activity with all its submissions, grades and uploaded files. */
export async function deleteActivity(activityId: string): Promise<{ error?: string; courseId?: string }> {
  const { supabase } = await requireProfile();
  const { data: act } = await supabase.from("activities").select("course_id").eq("id", activityId).maybeSingle<{ course_id: string }>();
  if (!act) return { error: "That activity was already deleted." };

  const { data: files } = await supabase
    .from("submission_files")
    .select("storage_path, submission:submissions!inner(activity_id)")
    .eq("submission.activity_id", activityId)
    .returns<{ storage_path: string }[]>();

  const { error, count } = await supabase.from("activities").delete({ count: "exact" }).eq("id", activityId);
  if (error || !count) return { error: "Only this course's instructor can delete it." };
  if (files?.length) await supabase.storage.from("submissions").remove(files.map((f) => f.storage_path));

  revalidatePath(`/courses/${act.course_id}`);
  revalidatePath("/teach/submissions");
  return { courseId: act.course_id };
}
