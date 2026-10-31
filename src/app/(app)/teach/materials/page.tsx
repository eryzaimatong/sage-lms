import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icon";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { formatDue } from "@/lib/queries";
import { DeleteMaterialButton, UploadForm, type TeachingCourse } from "./upload-form";

export const metadata: Metadata = { title: "Materials" };

type Recent = {
  id: string;
  title: string;
  slide_count: number | null;
  published_at: string | null;
  created_at: string;
  module: { title: string; course: { id: string; code: string } | null } | null;
};

export default async function MaterialsPage({ searchParams }: { searchParams: Promise<{ course?: string; module?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (profile.role === "student") redirect("/courses");
  const { course, module } = await searchParams;

  const [{ data: sections }, { data: recent }] = await Promise.all([
    supabase
      .from("sections")
      .select("course:courses(id, code, title, modules(id, title, position))")
      .eq("instructor_id", profile.id)
      .returns<{ course: TeachingCourse | null }[]>(),
    supabase
      .from("materials")
      .select("id, title, slide_count, published_at, created_at, module:modules(title, course:courses(id, code))")
      .eq("created_by", profile.id)
      .eq("kind", "slides")
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<Recent[]>(),
  ]);

  const courses = [...new Map((sections ?? []).filter((s) => s.course).map((s) => [s.course!.id, s.course!])).values()]
    .map((c) => ({ ...c, modules: [...c.modules].sort((a, b) => a.position - b.position) }))
    .sort((a, b) => a.code.localeCompare(b.code));

  return (
    <>
      <PageHeader title="Upload slides" description="PowerPoint and PDF decks open right in the browser. Speaker notes in a .pptx are shown beside each slide." />
      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <UploadForm courses={courses} defaultCourse={course} defaultModule={module} />
        </Card>
        <Card>
          <h2 className="mb-3.5 text-[17px] font-semibold">Your recent uploads</h2>
          {recent?.length ? (
            <ul className="grid">
              {recent.map((m) => (
                <li key={m.id} className="flex items-start gap-3 border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="grid size-[34px] flex-none place-items-center rounded-sm bg-jade-soft text-jade-strong">
                    <Icon name="slides" size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    {m.module?.course ? (
                      <Link href={`/courses/${m.module.course.id}/materials/${m.id}`} className="font-bold leading-snug hover:text-jade-strong">
                        {m.title}
                      </Link>
                    ) : (
                      <p className="font-bold leading-snug">{m.title}</p>
                    )}
                    <p className="text-xs text-ink-3">
                      {[m.module?.course?.code, m.slide_count ? `${m.slide_count} slides` : null, m.published_at ? (new Date(m.published_at) > new Date() ? `opens ${formatDue(m.published_at)}` : "published") : "draft"]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <div className="mt-1">
                      <DeleteMaterialButton id={m.id} title={m.title} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13.5px] text-ink-3">Slides you upload appear here.</p>
          )}
        </Card>
      </div>
    </>
  );
}
