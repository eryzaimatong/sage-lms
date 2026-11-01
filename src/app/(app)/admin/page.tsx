import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { initials } from "@/lib/course";
import type { Role } from "@/lib/nav";
import { formatDue } from "@/lib/queries";
import { InviteForm, RevokeInvite, RoleSelect } from "./forms";

export const metadata: Metadata = { title: "Administration" };

type UserRow = { id: string; full_name: string; email: string; student_number: string | null; role: Role; created_at: string; last_sign_in_at: string | null; confirmed: boolean };
type InviteRow = { email: string; role: Role; invited_at: string; signed_up: boolean };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "admin") redirect("/dashboard");
  const { q = "", role = "all" } = await searchParams;

  const [usersRes, invitesRes, { count: courseCount }, { count: sectionCount }] = await Promise.all([
    supabase.rpc("admin_list_users"),
    supabase.rpc("admin_list_invites"),
    supabase.from("courses").select("id", { count: "exact", head: true }),
    supabase.from("sections").select("id", { count: "exact", head: true }),
  ]);

  const all = (usersRes.data as UserRow[] | null) ?? [];
  const invites = invitesRes.data as InviteRow[] | null;
  const term = q.trim().toLowerCase();
  const shown = all.filter(
    (u) => (role === "all" || u.role === role) && (!term || `${u.full_name} ${u.email} ${u.student_number ?? ""}`.toLowerCase().includes(term)),
  );
  const count = (r: Role) => all.filter((u) => u.role === r).length;

  return (
    <>
      <PageHeader title="Administration" description="Manage accounts, roles and instructor invites." />

      <div className="grid grid-cols-2 gap-3.5 min-[900px]:grid-cols-5">
        {[
          ["Students", count("student")],
          ["Instructors", count("instructor")],
          ["Administrators", count("admin")],
          ["Courses", courseCount ?? 0],
          ["Classes", sectionCount ?? 0],
        ].map(([label, n]) => (
          <div key={label} className="rounded-md border border-line bg-surface p-4">
            <b className="block font-display text-2xl">{n}</b>
            <span className="text-[12.5px] text-ink-3">{label}</span>
          </div>
        ))}
      </div>

      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Invite instructors and administrators</h2>
        <InviteForm />
        {!!invites?.length && (
          <ul className="mt-4 grid">
            {invites.map((i) => (
              <li key={i.email} className="flex flex-wrap items-center gap-3 border-t border-line py-2.5">
                <span className="min-w-0 flex-1 truncate font-semibold">{i.email}</span>
                <span className="rounded-full bg-surface-2 px-2.5 py-[3px] text-xs font-semibold capitalize text-ink-2">{i.role === "admin" ? "Administrator" : "Instructor"}</span>
                <span className={`text-xs font-semibold ${i.signed_up ? "text-jade-strong" : "text-gold"}`}>{i.signed_up ? "Signed up" : "Not signed up yet"}</span>
                <RevokeInvite email={i.email} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-[17px] font-semibold">
            Accounts <span className="font-mono text-[13px] font-normal text-ink-3">{shown.length}</span>
          </h2>
          <form className="flex flex-wrap gap-2" role="search">
            <label htmlFor="admin-q" className="sr-only">
              Search accounts
            </label>
            <input id="admin-q" name="q" defaultValue={q} placeholder="Name, email or student no." className="rounded-sm border border-line-2 bg-surface px-3 py-2 text-[13px] outline-none focus:border-jade" />
            <label htmlFor="admin-role" className="sr-only">
              Role
            </label>
            <select id="admin-role" name="role" defaultValue={role} className="rounded-sm border border-line-2 bg-surface px-2.5 py-2 text-[13px]">
              <option value="all">All roles</option>
              <option value="student">Students</option>
              <option value="instructor">Instructors</option>
              <option value="admin">Administrators</option>
            </select>
            <button type="submit" className="rounded-sm border border-line-2 bg-surface px-3 py-2 text-[13px] font-semibold hover:border-jade">
              Filter
            </button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
            <thead>
              <tr className="bg-surface-2 text-left text-[11.5px] uppercase tracking-[0.06em] text-ink-3">
                <th className="px-3 py-2.5 font-bold">Name</th>
                <th className="px-3 py-2.5 font-bold">Email</th>
                <th className="px-3 py-2.5 font-bold">Student no.</th>
                <th className="px-3 py-2.5 font-bold">Last sign-in</th>
                <th className="px-3 py-2.5 font-bold">Role</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-2.5">
                      <span className="grid size-7 flex-none place-items-center rounded-md bg-gradient-to-br from-[#14b190] to-[#0d3a39] text-[10px] font-bold text-white">{initials(u.full_name)}</span>
                      <b>{u.full_name}</b>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    {u.email}
                    {!u.confirmed && <span className="ml-1.5 text-xs font-semibold text-gold">unconfirmed</span>}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12.5px]">{u.student_number ?? "—"}</td>
                  <td className="px-3 py-2.5">{u.last_sign_in_at ? formatDue(u.last_sign_in_at) : "Never"}</td>
                  <td className="px-3 py-2.5">
                    <RoleSelect userId={u.id} role={u.role} self={u.id === profile.id} />
                  </td>
                </tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-ink-3">
                    No accounts match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
