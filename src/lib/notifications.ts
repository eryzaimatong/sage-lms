import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./auth";

export type Notice = { id: string; kind: "announcement" | "graded" | "due" | "submitted"; title: string; detail: string; href: string; at: string };

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** The latest things worth a look, newest first. Row-level security limits each query to this person's courses. */
export async function getNotifications(supabase: SupabaseClient, profile: Profile): Promise<Notice[]> {
  const notices: Notice[] = [];

  const { data: posts } = await supabase
    .from("announcements")
    .select("id, body, created_at, author_id, course:courses(id, code)")
    .gte("created_at", daysAgo(14))
    .order("created_at", { ascending: false })
    .limit(5)
    .returns<{ id: string; body: string; created_at: string; author_id: string; course: { id: string; code: string } | null }[]>();
  for (const p of posts ?? []) {
    if (p.author_id === profile.id) continue;
    notices.push({
      id: `a-${p.id}`,
      kind: "announcement",
      title: p.body.length > 90 ? `${p.body.slice(0, 88)}…` : p.body,
      detail: `${p.course?.code ?? ""} · announcement`,
      href: `/courses/${p.course?.id}?tab=announcements`,
      at: p.created_at,
    });
  }

  if (profile.role === "student") {
    const [{ data: graded }, { data: soon }, { data: mine }] = await Promise.all([
      supabase
        .from("submissions")
        .select("id, score, graded_at, activity:activities(id, title, points, type)")
        .eq("student_id", profile.id)
        .in("status", ["graded", "returned"])
        .gte("graded_at", daysAgo(14))
        .returns<{ id: string; score: number; graded_at: string; activity: { id: string; title: string; points: number; type: string } | null }[]>(),
      supabase
        .from("activities")
        .select("id, title, due_at, course:courses(code)")
        .gte("due_at", new Date().toISOString())
        .lte("due_at", new Date(Date.now() + 2 * 86_400_000).toISOString())
        .not("published_at", "is", null)
        .returns<{ id: string; title: string; due_at: string; course: { code: string } | null }[]>(),
      supabase.from("submissions").select("activity_id, status").eq("student_id", profile.id).returns<{ activity_id: string; status: string }[]>(),
    ]);
    for (const g of graded ?? []) {
      if (!g.activity || g.activity.type === "quiz") continue;
      notices.push({ id: `g-${g.id}`, kind: "graded", title: `${g.activity.title} was graded`, detail: `${Number(g.score)} / ${g.activity.points} points`, href: `/activities/${g.activity.id}`, at: g.graded_at });
    }
    const done = new Set((mine ?? []).filter((s) => s.status !== "draft").map((s) => s.activity_id));
    for (const a of soon ?? []) {
      if (done.has(a.id)) continue;
      notices.push({ id: `d-${a.id}`, kind: "due", title: `${a.title} is due soon`, detail: `${a.course?.code ?? ""} · ${new Intl.DateTimeFormat("en-PH", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).format(new Date(a.due_at))}`, href: `/activities/${a.id}`, at: new Date().toISOString() });
    }
  } else {
    const { data: turnedIn } = await supabase
      .from("submissions")
      .select("id, submitted_at, student:profiles!submissions_student_id_fkey(id, full_name), activity:activities(id, title, course:courses(code))")
      .eq("status", "submitted")
      .gte("submitted_at", daysAgo(7))
      .order("submitted_at", { ascending: false })
      .limit(6)
      .returns<{ id: string; submitted_at: string; student: { id: string; full_name: string } | null; activity: { id: string; title: string; course: { code: string } | null } | null }[]>();
    for (const s of turnedIn ?? []) {
      if (!s.activity || !s.student) continue;
      notices.push({
        id: `s-${s.id}`,
        kind: "submitted",
        title: `${s.student.full_name} turned in ${s.activity.title.split(" · ")[0]}`,
        detail: s.activity.course?.code ?? "",
        href: `/teach/submissions/${s.activity.id}/${s.student.id}`,
        at: s.submitted_at,
      });
    }
  }

  return notices.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
}
