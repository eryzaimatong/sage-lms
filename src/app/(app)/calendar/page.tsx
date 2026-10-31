import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return (
    <PlannedPage title="Calendar" description="Deadlines, exams and class events from all your courses." icon="calendar" phase="phase 5">
      A month view of every due date and exam in your sections.
    </PlannedPage>
  );
}
