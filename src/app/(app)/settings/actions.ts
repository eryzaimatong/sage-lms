"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";

export type SettingsState = { error?: string; notice?: string };
const STUDENT_NUMBER = /^\d{4}-\d{5}-[A-Z]{2}-\d$/;

export async function updateProfile(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, profile } = await requireProfile();
  const fullName = String(formData.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  const program = String(formData.get("program") ?? "").trim() || null;
  const studentNumber = String(formData.get("student_number") ?? "").trim().toUpperCase() || null;

  if (!fullName || fullName.length > 80) return { error: "Enter your full name (up to 80 characters)." };
  if (profile.role === "student" && (!studentNumber || !STUDENT_NUMBER.test(studentNumber))) {
    return { error: "Enter your student number in the format 2024-01494-MN-0." };
  }
  if (program && program.length > 40) return { error: "Keep the program under 40 characters, like BSIT." };

  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, program, student_number: profile.role === "student" ? studentNumber : profile.student_number })
    .eq("id", profile.id);
  if (error) return { error: error.code === "23505" ? "Another account already uses that student number." : "Your profile couldn't be saved. Try again." };

  revalidatePath("/", "layout");
  return { notice: "Profile saved." };
}

export async function changePassword(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { supabase, user } = await requireProfile();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("new_password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) return { error: "Use at least 8 characters, including a letter and a number." };
  if (next !== confirm) return { error: "The new passwords don't match." };
  if (next === current) return { error: "Choose a password different from your current one." };

  // Confirm it's really them before changing the password.
  const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email!, password: current });
  if (authError) return { error: "Your current password isn't right." };

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: "The password couldn't be changed. Try again." };
  return { notice: "Password changed. Use it the next time you sign in." };
}
