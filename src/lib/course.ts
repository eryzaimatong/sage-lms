import type { SupabaseClient } from "@supabase/supabase-js";
import type { IconName } from "@/components/icon";

export type MaterialKind = "slides" | "reading" | "video" | "link";
export type ActivityType = "assignment" | "quiz" | "lab" | "discussion";

export const MATERIAL_META: Record<MaterialKind, { icon: IconName; tint: string; label: string }> = {
  slides: { icon: "slides", tint: "bg-jade-soft text-jade-strong", label: "Presentation" },
  reading: { icon: "book", tint: "bg-blue-soft text-blue", label: "Reading" },
  video: { icon: "video", tint: "bg-sash-soft text-sash", label: "Video" },
  link: { icon: "link", tint: "bg-surface-2 text-ink-2", label: "Link" },
};

export const ACTIVITY_META: Record<ActivityType, { icon: IconName; tint: string; label: string }> = {
  assignment: { icon: "clipboard", tint: "bg-jade-soft text-jade-strong", label: "Assignment" },
  quiz: { icon: "quiz", tint: "bg-gold-soft text-gold", label: "Quiz" },
  lab: { icon: "flask", tint: "bg-sash-soft text-sash", label: "Lab" },
  discussion: { icon: "chat", tint: "bg-blue-soft text-blue", label: "Discussion" },
};

export type Material = {
  id: string;
  kind: MaterialKind;
  title: string;
  url: string | null;
  storage_path: string | null;
  slide_count: number | null;
  position: number;
  published_at: string | null;
};

export type ActivitySummary = {
  id: string;
  module_id: string | null;
  type: ActivityType;
  title: string;
  points: number;
  due_at: string | null;
  published_at: string | null;
};

export type Module = {
  id: string;
  position: number;
  title: string;
  opens_at: string | null;
  materials: Material[];
  activities: ActivitySummary[];
};

export type Section = {
  id: string;
  name: string;
  schedule: string | null;
  room: string | null;
  join_code: string;
  enrollment_open: boolean;
  instructor: { id: string; full_name: string } | null;
};

export type Announcement = {
  id: string;
  body: string;
  created_at: string;
  section_id: string | null;
  author: { full_name: string } | null;
};

export type Person = { id: string; full_name: string; student_number: string | null; section_id: string };

export type CourseDetail = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  units: number;
  sections: Section[];
  modules: Module[];
  announcements: Announcement[];
  students: Person[];
};

/** Everything the course page shows. Row-level security trims it to what this person may see. */
export async function getCourseDetail(supabase: SupabaseClient, courseId: string): Promise<CourseDetail | null> {
  const { data: course } = await supabase
    .from("courses")
    .select("id, code, title, description, units")
    .eq("id", courseId)
    .maybeSingle<{ id: string; code: string; title: string; description: string | null; units: number }>();
  if (!course) return null;

  const [sections, modules, activities, announcements] = await Promise.all([
    supabase
      .from("sections")
      .select("id, name, schedule, room, join_code, enrollment_open, instructor:profiles!sections_instructor_id_fkey(id, full_name)")
      .eq("course_id", courseId)
      .order("name")
      .returns<Section[]>(),
    supabase
      .from("modules")
      .select("id, position, title, opens_at, materials(id, kind, title, url, storage_path, slide_count, position, published_at)")
      .eq("course_id", courseId)
      .order("position")
      .returns<(Omit<Module, "activities">)[]>(),
    supabase
      .from("activities")
      .select("id, module_id, type, title, points, due_at, published_at")
      .eq("course_id", courseId)
      .order("due_at", { ascending: true, nullsFirst: false })
      .returns<ActivitySummary[]>(),
    supabase
      .from("announcements")
      .select("id, body, created_at, section_id, author:profiles(full_name)")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<Announcement[]>(),
  ]);

  const sectionIds = (sections.data ?? []).map((s) => s.id);
  const { data: enrolled } = sectionIds.length
    ? await supabase
        .from("enrollments")
        .select("section_id, student:profiles(id, full_name, student_number)")
        .in("section_id", sectionIds)
        .returns<{ section_id: string; student: { id: string; full_name: string; student_number: string | null } | null }[]>()
    : { data: [] };

  const acts = activities.data ?? [];
  return {
    ...course,
    sections: sections.data ?? [],
    modules: (modules.data ?? []).map((m) => ({
      ...m,
      materials: [...(m.materials ?? [])].sort((a, b) => a.position - b.position),
      activities: acts.filter((a) => a.module_id === m.id),
    })),
    announcements: announcements.data ?? [],
    students: (enrolled ?? [])
      .filter((e) => e.student)
      .map((e) => ({ ...e.student!, section_id: e.section_id }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name)),
  };
}

export function isOpen(opensAt: string | null, now = Date.now()) {
  return !opensAt || new Date(opensAt).getTime() <= now;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}
