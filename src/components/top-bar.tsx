import Link from "next/link";
import type { Notice } from "@/lib/notifications";
import { Icon } from "./icon";
import { NotificationBell } from "./notification-bell";

// Mirrors the Figma "Top Bar" component.
export function TopBar({ name, subtitle, notices }: { name: string; subtitle: string; notices: Notice[] }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 flex items-center gap-3 bg-bg/85 py-3.5 pl-[max(68px,env(safe-area-inset-left,0px))] pr-[max(16px,env(safe-area-inset-right,0px))] backdrop-blur-md min-[900px]:px-7">
      <form action="/search" className="flex max-w-[440px] flex-1 items-center gap-2.5 rounded-sm border border-line bg-surface px-3 py-[9px] text-ink-3 max-sm:hidden">
        <Icon name="search" />
        <label htmlFor="q" className="sr-only">
          Search
        </label>
        <input id="q" name="q" placeholder="Search courses, slides, activities" className="w-full bg-transparent text-ink outline-none placeholder:text-ink-3" />
      </form>
      <div className="ml-auto flex items-center gap-2.5">
        <NotificationBell notices={notices} />
        <Link
          href="/settings"
          aria-label={`${name}, open settings`}
          className="flex items-center gap-2.5 rounded-sm border border-line bg-surface py-1 pl-1 pr-3 hover:border-line-2"
        >
          <span className="grid size-[34px] place-items-center rounded-sm bg-gradient-to-br from-[#1fb89a] to-[#5b3f94] text-[13px] font-bold text-white">
            {initials || "?"}
          </span>
          <span className="max-sm:hidden">
            <b className="block text-[13px] leading-tight">{name}</b>
            <span className="text-[11.5px] text-ink-3">{subtitle}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}
