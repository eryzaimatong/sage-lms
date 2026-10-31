import { Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/top-bar";
import { requireProfile } from "@/lib/auth";

// Every signed-in page depends on the visitor's session, so never prerender these at build time.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile();
  const subtitle =
    profile.role === "student"
      ? [profile.program, profile.student_number].filter(Boolean).join(" · ") || "Student"
      : profile.role === "admin"
        ? "Administrator"
        : "Instructor";

  return (
    <div className="min-[900px]:grid min-[900px]:grid-cols-[252px_minmax(0,1fr)]">
      <Sidebar role={profile.role} />
      <div className="min-w-0">
        <TopBar name={profile.full_name} subtitle={subtitle} />
        <main className="grid content-start gap-[22px] pb-12 pt-2 pl-[max(16px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] min-[900px]:px-7">
          {children}
        </main>
      </div>
    </div>
  );
}
