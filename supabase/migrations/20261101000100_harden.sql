-- Hardening from the Supabase advisors.

-- 1. Access helpers live in a schema the REST API doesn't expose, so nobody can call them as RPCs.
--    Policies reference functions by OID, so they keep working after the move.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.my_role() set schema private;
alter function public.teaches_course(uuid) set schema private;
alter function public.enrolled_in_course(uuid) set schema private;
alter function public.can_view_course(uuid) set schema private;
alter function public.activity_course(uuid) set schema private;
alter function public.handle_new_user() set schema private;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.my_role(), private.teaches_course(uuid), private.enrolled_in_course(uuid),
  private.can_view_course(uuid), private.activity_course(uuid) to authenticated;

-- Bodies that called sibling helpers by their old public.* names now point at private.*.
create or replace function private.teaches_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.sections where course_id = cid and instructor_id = auth.uid())
      or exists (select 1 from public.courses where id = cid and created_by = auth.uid())
      or private.my_role() = 'admin'
$$;

create or replace function private.can_view_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select private.teaches_course(cid) or private.enrolled_in_course(cid)
$$;

-- submit_quiz is meant to be called by signed-in students only.
create or replace function public.submit_quiz(p_activity_id uuid, p_answers jsonb) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  v_submission uuid;
  v_score numeric := 0;
begin
  if not private.enrolled_in_course(private.activity_course(p_activity_id)) then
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
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;

-- 2. Evaluate auth.uid() once per query instead of once per row.
drop policy "profiles: read self and classmates" on public.profiles;
create policy "profiles: read self and classmates" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or private.my_role() in ('instructor', 'admin')
  or exists (
    select 1 from public.sections s
    join public.enrollments me on me.section_id = s.id and me.student_id = (select auth.uid())
    where s.instructor_id = profiles.id
       or exists (select 1 from public.enrollments other where other.section_id = s.id and other.student_id = profiles.id)
  )
);

drop policy "profiles: update own details" on public.profiles;
create policy "profiles: update own details" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = private.my_role());

drop policy "courses: instructors create" on public.courses;
create policy "courses: instructors create" on public.courses for insert to authenticated
  with check (private.my_role() in ('instructor', 'admin') and created_by = (select auth.uid()));

drop policy "enrollments: own or teacher" on public.enrollments;
create policy "enrollments: own or teacher" on public.enrollments for select to authenticated using (
  student_id = (select auth.uid())
  or exists (select 1 from public.sections s where s.id = section_id and private.teaches_course(s.course_id))
);

drop policy "announcements: teachers post" on public.announcements;
create policy "announcements: teachers post" on public.announcements for all to authenticated
  using (private.teaches_course(course_id))
  with check (private.teaches_course(course_id) and author_id = (select auth.uid()));

drop policy "submissions: student reads own" on public.submissions;
create policy "submissions: student reads own" on public.submissions for select to authenticated
  using (student_id = (select auth.uid()));

drop policy "submissions: student creates own" on public.submissions;
create policy "submissions: student creates own" on public.submissions for insert to authenticated with check (
  student_id = (select auth.uid()) and status in ('draft', 'submitted') and score is null
  and private.enrolled_in_course(private.activity_course(activity_id))
);

drop policy "submissions: student edits until graded" on public.submissions;
create policy "submissions: student edits until graded" on public.submissions for update to authenticated
  using (student_id = (select auth.uid()) and status in ('draft', 'submitted'))
  with check (student_id = (select auth.uid()) and status in ('draft', 'submitted') and score is null and graded_by is null);

drop policy "submission files: owner or teacher" on public.submission_files;
create policy "submission files: owner or teacher" on public.submission_files for all to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = (select auth.uid()) or private.teaches_course(private.activity_course(s.activity_id))))
) with check (
  exists (select 1 from public.submissions s where s.id = submission_id
          and s.student_id = (select auth.uid()) and s.status in ('draft', 'submitted'))
);

drop policy "quiz responses: owner or teacher read" on public.quiz_responses;
create policy "quiz responses: owner or teacher read" on public.quiz_responses for select to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = (select auth.uid()) or private.teaches_course(private.activity_course(s.activity_id))))
);

drop policy "rubric scores: owner or teacher read" on public.rubric_scores;
create policy "rubric scores: owner or teacher read" on public.rubric_scores for select to authenticated using (
  exists (select 1 from public.submissions s where s.id = submission_id
          and (s.student_id = (select auth.uid()) or private.teaches_course(private.activity_course(s.activity_id))))
);

-- 3. Index every foreign key.
create index if not exists activities_created_by_idx on public.activities (created_by);
create index if not exists activities_module_id_idx on public.activities (module_id);
create index if not exists activity_sections_section_id_idx on public.activity_sections (section_id);
create index if not exists announcements_author_id_idx on public.announcements (author_id);
create index if not exists announcements_course_id_idx on public.announcements (course_id);
create index if not exists announcements_section_id_idx on public.announcements (section_id);
create index if not exists courses_created_by_idx on public.courses (created_by);
create index if not exists materials_created_by_idx on public.materials (created_by);
create index if not exists materials_module_id_idx on public.materials (module_id);
create index if not exists modules_course_id_idx on public.modules (course_id);
create index if not exists quiz_questions_activity_id_idx on public.quiz_questions (activity_id);
create index if not exists quiz_responses_question_id_idx on public.quiz_responses (question_id);
create index if not exists rubric_criteria_activity_id_idx on public.rubric_criteria (activity_id);
create index if not exists rubric_scores_criterion_id_idx on public.rubric_scores (criterion_id);
create index if not exists submission_files_submission_id_idx on public.submission_files (submission_id);
create index if not exists submissions_graded_by_idx on public.submissions (graded_by);
