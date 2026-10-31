import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "./nav";
import { hasSupabaseEnv } from "./supabase/env";
import { createClient } from "./supabase/server";

export type Profile = {
  id: string;
  full_name: string;
  student_number: string | null;
  program: string | null;
  role: Role;
};

/** The signed-in person and their profile. Redirects to /login when signed out. */
export const requireProfile = cache(async () => {
  if (!hasSupabaseEnv) redirect("/login");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, student_number, program, role")
    .eq("id", user.id)
    .single<Profile>();
  if (!profile) redirect("/login?error=profile");

  return { supabase, user, profile };
});
