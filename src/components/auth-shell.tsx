import type { ReactNode } from "react";
import { SageLogo } from "./icon";

// Split-screen shell for sign in / sign up: Sage's orb and wisps on the left, the form on the right.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh min-[900px]:grid-cols-[1.1fr_1fr]">
      <section className="relative flex min-h-[300px] flex-col justify-between overflow-hidden bg-[radial-gradient(120%_90%_at_30%_70%,#123A3A_0%,#101924_60%)] px-[max(24px,env(safe-area-inset-left,0px))] py-10 text-white min-[900px]:min-h-dvh min-[900px]:px-10">
        <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 700 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="auth-orb" cx="40%" cy="35%">
              <stop offset="0" stopColor="#E8FFFA" />
              <stop offset=".35" stopColor="#7FF5DC" />
              <stop offset=".75" stopColor="#18A98E" />
              <stop offset="1" stopColor="#0B4A42" />
            </radialGradient>
            <radialGradient id="auth-glow">
              <stop offset="0" stopColor="#4DF0CF" stopOpacity=".55" />
              <stop offset="1" stopColor="#4DF0CF" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="470" cy="330" r="230" fill="url(#auth-glow)" />
          <path d="M-40 640 C 140 520, 260 700, 420 560 S 640 300, 760 380" stroke="#B8FFF0" strokeWidth="2.5" fill="none" />
          <path d="M760 160 C 600 240, 560 120, 430 220 S 220 420, 120 300" stroke="#E5B45A" strokeWidth="2" fill="none" opacity=".85" />
          <circle cx="470" cy="330" r="92" fill="url(#auth-orb)" />
          <ellipse cx="445" cy="292" rx="22" ry="12" fill="#fff" opacity=".55" transform="rotate(-30 445 292)" />
        </svg>
        <div className="relative flex items-center gap-2.5 font-display text-[22px] font-bold">
          <SageLogo />
          <span>
            Sage
            <span className="block font-sans text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6FA79D]">Learning Management</span>
          </span>
        </div>
        <div className="relative max-w-[440px]">
          <h1 className="text-[clamp(34px,4.4vw,56px)] font-bold leading-[1.02]">
            Every lesson, every activity. <span className="text-glow">One calm place.</span>
          </h1>
          <p className="mt-3.5 max-w-[380px] text-[15px] text-[#A9C4C2]">
            Slides, quizzes and submissions for your whole semester, with grades and deadlines kept in view.
          </p>
        </div>
        <p className="relative text-xs text-[#7F9AA0]">A.Y. 2026–2027 · First Semester</p>
      </section>
      <section className="flex items-center justify-center px-[max(24px,env(safe-area-inset-left,0px))] py-10">
        <div className="grid w-full max-w-[400px] gap-[18px]">{children}</div>
      </section>
    </div>
  );
}

export function Field({ id, label, ...input }: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink-2">
        {label}
      </label>
      <input
        id={id}
        name={id}
        className="w-full rounded-sm border border-line-2 bg-surface px-[13px] py-[11px] outline-none transition focus:border-jade focus:ring-3 focus:ring-jade/20"
        {...input}
      />
    </div>
  );
}

export function FormMessage({ error, notice }: { error?: string; notice?: string }) {
  if (error)
    return (
      <p role="alert" className="rounded-sm bg-red-soft px-3 py-2.5 text-[13px] font-semibold text-red">
        {error}
      </p>
    );
  if (notice)
    return (
      <p role="status" className="rounded-sm bg-jade-soft px-3 py-2.5 text-[13px] font-semibold text-jade-strong">
        {notice}
      </p>
    );
  return null;
}
