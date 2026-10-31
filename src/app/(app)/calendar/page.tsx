import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/ui";
import { SUBMISSION_SELECT, statusOf, type Submission } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Calendar" };

const TZ = "Asia/Manila";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "YYYY-MM-DD" of an instant, in Philippine time. */
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const timeOf = (iso: string) => new Intl.DateTimeFormat("en-PH", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));

type Event = { key: string; label: string; time: string; href: string; tone: string };

const TONE: Record<string, string> = {
  graded: "bg-jade-soft text-jade-strong",
  submitted: "bg-sash-soft text-sash",
  missing: "bg-red-soft text-red",
  in_progress: "bg-blue-soft text-blue",
  not_started: "bg-gold-soft text-gold",
  module: "bg-surface-2 text-ink-2 border border-line",
  teach: "bg-jade-soft text-jade-strong",
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const { m } = await searchParams;
  const today = dayKey(new Date().toISOString());
  const [y, mo] = (m && /^\d{4}-\d{2}$/.test(m) ? m : today.slice(0, 7)).split("-").map(Number);

  const first = new Date(Date.UTC(y, mo - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  // Query a little past both ends of the month; the Manila offset is +08:00.
  const from = new Date(Date.UTC(y, mo - 1, 1) - 8 * 3600_000).toISOString();
  const to = new Date(Date.UTC(y, mo, 1) - 8 * 3600_000).toISOString();

  const [{ data: acts }, { data: mods }, { data: subs }] = await Promise.all([
    supabase.from("activities").select("id, title, due_at, published_at, course:courses(code)").gte("due_at", from).lt("due_at", to).order("due_at")
      .returns<{ id: string; title: string; due_at: string; published_at: string | null; course: { code: string } | null }[]>(),
    supabase.from("modules").select("id, title, opens_at, course:courses(id, code)").gte("opens_at", from).lt("opens_at", to)
      .returns<{ id: string; title: string; opens_at: string; course: { id: string; code: string } | null }[]>(),
    profile.role === "student"
      ? supabase.from("submissions").select(SUBMISSION_SELECT).eq("student_id", profile.id).returns<Submission[]>()
      : Promise.resolve({ data: [] as Submission[] }),
  ]);

  const subBy = new Map((subs ?? []).map((s) => [s.activity_id, s]));
  const events: Event[] = [
    ...(acts ?? []).map((a) => ({
      key: dayKey(a.due_at),
      label: `${a.course?.code ?? ""} · ${a.title}`,
      time: `Due ${timeOf(a.due_at)}`,
      href: `/activities/${a.id}`,
      tone: profile.role === "student" ? TONE[statusOf(a, subBy.get(a.id))] : a.published_at ? TONE.teach : TONE.module,
    })),
    ...(mods ?? []).map((md) => ({
      key: dayKey(md.opens_at),
      label: `${md.course?.code ?? ""} · ${md.title} opens`,
      time: timeOf(md.opens_at),
      href: `/courses/${md.course?.id}`,
      tone: TONE.module,
    })),
  ];

  const lead = first.getUTCDay();
  const cells = Array.from({ length: Math.ceil((lead + daysInMonth) / 7) * 7 }, (_, i) => {
    const d = i - lead + 1;
    return d >= 1 && d <= daysInMonth ? d : null;
  });
  const keyFor = (d: number) => `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const shift = (n: number) => {
    const t = new Date(Date.UTC(y, mo - 1 + n, 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  const title = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const upcoming = events.filter((e) => e.key >= today).slice(0, 8);

  return (
    <>
      <PageHeader
        title={title}
        description="Deadlines and module openings from all your courses, in Philippine time."
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/calendar?m=${shift(-1)}`} aria-label="Previous month" className="grid size-[38px] place-items-center rounded-sm border border-line bg-surface text-ink-2 hover:text-ink">
              <Icon name="chevron" className="rotate-90" />
            </Link>
            <Link href="/calendar" className="rounded-sm border border-line-2 bg-surface px-3 py-[7px] text-[13px] font-semibold hover:border-jade">
              Today
            </Link>
            <Link href={`/calendar?m=${shift(1)}`} aria-label="Next month" className="grid size-[38px] place-items-center rounded-sm border border-line bg-surface text-ink-2 hover:text-ink">
              <Icon name="chevron" className="-rotate-90" />
            </Link>
          </div>
        }
      />

      <div className="overflow-x-auto">
        <div className="grid min-w-[700px] grid-cols-7 overflow-hidden rounded-md border border-line bg-surface">
          {DAYS.map((d) => (
            <div key={d} className="border-b border-line bg-surface-2 px-2.5 py-2.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink-3">
              {d}
            </div>
          ))}
          {cells.map((d, i) => {
            const key = d ? keyFor(d) : "";
            const list = d ? events.filter((e) => e.key === key) : [];
            return (
              <div key={i} className={`flex min-h-[108px] min-w-0 flex-col gap-1 border-b border-r border-line p-2 [&:nth-child(7n)]:border-r-0 ${d ? "" : "bg-surface-2/50"}`}>
                {d && (
                  <span
                    className={`grid size-6 place-items-center rounded-md font-mono text-xs font-semibold ${key === today ? "bg-jade text-on-accent" : "text-ink-2"}`}
                    aria-current={key === today ? "date" : undefined}
                  >
                    {d}
                  </span>
                )}
                {list.map((e, k) => (
                  <Link key={k} href={e.href} title={`${e.label} · ${e.time}`} className={`truncate rounded-md px-1.5 py-[3px] text-[11.5px] font-semibold ${e.tone}`}>
                    {e.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <section className="rounded-md border border-line bg-surface p-5">
        <h2 className="mb-3 text-[17px] font-semibold">Coming up this month</h2>
        {upcoming.length ? (
          <ul className="grid gap-2.5">
            {upcoming.map((e, i) => (
              <li key={i} className="flex items-center gap-3">
                <span className="w-[86px] flex-none font-mono text-xs text-ink-3">
                  {new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${e.key}T00:00:00Z`))}
                </span>
                <Link href={e.href} className="min-w-0 flex-1 truncate font-semibold hover:text-jade-strong">
                  {e.label}
                </Link>
                <span className="text-xs text-ink-3">{e.time}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-3">Nothing else is scheduled this month.</p>
        )}
      </section>
    </>
  );
}
