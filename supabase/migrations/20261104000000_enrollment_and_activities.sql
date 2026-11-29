-- Secure enrollment (passcodes, lockout, open/closed classes) and the database side of activities and quizzes.

-- ================================================================ enrollment security
alter table public.sections add column enrollment_open boolean not null default true;

-- Passcode hashes live outside the API's reach; only the security-definer functions below read them.
create table private.section_passcodes (
  section_id uuid primary key references public.sections (id) on delete cascade,
  passcode_hash text not null,
  updated_at timestamptz not null default now()
);

create table private.join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null
);
create index join_attempts_user_time_idx on private.join_attempts (user_id, attempted_at);

alter table private.section_passcodes enable row level security;
alter table private.join_attempts enable row level security;
revoke all on private.section_passcodes, private.join_attempts from public, anon, authenticated;

drop function public.join_section(text);

-- Returns {"course_id": ...} or {"error": "..."} instead of raising, so failed attempts are recorded for the lockout.
create function public.join_section(p_code text, p_passcode text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_section public.sections%rowtype;
  v_hash text;
  v_fails int;
begin
  if v_uid is null then
    return jsonb_build_object('error', 'Sign in to join a class.');
  end if;

  select count(*) into v_fails from private.join_attempts
   where user_id = v_uid and not succeeded and attempted_at > now() - interval '15 minutes';
  if v_fails >= 5 then
    return jsonb_build_object('error', 'Too many wrong tries. Wait 15 minutes, then try again.');
  end if;

  select * into v_section from public.sections where join_code = upper(trim(p_code));
  if found then
    select passcode_hash into v_hash from private.section_passcodes where section_id = v_section.id;
  end if;

  -- Same answer for an unknown code and a wrong passcode, so codes can't be probed.
  if v_hash is null or v_hash <> extensions.crypt(coalesce(p_passcode, ''), v_hash) then
    insert into private.join_attempts (user_id, succeeded) values (v_uid, false);
    return jsonb_build_object('error', 'That class code and passcode don''t match. Check both with your instructor.');
  end if;

  if v_section.instructor_id = v_uid then
    return jsonb_build_object('error', 'You already teach this class.');
  end if;
  if not v_section.enrollment_open
     and not exists (select 1 from public.enrollments where section_id = v_section.id and student_id = v_uid) then
    return jsonb_build_object('error', 'This class isn''t accepting new students right now. Ask your instructor to open it.');
  end if;

  insert into public.enrollments (section_id, student_id) values (v_section.id, v_uid) on conflict do nothing;
  insert into private.join_attempts (user_id, succeeded) values (v_uid, true);
  return jsonb_build_object('course_id', v_section.course_id);
end;
$$;

create function public.set_section_passcode(p_section uuid, p_passcode text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_course uuid;
begin
  select course_id into v_course from public.sections where id = p_section;
  if v_course is null or not private.teaches_course(v_course) then
    raise exception 'Only this class''s instructor can change its passcode.';
  end if;
  if length(coalesce(trim(p_passcode), '')) < 6 then
    raise exception 'Use a passcode with at least 6 characters.';
  end if;
  insert into private.section_passcodes (section_id, passcode_hash)
  values (p_section, extensions.crypt(trim(p_passcode), extensions.gen_salt('bf')))
  on conflict (section_id) do update set passcode_hash = excluded.passcode_hash, updated_at = now();
end;
$$;

create function public.section_has_passcode(p_section uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from private.section_passcodes where section_id = p_section)
$$;

create function public.regenerate_join_code(p_section uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_course uuid;
  v_code text;
begin
  select course_id into v_course from public.sections where id = p_section;
  if v_course is null or not private.teaches_course(v_course) then
    raise exception 'Only this class''s instructor can change its code.';
  end if;
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.sections where join_code = v_code);
  end loop;
  update public.sections set join_code = v_code where id = p_section;
  return v_code;
end;
$$;

-- create_class now requires the passcode students will use.
drop function public.create_class(text, text, text, numeric, text, text, text);
create function public.create_class(p_code text, p_title text, p_description text, p_units numeric,
                                    p_section text, p_schedule text, p_room text, p_passcode text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_course uuid;
  v_section uuid;
begin
  if private.my_role() not in ('instructor', 'admin') then
    raise exception 'Only instructors can create classes.';
  end if;
  if length(coalesce(trim(p_passcode), '')) < 6 then
    raise exception 'Use a class passcode with at least 6 characters.';
  end if;

  insert into public.courses (code, title, description, units, created_by)
  values (upper(trim(p_code)), trim(p_title), nullif(trim(p_description), ''), coalesce(p_units, 3), auth.uid())
  on conflict (code) do nothing
  returning id into v_course;

  if v_course is null then
    select id into v_course from public.courses where code = upper(trim(p_code));
    if not private.teaches_course(v_course) and exists (select 1 from public.sections where course_id = v_course and instructor_id is not null) then
      raise exception 'Another instructor already runs %. Ask them to add your section.', upper(trim(p_code));
    end if;
  end if;

  update public.sections
     set instructor_id = auth.uid(),
         schedule = coalesce(nullif(trim(p_schedule), ''), schedule),
         room = coalesce(nullif(trim(p_room), ''), room)
   where course_id = v_course and name = trim(p_section) and instructor_id is null
  returning id into v_section;
  if v_section is null then
    insert into public.sections (course_id, name, instructor_id, schedule, room)
    values (v_course, trim(p_section), auth.uid(), nullif(trim(p_schedule), ''), nullif(trim(p_room), ''))
    returning id into v_section;
  end if;

  insert into private.section_passcodes (section_id, passcode_hash)
  values (v_section, extensions.crypt(trim(p_passcode), extensions.gen_salt('bf')))
  on conflict (section_id) do update set passcode_hash = excluded.passcode_hash, updated_at = now();

  return v_course;
end;
$$;

-- ================================================================ activities and quizzes
alter table public.submissions add column body text, add column started_at timestamptz;

-- Students create and edit their own assignment/lab/discussion work; quizzes only go through start_quiz/submit_quiz.
drop policy "submissions: student creates own" on public.submissions;
create policy "submissions: student creates own" on public.submissions for insert to authenticated with check (
  student_id = (select auth.uid()) and status in ('draft', 'submitted') and score is null
  and private.enrolled_in_course(private.activity_course(activity_id))
  and (select a.type from public.activities a where a.id = activity_id) <> 'quiz'
);
drop policy "submissions: student edits until graded" on public.submissions;
create policy "submissions: student edits until graded" on public.submissions for update to authenticated
  using (student_id = (select auth.uid()) and status in ('draft', 'submitted'))
  with check (
    student_id = (select auth.uid()) and status in ('draft', 'submitted') and score is null and graded_by is null
    and (select a.type from public.activities a where a.id = activity_id) <> 'quiz'
  );

-- Starts (or resumes) a quiz attempt and records when the clock started.
create function public.start_quiz(p_activity uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_act public.activities%rowtype;
  v_sub public.submissions%rowtype;
begin
  select * into v_act from public.activities where id = p_activity;
  if v_act.id is null or v_act.type <> 'quiz' or v_act.published_at is null or v_act.published_at > now()
     or not private.enrolled_in_course(v_act.course_id) then
    raise exception 'This quiz isn''t available to you.';
  end if;

  insert into public.submissions (activity_id, student_id, status, started_at)
  values (p_activity, auth.uid(), 'draft', now())
  on conflict (activity_id, student_id) do nothing;

  select * into v_sub from public.submissions where activity_id = p_activity and student_id = auth.uid();
  return jsonb_build_object('started_at', v_sub.started_at, 'status', v_sub.status, 'time_limit_minutes', v_act.time_limit_minutes);
end;
$$;

-- Grades a quiz on the server. Answers arriving after the time limit (plus a minute of grace) are not counted.
create or replace function public.submit_quiz(p_activity_id uuid, p_answers jsonb) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  v_act public.activities%rowtype;
  v_sub public.submissions%rowtype;
  v_score numeric := 0;
  v_late boolean;
begin
  select * into v_act from public.activities where id = p_activity_id;
  if v_act.id is null or v_act.type <> 'quiz' or not private.enrolled_in_course(v_act.course_id) then
    raise exception 'You are not enrolled in this course';
  end if;

  select * into v_sub from public.submissions where activity_id = p_activity_id and student_id = auth.uid();
  if v_sub.id is null then
    raise exception 'Start the quiz before submitting it';
  end if;
  if v_sub.status <> 'draft' then
    raise exception 'This quiz was already submitted';
  end if;

  v_late := v_act.time_limit_minutes is not null
            and now() > v_sub.started_at + make_interval(mins => v_act.time_limit_minutes + 1);

  if not v_late then
    insert into public.quiz_responses (submission_id, question_id, choice_index)
    select v_sub.id, q.id, (p_answers ->> q.id::text)::int
    from public.quiz_questions q
    where q.activity_id = p_activity_id and p_answers ? q.id::text
    on conflict (submission_id, question_id) do update set choice_index = excluded.choice_index;
  end if;

  select coalesce(sum(q.points), 0) into v_score
  from public.quiz_questions q
  join public.quiz_answer_keys k on k.question_id = q.id
  join public.quiz_responses r on r.question_id = q.id and r.submission_id = v_sub.id
  where q.activity_id = p_activity_id and r.choice_index = k.answer_index;

  update public.submissions
     set score = v_score, status = 'graded', submitted_at = now(), graded_at = now()
   where id = v_sub.id;
  return v_score;
end;
$$;

-- After a quiz is graded, the student may see the key; instructors always may.
create function public.quiz_review(p_activity uuid, p_student uuid default null)
returns table (question_id uuid, "position" int, prompt text, options jsonb, points int, choice_index int, answer_index int, explanation text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_student uuid := coalesce(p_student, auth.uid());
  v_course uuid := private.activity_course(p_activity);
begin
  if not (private.teaches_course(v_course)
          or (v_student = auth.uid() and exists (
                select 1 from public.submissions s where s.activity_id = p_activity and s.student_id = auth.uid() and s.status in ('graded', 'returned')))) then
    raise exception 'The answer key opens after you submit the quiz.';
  end if;
  return query
    select q.id, q.position, q.prompt, q.options, q.points, r.choice_index, k.answer_index, k.explanation
    from public.quiz_questions q
    left join public.quiz_answer_keys k on k.question_id = q.id
    left join public.submissions s on s.activity_id = p_activity and s.student_id = v_student
    left join public.quiz_responses r on r.submission_id = s.id and r.question_id = q.id
    where q.activity_id = p_activity
    order by q.position;
end;
$$;

revoke execute on function public.join_section(text, text), public.set_section_passcode(uuid, text), public.section_has_passcode(uuid),
  public.regenerate_join_code(uuid), public.create_class(text, text, text, numeric, text, text, text, text),
  public.start_quiz(uuid), public.quiz_review(uuid, uuid) from public, anon;
grant execute on function public.join_section(text, text), public.set_section_passcode(uuid, text), public.section_has_passcode(uuid),
  public.regenerate_join_code(uuid), public.create_class(text, text, text, numeric, text, text, text, text),
  public.start_quiz(uuid), public.quiz_review(uuid, uuid) to authenticated;

-- ================================================================ demo content
-- Every seeded class gets a random passcode that nobody knows, so it stays closed until its instructor sets one
-- (course page, People tab, Change passcode). INTE 301 Quiz 1 also gets its five questions below.
insert into private.section_passcodes (section_id, passcode_hash)
select id, extensions.crypt(encode(extensions.gen_random_bytes(12), 'hex'), extensions.gen_salt('bf')) from public.sections
on conflict (section_id) do nothing;

do $$
declare
  v_quiz uuid;
  q uuid;
  r record;
begin
  select a.id into v_quiz from public.activities a join public.courses c on c.id = a.course_id
   where c.code = 'INTE 301' and a.type = 'quiz' and a.title like 'Quiz 1%';
  if v_quiz is null then return; end if;
  for r in
    select * from (values
      (1, 'Six systems are connected point-to-point so each one talks directly to every other. How many integration links are needed?',
          '["6","12","15","30"]'::jsonb, 2, 'n(n−1)/2 = 6×5/2 = 15 links.'),
      (2, 'Which integration style lets systems exchange data asynchronously through channels?',
          '["File transfer","Shared database","Remote procedure invocation","Messaging"]'::jsonb, 3, 'Messaging decouples sender and receiver in time through channels.'),
      (3, 'What is the main drawback of shared-database integration?',
          '["Data is always stale","Every system is tied to one common schema","It cannot handle more than two systems","It requires a message broker"]'::jsonb, 1, 'A schema change ripples into every application that reads the table.'),
      (4, 'Why does a hub-and-spoke design need fewer links than point-to-point?',
          '["Each system connects once, to a central broker","It removes the need for data formats","It only works with cloud systems","Systems share a single database"]'::jsonb, 0, 'n systems need only n links to the hub.'),
      (5, 'Which of these is an example of file-transfer integration?',
          '["A REST call from the portal to the cashier API","A nightly CSV export of final grades from the LMS to the Registrar","Two apps reading the same student table","A message queue between enrollment and billing"]'::jsonb, 1, 'Batch files exchanged on a schedule are the classic file-transfer style.')
    ) as t(pos, prompt, options, answer, why)
  loop
    insert into public.quiz_questions (activity_id, position, prompt, options, points)
    values (v_quiz, r.pos, r.prompt, r.options, 4) returning id into q;
    insert into public.quiz_answer_keys (question_id, answer_index, explanation) values (q, r.answer, r.why);
  end loop;
end;
$$;
