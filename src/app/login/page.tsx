import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, FormMessage } from "@/components/auth-shell";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, string> = {
  link: "That link expired or was already used. Sign in, or request a new password reset link.",
  profile: "Your account is missing its Sage profile. Ask the administrator to check it.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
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
      {error && MESSAGES[error] && <FormMessage error={MESSAGES[error]} />}
      {next && !error && <p className="rounded-sm bg-surface-2 px-3 py-2.5 text-[13px] text-ink-2">Sign in to continue to that page.</p>}
      <LoginForm next={next} />
      <p className="text-center text-[13px] text-ink-2">
        New to Sage?{" "}
        <Link href="/signup" className="font-bold text-jade-strong hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
