"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Notice } from "@/lib/notifications";
import { Icon, type IconName } from "./icon";

const KIND: Record<Notice["kind"], { icon: IconName; tint: string }> = {
  announcement: { icon: "megaphone", tint: "bg-jade-soft text-jade-strong" },
  graded: { icon: "award", tint: "bg-sash-soft text-sash" },
  due: { icon: "clock", tint: "bg-gold-soft text-gold" },
  submitted: { icon: "inbox", tint: "bg-blue-soft text-blue" },
};
const SEEN_KEY = "sage-notices-seen";

export function NotificationBell({ notices }: { notices: Notice[] }) {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSeenAt(localStorage.getItem(SEEN_KEY) ?? "");
    } catch {
      setSeenAt("");
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const unread = seenAt !== null && notices.some((n) => n.at > seenAt);

  function toggle() {
    setOpen((o) => !o);
    if (!open && notices[0]) {
      try {
        localStorage.setItem(SEEN_KEY, notices[0].at);
      } catch {}
      setSeenAt(notices[0].at);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={unread ? "Notifications, new items" : "Notifications"}
        className="relative grid size-[38px] place-items-center rounded-sm border border-line bg-surface text-ink-2 hover:text-ink"
      >
        <Icon name="bell" />
        {unread && <span className="absolute right-[9px] top-2 size-2 rounded-full border-2 border-surface bg-red" />}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[340px] max-w-[calc(100vw-32px)] rounded-md border border-line bg-surface p-2 shadow-card">
          <p className="px-2.5 py-2 font-display text-[15px] font-semibold">Notifications</p>
          {notices.length ? (
            <ul>
              {notices.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-2.5 rounded-sm p-2.5 hover:bg-surface-2">
                    <span className={`grid size-8 flex-none place-items-center rounded-sm ${KIND[n.kind].tint}`}>
                      <Icon name={KIND[n.kind].icon} size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-snug">{n.title}</span>
                      <span className="text-xs text-ink-3">{n.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2.5 pb-3 text-[13px] text-ink-3">You&apos;re all caught up.</p>
          )}
        </div>
      )}
    </div>
  );
}
