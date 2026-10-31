import Link from "next/link";
import type { CourseSection } from "@/lib/queries";

const PALETTES: [string, string, string][] = [
  ["#0D3A39", "#14B190", "#86F7E0"],
  ["#221A40", "#6B4BB0", "#CDB8FF"],
  ["#10202B", "#1F6F86", "#5EE6F0"],
  ["#2E2210", "#C98E2A", "#F6D58E"],
  ["#14202C", "#0E9F86", "#FF6B76"],
  ["#1E1834", "#3E8E7E", "#E5B45A"],
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** Generated cover art: an orb and ribbon in one of Sage's palettes, stable per course code. */
export function CourseCover({ code }: { code: string }) {
  const seed = hash(code);
  const [a, b, c] = PALETTES[seed % PALETTES.length];
  const id = `cv${seed}`;
  const ox = 200 + (seed % 80);
  const oy = 60 + (seed % 40);
  return (
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" className="block size-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <radialGradient id={`${id}o`} cx="38%" cy="35%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".4" stopColor={c} />
          <stop offset="1" stopColor={b} />
        </radialGradient>
      </defs>
      <rect width="320" height="160" fill={`url(#${id}g)`} />
      <path d="M-20 120 C 60 70, 130 170, 200 100 S 300 40, 360 70" stroke={c} strokeWidth="2" fill="none" opacity=".8" />
      <circle cx={ox} cy={oy} r="26" fill={`url(#${id}o)`} />
    </svg>
  );
}

export function CourseCard({ section }: { section: CourseSection }) {
  return (
    <Link
      href={`/courses/${section.course.id}`}
      className="flex flex-col overflow-hidden rounded-md border border-line bg-surface transition hover:-translate-y-0.5 hover:border-line-2 hover:shadow-card"
    >
      <div className="relative aspect-[2/1] max-w-full">
        <CourseCover code={section.course.code} />
        <span className="absolute left-3 top-3 rounded-md bg-night/45 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur">
          {section.course.code}
        </span>
      </div>
      <div className="grid gap-2 px-4 pb-4 pt-3.5">
        <h3 className="text-base font-semibold leading-snug">{section.course.title}</h3>
        <p className="text-[12.5px] text-ink-3">
          {[section.section_name, section.instructor_name].filter(Boolean).join(" · ")}
        </p>
        {section.schedule && <p className="text-[12.5px] text-ink-2">{section.schedule}</p>}
      </div>
    </Link>
  );
}
