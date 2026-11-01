"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/login/actions";
import { navFor, type Role } from "@/lib/nav";
import { Icon, SageLogo } from "./icon";
import { ThemeToggle } from "./theme-toggle";

// Mirrors the Figma "Sidebar" component (Role = Student | Instructor).
export function Sidebar({ role, badges = {} }: { role: Role; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const nav = navFor(role);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="fixed left-4 top-[calc(14px+env(safe-area-inset-top,0px))] z-30 grid size-[38px] place-items-center rounded-sm border border-line bg-surface text-ink-2 min-[900px]:hidden"
      >
        <Icon name="menu" />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-night/50 min-[900px]:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] flex-col gap-1 overflow-y-auto bg-night px-3.5 py-[22px] text-night-ink transition-transform min-[900px]:sticky min-[900px]:top-0 min-[900px]:h-dvh min-[900px]:translate-x-0 ${
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pb-[18px]">
          <SageLogo />
          <span>
            <span className="block font-display text-[22px] font-bold leading-none text-white">Sage</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-glow/75">{role}</span>
          </span>
        </Link>

        <p className="px-3 pb-1.5 pt-3 text-[10.5px] font-bold uppercase tracking-[0.12em] text-night-ink-2/70">{nav.section}</p>
        <nav className="grid gap-0.5">
          {nav.items.map((item) => {
            const active = isActive(item.href);
            const badge = badges[item.href];
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-sm px-3 py-2.5 font-semibold transition ${
                  active ? "bg-glow/15 text-white" : "text-night-ink-2 hover:bg-night-2 hover:text-white"
                }`}
              >
                <Icon name={item.icon} className={active ? "text-glow drop-shadow-[0_0_6px_rgb(77_240_207/0.7)]" : ""} />
                {item.label}
                {badge ? (
                  <span
                    className={`ml-auto rounded-full px-[7px] font-mono text-[11px] ${active ? "bg-glow text-night" : "bg-[#2a3846] text-night-ink"}`}
                  >
                    {badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto grid gap-0.5 pt-3">
          <Link
            href="/settings"
            aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            className={`flex items-center gap-3 rounded-sm px-3 py-2.5 font-semibold ${
              pathname.startsWith("/settings") ? "bg-glow/15 text-white" : "text-night-ink-2 hover:bg-night-2 hover:text-white"
            }`}
          >
            <Icon name="settings" />
            Settings
          </Link>
          <ThemeToggle />
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 font-semibold text-night-ink-2 hover:bg-night-2 hover:text-white"
            >
              <Icon name="logout" />
              Log out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
