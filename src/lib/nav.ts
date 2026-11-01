import type { IconName } from "@/components/icon";

export type Role = "student" | "instructor" | "admin";

export type NavItem = { href: string; label: string; icon: IconName };

export const NAV: Record<"student" | "instructor", { section: string; items: NavItem[] }> = {
  student: {
    section: "Learn",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "home" },
      { href: "/courses", label: "My courses", icon: "layers" },
      { href: "/activities", label: "Activities", icon: "clipboard" },
      { href: "/calendar", label: "Calendar", icon: "calendar" },
      { href: "/grades", label: "Grades", icon: "chart" },
    ],
  },
  instructor: {
    section: "Teach",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "home" },
      { href: "/courses", label: "Classes", icon: "layers" },
      { href: "/teach/materials", label: "Materials", icon: "slides" },
      { href: "/teach/activities/new", label: "New activity", icon: "pen" },
      { href: "/teach/submissions", label: "Submissions", icon: "inbox" },
      { href: "/calendar", label: "Calendar", icon: "calendar" },
    ],
  },
};

export function navFor(role: Role) {
  if (role === "student") return NAV.student;
  if (role === "admin") return { section: "Teach & manage", items: [...NAV.instructor.items, { href: "/admin", label: "Administration", icon: "shield" as const }] };
  return NAV.instructor;
}
