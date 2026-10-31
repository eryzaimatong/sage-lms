import type { Metadata } from "next";
import { CourseCard } from "@/components/course-card";
import { EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { getMySections } from "@/lib/queries";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const { q = "" } = await searchParams;
  const query = q.trim().toLowerCase();
  const sections = (await getMySections(supabase, profile)).filter(
    (s) => !query || `${s.course.code} ${s.course.title}`.toLowerCase().includes(query),
  );
  const isStudent = profile.role === "student";
  const units = sections.reduce((sum, s) => sum + Number(s.course.units), 0);

  return (
    <>
      <PageHeader
        title={isStudent ? "My courses" : "Classes"}
        description={
          query
            ? `${sections.length} result${sections.length === 1 ? "" : "s"} for “${q}”`
            : isStudent
              ? `First Semester, A.Y. 2026–2027 · ${sections.length} courses · ${units} units`
              : `First Semester, A.Y. 2026–2027 · ${sections.length} sections`
        }
      />
      {sections.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-[18px]">
          {sections.map((s) => (
            <CourseCard key={s.section_id} section={s} />
          ))}
        </div>
      ) : (
        <EmptyState icon="layers" title={query ? "No courses match that search" : "No courses yet"}>
          {query ? "Try a course code like COMP 20163 or part of the title." : "Courses appear here once you're added to a section."}
        </EmptyState>
      )}
    </>
  );
}
