import Link from "next/link";
import { SageLogo } from "@/components/icon";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-[max(20px,env(safe-area-inset-left,0px))] py-12">
      <div className="grid max-w-[440px] justify-items-center gap-4 text-center">
        <SageLogo size={44} />
        <p className="font-mono text-sm text-ink-3">404</p>
        <h1 className="text-[28px] font-bold">This page isn&apos;t here</h1>
        <p className="text-ink-2">
          The link may be old, or the course, slides or activity was removed. If you expected to see a class here, check that you joined it with its code and
          passcode.
        </p>
        <Link href="/dashboard" className={buttonClass()}>
          Go to your dashboard
        </Link>
      </div>
    </main>
  );
}
