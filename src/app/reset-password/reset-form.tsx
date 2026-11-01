"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { updatePassword, type AuthState } from "../login/actions";

export function ResetForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, {});
  return (
    <form action={action} className="grid gap-[18px]">
      <FormMessage error={state.error} />
      <Field id="password" label="New password" type="password" autoComplete="new-password" minLength={8} required />
      <Field id="confirm" label="Type it again" type="password" autoComplete="new-password" minLength={8} required />
      <p className="-mt-2 text-xs text-ink-3">At least 8 characters, with a letter and a number.</p>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
