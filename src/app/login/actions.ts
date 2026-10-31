"use server";

import { redirect } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string };

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabaseEnv) return { error: "Sage isn't connected to its database yet. Add the Supabase keys to .env.local." };

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your campus email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match an account. Check both and try again." };

  redirect("/dashboard");
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabaseEnv) return { error: "Sage isn't connected to its database yet. Add the Supabase keys to .env.local." };

  const fullName = String(formData.get("full_name") ?? "").trim();
  const studentNumber = String(formData.get("student_number") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!fullName || !email) return { error: "Enter your full name and campus email." };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };

  const supabase = await createClient();
  // Role is never taken from the form. Every new account starts as a student; an admin promotes instructors.
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, student_number: studentNumber || null } },
  });
  if (error) return { error: error.message };

  return { notice: "Account created. Check your email to confirm it, then sign in." };
}

export async function signOut() {
  if (hasSupabaseEnv) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
