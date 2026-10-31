-- Phase 2: class join codes, self-enrollment and demo course content.

-- Every section gets a short code students type to join it (like a class code).
alter table public.sections
  add column join_code text not null unique
  default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

-- Students join a section with its code. Returns the course id so the app can open the course.
create function public.join_section(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_section public.sections%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a class';
  end if;

  select * into v_section from public.sections where join_code = upper(trim(p_code));
  if not found then
    raise exception 'No class uses that code. Check it with your instructor.';
  end if;
  if v_section.instructor_id = auth.uid() then
    raise exception 'You already teach this class.';
  end if;

  insert into public.enrollments (section_id, student_id)
  values (v_section.id, auth.uid())
  on conflict do nothing;

  return v_section.course_id;
end;
$$;

revoke execute on function public.join_section(text) from public, anon;
grant execute on function public.join_section(text) to authenticated;

-- Instructors create a course and its first section in one step; they become its teacher.
create function public.create_class(p_code text, p_title text, p_description text, p_units numeric,
                                    p_section text, p_schedule text, p_room text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_course uuid;
begin
  if private.my_role() not in ('instructor', 'admin') then
    raise exception 'Only instructors can create classes.';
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

  -- Claim an existing unassigned section with the same name, or add a new one.
  update public.sections
     set instructor_id = auth.uid(),
         schedule = coalesce(nullif(trim(p_schedule), ''), schedule),
         room = coalesce(nullif(trim(p_room), ''), room)
   where course_id = v_course and name = trim(p_section) and instructor_id is null;
  if not found then
    insert into public.sections (course_id, name, instructor_id, schedule, room)
    values (v_course, trim(p_section), auth.uid(), nullif(trim(p_schedule), ''), nullif(trim(p_room), ''));
  end if;

  return v_course;
end;
$$;

revoke execute on function public.create_class(text, text, text, numeric, text, text, text) from public, anon;
grant execute on function public.create_class(text, text, text, numeric, text, text, text) to authenticated;

-- ---------------------------------------------------------------- demo content
-- Six BSIT 3-1 courses with fixed join codes, so a new student account can join right away.
-- They have no instructor yet; an instructor claims one by creating a class with the same course code.
do $$
declare
  c_sia uuid; c_ias uuid; c_web uuid; c_se uuid; c_ds uuid; c_tech uuid;
  s_sia uuid; s_ias uuid; s_web uuid;
  m1 uuid; m2 uuid; m3 uuid; m4 uuid; m_ias uuid; m_web uuid;
  a_quiz uuid; a_map uuid; a_lab uuid; a_ms uuid;
  -- Midnight today in Manila, so due times read as local (e.g. 11:59 PM PHT).
  v_today timestamp := date_trunc('day', now() at time zone 'Asia/Manila');
begin
  insert into public.courses (code, title, description, units) values
    ('COMP 20163', 'Systems Integration and Architecture',
     'How organizations connect separate applications into working systems: integration styles and patterns, middleware, APIs, and documenting architecture decisions.', 3)
    returning id into c_sia;
  insert into public.courses (code, title, description, units) values
    ('INTE 30033', 'Information Assurance and Security',
     'Protecting information systems: threat modeling, cryptography basics, access control, and security policy.', 3)
    returning id into c_ias;
  insert into public.courses (code, title, description, units) values
    ('COMP 20133', 'Web Development',
     'Building modern web applications: HTML, CSS, JavaScript, REST APIs and deployment.', 3)
    returning id into c_web;
  insert into public.courses (code, title, description, units) values
    ('COMP 20143', 'Software Engineering 2',
     'Requirements, design, testing and project management for team software projects.', 3)
    returning id into c_se;
  insert into public.courses (code, title, description, units) values
    ('COMP 20103', 'Data Structures and Algorithms',
     'Lists, trees, graphs, hashing and the analysis of algorithms.', 3)
    returning id into c_ds;
  insert into public.courses (code, title, description, units) values
    ('ELEC 30013', 'Technopreneurship',
     'Turning technology ideas into ventures: customer discovery, lean canvas and pitching.', 3)
    returning id into c_tech;

  insert into public.sections (course_id, name, schedule, room, join_code) values
    (c_sia, 'BSIT 3-1', 'Mon & Thu · 1:00–2:30 PM', 'CL 204', 'SIA31A') returning id into s_sia;
  insert into public.sections (course_id, name, schedule, room, join_code) values
    (c_ias, 'BSIT 3-1', 'Tue & Fri · 9:00–10:30 AM', 'CL 301', 'IAS31A') returning id into s_ias;
  insert into public.sections (course_id, name, schedule, room, join_code) values
    (c_web, 'BSIT 3-1', 'Wed · 1:00–4:00 PM', 'CL 108', 'WEB31A') returning id into s_web;
  insert into public.sections (course_id, name, schedule, room, join_code) values
    (c_se, 'BSIT 3-1', 'Mon & Thu · 9:00–10:30 AM', 'R 412', 'SE231A'),
    (c_ds, 'BSIT 3-1', 'Tue & Fri · 1:00–2:30 PM', 'CL 204', 'DSA31A'),
    (c_tech, 'BSIT 3-1', 'Sat · 8:00–11:00 AM', 'R 207', 'TEC31A');

  -- Systems Integration: the full module outline from the prototype.
  insert into public.modules (course_id, position, title) values (c_sia, 1, 'Foundations of Systems Integration') returning id into m1;
  insert into public.modules (course_id, position, title) values (c_sia, 2, 'Enterprise Integration Patterns') returning id into m2;
  insert into public.modules (course_id, position, title, opens_at) values (c_sia, 3, 'APIs, Middleware and Service Design', now() + interval '8 days') returning id into m3;
  insert into public.modules (course_id, position, title, opens_at) values (c_sia, 4, 'Architecture Documentation', now() + interval '29 days') returning id into m4;

  insert into public.materials (module_id, kind, title, slide_count, position, published_at) values
    (m1, 'slides', 'Lesson 1 · Foundations of Systems Integration', 8, 1, now()),
    (m2, 'slides', 'Lesson 2 · Messaging and channels', 14, 1, now()),
    (m2, 'slides', 'Lesson 3 · Routing, translation and endpoints', 16, 2, now()),
    (m3, 'slides', 'Lesson 4 · REST, gRPC and message brokers', null, 1, null),
    (m4, 'slides', 'Lesson 5 · C4 model and ADRs', null, 1, null);
  insert into public.materials (module_id, kind, title, url, position, published_at) values
    (m1, 'reading', 'Reading · Integration styles (Hohpe & Woolf, ch. 2)', 'https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html', 2, now()),
    (m1, 'video', 'Recorded lecture · Why integration fails', null, 3, now());

  insert into public.modules (course_id, position, title) values (c_ias, 1, 'Threats and Security Models') returning id into m_ias;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m_ias, 'slides', 'Lesson 1 · The CIA triad and threat actors', 1, now()),
    (m_ias, 'slides', 'Lesson 2 · Threat modeling with STRIDE', 2, now());
  insert into public.modules (course_id, position, title) values (c_web, 1, 'Building REST APIs') returning id into m_web;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m_web, 'slides', 'Lesson 6 · Designing REST endpoints', 1, now());

  -- Upcoming work, dated relative to when this runs so "Due soon" is never empty in the demo.
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, time_limit_minutes, published_at)
  values (c_sia, m1, 'quiz', 'Quiz 1 · Foundations of Integration', 'Five questions on integration styles and topologies. One attempt, 15 minutes.', 20,
          (v_today + interval '1 day 23 hours 59 minutes') at time zone 'Asia/Manila', 15, now())
  returning id into a_quiz;
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, published_at)
  values (c_sia, m2, 'assignment', 'Activity 2 · Integration map',
          'Design an integration map showing how Enrollment, the Cashier, the Registrar and the LMS should exchange data. Label every link with its integration style and justify your choices in one page.',
          50, (v_today + interval '3 days 23 hours 59 minutes') at time zone 'Asia/Manila', now())
  returning id into a_map;
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, published_at)
  values (c_ias, m_ias, 'lab', 'Lab 4 · Threat modeling with STRIDE', 'Model the threats to the campus enrollment portal using STRIDE.', 40,
          (v_today + interval '4 days 17 hours') at time zone 'Asia/Manila', now())
  returning id into a_lab;
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, published_at)
  values (c_web, m_web, 'assignment', 'Project milestone 2 · REST API', 'Ship the REST API for your team project with at least four resources.', 100,
          (v_today + interval '6 days 23 hours 59 minutes') at time zone 'Asia/Manila', now())
  returning id into a_ms;

  insert into public.activity_sections (activity_id, section_id) values
    (a_quiz, s_sia), (a_map, s_sia), (a_lab, s_ias), (a_ms, s_web);

  insert into public.rubric_criteria (activity_id, position, label, points) values
    (a_map, 1, 'Correctness of the integration map', 20),
    (a_map, 2, 'Completeness of systems and flows', 15),
    (a_map, 3, 'Clarity of the diagram', 10),
    (a_map, 4, 'Justification of chosen styles', 5);
end;
$$;
