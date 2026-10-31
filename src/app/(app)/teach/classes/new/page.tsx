import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateClassForm } from "@/app/(app)/courses/forms";
import { Icon } from "@/components/icon";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "New class" };

export default async function NewClassPage() {
  const { profile } = await requireProfile();
  if (profile.role === "student") redirect("/courses");

  return (
    <>
      <nav className="flex items-center gap-1.5 text-[13px] text-ink-3" aria-label="Breadcrumb">
        <Link href="/courses" className="font-semibold text-ink-2 hover:text-jade-strong">
          Classes
        </Link>
        <Icon name="chevron" size={14} className="-rotate-90" />
        <span>New class</span>
      </nav>
      <PageHeader title="Create a class" description="You become the instructor, and the class gets a code students use to join." />
      <Card className="max-w-[860px]">
        <CreateClassForm />
      </Card>
    </>
  );
}
