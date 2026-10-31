import type { SupabaseClient } from "@supabase/supabase-js";
import type { Status } from "@/components/ui";
import type { ActivityType } from "./course";

export type Activity = {
  id: string;
  course_id: string;
  module_id: string | null;
  type: ActivityType;
  title: string;
  instructions: string | null;
  points: number;
  due_at: string | null;
  late_penalty_per_day: number;
  time_limit_minutes: number | null;
  published_at: string | null;
  course: { id: string; code: string; title: string; units: number } | null;
};

export type Submission = {
  id: string;
  activity_id: string;
  student_id: string;
  status: "draft" | "submitted" | "graded" | "returned";
  submitted_at: string | null;
  started_at: string | null;
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
  body: string | null;
};

export const ACTIVITY_SELECT =
  "id, course_id, module_id, type, title, instructions, points, due_at, late_penalty_per_day, time_limit_minutes, published_at, course:courses(id, code, title, units)";
export const SUBMISSION_SELECT = "id, activity_id, student_id, status, submitted_at, started_at, score, feedback, graded_at, body";

export function isGraded(sub: Submission | null | undefined) {
  return sub?.status === "graded" || sub?.status === "returned";
}

/** What the student sees on the chip. */
export function statusOf(a: Pick<Activity, "due_at">, sub: Submission | null | undefined, now = Date.now()): Status {
  if (isGraded(sub)) return "graded";
  if (sub?.status === "submitted") return "submitted";
  if (a.due_at && new Date(a.due_at).getTime() < now) return "missing";
  if (sub?.status === "draft") return "in_progress";
  return "not_started";
}

/** Whole days late, rounded up; 0 when on time or there's no due date. */
export function daysLate(dueAt: string | null, submittedAt: string | null) {
  if (!dueAt || !submittedAt) return 0;
  const ms = new Date(submittedAt).getTime() - new Date(dueAt).getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

/** Points after the late penalty. A penalty of 100 means late work earns nothing. */
export function applyLatePenalty(score: number, a: Pick<Activity, "due_at" | "late_penalty_per_day">, submittedAt: string | null) {
  const days = daysLate(a.due_at, submittedAt);
  if (!days) return score;
  const pct = Math.min(100, days * Number(a.late_penalty_per_day));
  return Math.max(0, Math.round(score * (1 - pct / 100) * 100) / 100);
}

/** Philippine university grade equivalents. */
export function equivalent(percent: number) {
  if (percent >= 97) return "1.00";
  if (percent >= 94) return "1.25";
  if (percent >= 91) return "1.50";
  if (percent >= 88) return "1.75";
  if (percent >= 85) return "2.00";
  if (percent >= 82) return "2.25";
  if (percent >= 79) return "2.50";
  if (percent >= 76) return "2.75";
  if (percent >= 75) return "3.00";
  return "5.00";
}

export type StudentActivity = Activity & { submission: Submission | null; status: Status };

/** Published activities in the student's courses, with their own submission for each. */
export async function getStudentActivities(supabase: SupabaseClient, studentId: string): Promise<StudentActivity[]> {
  const [{ data: acts }, { data: subs }] = await Promise.all([
    supabase.from("activities").select(ACTIVITY_SELECT).not("published_at", "is", null).lte("published_at", new Date().toISOString()).returns<Activity[]>(),
    supabase.from("submissions").select(SUBMISSION_SELECT).eq("student_id", studentId).returns<Submission[]>(),
  ]);
  const byActivity = new Map((subs ?? []).map((s) => [s.activity_id, s]));
  return (acts ?? [])
    .map((a) => {
      const submission = byActivity.get(a.id) ?? null;
      return { ...a, submission, status: statusOf(a, submission) };
    })
    .sort((x, y) => (x.due_at ?? "9999").localeCompare(y.due_at ?? "9999"));
}

export function fileSize(bytes: number | null) {
  if (!bytes) return "";
  return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
