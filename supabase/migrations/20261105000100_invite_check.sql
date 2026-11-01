-- Lets the sign-up form confirm an instructor email was invited before creating the account.
-- Returns only true/false for the exact email given; the invite list itself stays unreadable.
create function public.instructor_invited(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from private.instructor_invites where email = lower(trim(p_email)))
$$;

revoke execute on function public.instructor_invited(text) from public;
grant execute on function public.instructor_invited(text) to anon, authenticated;
