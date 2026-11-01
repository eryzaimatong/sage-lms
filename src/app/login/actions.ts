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

  const asInstructor = formData.get("role") === "instructor";
  const fullName = String(formData.get("full_name") ?? "").trim();
  const studentNumber = asInstructor ? "" : String(formData.get("student_number") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!fullName || !email) return { error: `Enter your full name and ${asInstructor ? "faculty" : "campus"} email.` };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };

  const supabase = await createClient();
  // The role is never taken from the form: the database makes invited emails instructors and everyone else students.
  // This check only stops an uninvited instructor sign-up from quietly becoming a student account.
  if (asInstructor) {
    const { data: invited } = await supabase.rpc("instructor_invited", { p_email: email });
    if (!invited) return { error: "This email isn't on the instructor list yet. Ask your LMS administrator to invite it, or sign up as a student." };
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, student_number: studentNumber || null } },
  });
  if (error) return { error: error.message };

  return {
    notice: asInstructor
      ? "Instructor account created. Check your email to confirm it, then sign in."
      : "Account created. Check your email to confirm it, then sign in.",
  };
}

export async function signOut() {
  if (hasSupabaseEnv) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
