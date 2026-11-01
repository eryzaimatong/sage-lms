import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell>
      <div>
        <h2 className="text-[28px] font-semibold">Sign in</h2>
        <p className="text-ink-2">Students and instructors both sign in here. Sage opens the right view for your account.</p>
      </div>
      {!hasSupabaseEnv && (
        <p className="rounded-sm border border-gold/40 bg-gold-soft px-3 py-2.5 text-[13px] text-gold">
          Sage isn&apos;t connected to its database yet. Copy <code className="font-mono">.env.example</code> to{" "}
          <code className="font-mono">.env.local</code> and add the Supabase project URL and anon key.
        </p>
      )}
      <LoginForm />
      <p className="text-center text-[13px] text-ink-2">
        New to Sage?{" "}
        <Link href="/signup" className="font-bold text-jade-strong hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
