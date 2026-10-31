-- Sage LMS: initial schema.
-- Every table has row-level security. Students see only the courses they're enrolled in and their own work;
-- instructors see the courses they teach and their students' work.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- types
create type public.user_role as enum ('student', 'instructor', 'admin');
create type public.material_kind as enum ('slides', 'reading', 'video', 'link');
create type public.activity_type as enum ('assignment', 'quiz', 'lab', 'discussion');
create type public.submission_status as enum ('draft', 'submitted', 'graded', 'returned');

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  student_number text unique,
  program text,
  role public.user_role not null default 'student',
  created_at timestamptz not null default now()
);

-- New accounts always start as students. Only an admin (or the SQL editor) can promote someone.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, student_number)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    nullif(new.raw_user_meta_data ->> 'student_number', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- courses
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text,
  units numeric(3, 1) not null default 3,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  name text not null,                -- e.g. BSIT 3-1
  term text not null default '2026-2027 1st Sem',
  instructor_id uuid references public.profiles (id),
  schedule text,                     -- e.g. Mon & Thu · 1:00–2:30 PM
  room text,
  unique (course_id, name, term)
);

create table public.enrollments (
  section_id uuid not null references public.sections (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (section_id, student_id)
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position int not null default 0,
  title text not null,
  opens_at timestamptz
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  kind public.material_kind not null,
  title text not null,
  storage_path text,                 -- original upload in the "materials" bucket
  pdf_path text,                     -- converted PDF that the slide viewer renders
  slide_count int,
  speaker_notes jsonb,               -- array of strings, one per slide
  url text,                          -- for video/link materials
  allow_download boolean not null default true,
  position int not null default 0,
  published_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  section_id uuid references public.sections (id) on delete cascade,  -- null = all sections
  author_id uuid not null references public.profiles (id),
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- activities
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  module_id uuid references public.modules (id) on delete set null,
  type public.activity_type not null,
  title text not null,
  instructions text,
  points int not null default 0,
  due_at timestamptz,
  late_penalty_per_day numeric(4, 1) not null default 10,  -- percent; 100 = no late work
  time_limit_minutes int,            -- quizzes
  published_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.activity_sections (
  activity_id uuid not null references public.activities (id) on delete cascade,
  section_id uuid not null references public.sections (id) on delete cascade,
  primary key (activity_id, section_id)
);

create table public.rubric_criteria (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  position int not null default 0,
  label text not null,
  points int not null check (points >= 0)
);

-- Questions are readable by students; the answer key lives in a separate table they can't read.
create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  position int not null default 0,
  prompt text not null,
  options jsonb not null,            -- array of strings
  points int not null default 1
);

create table public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  answer_index int not null,
  explanation text
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  status public.submission_status not null default 'draft',
  submitted_at timestamptz,
  score numeric(6, 2),
  feedback text,
  graded_by uuid references public.profiles (id),
  graded_at timestamptz,
  unique (activity_id, student_id)
);

create table public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  storage_path text not null,        -- in the "submissions" bucket: <activity_id>/<student_id>/<file>
  file_name text not null,
  size_bytes bigint
);

create table public.quiz_responses (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  choice_index int not null,
  primary key (submission_id, question_id)
);

create table public.rubric_scores (
  submission_id uuid not null references public.submissions (id) on delete cascade,
  criterion_id uuid not null references public.rubric_criteria (id) on delete cascade,
  points numeric(6, 2) not null,
  primary key (submission_id, criterion_id)
);

create index on public.sections (instructor_id);
create index on public.enrollments (student_id);
create index on public.activities (course_id, due_at);
create index on public.submissions (student_id);

-- ---------------------------------------------------------------- access helpers
-- security definer so policies can check membership without recursing through RLS.
create function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.teaches_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sections where course_id = cid and instructor_id = auth.uid())
      or exists (select 1 from public.courses where id = cid and created_by = auth.uid())
      or public.my_role() = 'admin'
$$;

create function public.enrolled_in_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enrollments e join public.sections s on s.id = e.section_id
    where s.course_id = cid and e.student_id = auth.uid()
  )
$$;

create function public.can_view_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.teaches_course(cid) or public.enrolled_in_course(cid)
$$;

