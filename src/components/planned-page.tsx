import type { IconName } from "./icon";
import { EmptyState, PageHeader } from "./ui";

/** Placeholder for a screen that a later build phase fills in. Matches the Figma frame it will become. */
export function PlannedPage({ title, description, icon, phase, children }: { title: string; description: string; icon: IconName; phase: string; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState icon={icon} title={`Arrives in ${phase}`}>
        {children}
      </EmptyState>
    </>
  );
}
