import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthShell>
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