create function public.activity_course(aid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select course_id from public.activities where id = aid
$$;

-- ---------------------------------------------------------------- row-level security
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.sections enable row level security;
alter table public.enrollments enable row level security;
alter table public.modules enable row level security;
alter table public.materials enable row level security;
alter table public.announcements enable row level security;
alter table public.activities enable row level security;
alter table public.activity_sections enable row level security;
alter table public.rubric_criteria enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;
alter table public.quiz_responses enable row level security;
alter table public.rubric_scores enable row level security;

-- profiles: yourself, plus people who share a course with you
create policy "profiles: read self and classmates" on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.my_role() in ('instructor', 'admin')
  or exists (
    select 1 from public.sections s
    join public.enrollments me on me.section_id = s.id and me.student_id = auth.uid()
    where s.instructor_id = profiles.id
       or exists (select 1 from public.enrollments other where other.section_id = s.id and other.student_id = profiles.id)
  )
);
create policy "profiles: update own details" on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.my_role());  -- can't change your own role
create policy "profiles: admin manages" on public.profiles for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- courses and sections
create policy "courses: members read" on public.courses for select to authenticated using (public.can_view_course(id));
create policy "courses: instructors create" on public.courses for insert to authenticated
  with check (public.my_role() in ('instructor', 'admin') and created_by = auth.uid());
create policy "courses: teachers edit" on public.courses for update to authenticated using (public.teaches_course(id));

create policy "sections: members read" on public.sections for select to authenticated using (public.can_view_course(course_id));
create policy "sections: teachers manage" on public.sections for all to authenticated
  using (public.teaches_course(course_id)) with check (public.teaches_course(course_id));

create policy "enrollments: own or teacher" on public.enrollments for select to authenticated using (
  student_id = auth.uid()
  or exists (select 1 from public.sections s where s.id = section_id and public.teaches_course(s.course_id))
);
create policy "enrollments: teachers manage" on public.enrollments for all to authenticated
  using (exists (select 1 from public.sections s where s.id = section_id and public.teaches_course(s.course_id)))
  with check (exists (select 1 from public.sections s where s.id = section_id and public.teaches_course(s.course_id)));

-- course content: students see published items only
create policy "modules: members read" on public.modules for select to authenticated using (public.can_view_course(course_id));
create policy "modules: teachers manage" on public.modules for all to authenticated
  using (public.teaches_course(course_id)) with check (public.teaches_course(course_id));

create policy "materials: read published" on public.materials for select to authenticated using (
  exists (
    select 1 from public.modules m where m.id = module_id
      and (public.teaches_course(m.course_id) or (public.enrolled_in_course(m.course_id) and published_at <= now()))
  )
);
create policy "materials: teachers manage" on public.materials for all to authenticated
  using (exists (select 1 from public.modules m where m.id = module_id and public.teaches_course(m.course_id)))
  with check (exists (select 1 from public.modules m where m.id = module_id and public.teaches_course(m.course_id)));

create policy "announcements: members read" on public.announcements for select to authenticated using (public.can_view_course(course_id));
create policy "announcements: teachers post" on public.announcements for all to authenticated
  using (public.teaches_course(course_id)) with check (public.teaches_course(course_id) and author_id = auth.uid());

create policy "activities: read published" on public.activities for select to authenticated using (
  public.teaches_course(course_id) or (public.enrolled_in_course(course_id) and published_at <= now())
);
create policy "activities: teachers manage" on public.activities for all to authenticated
  using (public.teaches_course(course_id)) with check (public.teaches_course(course_id));

create policy "activity_sections: members read" on public.activity_sections for select to authenticated
  using (public.can_view_course(public.activity_course(activity_id)));
create policy "activity_sections: teachers manage" on public.activity_sections for all to authenticated
  using (public.teaches_course(public.activity_course(activity_id))) with check (public.teaches_course(public.activity_course(activity_id)));

create policy "rubric: members read" on public.rubric_criteria for select to authenticated
  using (public.can_view_course(public.activity_course(activity_id)));
create policy "rubric: teachers manage" on public.rubric_criteria for all to authenticated
  using (public.teaches_course(public.activity_course(activity_id))) with check (public.teaches_course(public.activity_course(activity_id)));

create policy "questions: members read" on public.quiz_questions for select to authenticated
  using (public.can_view_course(public.activity_course(activity_id)));
create policy "questions: teachers manage" on public.quiz_questions for all to authenticated
  using (public.teaches_course(public.activity_course(activity_id))) with check (public.teaches_course(public.activity_course(activity_id)));

-- Answer keys: instructors only. Students are graded by submit_quiz() below.
create policy "answer keys: teachers only" on public.quiz_answer_keys for all to authenticated using (
  exists (select 1 from public.quiz_questions q where q.id = question_id and public.teaches_course(public.activity_course(q.activity_id)))
) with check (
  exists (select 1 from public.quiz_questions q where q.id = question_id and public.teaches_course(public.activity_course(q.activity_id)))
);

