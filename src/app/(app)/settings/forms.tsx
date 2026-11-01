"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage } from "@/components/auth-shell";
import { TextField } from "@/components/form";
import { Button } from "@/components/ui";
import { changePassword, updateProfile, type SettingsState } from "./actions";

export function ProfileForm({ fullName, studentNumber, program, isStudent }: { fullName: string; studentNumber: string; program: string; isStudent: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateProfile, {});
  return (
    <form action={action} className="grid gap-4">
      <TextField id="full_name" label="Full name" defaultValue={fullName} autoComplete="name" required />
      {isStudent && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="student_number" label="Student number" defaultValue={studentNumber} placeholder="2024-01494-MN-0" required />
          <TextField id="program" label="Program and year" defaultValue={program} placeholder="BSIT 3-1" />
        </div>
      )}
      <FormMessage error={state.error} notice={state.notice} />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(changePassword, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.notice) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4">
      <TextField id="current" label="Current password" type="password" autoComplete="current-password" required />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="new_password" label="New password" type="password" autoComplete="new-password" minLength={8} required />
        <TextField id="confirm" label="Type it again" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <p className="-mt-2 text-xs text-ink-3">At least 8 characters, with a letter and a number.</p>
      <FormMessage error={state.error} notice={state.notice} />
      <div className="flex justify-end">
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
