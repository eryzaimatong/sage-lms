import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/course-card";
import { Icon } from "@/components/icon";
import { Card, EmptyState } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META, MATERIAL_META, getCourseDetail, initials, isOpen, type CourseDetail, type Module } from "@/lib/course";
import { formatDue } from "@/lib/queries";
import { AddModuleForm, AnnouncementForm, ClassAccess, DeleteAnnouncementButton, ModuleTools, RemoveStudentButton } from "../forms";

const TABS = [
  { id: "modules", label: "Modules" },
  { id: "announcements", label: "Announcements" },
  { id: "people", label: "People" },
  { id: "about", label: "About" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await requireProfile();
  const { data } = await supabase.from("courses").select("title").eq("id", id).maybeSingle<{ title: string }>();
  return { title: data?.title ?? "Course" };
}

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab: rawTab }] = await Promise.all([params, searchParams]);
  const { supabase, profile } = await requireProfile();
  const course = await getCourseDetail(supabase, id);
  if (!course) notFound();

  const tab: Tab = TABS.some((t) => t.id === rawTab) ? (rawTab as Tab) : "modules";
  const mySections = course.sections.filter((s) => s.instructor?.id === profile.id);
  const teaches = mySections.length > 0 || profile.role === "admin";
  const mySection = teaches ? mySections[0] : course.sections.find((s) => course.students.some((p) => p.id === profile.id && p.section_id === s.id));
  const shown = mySection ?? course.sections[0];

  return (
    <>
      <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href="/courses" className="font-semibold text-ink-2 hover:text-jade-strong">
          {profile.role === "student" ? "My courses" : "Classes"}
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>{course.title}</span>
      </nav>

      <section className="relative flex min-h-[190px] items-end overflow-hidden rounded-lg text-white">
        <div className="absolute inset-0">
          <CourseCover code={course.code} />
        </div>
        <div className="relative flex w-full flex-wrap items-end justify-between gap-4 bg-gradient-to-t from-night/80 to-transparent px-[26px] pb-6 pt-16 max-sm:px-5">
          <div>
            <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono text-xs">
              {course.code}
              {shown ? ` · ${shown.name}` : ""}
            </span>
            <h1 className="mt-2 text-[28px] font-bold leading-tight max-sm:text-2xl">{course.title}</h1>
            <p className="mt-1 text-[13.5px] text-[#C6D6D8]">
              {[shown?.instructor?.full_name ?? "Instructor to be assigned", shown?.schedule, shown?.room].filter(Boolean).join(" · ")}
            </p>
          </div>
          {teaches && shown && (
            <div className="rounded-md bg-night/50 px-3.5 py-2.5 backdrop-blur">
              <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#7FD9C6]">Class code</p>
              <p className="font-mono text-lg font-semibold tracking-[0.14em]">{shown.join_code}</p>
            </div>
          )}
        </div>
      </section>

      <div className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/courses/${course.id}${t.id === "modules" ? "" : `?tab=${t.id}`}`}
            role="tab"
            aria-selected={tab === t.id}
            scroll={false}
            className={`-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 font-semibold ${
              tab === t.id ? "border-jade text-ink" : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {t.label}
            {t.id === "announcements" && course.announcements.length > 0 && (
              <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 font-mono text-[11px] text-ink-2">{course.announcements.length}</span>
            )}
          </Link>
        ))}
      </div>

      {tab === "modules" && <ModulesTab course={course} teaches={teaches} />}
      {tab === "announcements" && <AnnouncementsTab course={course} teaches={teaches} />}
      {tab === "people" && <PeopleTab course={course} teaches={teaches} />}
      {tab === "about" && <AboutTab course={course} />}
    </>
  );
}

