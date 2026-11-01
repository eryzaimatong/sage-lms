"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

/** values: what the person typed (never the password), so a failed submit doesn't wipe the form. */
export type AuthState = { error?: string; notice?: string; values?: Record<string, string> };

const NOT_CONNECTED = "Sage isn't connected to its database yet. Add the Supabase keys to .env.local.";
// PUP-style student numbers, e.g. 2024-01494-MN-0.
const STUDENT_NUMBER = /^\d{4}-\d{5}-[A-Z]{2}-\d$/;

/** Where email links (confirm, reset) should send people back to: this deployment, not localhost. */
async function siteUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return process.env.NEXT_PUBLIC_SITE_URL ?? `${proto}://${host}`;
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabaseEnv) return { error: NOT_CONNECTED };

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const values = { email };
  if (!email || !password) return { error: "Enter your email and password.", values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Confirm your email first. Open the link Sage sent when you signed up, then sign in.", values };
    if (error.status === 429) return { error: "Too many sign-in attempts. Wait a few minutes and try again.", values };
    return { error: "That email and password don't match an account. Check both and try again.", values };
  }

  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabaseEnv) return { error: NOT_CONNECTED };

  const asInstructor = formData.get("role") === "instructor";
  const fullName = String(formData.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  const studentNumber = asInstructor ? "" : String(formData.get("student_number") ?? "").trim().toUpperCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = {
    role: asInstructor ? "instructor" : "student",
    full_name: fullName,
    student_number: studentNumber,
    email,
    consent: String(formData.get("consent") ?? ""),
  };
  const fail = (error: string): AuthState => ({ error, values });

  if (!fullName || !email) return fail(`Enter your full name and ${asInstructor ? "faculty" : "campus"} email.`);
  if (fullName.length > 80) return fail("Keep your name under 80 characters.");
  if (!asInstructor && !STUDENT_NUMBER.test(studentNumber)) return fail("Enter your student number in the format 2024-01494-MN-0.");
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return fail("Use a password with at least 8 characters, including a letter and a number.");
  }
  if (formData.get("consent") !== "on") return fail("Agree to the privacy notice to create an account.");

  // The role is never taken from the form: the database makes invited emails instructors and everyone else students.
  // This check only stops an uninvited instructor sign-up from quietly becoming a student account. It uses a clean,
  // signed-out client so a stale session cookie in the browser can't make it fail.
  if (asInstructor) {
    const { data: invited, error: checkError } = await createPublicClient().rpc("instructor_invited", { p_email: email });
    if (checkError) return fail("Sage couldn't check the instructor list just now. Try again in a moment.");
    if (!invited) return fail("This email isn't on the instructor list yet. Ask your LMS administrator to invite it, or sign up as a student.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, student_number: studentNumber || null },
      emailRedirectTo: `${await siteUrl()}/auth/callback`,
    },
  });
  if (error) {
    if (/database error/i.test(error.message)) return fail("That student number is already registered. Sign in instead, or check the number.");
    if (error.status === 429 || /rate limit/i.test(error.message)) return fail("Too many sign-ups right now. Wait a few minutes and try again.");
    if (/not authorized|invalid/i.test(error.message)) return fail("Sage couldn't send a confirmation email to that address. Check it, or ask the administrator.");
    return fail(error.message);
  }
  // Supabase answers an already-registered email with an empty identity list instead of an error.
  if (data.user && data.user.identities?.length === 0) return fail("An account with that email already exists. Sign in, or reset your password.");

  if (data.session) redirect("/dashboard");
  return {
    notice: `${asInstructor ? "Instructor account" : "Account"} created. We sent a confirmation link to ${email}. Open it, then sign in.`,
  };
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  if (!hasSupabaseEnv) return { error: NOT_CONNECTED };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Enter the email you signed up with." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await siteUrl()}/auth/callback?next=/reset-password` });
  if (error?.status === 429) return { error: "Too many requests. Wait a few minutes and try again." };
  // Same answer whether or not the account exists, so emails can't be probed.
  return { notice: `If ${email} has a Sage account, a reset link is on its way. It works once and expires in an hour.` };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { error: "Use at least 8 characters, including a letter and a number." };
  }
  if (password !== confirm) return { error: "The two passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message.includes("different") ? "Choose a password you haven't used here before." : "Your reset link expired. Request a new one." };
  redirect("/dashboard?notice=password");
}

export async function signOut() {
  if (hasSupabaseEnv) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
