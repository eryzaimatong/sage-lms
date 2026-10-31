import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./auth";

export type CourseSection = {
  section_id: string;
  section_name: string;
  schedule: string | null;
  room: string | null;
  course: { id: string; code: string; title: string; units: number };
  instructor_name: string | null;
};

type SectionRow = {
  id: string;
  name: string;
  schedule: string | null;
  room: string | null;
  course: { id: string; code: string; title: string; units: number } | null;
  instructor: { full_name: string } | null;
};

const SECTION_SELECT = "id, name, schedule, room, course:courses(id, code, title, units), instructor:profiles!sections_instructor_id_fkey(full_name)";

/** Sections the person studies in (students) or teaches (instructors). RLS limits rows to what they may see. */
export async function getMySections(supabase: SupabaseClient, profile: Profile): Promise<CourseSection[]> {
  let rows: SectionRow[] = [];
  if (profile.role === "student") {
    const { data } = await supabase
      .from("enrollments")
      .select(`section:sections(${SECTION_SELECT})`)
      .eq("student_id", profile.id)
      .returns<{ section: SectionRow | null }[]>();
    rows = (data ?? []).map((r) => r.section).filter((s): s is SectionRow => Boolean(s));
  } else {
    const { data } = await supabase.from("sections").select(SECTION_SELECT).eq("instructor_id", profile.id).returns<SectionRow[]>();
    rows = data ?? [];
  }

  return rows
    .filter((r) => r.course)
    .map((r) => ({
      section_id: r.id,
      section_name: r.name,
      schedule: r.schedule,
      room: r.room,
      course: r.course!,
      instructor_name: r.instructor?.full_name ?? null,
    }));
}

export type UpcomingActivity = { id: string; title: string; type: string; due_at: string; points: number; course: { code: string; title: string } | null };

export async function getUpcomingActivities(supabase: SupabaseClient, days = 7): Promise<UpcomingActivity[]> {
  const now = new Date();
  const until = new Date(now.getTime() + days * 86_400_000);
  const { data } = await supabase
    .from("activities")
    .select("id, title, type, due_at, points, course:courses(code, title)")
    .gte("due_at", now.toISOString())
    .lte("due_at", until.toISOString())
    .not("published_at", "is", null)
    .order("due_at")
    .limit(6)
    .returns<UpcomingActivity[]>();
  return data ?? [];
}

const MANILA = "Asia/Manila";

export function formatDue(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: MANILA }).format(
    new Date(iso),
  );
}

export function greeting(date = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: MANILA }).format(date));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}
