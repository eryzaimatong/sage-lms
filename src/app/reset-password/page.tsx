import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { createClient } from "@/lib/supabase/server";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  // Reached from the emailed link, which signs the person in first via /auth/callback.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=link");

  return (
    <AuthShell>
      <div>
        <h2 className="text-[28px] font-semibold">Set a new password</h2>
        <p className="text-ink-2">For {user.email}. You&apos;ll stay signed in afterwards.</p>
      </div>
      <ResetForm />
    </AuthShell>
  );
}
