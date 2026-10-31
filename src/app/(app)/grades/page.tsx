import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Grades" };

export default function Page() {
  return (
    <PlannedPage title="Grades" description="Your standing per course on the 1.00–5.00 scale." icon="chart" phase="phase 5">
      Prelim and midterm marks, equivalents on the 1.00–5.00 scale, and your GWA.
    </PlannedPage>
  );
}
