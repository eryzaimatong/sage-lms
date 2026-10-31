import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell>
      <div>
        <h2 className="text-[28px] font-semibold">Create a student account</h2>
        <p className="text-ink-2">Instructors are added by the LMS administrator.</p>
      </div>
      <SignupForm />
      <p className="text-center text-[13px] text-ink-2">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-jade-strong hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
