"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { signUp, type AuthState } from "../login/actions";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  return (
    <form action={action} className="grid gap-[18px]">
      <FormMessage error={state.error} notice={state.notice} />
      <Field id="full_name" label="Full name" autoComplete="name" required />
      <Field id="student_number" label="Student number" placeholder="2023-00347-MN-0" />
      <Field id="email" label="Campus email" type="email" autoComplete="email" required />
      <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={8} required />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
