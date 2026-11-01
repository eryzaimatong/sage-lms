"use client";

import Link from "next/link";
import { Button, buttonClass } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="grid justify-items-center gap-3 rounded-md border border-line bg-surface px-6 py-14 text-center">
      <h1 className="text-2xl font-bold">Something went wrong on this page</h1>
      <p className="max-w-[52ch] text-ink-2">
        Your work is safe. This is usually a dropped connection. Try again, and if it keeps happening, tell your administrator
        {error.digest ? ` and mention code ${error.digest}` : ""}.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link href="/dashboard" className={buttonClass("secondary")}>
          Back to dashboard
        </Link>
      </div>
    </section>
  );
}
