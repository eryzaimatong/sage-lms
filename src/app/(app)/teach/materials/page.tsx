import type { Metadata } from "next";
import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Materials" };

export default function Page() {
  return (
    <PlannedPage title="Materials" description="Upload slides so students can view them in the browser." icon="slides" phase="phase 3">
      Upload a .pptx or .pdf, pick the module and sections, and publish it as an in-browser slide deck.
    </PlannedPage>
  );
}
