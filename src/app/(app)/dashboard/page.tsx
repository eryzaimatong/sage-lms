import type { Metadata } from "next";
import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { Icon } from "@/components/icon";
import { ButtonLink, Card, EmptyState, StatusChip } from "@/components/ui";
import { getStudentActivities } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { ACTIVITY_META, initials } from "@/lib/course";
import { formatDue, getMySections, greeting } from "@/lib/queries";

export const metadata: Metadata = { title: "Dashboard" };

const WEEK = 7 * 86_400_000;

type Waiting = { id: string; submitted_at: string; student: { id: string; full_name: string } | null; activity: { id: string; title: string; course: { code: string } | null } | null };
type Post = { id: string; body: string; created_at: string; course: { id: string; code: string } | null; author: { full_name: string } | null };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const isStudent = profile.role === "student";
  const firstName = profile.full_name.split(" ")[0];

  const [sections, activities, waiting, posts] = await Promise.all([
    getMySections(supabase, profile),
    isStudent ? getStudentActivities(supabase, profile.id) : Promise.resolve([]),
    isStudent
      ? Promise.resolve({ data: [] as Waiting[] })
      : supabase
          .from("submissions")
          .select("id, submitted_at, student:profiles!submissions_student_id_fkey(id, full_name), activity:activities(id, title, course:courses(code))")
          .eq("status", "submitted")
          .order("submitted_at", { ascending: true })
          .limit(6)
          .returns<Waiting[]>(),
    supabase
      .from("announcements")
      .select("id, body, created_at, course:courses(id, code), author:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(4)
      .returns<Post[]>(),
  ]);

  const now = Date.now();
  const dueSoon = activities.filter(
    (a) => (a.status === "not_started" || a.status === "in_progress") && a.due_at && new Date(a.due_at).getTime() - now < WEEK,
  );

  return (
    <>
      {notice === "password" && (
        <p role="status" className="rounded-sm bg-jade-soft px-4 py-3 text-[13.5px] font-semibold text-jade-strong">
          Your password was updated. Use it the next time you sign in.
        </p>
      )}
      <section className="relative flex min-h-[200px] items-center overflow-hidden rounded-lg bg-[radial-gradient(90%_140%_at_85%_50%,#16443F_0%,#112530_45%,#101924_100%)] px-8 py-[30px] text-white max-sm:px-5">
        <HeroArt />
        <div className="relative max-w-[520px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#7FD9C6]">
            {new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", timeZone: "Asia/Manila" }).format(new Date())}
          </p>
          <h2 className="mb-2 mt-1.5 text-[30px] font-bold max-sm:text-2xl">
            {greeting()}, {isStudent ? firstName : profile.full_name}.
          </h2>
          <p className="max-w-[440px] text-[#B4C9CB]">
            {isStudent
              ? dueSoon.length
                ? `You have ${dueSoon.length} ${dueSoon.length === 1 ? "activity" : "activities"} due in the next 7 days.`
                : "Nothing is due in the next 7 days."
              : profile.role === "admin" && !sections.length
                ? "You manage Sage's accounts and instructor invites. Create a class too if you also teach."
                : waiting.data?.length
                ? `${waiting.data.length === 6 ? "6+" : waiting.data.length} ${waiting.data.length === 1 ? "submission is" : "submissions are"} waiting to be graded.`
                : `You teach ${sections.length} ${sections.length === 1 ? "section" : "sections"} this term. Nothing is waiting to be graded.`}
          </p>
          <div className="mt-[18px] flex flex-wrap gap-2.5">
            {isStudent ? (
              <ButtonLink href="/activities" variant="glow">
                View activities
              </ButtonLink>
            ) : (
              <>
                {profile.role === "admin" && (
                  <ButtonLink href="/admin" variant="glow" icon="shield">
                    Open Administration
                  </ButtonLink>
                )}
                <ButtonLink href="/teach/submissions" variant={profile.role === "admin" ? "secondary" : "glow"}>
                  Review submissions
                </ButtonLink>
                <Link href="/teach/materials" className="inline-flex items-center gap-2 rounded-sm border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20">
                  <Icon name="upload" size={16} />
                  Upload slides
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-[22px]">
          <div className="grid gap-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold">{isStudent ? "Your courses" : "Your classes"}</h3>
              <Link href="/courses" className="text-[12.5px] font-bold text-jade-strong hover:underline">
                View all
              </Link>
            </div>
            {sections.length ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-[18px]">
                {sections.slice(0, 6).map((s) => (
                  <CourseCard key={s.section_id} section={s} />
                ))}
              </div>
            ) : (
              <EmptyState icon="layers" title={isStudent ? "You haven't joined a class yet" : "You don't have any classes yet"}>
                <p>{isStudent ? "Ask your instructor for the class code and passcode, then join from My courses." : "Create a class to get a code your students can join with."}</p>
                <div className="mt-4">
                  <ButtonLink href={isStudent ? "/courses" : "/teach/classes/new"} icon={isStudent ? "layers" : "plus"}>
                    {isStudent ? "Join a class" : "Create a class"}
                  </ButtonLink>
                </div>
              </EmptyState>
            )}
          </div>

          <Card>
            <h3 className="mb-3.5 text-[17px] font-semibold">Announcements</h3>
            {posts.data?.length ? (
              <ul className="grid gap-4">
                {posts.data.map((p) => (
                  <li key={p.id} className="flex gap-3">
                    <span className="grid size-[34px] flex-none place-items-center rounded-sm bg-gradient-to-br from-[#14b190] to-[#0d3a39] text-[11px] font-bold text-white">
                      {initials(p.author?.full_name ?? "?")}
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-3 whitespace-pre-line text-[14px]">{p.body}</p>
                      <p className="mt-0.5 text-xs text-ink-3">
                        {p.author?.full_name ?? "Instructor"} ·{" "}
                        <Link href={`/courses/${p.course?.id}?tab=announcements`} className="font-semibold hover:text-jade-strong">
                          {p.course?.code}
                        </Link>{" "}
                        · {formatDue(p.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-3">{isStudent ? "Updates from your instructors will show up here." : "Announcements you post to your classes show up here."}</p>
            )}
          </Card>
        </div>

        {isStudent ? (
          <Card>
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold">Due soon</h3>
              <Link href="/activities" className="text-[12.5px] font-bold text-jade-strong hover:underline">
                See all
              </Link>
            </div>
            {dueSoon.length ? (
              <ul className="grid">
                {dueSoon.map((a) => {
                  const meta = ACTIVITY_META[a.type];
                  return (
                    <li key={a.id} className="border-t border-line first:border-0">
                      <Link href={`/activities/${a.id}`} className="flex items-start gap-3 py-3 hover:text-jade-strong">
                        <span className={`grid size-[38px] flex-none place-items-center rounded-sm ${meta.tint}`}>
                          <Icon name={meta.icon} />
                        </span>
                        <span className="grid min-w-0 justify-items-start gap-1">
                          <b className="leading-tight">{a.title}</b>
                          <span className="text-[12.5px] text-ink-3">{a.course?.title}</span>
                          <StatusChip status="due_soon" label={formatDue(a.due_at!)} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-ink-3">Nothing due in the next 7 days.</p>
            )}
          </Card>
        ) : (
          <Card>
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="text-[17px] font-semibold">Waiting to be graded</h3>
              <Link href="/teach/submissions" className="text-[12.5px] font-bold text-jade-strong hover:underline">
                Gradebook
              </Link>
            </div>
            {waiting.data?.length ? (
              <ul className="grid">
                {waiting.data.map((w) =>
                  w.student && w.activity ? (
                    <li key={w.id} className="border-t border-line first:border-0">
                      <Link href={`/teach/submissions/${w.activity.id}/${w.student.id}`} className="flex items-center gap-3 py-3 hover:text-jade-strong">
                        <span className="grid size-[34px] flex-none place-items-center rounded-sm bg-gradient-to-br from-[#6b4bb0] to-[#221a40] text-[11px] font-bold text-white">
                          {initials(w.student.full_name)}
                        </span>
                        <span className="min-w-0">
                          <b className="block truncate">{w.student.full_name}</b>
                          <span className="block truncate text-[12.5px] text-ink-3">
                            {w.activity.course?.code} · {w.activity.title.split(" · ")[0]} · {formatDue(w.submitted_at)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ) : null,
                )}
              </ul>
            ) : (
              <p className="text-ink-3">You&apos;re all caught up.</p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}

function HeroArt() {
  return (
    <svg className="pointer-events-none absolute right-0 top-0 h-full w-[58%] max-[900px]:w-full max-[900px]:opacity-40" viewBox="0 0 600 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="hero-orb" cx="38%" cy="32%">
          <stop offset="0" stopColor="#F0FFFB" />
          <stop offset=".35" stopColor="#86F7E0" />
          <stop offset=".8" stopColor="#14A88D" />
          <stop offset="1" stopColor="#0B4A42" />
        </radialGradient>
        <radialGradient id="hero-glow">
          <stop offset="0" stopColor="#4DF0CF" stopOpacity=".45" />
          <stop offset="1" stopColor="#4DF0CF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="440" cy="120" r="130" fill="url(#hero-glow)" />
      <path d="M120 220 C 240 150, 300 250, 400 170 S 560 40, 640 90" stroke="#C4FFF2" strokeWidth="2" fill="none" />
      <path d="M640 200 C 540 220, 500 120, 420 150 S 300 60, 230 20" stroke="#E5B45A" strokeWidth="1.6" fill="none" opacity=".9" />
      <circle cx="440" cy="118" r="58" fill="url(#hero-orb)" />
      <ellipse cx="423" cy="94" rx="15" ry="8" fill="#fff" opacity=".6" transform="rotate(-30 423 94)" />
    </svg>
  );
}
