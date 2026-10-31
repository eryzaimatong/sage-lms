# Sage LMS

A web-based learning management system for courses, in-browser slide decks and activities.
Built with Next.js (App Router, TypeScript, Tailwind CSS) and Supabase (Postgres, Auth, Storage).

- **Design:** Figma file "Project (2) SIA" — the *Foundations & Components* page holds the tokens and components, and *Screens* holds the click-through prototype. `design/sage-prototype.html` is the original HTML prototype.
- **Tokens:** `src/app/globals.css` mirrors the Figma "Sage Color" and "Sage Layout" variables.

**Live:** https://sage-lms-cyan.vercel.app (Vercel project `sage-lms`, Supabase project `sage`, region ap-southeast-1)

## Deploy

```bash
vercel deploy --prod
```

The Supabase URL and anon key are set as Vercel environment variables for Production, Preview and Development.
Once the Vercel GitHub app has access to this repo, every push to `main` deploys automatically.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add your Supabase URL and anon key
npm run dev
```

Open http://localhost:3000. Without Supabase keys the sign-in page loads and explains what's missing.

## Database

The schema is in `supabase/migrations/`. Apply it to your Supabase project with the Supabase CLI
(`supabase db push`) or by pasting the file into the SQL editor.

New sign-ups always become **students**. To make someone an instructor, run in the SQL editor:

```sql
update public.profiles set role = 'instructor' where id = (select id from auth.users where email = 'teacher@example.edu');
```

## Classes and join codes

Students join a section with its class code (My courses → Join a class). Instructors create a class from
Classes → New class and get a code to share; the code also shows on the course page and its People tab.

The database ships with six demo BSIT 3-1 courses and no instructor:

| Course | Code |
| --- | --- |
| COMP 20163 Systems Integration and Architecture | `SIA31A` |
| INTE 30033 Information Assurance and Security | `IAS31A` |
| COMP 20133 Web Development | `WEB31A` |
| COMP 20143 Software Engineering 2 | `SE231A` |
| COMP 20103 Data Structures and Algorithms | `DSA31A` |
| ELEC 30013 Technopreneurship | `TEC31A` |

An instructor takes over a demo course by creating a class with the same course code and section name (e.g. `COMP 20163`, `BSIT 3-1`).

## Build phases

1. **Foundation** — project setup, design tokens, sign in / sign up, roles, app shell, schema with row-level security. ✅
2. **Courses** — course page with modules, announcements, people and join codes; create and join classes. ✅
3. **Slides** — upload `.pptx`/`.pdf`, convert to PDF, in-browser slide viewer with speaker notes.
4. **Activities** — assignments with file submission, auto-graded quizzes, rubric grading.
5. **Grades & calendar** — 1.00–5.00 equivalents, GWA, month calendar of deadlines.
6. **Launch** — demo data, deploy to Vercel, end-to-end check.
