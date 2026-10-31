import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVITY_SELECT, SUBMISSION_SELECT, type Activity, type Submission } from "./activities";

export type Student = { id: string; full_name: string; student_number: string | null; section_id: string; section_name: string };

/** Activities, sections, students and submissions for everything this instructor teaches. */
export async function getTeachingData(supabase: SupabaseClient, instructorId: string) {
  const { data: sections } = await supabase
    .from("sections")
    .select("id, name, course_id")
    .eq("instructor_id", instructorId)
    .returns<{ id: string; name: string; course_id: string }[]>();
  const sectionIds = (sections ?? []).map((s) => s.id);
  const courseIds = [...new Set((sections ?? []).map((s) => s.course_id))];
  if (!courseIds.length) return { sections: [], activities: [], students: [], submissions: [], assigned: new Map<string, string[]>() };

  const [{ data: activities }, { data: enrolled }, { data: links }] = await Promise.all([
    supabase.from("activities").select(ACTIVITY_SELECT).in("course_id", courseIds).order("due_at", { ascending: false, nullsFirst: false }).returns<Activity[]>(),
    supabase
      .from("enrollments")
      .select("section_id, student:profiles(id, full_name, student_number)")
      .in("section_id", sectionIds)
      .returns<{ section_id: string; student: { id: string; full_name: string; student_number: string | null } | null }[]>(),
    supabase.from("activity_sections").select("activity_id, section_id").in("section_id", sectionIds).returns<{ activity_id: string; section_id: string }[]>(),
  ]);

  const activityIds = (activities ?? []).map((a) => a.id);
  const { data: submissions } = activityIds.length
    ? await supabase.from("submissions").select(SUBMISSION_SELECT).in("activity_id", activityIds).returns<Submission[]>()
    : { data: [] as Submission[] };

  const sectionName = new Map((sections ?? []).map((s) => [s.id, s.name]));
  const students: Student[] = (enrolled ?? [])
    .filter((e) => e.student)
    .map((e) => ({ ...e.student!, section_id: e.section_id, section_name: sectionName.get(e.section_id) ?? "" }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const assigned = new Map<string, string[]>();
  for (const l of links ?? []) assigned.set(l.activity_id, [...(assigned.get(l.activity_id) ?? []), l.section_id]);

  return { sections: sections ?? [], activities: activities ?? [], students, submissions: submissions ?? [], assigned };
}

/** Students an activity is assigned to (all of the course's sections when none are linked). */
export function studentsFor(activity: Activity, data: Awaited<ReturnType<typeof getTeachingData>>) {
  const linked = data.assigned.get(activity.id);
  const sectionIds = linked?.length ? linked : data.sections.filter((s) => s.course_id === activity.course_id).map((s) => s.id);
  return data.students.filter((s) => sectionIds.includes(s.section_id));
}
