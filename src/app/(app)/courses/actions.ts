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
  if (!/^[A-Za-z0-9]{4,10}$/.test(code)) return { error: "Class codes are 4–10 letters or numbers, like SIA31A." };

  const { supabase } = await requireProfile();
  const { data: courseId, error } = await supabase.rpc("join_section", { p_code: code });
  if (error || !courseId) return { error: message(error, "That code didn't work. Check it with your instructor.") };

  revalidatePath("/courses");
  revalidatePath("/dashboard");
  redirect(`/courses/${courseId}`);
}

export async function createClass(_prev: FormState, formData: FormData): Promise<FormState> {
  const field = (k: string) => String(formData.get(k) ?? "").trim();
  const code = field("code");
  const title = field("title");
  const section = field("section");
  const units = Number(field("units") || 3);

  if (!code || !title || !section) return { error: "Enter the course code, title and section." };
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
