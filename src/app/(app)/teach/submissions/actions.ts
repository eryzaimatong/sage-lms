"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";

export type GradeInput = {
  activityId: string;
  studentId: string;
  /** criterion id → points; empty when the activity has no rubric. */
  rubric: Record<string, number>;
  score: number;
  feedback: string;
};

export async function gradeSubmission(input: GradeInput): Promise<{ error?: string }> {
  const { supabase, profile } = await requireProfile();

  const { data: act } = await supabase.from("activities").select("points, type").eq("id", input.activityId).maybeSingle<{ points: number; type: string }>();
  if (!act) return { error: "That activity no longer exists." };

  const { data: criteria } = await supabase.from("rubric_criteria").select("id, points").eq("activity_id", input.activityId).returns<{ id: string; points: number }[]>();
  let score = input.score;
  if (criteria?.length) {
    for (const c of criteria) {
      const v = input.rubric[c.id];
      if (v == null || !Number.isFinite(v) || v < 0 || v > c.points) return { error: "Each rubric score must be between 0 and that criterion's points." };
    }
    score = criteria.reduce((s, c) => s + input.rubric[c.id], 0);
  }
  if (!Number.isFinite(score) || score < 0 || score > act.points) return { error: `The score must be between 0 and ${act.points}.` };

  const { data: sub, error } = await supabase
    .from("submissions")
    .upsert(
      {
        activity_id: input.activityId,
        student_id: input.studentId,
        status: "graded",
        score,
        feedback: input.feedback.trim() || null,
        graded_by: profile.id,
        graded_at: new Date().toISOString(),
      },
      { onConflict: "activity_id,student_id" },
    )
    .select("id")
    .single<{ id: string }>();
  if (error || !sub) return { error: "Only this course's instructor can grade it." };

  if (criteria?.length) {
    const { error: rErr } = await supabase
      .from("rubric_scores")
      .upsert(criteria.map((c) => ({ submission_id: sub.id, criterion_id: c.id, points: input.rubric[c.id] })), { onConflict: "submission_id,criterion_id" });
    if (rErr) return { error: "The total was saved, but the rubric breakdown wasn't. Save again." };
  }

  revalidatePath("/teach/submissions");
  revalidatePath(`/activities/${input.activityId}`);
  return {};
}
