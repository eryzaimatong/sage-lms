"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";

export type FormState = { error?: string; notice?: string };

/** Postgres raises friendly messages from join_section / create_class; pass those through as-is. */
function message(err: { message: string } | null, fallback: string) {
  return err?.message?.replace(/^.*?ERROR:\s*/, "") || fallback;
}

export async function joinClass(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").trim();
  const passcode = String(formData.get("passcode") ?? "");
  if (!/^[A-Za-z0-9]{4,10}$/.test(code)) return { error: "Class codes are 4–10 letters or numbers, like SIA301." };
  if (!passcode) return { error: "Enter the class passcode from your instructor." };

  const { supabase } = await requireProfile();
  const { data, error } = await supabase.rpc("join_section", { p_code: code, p_passcode: passcode });
  const result = data as { course_id?: string; error?: string } | null;
  if (error || !result?.course_id) return { error: result?.error ?? message(error, "That didn't work. Check the code and passcode with your instructor.") };

  revalidatePath("/courses");
  revalidatePath("/dashboard");
  redirect(`/courses/${result.course_id}`);
}

/* ---------------------------------------------------------------- class settings (instructors) */

async function sectionCourse(sectionId: string) {
  const { supabase } = await requireProfile();
  const { data } = await supabase.from("sections").select("course_id").eq("id", sectionId).maybeSingle<{ course_id: string }>();
  return { supabase, courseId: data?.course_id ?? null };
}

export async function setPasscode(_prev: FormState, formData: FormData): Promise<FormState> {
  const sectionId = String(formData.get("section_id") ?? "");
  const passcode = String(formData.get("passcode") ?? "").trim();
  if (passcode.length < 6) return { error: "Use at least 6 characters." };
  const { supabase, courseId } = await sectionCourse(sectionId);
  const { error } = await supabase.rpc("set_section_passcode", { p_section: sectionId, p_passcode: passcode });
  if (error) return { error: message(error, "The passcode couldn't be changed.") };
  if (courseId) revalidatePath(`/courses/${courseId}`);
  return { notice: "Passcode updated. Students already in the class stay enrolled." };
}

export async function regenerateCode(sectionId: string): Promise<FormState> {
  const { supabase, courseId } = await sectionCourse(sectionId);
  const { data, error } = await supabase.rpc("regenerate_join_code", { p_section: sectionId });
  if (error) return { error: message(error, "The class code couldn't be changed.") };
  if (courseId) revalidatePath(`/courses/${courseId}`);
  return { notice: `New class code: ${data}` };
}

export async function setEnrollmentOpen(sectionId: string, open: boolean): Promise<FormState> {
  const { supabase, courseId } = await sectionCourse(sectionId);
  const { error } = await supabase.from("sections").update({ enrollment_open: open }).eq("id", sectionId);
  if (error) return { error: "Only this class's instructor can change that." };
  if (courseId) revalidatePath(`/courses/${courseId}`);
  return { notice: open ? "Students can join with the code and passcode." : "Joining is closed." };
}

export async function removeStudent(sectionId: string, studentId: string): Promise<FormState> {
  const { supabase, courseId } = await sectionCourse(sectionId);
  const { error } = await supabase.from("enrollments").delete().eq("section_id", sectionId).eq("student_id", studentId);
  if (error) return { error: "Only this class's instructor can remove students." };
  if (courseId) revalidatePath(`/courses/${courseId}`);
  return { notice: "Student removed from the class." };
}

export async function createClass(_prev: FormState, formData: FormData): Promise<FormState> {
  const field = (k: string) => String(formData.get(k) ?? "").trim();
  const code = field("code");
  const title = field("title");
  const section = field("section");
  const units = Number(field("units") || 3);

  if (!code || !title || !section) return { error: "Enter the course code, title and section." };
  if (field("passcode").length < 6) return { error: "Set a class passcode with at least 6 characters." };
  if (!Number.isFinite(units) || units <= 0 || units > 10) return { error: "Units should be a number from 1 to 10." };

  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") return { error: "Only instructors can create classes." };

  const { data: courseId, error } = await supabase.rpc("create_class", {
    p_code: code,
    p_title: title,
    p_description: field("description"),
    p_units: units,
    p_section: section,
    p_schedule: field("schedule"),
    p_room: field("room"),
    p_passcode: field("passcode"),
  });
  if (error || !courseId) return { error: message(error, "The class couldn't be created. Try again.") };

  revalidatePath("/courses");
  redirect(`/courses/${courseId}`);
}

export async function postAnnouncement(_prev: FormState, formData: FormData): Promise<FormState> {
  const courseId = String(formData.get("course_id") ?? "");
  const sectionId = String(formData.get("section_id") ?? "") || null;
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "Write the announcement first." };
  if (body.length > 2000) return { error: "Keep announcements under 2,000 characters." };

  const { supabase, profile } = await requireProfile();
  const { error } = await supabase.from("announcements").insert({ course_id: courseId, section_id: sectionId, author_id: profile.id, body });
  if (error) return { error: "Only this course's instructor can post announcements." };

  revalidatePath(`/courses/${courseId}`);
  return { notice: "Announcement posted." };
}

export async function addModule(_prev: FormState, formData: FormData): Promise<FormState> {
  const courseId = String(formData.get("course_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const opensAt = String(formData.get("opens_at") ?? "");
  if (!title) return { error: "Give the module a title." };

  const { supabase } = await requireProfile();
  const { data: last } = await supabase
    .from("modules")
    .select("position")
    .eq("course_id", courseId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle<{ position: number }>();

  const { error } = await supabase.from("modules").insert({
    course_id: courseId,
    title,
    position: (last?.position ?? 0) + 1,
    // datetime-local has no zone; the instructor means Philippine time.
    opens_at: opensAt ? new Date(`${opensAt}:00+08:00`).toISOString() : null,
  });
  if (error) return { error: "Only this course's instructor can add modules." };

  revalidatePath(`/courses/${courseId}`);
  return { notice: `Added “${title}”.` };
}

/* ---------------------------------------------------------------- course content edits (instructors) */

export async function renameModule(moduleId: string, title: string): Promise<FormState> {
  const clean = title.trim();
  if (!clean) return { error: "Module titles can't be empty." };
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("modules").update({ title: clean }).eq("id", moduleId).select("course_id").maybeSingle<{ course_id: string }>();
  if (error || !data) return { error: "Only this course's instructor can rename modules." };
  revalidatePath(`/courses/${data.course_id}`);
  return { notice: "Module renamed." };
}

/** Deletes an empty module. Modules with slides or readings must be emptied first so nothing is lost by accident. */
export async function deleteModule(moduleId: string): Promise<FormState> {
  const { supabase } = await requireProfile();
  const { count } = await supabase.from("materials").select("id", { count: "exact", head: true }).eq("module_id", moduleId);
  if (count) return { error: "Remove this module's slides and readings first." };
  const { data, error } = await supabase.from("modules").delete().eq("id", moduleId).select("course_id").maybeSingle<{ course_id: string }>();
  if (error || !data) return { error: "Only this course's instructor can delete modules." };
  revalidatePath(`/courses/${data.course_id}`);
  return { notice: "Module deleted. Its activities are kept, outside any module." };
}

export async function deleteAnnouncement(announcementId: string): Promise<FormState> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("announcements").delete().eq("id", announcementId).select("course_id").maybeSingle<{ course_id: string }>();
  if (error || !data) return { error: "Only this course's instructor can delete announcements." };
  revalidatePath(`/courses/${data.course_id}`);
  revalidatePath("/dashboard");
  return { notice: "Announcement deleted." };
}
