import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { QuizRunner, type QuizQuestion } from "./quiz-runner";

export const metadata: Metadata = { title: "Quiz" };

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireProfile();
  if (profile.role !== "student") redirect(`/activities/${id}`);

  const { data: a } = await supabase
    .from("activities")
    .select("id, type, title, points, time_limit_minutes, course:courses(code, title)")
    .eq("id", id)
    .maybeSingle<{ id: string; type: string; title: string; points: number; time_limit_minutes: number | null; course: { code: string; title: string } | null }>();
  if (!a || a.type !== "quiz") notFound();

  const { data: sub } = await supabase.from("submissions").select("status").eq("activity_id", id).eq("student_id", profile.id).maybeSingle<{ status: string }>();
  if (sub && sub.status !== "draft") redirect(`/activities/${id}`);

  const { data: questions } = await supabase
    .from("quiz_questions")
    .select("id, position, prompt, options, points")
    .eq("activity_id", id)
    .order("position")
    .returns<QuizQuestion[]>();

  return (
    <QuizRunner
      activityId={a.id}
      title={a.title}
      subtitle={`${a.course?.code ?? ""} · ${questions?.length ?? 0} questions · ${a.points} points`}
      questions={questions ?? []}
    />
  );
}
