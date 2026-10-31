import { Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/top-bar";
import { getStudentActivities } from "@/lib/activities";
import { requireProfile } from "@/lib/auth";
import { getNotifications } from "@/lib/notifications";

// Every signed-in page depends on the visitor's session, so never prerender these at build time.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireProfile();
  const subtitle =
    profile.role === "student"
      ? [profile.program, profile.student_number].filter(Boolean).join(" · ") || "Student"
      : profile.role === "admin"
        ? "Administrator"
        : "Instructor";

  const [notices, badges] = await Promise.all([
    getNotifications(supabase, profile),
    profile.role === "student"
      ? getStudentActivities(supabase, profile.id).then((acts) => ({
          "/activities": acts.filter((a) => a.status === "not_started" || a.status === "in_progress").length,
        }))
      : supabase
          .from("submissions")
          .select("id", { count: "exact", head: true })
          .eq("status", "submitted")
          .then(({ count }) => ({ "/teach/submissions": count ?? 0 })),
  ]);

  return (
    <div className="min-[900px]:grid min-[900px]:grid-cols-[252px_minmax(0,1fr)]">
      <Sidebar role={profile.role} badges={badges} />
      <div className="min-w-0">
        <TopBar name={profile.full_name} subtitle={subtitle} notices={notices} />
        <main className="grid content-start gap-[22px] pb-12 pt-2 pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] min-[900px]:px-7">
          {children}
        </main>
      </div>
    </div>
  );
}
