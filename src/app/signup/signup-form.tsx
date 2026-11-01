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
      <Field id="full_name" label="Full name" autoComplete="name" required defaultValue={state.values?.full_name} />
      {!instructor && (
        <Field
          id="student_number"
          label="Student number"
          placeholder="2024-01494-MN-0"
          required
          pattern="\d{4}-\d{5}-[A-Za-z]{2}-\d"
          title="Format: 2024-01494-MN-0"
          autoComplete="off"
          defaultValue={state.values?.student_number}
        />
      )}
      <Field id="email" label={instructor ? "Faculty email" : "Campus email"} type="email" autoComplete="email" required defaultValue={state.values?.email} />
      <div className="grid gap-1.5">
        <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={8} required />
        <p className="text-xs text-ink-3">At least 8 characters, with a letter and a number.</p>
      </div>
      <label className="flex items-start gap-2.5 text-[13px] text-ink-2">
        <input type="checkbox" name="consent" required defaultChecked={state.values?.consent === "on"} className="mt-0.5 size-4 flex-none accent-[var(--jade)]" />
        <span>
          I agree to the{" "}
          <a href="/privacy" target="_blank" className="font-bold text-jade-strong hover:underline">
            privacy notice
          </a>{" "}
          and allow Sage to process my name, {instructor ? "" : "student number, "}email and coursework for my classes.
        </span>
      </label>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating account…" : instructor ? "Create instructor account" : "Create student account"}
      </Button>
    </form>
  );
}
