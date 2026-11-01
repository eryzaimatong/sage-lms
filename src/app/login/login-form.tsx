"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { signIn, type AuthState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  const [show, setShow] = useState(false);

  return (
    <form action={action} className="grid gap-[18px]">
      <FormMessage error={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="email" label="Email" type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <div className="grid gap-1.5">
        <Field id="password" label="Password" type={show ? "text" : "password"} autoComplete="current-password" required />
        <div className="flex items-center justify-between text-[13px]">
          <label className="flex items-center gap-2 text-ink-2">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="size-4 accent-[var(--jade)]" />
            Show password
          </label>
          <Link href="/forgot-password" className="font-bold text-jade-strong hover:underline">
            Forgot password?
          </Link>
        </div>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
