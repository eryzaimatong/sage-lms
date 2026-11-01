-- Instructor invites: an administrator lists faculty emails; those accounts become instructors when they sign up.
-- Everyone else still starts as a student. The list lives outside the API's reach.

create table private.instructor_invites (
  email text primary key check (email = lower(email)),
  invited_at timestamptz not null default now()
);
alter table private.instructor_invites enable row level security;
revoke all on private.instructor_invites from public, anon, authenticated;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, student_number, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'student_number', ''),
    case when exists (select 1 from private.instructor_invites where email = lower(new.email))
         then 'instructor'::public.user_role else 'student'::public.user_role end
  );
  return new;
end;
$$;

-- To invite more faculty, run in the SQL editor:
--   insert into private.instructor_invites (email) values ('teacher@example.edu');
-- (If they already have an account, also: update public.profiles set role = 'instructor' where id = (select id from auth.users where email = '...');)
