"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage } from "@/components/auth-shell";
import { Button } from "@/components/ui";
import { signUp, type AuthState } from "../login/actions";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  const [role, setRole] = useState<"student" | "instructor">("student");
  const instructor = role === "instructor";

  return (
    <form action={action} className="grid gap-[18px]">
      <div>
        <h2 className="text-[28px] font-semibold">Create your account</h2>
        <p className="text-ink-2">
          {instructor ? "Use the faculty email your LMS administrator invited." : "Use your campus email. You'll join classes with the codes your instructors give you."}
        </p>
      </div>

      <div role="radiogroup" aria-label="I am a" className="grid grid-cols-2 gap-1 rounded-sm border border-line bg-surface-2 p-1">
        {(["student", "instructor"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            onClick={() => setRole(r)}
            className={`rounded-[9px] py-2.5 font-semibold capitalize transition ${role === r ? "bg-surface text-ink shadow-card" : "text-ink-2 hover:text-ink"}`}
          >
            {r}
          </button>
        ))}
      </div>
      <input type="hidden" name="role" value={role} />

      <FormMessage error={state.error} notice={state.notice} />
      <Field id="full_name" label="Full name" autoComplete="name" required />
      {!instructor && <Field id="student_number" label="Student number" placeholder="2024-01494-MN-0" />}
      <Field id="email" label={instructor ? "Faculty email" : "Campus email"} type="email" autoComplete="email" required />
      <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={8} required />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : instructor ? "Create instructor account" : "Create student account"}
      </Button>
    </form>
  );
}