function ModulesTab({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  return (
    <div className="grid gap-3">
      {course.modules.length === 0 && !teaches && (
        <EmptyState icon="layers" title="No modules yet">
          Your instructor hasn&apos;t posted any lessons for this course yet.
        </EmptyState>
      )}
      {course.modules.map((m, i) => (
        <ModuleBlock key={m.id} courseId={course.id} module={m} index={i + 1} teaches={teaches} />
      ))}
      {teaches && (
        <Card>
          <h2 className="mb-3 text-[17px] font-semibold">Add a module</h2>
          <AddModuleForm courseId={course.id} />
        </Card>
      )}
    </div>
  );
}

function ModuleBlock({ courseId, module: m, index, teaches }: { courseId: string; module: Module; index: number; teaches: boolean }) {
  const open = isOpen(m.opens_at);
  const items = m.materials.length + m.activities.length;
  return (
    <details open={open} className="group overflow-hidden rounded-md border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-3.5 px-[18px] py-4 [&::-webkit-details-marker]:hidden">
        <span className="w-10 font-mono text-xs text-ink-3">M{index}</span>
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{m.title}</h3>
          <p className="text-[12.5px] text-ink-3">
            {items} {items === 1 ? "item" : "items"}
            {m.opens_at && !open && ` · opens ${formatDue(m.opens_at)}`}
          </p>
        </div>
        {!open && (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-[3px] text-xs font-semibold text-ink-2">
            <Icon name="lock" size={13} />
            {teaches ? "Opens later" : "Locked"}
          </span>
        )}
        <Icon name="chevron" className={`text-ink-3 transition group-open:rotate-180 ${open ? "ml-auto" : ""}`} />
      </summary>
      <ul className="border-t border-line">
        {m.materials.map((mat) => {
          const meta = MATERIAL_META[mat.kind];
          const unpublished = !mat.published_at;
          const hasSlides = mat.kind === "slides" && Boolean(mat.storage_path || mat.url);
          const detail =
            mat.kind === "slides"
              ? `${meta.label}${mat.slide_count ? ` · ${mat.slide_count} slides` : ""}${hasSlides ? "" : " · file not uploaded yet"}`
              : meta.label;
          const row = (
            <>
              <span className={`grid size-[34px] flex-none place-items-center rounded-sm ${meta.tint}`}>
                <Icon name={meta.icon} size={17} />
              </span>
              <div className="min-w-0">
                <p className="font-bold leading-snug">{mat.title}</p>
                <p className="text-xs text-ink-3">
                  {detail}
                  {unpublished && " · draft, not visible to students"}
                </p>
              </div>
            </>
          );
          return (
            <li key={mat.id} className="border-t border-line first:border-0">
              {hasSlides ? (
                <Link href={`/courses/${courseId}/materials/${mat.id}`} className="flex items-center gap-3.5 px-[18px] py-3 pl-[72px] hover:bg-surface-2 max-sm:pl-[18px]">
                  {row}
                  <Icon name="play" size={14} className="ml-auto text-jade-strong" />
                </Link>
              ) : mat.url ? (
                <a href={mat.url} target="_blank" rel="noreferrer" className="flex items-center gap-3.5 px-[18px] py-3 pl-[72px] hover:bg-surface-2 max-sm:pl-[18px]">
                  {row}
                  <Icon name="link" size={15} className="ml-auto text-ink-3" />
                </a>
              ) : (
                <div className={`flex items-center gap-3.5 px-[18px] py-3 pl-[72px] max-sm:pl-[18px] ${unpublished ? "opacity-60" : ""}`}>{row}</div>
              )}
            </li>
          );
        })}
        {m.activities.map((a) => {
          const meta = ACTIVITY_META[a.type];
          return (
            <li key={a.id} className="border-t border-line first:border-0">
              <Link href={`/activities/${a.id}`} className="flex items-center gap-3.5 px-[18px] py-3 pl-[72px] hover:bg-surface-2 max-sm:pl-[18px]">
                <span className={`grid size-[34px] flex-none place-items-center rounded-sm ${meta.tint}`}>
                  <Icon name={meta.icon} size={17} />
                </span>
                <div className="min-w-0">
                  <p className="font-bold leading-snug">{a.title}</p>
                  <p className="text-xs text-ink-3">
                    {meta.label} · {a.points} points{a.due_at ? ` · due ${formatDue(a.due_at)}` : ""}
                    {teaches && !a.published_at && " · draft"}
                  </p>
                </div>
                <Icon name="chevron" size={15} className="ml-auto -rotate-90 text-ink-3" />
              </Link>
            </li>
          );
        })}
        {items === 0 && <li className="px-[18px] py-3 pl-[72px] text-[13px] text-ink-3 max-sm:pl-[18px]">Nothing in this module yet.</li>}
        {teaches && (
          <li className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line px-[18px] py-2.5 pl-[72px] max-sm:pl-[18px]">
            <Link href={`/teach/materials?course=${courseId}&module=${m.id}`} className="inline-flex items-center gap-2 text-[13px] font-bold text-jade-strong hover:underline">
              <Icon name="upload" size={15} />
              Upload slides
            </Link>
            <Link href={`/teach/activities/new?course=${courseId}&module=${m.id}`} className="inline-flex items-center gap-2 text-[13px] font-bold text-jade-strong hover:underline">
              <Icon name="plus" size={15} />
              New activity
            </Link>
            <span className="ml-auto">
              <ModuleTools moduleId={m.id} title={m.title} />
            </span>
          </li>
        )}
      </ul>
    </details>
  );
}

function AnnouncementsTab({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  return (
    <div className="grid gap-3.5">
      {teaches && (
        <Card>
          <AnnouncementForm courseId={course.id} sections={course.sections.map((s) => ({ id: s.id, name: s.name }))} />
        </Card>
      )}
      {course.announcements.length === 0 ? (
        <EmptyState icon="megaphone" title="No announcements yet">
          {teaches ? "Post one above. Students in this course see it here and on their dashboard." : "Updates from your instructor will appear here."}
        </EmptyState>
      ) : (
        <Card className="grid gap-4">
          {course.announcements.map((a) => (
            <article key={a.id} className="flex gap-3">
              <span className="grid size-[34px] flex-none place-items-center rounded-sm bg-gradient-to-br from-[#14b190] to-[#0d3a39] text-[11px] font-bold text-white">
                {initials(a.author?.full_name ?? "?")}
              </span>
              <div className="min-w-0">
                <p className="whitespace-pre-line text-[14px]">{a.body}</p>
                <p className="mt-0.5 text-xs text-ink-3">
                  {a.author?.full_name ?? "Instructor"} · {formatDue(a.created_at)}
                  {a.section_id && ` · ${course.sections.find((s) => s.id === a.section_id)?.name ?? "one section"}`}
                </p>
              </div>
              {teaches && (
                <span className="ml-auto flex-none">
                  <DeleteAnnouncementButton id={a.id} />
                </span>
              )}
            </article>
          ))}
        </Card>
      )}
    </div>
  );
}

function PeopleTab({ course, teaches }: { course: CourseDetail; teaches: boolean }) {
  const instructors = [...new Map(course.sections.filter((s) => s.instructor).map((s) => [s.instructor!.id, s.instructor!])).values()];
  return (
    <div className="grid gap-3.5">
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Instructor</h2>
        {instructors.length ? (
          <ul className="grid gap-2.5">
            {instructors.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className="grid size-[34px] place-items-center rounded-sm bg-gradient-to-br from-[#1fb89a] to-[#5b3f94] text-xs font-bold text-white">
                  {initials(p.full_name)}
                </span>
                <span className="font-bold">{p.full_name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-3">No instructor has been assigned to this course yet.</p>
        )}
      </Card>

      {course.sections.map((s) => {
        const people = course.students.filter((p) => p.section_id === s.id);
        return (
          <Card key={s.id}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[17px] font-semibold">
                {s.name} <span className="ml-1 font-mono text-[13px] font-normal text-ink-3">{people.length} students</span>
              </h2>
              {teaches && !s.enrollment_open && <span className="rounded-full bg-gold-soft px-2.5 py-[3px] text-xs font-semibold text-gold">Joining closed</span>}
            </div>
            {teaches && (
              <div className="mb-4">
                <ClassAccess section={s} />
              </div>
            )}
            {people.length ? (
              <ul className="flex flex-wrap gap-2">
                {people.map((p) => (
                  <li key={p.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 py-1 pl-1 pr-3 text-[13px] font-semibold">
                    <span className="grid size-[22px] place-items-center rounded-md bg-gradient-to-br from-[#6b4bb0] to-[#221a40] text-[9px] text-white">
                      {initials(p.full_name)}
                    </span>
                    {p.full_name}
                    {teaches && p.student_number && <span className="font-mono text-[11px] font-normal text-ink-3">{p.student_number}</span>}
                    {teaches && <RemoveStudentButton sectionId={s.id} studentId={p.id} name={p.full_name} />}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-3">{teaches ? "No students yet. Share the class code above." : "No classmates have joined yet."}</p>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function AboutTab({ course }: { course: CourseDetail }) {
  return (
    <Card className="grid max-w-[70ch] gap-3 text-[14.5px] text-ink-2">
      <h2 className="text-[15px] font-semibold text-ink">Course description</h2>
      <p>{course.description ?? "No description yet."}</p>
      <h2 className="mt-1.5 text-[15px] font-semibold text-ink">Details</h2>
      <dl className="grid gap-2">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">Course code</dt>
          <dd className="font-mono font-semibold text-ink">{course.code}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-3">Units</dt>
          <dd className="font-semibold text-ink">{Number(course.units)}</dd>
        </div>
        {course.sections.map((s) => (
          <div key={s.id} className="flex justify-between gap-3">
            <dt className="text-ink-3">{s.name}</dt>
            <dd className="text-right font-semibold text-ink">{[s.schedule, s.room].filter(Boolean).join(" · ") || "Schedule to be announced"}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
