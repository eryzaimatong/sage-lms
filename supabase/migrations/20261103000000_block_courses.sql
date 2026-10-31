-- Replace the generic demo courses with the actual BSIT 3-1 load for A.Y. 2026–2027, 1st semester.
-- Systems Integration and Web Development are renamed in place so existing enrollments and content survive.

update public.courses
   set code = 'INTE 301', title = 'Systems Integration and Architecture 1'
 where code = 'COMP 20163';
update public.courses
   set code = 'COMP 016', title = 'Web Development'
 where code = 'COMP 20133';

delete from public.courses where code in ('COMP 20103', 'COMP 20143', 'ELEC 30013', 'INTE 30033');

update public.sections s set join_code = 'SIA301' from public.courses c where c.id = s.course_id and c.code = 'INTE 301' and s.name = 'BSIT 3-1';
update public.sections s set join_code = 'WEB016' from public.courses c where c.id = s.course_id and c.code = 'COMP 016' and s.name = 'BSIT 3-1';

do $$
declare
  v_today timestamp := date_trunc('day', now() at time zone 'Asia/Manila');
  c uuid; s uuid; m uuid; a uuid;
begin
  -- COMP 015 Fundamentals of Research
  insert into public.courses (code, title, description, units) values
    ('COMP 015', 'Fundamentals of Research',
     'Formulating research problems in computing, reviewing related literature, choosing methods, and writing a research proposal.', 3)
    returning id into c;
  insert into public.sections (course_id, name, schedule, room, join_code) values (c, 'BSIT 3-1', 'Tue · 7:30–10:30 AM', 'R 305', 'RES015') returning id into s;
  insert into public.modules (course_id, position, title) values (c, 1, 'The Research Problem') returning id into m;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m, 'slides', 'Lesson 1 · What makes a researchable problem', 1, now()),
    (m, 'slides', 'Lesson 2 · Writing the background of the study', 2, now());
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, published_at)
    values (c, m, 'assignment', 'Chapter 1 draft · Background and problem statement',
            'Submit the first draft of Chapter 1: background of the study, statement of the problem, and objectives.', 50,
            (v_today + interval '6 days 23 hours 59 minutes') at time zone 'Asia/Manila', now())
    returning id into a;
  insert into public.activity_sections values (a, s);

  -- COMP 017 Multimedia
  insert into public.courses (code, title, description, units) values
    ('COMP 017', 'Multimedia',
     'Principles of digital media: images, audio, video and animation, and how they combine in interactive applications.', 3)
    returning id into c;
  insert into public.sections (course_id, name, schedule, room, join_code) values (c, 'BSIT 3-1', 'Wed · 7:30–10:30 AM', 'CL 108', 'MUL017') returning id into s;
  insert into public.modules (course_id, position, title) values (c, 1, 'Digital Media Fundamentals') returning id into m;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m, 'slides', 'Lesson 1 · Raster and vector images', 1, now());

  -- COMP 018 Database Administration
  insert into public.courses (code, title, description, units) values
    ('COMP 018', 'Database Administration',
     'Installing, securing, backing up and tuning database servers; users, roles and privileges; monitoring and recovery.', 3)
    returning id into c;
  insert into public.sections (course_id, name, schedule, room, join_code) values (c, 'BSIT 3-1', 'Mon & Thu · 9:00–10:30 AM', 'CL 301', 'DBA018') returning id into s;
  insert into public.modules (course_id, position, title) values (c, 1, 'Users, Roles and Privileges') returning id into m;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m, 'slides', 'Lesson 3 · Granting and revoking privileges', 1, now());
  insert into public.activities (course_id, module_id, type, title, instructions, points, due_at, published_at)
    values (c, m, 'lab', 'Lab 2 · Least-privilege roles for the enrollment database',
            'Create roles for registrar staff, cashier and faculty with only the privileges each needs. Submit your SQL script and a screenshot of each role''s grants.', 40,
            (v_today + interval '5 days 17 hours') at time zone 'Asia/Manila', now())
    returning id into a;
  insert into public.activity_sections values (a, s);

  -- COMP 034 Introduction to Data Science
  insert into public.courses (code, title, description, units) values
    ('COMP 034', 'Introduction to Data Science',
     'The data science workflow: collecting and cleaning data, exploratory analysis, visualization and simple predictive models.', 3)
    returning id into c;
  insert into public.sections (course_id, name, schedule, room, join_code) values (c, 'BSIT 3-1', 'Tue & Fri · 1:00–2:30 PM', 'CL 204', 'DSC034') returning id into s;
  insert into public.modules (course_id, position, title) values (c, 1, 'Working with Data') returning id into m;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m, 'slides', 'Lesson 1 · The data science process', 1, now()),
    (m, 'slides', 'Lesson 2 · Cleaning data with pandas', 2, now());

  -- GEED 006 Art Appreciation
  insert into public.courses (code, title, description, units) values
    ('GEED 006', 'Art Appreciation/Pagpapahalaga sa Sining',
     'Understanding and valuing art: its functions, elements and principles, and Philippine art in its cultural context.', 3)
    returning id into c;
  insert into public.sections (course_id, name, schedule, room, join_code) values (c, 'BSIT 3-1', 'Sat · 8:00–11:00 AM', 'R 207', 'ART006') returning id into s;
  insert into public.modules (course_id, position, title) values (c, 1, 'Art and Its Functions') returning id into m;
  insert into public.materials (module_id, kind, title, position, published_at) values
    (m, 'slides', 'Aralin 1 · Ang sining at ang tao', 1, now());
end;
$$;

-- INTE 301 Lesson 1 points at the demo deck shipped in public/demo, with its speaker notes.
update public.materials m set url = '/demo/inte301-lesson-1.pdf', slide_count = 8,
 speaker_notes = '["Welcome the class. Ask who has used three or more school portals this semester.","Each box is owned by a different office. None of them were designed to talk to each other.","Stress that integration is about business processes, not only data pipes.","Work the formula on the board for n = 5, 10, 20. The growth is what makes point-to-point break down.","Ask: which style does our cashier-to-registrar handoff use today? (Usually file transfer.)","This is the problem students will redesign in Activity 2.","No style wins everywhere. The right answer depends on how fresh the data must be.","Open Activity 2 together and walk through the rubric before dismissing."]'::jsonb
from public.modules mo join public.courses c on c.id = mo.course_id
where m.module_id = mo.id and c.code = 'INTE 301' and m.title like 'Lesson 1 ·%';
