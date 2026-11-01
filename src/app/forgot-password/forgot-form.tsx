"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { requestPasswordReset, type AuthState } from "../login/actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});
  return (
    <form action={action} className="grid gap-[18px]">
      <FormMessage error={state.error} notice={state.notice} />
      <Field id="email" label="Email" type="email" autoComplete="email" required />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
