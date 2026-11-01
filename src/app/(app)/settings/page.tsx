import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Settings" };

const ROLE_LABEL = { student: "Student", instructor: "Instructor", admin: "Administrator" } as const;

export default async function SettingsPage() {
  const { profile, user } = await requireProfile();
  return (
    <>
      <PageHeader title="Settings" description="Your profile, sign-in details and privacy." />
      <div className="grid max-w-[860px] gap-[22px]">
        <Card>
          <h2 className="mb-4 text-[17px] font-semibold">Profile</h2>
          <ProfileForm fullName={profile.full_name} studentNumber={profile.student_number ?? ""} program={profile.program ?? ""} isStudent={profile.role === "student"} />
        </Card>
        <Card>
          <h2 className="mb-1 text-[17px] font-semibold">Sign-in</h2>
          <dl className="mb-4 grid gap-1 text-[13.5px]">
            <div className="flex gap-2">
              <dt className="text-ink-3">Email</dt>
              <dd className="font-semibold">{user.email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-ink-3">Role</dt>
              <dd className="font-semibold">{ROLE_LABEL[profile.role]}</dd>
            </div>
          </dl>
          <PasswordForm />
        </Card>
        <Card>
          <h2 className="mb-1 text-[17px] font-semibold">Privacy</h2>
          <p className="text-[14px] text-ink-2">
            Read what Sage keeps and who can see it in the{" "}
            <Link href="/privacy" className="font-bold text-jade-strong hover:underline">
              privacy notice
            </Link>
            . To download your data or delete your account, contact your LMS administrator.
          </p>
        </Card>
      </div>
    </>
  );
}
