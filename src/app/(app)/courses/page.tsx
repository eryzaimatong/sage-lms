import type { Metadata } from "next";
import { CourseCard } from "@/components/course-card";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { getMySections } from "@/lib/queries";
import { JoinClassForm } from "./forms";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const { q = "" } = await searchParams;
  const query = q.trim().toLowerCase();
  const all = await getMySections(supabase, profile);
  const sections = all.filter((s) => !query || `${s.course.code} ${s.course.title}`.toLowerCase().includes(query));
  const isStudent = profile.role === "student";
  const units = all.reduce((sum, s) => sum + Number(s.course.units), 0);

  return (
    <>
      <PageHeader
        title={isStudent ? "My courses" : "Classes"}
        description={
          query
            ? `${sections.length} result${sections.length === 1 ? "" : "s"} for “${q}”`
            : isStudent
              ? `First Semester, A.Y. 2026–2027 · ${all.length} ${all.length === 1 ? "course" : "courses"} · ${units} units`
              : `First Semester, A.Y. 2026–2027 · ${all.length} ${all.length === 1 ? "section" : "sections"}`
        }
        actions={
          isStudent ? null : (
            <ButtonLink href="/teach/classes/new" icon="plus">
              New class
            </ButtonLink>
          )
        }
      />

      {isStudent && (
        <Card className="grid gap-1.5">
          <h2 className="text-[17px] font-semibold">Join a class</h2>
          <p className="mb-2 text-[13.5px] text-ink-2">Enter the class code and passcode your instructor gave you.</p>
          <JoinClassForm />
        </Card>
      )}

      {sections.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-[18px]">
          {sections.map((s) => (
            <CourseCard key={s.section_id} section={s} />
          ))}
        </div>
      ) : (
        <EmptyState icon="layers" title={query ? "No courses match that search" : isStudent ? "You haven't joined a class yet" : "You don't have any classes yet"}>
          {query
            ? "Try a course code like COMP 20163 or part of the title."
            : isStudent
              ? "Use the class code from your instructor in the box above."
              : "Create a class to get a code your students can join with."}
        </EmptyState>
      )}
    </>
  );
}