-- submissions: students own theirs until graded; teachers read and grade
create policy "submissions: student reads own" on public.submissions for select to authenticated using (student_id = auth.uid());
create policy "submissions: student creates own" on public.submissions for insert to authenticated with check (
  student_id = auth.uid() and status in ('draft', 'submitted') and score is null
  and public.enrolled_in_course(public.activity_course(activity_id))
);
create policy "submissions: student edits until graded" on public.submissions for update to authenticated
  using (student_id = auth.uid() and status in ('draft', 'submitted'))
  with check (student_id = auth.uid() and status in ('draft', 'submitted') and score is null and graded_by is null);
create policy "submissions: teachers read and grade" on public.submissions for all to authenticated
  using (public.teaches_course(public.activity_course(activity_id)))
  with check (public.teaches_course(public.activity_course(activity_id)));

create policy "submission files: owner or teacher" on public.submission_files for all to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = auth.uid() or public.teaches_course(public.activity_course(s.activity_id))))
) with check (
  exists (select 1 from public.submissions s where s.id = submission_id and s.student_id = auth.uid() and s.status in ('draft', 'submitted'))
);

create policy "quiz responses: owner or teacher read" on public.quiz_responses for select to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = auth.uid() or public.teaches_course(public.activity_course(s.activity_id))))
);

create policy "rubric scores: owner or teacher read" on public.rubric_scores for select to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = auth.uid() or public.teaches_course(public.activity_course(s.activity_id))))
);
create policy "rubric scores: teachers grade" on public.rubric_scores for all to authenticated
  using (exists (select 1 from public.submissions s where s.id = submission_id and public.teaches_course(public.activity_course(s.activity_id))))
  with check (exists (select 1 from public.submissions s where s.id = submission_id and public.teaches_course(public.activity_course(s.activity_id))));

-- ---------------------------------------------------------------- quiz grading
-- Grades a quiz on the server so students never receive the answer key. answers: {"<question_id>": <choice_index>, ...}
create function public.submit_quiz(p_activity_id uuid, p_answers jsonb) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  v_submission uuid;
  v_score numeric := 0;
begin
  if not public.enrolled_in_course(public.activity_course(p_activity_id)) then
    raise exception 'You are not enrolled in this course';
  end if;
  if exists (select 1 from public.submissions where activity_id = p_activity_id and student_id = auth.uid() and status <> 'draft') then
    raise exception 'This quiz was already submitted';
  end if;

  insert into public.submissions (activity_id, student_id, status, submitted_at)
  values (p_activity_id, auth.uid(), 'submitted', now())
  on conflict (activity_id, student_id) do update set status = 'submitted', submitted_at = now()
  returning id into v_submission;

  insert into public.quiz_responses (submission_id, question_id, choice_index)
  select v_submission, q.id, (p_answers ->> q.id::text)::int
  from public.quiz_questions q
  where q.activity_id = p_activity_id and p_answers ? q.id::text
  on conflict (submission_id, question_id) do update set choice_index = excluded.choice_index;

  select coalesce(sum(q.points), 0) into v_score
  from public.quiz_questions q
  join public.quiz_answer_keys k on k.question_id = q.id
  join public.quiz_responses r on r.question_id = q.id and r.submission_id = v_submission
  where q.activity_id = p_activity_id and r.choice_index = k.answer_index;

  update public.submissions set score = v_score, status = 'graded', graded_at = now() where id = v_submission;
  return v_score;
end;
$$;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public) values ('materials', 'materials', false), ('submissions', 'submissions', false)
on conflict (id) do nothing;

-- materials/<course_id>/...  → readable by course members, writable by its teachers
create policy "materials bucket: members read" on storage.objects for select to authenticated
  using (bucket_id = 'materials' and public.can_view_course(((storage.foldername(name))[1])::uuid));
create policy "materials bucket: teachers write" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.teaches_course(((storage.foldername(name))[1])::uuid));
create policy "materials bucket: teachers delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.teaches_course(((storage.foldername(name))[1])::uuid));

-- submissions/<activity_id>/<student_id>/...  → the student and the course's teachers
create policy "submissions bucket: owner or teacher read" on storage.objects for select to authenticated using (
  bucket_id = 'submissions' and (
    (storage.foldername(name))[2] = auth.uid()::text
    or public.teaches_course(public.activity_course(((storage.foldername(name))[1])::uuid))
  )
);
create policy "submissions bucket: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(name))[2] = auth.uid()::text);
create policy "submissions bucket: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[2] = auth.uid()::text);
