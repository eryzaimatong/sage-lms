import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Submissions" };

export default function Page() {
  return (
    <PlannedPage title="Submissions" description="Review and grade what students turned in." icon="inbox" phase="phase 4">
      A gradebook per activity with a grading panel that adds up rubric scores and returns feedback.
    </PlannedPage>
  );
}
