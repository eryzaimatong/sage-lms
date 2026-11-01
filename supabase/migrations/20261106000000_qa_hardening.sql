-- QA hardening: section-level visibility, tighter profile access, quizzes that close, upload limits,
-- and administrator tools for managing users and instructor invites.

-- ================================================================ section-level visibility
-- An activity linked to specific sections is only for students in those sections.
create function private.assigned_to_me(p_activity uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.activity_sections where activity_id = p_activity)
      or exists (
        select 1 from public.activity_sections a
        join public.enrollments e on e.section_id = a.section_id
        where a.activity_id = p_activity and e.student_id = auth.uid()
      )
$$;
grant execute on function private.assigned_to_me(uuid) to authenticated;

drop policy "activities: read published" on public.activities;
create policy "activities: read published" on public.activities for select to authenticated using (
  private.teaches_course(course_id)
  or (private.enrolled_in_course(course_id) and published_at <= now() and private.assigned_to_me(id))
);

drop policy "submissions: student creates own" on public.submissions;
create policy "submissions: student creates own" on public.submissions for insert to authenticated with check (
  student_id = (select auth.uid()) and status in ('draft', 'submitted') and score is null
  and private.enrolled_in_course(private.activity_course(activity_id))
  and private.assigned_to_me(activity_id)
  and (select a.type from public.activities a where a.id = activity_id) <> 'quiz'
);

-- Announcements sent to one section are only for that section.
drop policy "announcements: members read" on public.announcements;
create policy "announcements: members read" on public.announcements for select to authenticated using (
  private.teaches_course(course_id)
  or (private.enrolled_in_course(course_id) and (
        section_id is null
        or exists (select 1 from public.enrollments e where e.section_id = announcements.section_id and e.student_id = (select auth.uid()))
  ))
);

-- ================================================================ profiles: need-to-know only
-- Instructors see their own students and co-instructors, not every account in the system.
drop policy "profiles: read self and classmates" on public.profiles;
create policy "profiles: read self and classmates" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or private.my_role() = 'admin'
  -- instructors: students enrolled in a section they teach
  or exists (
    select 1 from public.enrollments e join public.sections s on s.id = e.section_id
    where e.student_id = profiles.id and s.instructor_id = (select auth.uid())
  )
  -- anyone: instructors of courses they belong to (co-instructors included)
  or exists (select 1 from public.sections s where s.instructor_id = profiles.id and private.can_view_course(s.course_id))
  -- students: classmates in the same section
  or exists (
    select 1 from public.enrollments me join public.enrollments other on other.section_id = me.section_id
    where me.student_id = (select auth.uid()) and other.student_id = profiles.id
  )
);

-- ================================================================ quizzes close at the due time
create or replace function public.start_quiz(p_activity uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_act public.activities%rowtype;
  v_sub public.submissions%rowtype;
begin
  select * into v_act from public.activities where id = p_activity;
  if v_act.id is null or v_act.type <> 'quiz' or v_act.published_at is null or v_act.published_at > now()
     or not private.enrolled_in_course(v_act.course_id) or not private.assigned_to_me(p_activity) then
    raise exception 'This quiz isn''t available to you.';
  end if;

  select * into v_sub from public.submissions where activity_id = p_activity and student_id = auth.uid();
  if v_sub.id is null then
    if v_act.due_at is not null and now() > v_act.due_at then
      raise exception 'This quiz closed at its due time.';
    end if;
    insert into public.submissions (activity_id, student_id, status, started_at)
    values (p_activity, auth.uid(), 'draft', now())
    returning * into v_sub;
  end if;

  return jsonb_build_object('started_at', v_sub.started_at, 'status', v_sub.status, 'time_limit_minutes', v_act.time_limit_minutes);
end;
$$;

-- ================================================================ upload limits
update storage.buckets
   set file_size_limit = 52428800, -- 50 MB
       allowed_mime_types = array[
         'application/pdf',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation',
         'application/vnd.ms-powerpoint'
       ]
 where id = 'materials';
update storage.buckets set file_size_limit = 26214400 where id = 'submissions'; -- 25 MB

-- ================================================================ administrator tools
alter table private.instructor_invites
  add column role public.user_role not null default 'instructor' check (role in ('instructor', 'admin'));

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, student_number, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'student_number', ''),
    coalesce((select role from private.instructor_invites where email = lower(new.email)), 'student'::public.user_role)
  );
  return new;
end;
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if private.my_role() is distinct from 'admin' then
    raise exception 'Only administrators can do this.';
  end if;
end;
$$;

create function public.admin_list_users()
returns table (id uuid, full_name text, email text, student_number text, role public.user_role, created_at timestamptz, last_sign_in_at timestamptz, confirmed boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform private.require_admin();
  return query
    select p.id, p.full_name, u.email::text, p.student_number, p.role, p.created_at, u.last_sign_in_at, u.email_confirmed_at is not null
    from public.profiles p join auth.users u on u.id = p.id
    order by p.role desc, p.full_name;
end;
$$;

create function public.admin_list_invites()
returns table (email text, role public.user_role, invited_at timestamptz, signed_up boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  perform private.require_admin();
  return query
    select i.email, i.role, i.invited_at, exists (select 1 from auth.users u where lower(u.email) = i.email)
    from private.instructor_invites i
    order by i.invited_at desc;
end;
$$;

-- Invites an instructor or admin. If they already have an account, their role changes now.
create function public.admin_invite(p_email text, p_role public.user_role) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(p_email));
begin
  perform private.require_admin();
  if p_role not in ('instructor', 'admin') then
    raise exception 'Invites are for instructors and administrators.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  insert into private.instructor_invites (email, role) values (v_email, p_role)
  on conflict (email) do update set role = excluded.role, invited_at = now();
  update public.profiles set role = p_role where id = (select u.id from auth.users u where lower(u.email) = v_email);
end;
$$;

create function public.admin_revoke_invite(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.require_admin();
  delete from private.instructor_invites where email = lower(trim(p_email));
end;
$$;

create function public.admin_set_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform private.require_admin();
  if p_role <> 'admin' and exists (select 1 from public.profiles where id = p_user and role = 'admin')
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'Sage needs at least one administrator. Make someone else an administrator first.';
  end if;
  update public.profiles set role = p_role where id = p_user;
end;
$$;

revoke execute on function public.admin_list_users(), public.admin_list_invites(), public.admin_invite(text, public.user_role),
  public.admin_revoke_invite(text), public.admin_set_role(uuid, public.user_role) from public, anon;
grant execute on function public.admin_list_users(), public.admin_list_invites(), public.admin_invite(text, public.user_role),
  public.admin_revoke_invite(text), public.admin_set_role(uuid, public.user_role) to authenticated;
revoke execute on function private.require_admin() from public, anon;
grant execute on function private.require_admin() to authenticated;
