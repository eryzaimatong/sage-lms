import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Course" };

export default function CoursePage() {
  return (
    <PlannedPage title="Course" description="Modules, slides and activities for this course." icon="layers" phase="phase 2">
      Modules with lessons, readings and activities, plus the course people list and syllabus.
    </PlannedPage>
  );
}
