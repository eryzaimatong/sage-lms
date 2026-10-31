import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "New activity" };

export default function Page() {
  return (
    <PlannedPage title="New activity" description="Create an assignment, quiz, lab or discussion." icon="pen" phase="phase 4">
      The activity builder with instructions, due date, rubric and the sections to assign it to.
    </PlannedPage>
  );
}
