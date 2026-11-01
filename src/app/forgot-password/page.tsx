import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <div>
        <h2 className="text-[28px] font-semibold">Reset your password</h2>
        <p className="text-ink-2">Enter the email you signed up with. We&apos;ll send a link to set a new password.</p>
      </div>
      <ForgotForm />
      <p className="text-center text-[13px] text-ink-2">
        Remembered it?{" "}
        <Link href="/login" className="font-bold text-jade-strong hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
