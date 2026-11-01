"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { FormMessage } from "@/components/auth-shell";
import { SelectField, TextField } from "@/components/form";
import { Button } from "@/components/ui";
import type { Role } from "@/lib/nav";
import { inviteUser, revokeInvite, setRole, type AdminState } from "./actions";

export function InviteForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(inviteUser, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.notice) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
        <TextField id="email" label="Email" type="email" placeholder="faculty@school.edu.ph" required />
        <SelectField id="role" label="Invite as" defaultValue="instructor">
          <option value="instructor">Instructor</option>
          <option value="admin">Administrator</option>
        </SelectField>
        <Button type="submit" disabled={pending}>
          {pending ? "Inviting…" : "Send invite"}
        </Button>
      </div>
      <FormMessage error={state.error} notice={state.notice} />
      <p className="text-xs text-ink-3">Invited people sign up normally and get their role automatically. Sage doesn&apos;t email them; share the sign-up link yourself.</p>
    </form>
  );
}

export function RevokeInvite({ email }: { email: string }) {
  const [msg, setMsg] = useState<AdminState>({});
  const [busy, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      {msg.error && <span className="text-xs text-red">{msg.error}</span>}
      <button type="button" disabled={busy} onClick={() => start(async () => setMsg(await revokeInvite(email)))} className="text-[12.5px] font-semibold text-ink-3 hover:text-red">
        {busy ? "Removing…" : "Remove invite"}
      </button>
    </span>
  );
}

export function RoleSelect({ userId, role, self }: { userId: string; role: Role; self: boolean }) {
  const [value, setValue] = useState(role);
  const [msg, setMsg] = useState<AdminState>({});
  const [busy, start] = useTransition();
  return (
    <span className="grid gap-1">
      <select
        aria-label="Role"
        value={value}
        disabled={busy}
        onChange={(e) => {
          const next = e.target.value as Role;
          const prev = value;
          setValue(next);
          start(async () => {
            const r = await setRole(userId, next);
            setMsg(r);
            if (r.error) setValue(prev);
          });
        }}
        className="rounded-sm border border-line-2 bg-surface px-2.5 py-1.5 text-[13px] outline-none focus:border-jade"
      >
        <option value="student">Student</option>
        <option value="instructor">Instructor</option>
        <option value="admin">Administrator</option>
      </select>
      {msg.error && <span className="max-w-[220px] text-xs text-red">{msg.error}</span>}
      {self && !msg.error && <span className="text-xs text-ink-3">You</span>}
    </span>
  );
}
