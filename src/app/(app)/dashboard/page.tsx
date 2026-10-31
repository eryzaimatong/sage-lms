import type { Metadata } from "next";
import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { Icon } from "@/components/icon";
import { ButtonLink, Card, EmptyState, StatusChip } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { formatDue, getMySections, getUpcomingActivities, greeting } from "@/lib/queries";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { supabase, profile } = await requireProfile();
  const [sections, upcoming] = await Promise.all([getMySections(supabase, profile), getUpcomingActivities(supabase)]);
  const firstName = profile.full_name.split(" ")[0];
  const isStudent = profile.role === "student";

  return (
    <>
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
              ? upcoming.length
                ? `You have ${upcoming.length} ${upcoming.length === 1 ? "activity" : "activities"} due in the next 7 days.`
                : "Nothing is due in the next 7 days."
              : `You teach ${sections.length} ${sections.length === 1 ? "section" : "sections"} this term.`}
          </p>
          <div className="mt-[18px] flex flex-wrap gap-2.5">
            {isStudent ? (
              <ButtonLink href="/activities" variant="glow">
                View activities
              </ButtonLink>
            ) : (
              <>
                <ButtonLink href="/teach/submissions" variant="glow">
                  Review submissions
                </ButtonLink>
                <Link
                  href="/teach/materials"
                  className="inline-flex items-center gap-2 rounded-sm border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20"
                >
                  <Icon name="upload" size={16} />
                  Upload slides
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-[22px] min-[1180px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-3.5">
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
              <p>
                {isStudent
                  ? "Ask your instructor for the class code, then join from My courses."
                  : "Create a class to get a code your students can join with."}
              </p>
              <div className="mt-4">
                <ButtonLink href={isStudent ? "/courses" : "/teach/classes/new"} icon={isStudent ? "layers" : "plus"}>
                  {isStudent ? "Join a class" : "Create a class"}
                </ButtonLink>
              </div>
            </EmptyState>
          )}
        </div>

        <Card>
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-[17px] font-semibold">Due soon</h3>
            <Link href="/activities" className="text-[12.5px] font-bold text-jade-strong hover:underline">
              See all
            </Link>
          </div>
          {upcoming.length ? (
            <ul className="grid">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-center gap-3 border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="grid size-[38px] flex-none place-items-center rounded-sm bg-jade-soft text-jade-strong">
                    <Icon name="clipboard" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold leading-tight">{a.title}</p>
                    <p className="text-[12.5px] text-ink-3">{a.course?.title}</p>
                  </div>
                  <span className="ml-auto">
                    <StatusChip status="due_soon" label={formatDue(a.due_at)} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-3">Nothing due in the next 7 days.</p>
          )}
        </Card>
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
