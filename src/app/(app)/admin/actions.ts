"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import type { Role } from "@/lib/nav";

export type AdminState = { error?: string; notice?: string };

const clean = (msg: string) => msg.replace(/^.*?ERROR:\s*/, "");

export async function inviteUser(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = formData.get("role") === "admin" ? "admin" : "instructor";
  if (!email) return { error: "Enter the email to invite." };

  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("admin_invite", { p_email: email, p_role: role });
  if (error) return { error: clean(error.message) };
  revalidatePath("/admin");
  return { notice: `${email} is invited as ${role === "admin" ? "an administrator" : "an instructor"}. If they already have an account, it's updated now.` };
}

export async function revokeInvite(email: string): Promise<AdminState> {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("admin_revoke_invite", { p_email: email });
  if (error) return { error: clean(error.message) };
  revalidatePath("/admin");
  return { notice: `Invite for ${email} removed. An existing account keeps its current role.` };
}

export async function setRole(userId: string, role: Role): Promise<AdminState> {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("admin_set_role", { p_user: userId, p_role: role });
  if (error) return { error: clean(error.message) };
  revalidatePath("/admin");
  return { notice: "Role updated." };
}
