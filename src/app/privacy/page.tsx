import type { Metadata } from "next";
import Link from "next/link";
import { SageLogo } from "@/components/icon";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto grid max-w-[72ch] gap-5 py-12 pl-[max(20px,env(safe-area-inset-left,0px))] pr-[max(20px,env(safe-area-inset-right,0px))] text-[15px] leading-relaxed text-ink-2">
      <Link href="/login" className="flex items-center gap-2.5 font-display text-xl font-bold text-ink">
        <SageLogo size={30} /> Sage
      </Link>
      <h1 className="text-[30px] font-bold text-ink">Privacy notice</h1>
      <p>
        Sage is a learning management system built for a class project. This notice explains what personal information it keeps and why, in line with the Data
        Privacy Act of 2012 (Republic Act No. 10173).
      </p>

      <h2 className="text-lg font-semibold text-ink">What Sage collects</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Your name, email address, and (for students) student number.</li>
        <li>The classes you join or teach, and the files, answers and messages you submit in them.</li>
        <li>Grades, rubric scores and feedback from your instructors.</li>
        <li>Basic sign-in records kept by our authentication provider, such as when you last signed in.</li>
      </ul>

      <h2 className="text-lg font-semibold text-ink">Why</h2>
      <p>Only to run your classes: to show you your courses and deadlines, collect and grade your work, and let your instructors manage their sections.</p>

      <h2 className="text-lg font-semibold text-ink">Who can see it</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Your instructors see the students in the sections they teach, their submissions and grades.</li>
        <li>Classmates in the same section see each other&apos;s names, never grades or submissions.</li>
        <li>The LMS administrator can see account details to manage access.</li>
        <li>Data is stored with Supabase and the site is hosted on Vercel. It is not sold or shared for advertising.</li>
      </ul>

      <h2 className="text-lg font-semibold text-ink">Your rights</h2>
      <p>
        You can see and correct your profile in Settings at any time. To get a copy of your data or have your account deleted, contact the LMS administrator of
        your class.
      </p>

      <p className="text-sm text-ink-3">Last updated November 2026.</p>
    </main>
  );
}
