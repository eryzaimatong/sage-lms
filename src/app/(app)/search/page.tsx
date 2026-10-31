import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META, MATERIAL_META, type ActivityType, type MaterialKind } from "@/lib/course";

export const metadata: Metadata = { title: "Search" };

/** Escapes % and _ so the search term is matched literally inside ilike. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await requireProfile();
  const { q = "" } = await searchParams;
  const term = q.trim().slice(0, 80);

  if (!term) {
    return (
      <>
        <PageHeader title="Search" description="Find courses, slides and activities in your classes." />
        <EmptyState icon="search" title="Type something to search">
          Try a course code like INTE 301, or a word from a lesson or activity title.
        </EmptyState>
      </>
    );
  }

  // Row-level security limits every result to courses this person belongs to.
  type CourseHit = { id: string; code: string; title: string };
  const [byCode, byTitle, materials, activities] = await Promise.all([
    supabase.from("courses").select("id, code, title").ilike("code", like(term)).limit(10).returns<CourseHit[]>(),
    supabase.from("courses").select("id, code, title").ilike("title", like(term)).limit(10).returns<CourseHit[]>(),
    supabase.from("materials").select("id, kind, title, storage_path, url, module:modules(course:courses(id, code))").ilike("title", like(term)).limit(15)
      .returns<{ id: string; kind: MaterialKind; title: string; storage_path: string | null; url: string | null; module: { course: { id: string; code: string } | null } | null }[]>(),
    supabase.from("activities").select("id, type, title, course:courses(code)").ilike("title", like(term)).limit(15)
      .returns<{ id: string; type: ActivityType; title: string; course: { code: string } | null }[]>(),
  ]);

  const courses = { data: [...new Map([...(byCode.data ?? []), ...(byTitle.data ?? [])].map((c) => [c.id, c])).values()] };
  const total = (courses.data?.length ?? 0) + (materials.data?.length ?? 0) + (activities.data?.length ?? 0);

  return (
    <>
      <PageHeader title={`Results for “${term}”`} description={`${total} ${total === 1 ? "match" : "matches"} in your classes`} />
      {total === 0 ? (
        <EmptyState icon="search" title="No matches">
          Check the spelling, or search for a course code or part of a title.
        </EmptyState>
      ) : (
        <div className="grid gap-[22px] min-[1100px]:grid-cols-3">
          <ResultGroup title="Courses">
            {courses.data?.map((c) => (
              <ResultRow key={c.id} href={`/courses/${c.id}`} icon="layers" tint="bg-jade-soft text-jade-strong" title={c.title} detail={c.code} />
            ))}
          </ResultGroup>
          <ResultGroup title="Slides and readings">
            {materials.data?.map((m) => {
              const course = m.module?.course;
              const href = m.kind === "slides" && (m.storage_path || m.url) && course ? `/courses/${course.id}/materials/${m.id}` : course ? `/courses/${course.id}` : "/courses";
              return <ResultRow key={m.id} href={href} icon={MATERIAL_META[m.kind].icon} tint={MATERIAL_META[m.kind].tint} title={m.title} detail={course?.code ?? ""} />;
            })}
          </ResultGroup>
          <ResultGroup title="Activities">
            {activities.data?.map((a) => (
              <ResultRow key={a.id} href={`/activities/${a.id}`} icon={ACTIVITY_META[a.type].icon} tint={ACTIVITY_META[a.type].tint} title={a.title} detail={`${a.course?.code ?? ""} · ${ACTIVITY_META[a.type].label}`} />
            ))}
          </ResultGroup>
        </div>
      )}
    </>
  );
}

function ResultGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <Card>
      <h2 className="mb-3 text-[15px] font-semibold">{title}</h2>
      {items.length ? <ul className="grid">{children}</ul> : <p className="text-[13px] text-ink-3">No matches.</p>}
    </Card>
  );
}

function ResultRow({ href, icon, tint, title, detail }: { href: string; icon: Parameters<typeof Icon>[0]["name"]; tint: string; title: string; detail: string }) {
  return (
    <li className="border-t border-line first:border-0">
      <Link href={href} className="flex items-center gap-3 py-2.5 hover:text-jade-strong">
        <span className={`grid size-[34px] flex-none place-items-center rounded-sm ${tint}`}>
          <Icon name={icon} size={16} />
        </span>
        <span className="min-w-0">
          <b className="block truncate text-[13.5px]">{title}</b>
          <span className="text-xs text-ink-3">{detail}</span>
        </span>
      </Link>
    </li>
  );
}
