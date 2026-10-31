import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { ActivityBuilder, type TeachingClass } from "./builder";

export const metadata: Metadata = { title: "New activity" };

type Row = {
  id: string;
  name: string;
  course: { id: string; code: string; title: string; modules: { id: string; title: string; position: number }[] } | null;
};

export default async function NewActivityPage({ searchParams }: { searchParams: Promise<{ course?: string; module?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") redirect("/activities");
  const { course, module } = await searchParams;

  const { data } = await supabase
    .from("sections")
    .select("id, name, course:courses(id, code, title, modules(id, title, position))")
    .eq("instructor_id", profile.id)
    .returns<Row[]>();

  const byCourse = new Map<string, TeachingClass>();
  for (const s of data ?? []) {
    if (!s.course) continue;
    const c = byCourse.get(s.course.id) ?? { ...s.course, modules: [...s.course.modules].sort((a, b) => a.position - b.position), sections: [] };
    c.sections.push({ id: s.id, name: s.name });
    byCourse.set(c.id, c);
  }
  const classes = [...byCourse.values()].sort((a, b) => a.code.localeCompare(b.code));

  return (
    <>
      <PageHeader title="Create an activity" description="Students in the selected sections see it when it's published." />
      <ActivityBuilder classes={classes} defaultCourse={course} defaultModule={module} />
    </>
  );
}
