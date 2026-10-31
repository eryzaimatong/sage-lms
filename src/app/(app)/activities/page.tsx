import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Activities" };

export default function Page() {
  return (
    <PlannedPage title="Activities" description="Assignments, labs and quizzes across all your courses." icon="clipboard" phase="phase 4">
      Your activity list with status, due dates and points, plus file submission and timed quizzes.
    </PlannedPage>
  );
}
