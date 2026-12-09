import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MAX_QUESTION, previewEnabled } from "../../launcher/service";
import LauncherClient from "./launcher-client";

// A hidden preview: unlinked, out of the sitemap and the site search (both come from the registry), noindex, and a 404
// unless LAUNCHER_PREVIEW=1 is set where it runs. Read per request so the flag, not the build, decides.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Launcher (preview)",
  robots: { index: false, follow: false },
};

export default function LauncherPage() {
  if (!previewEnabled(process.env)) notFound();
  return (
    <main className="min-h-screen bg-rack px-3 py-3 text-legend sm:px-6 sm:py-6">
      <div className="mx-auto max-w-3xl space-y-3 sm:space-y-4">
        <header className="panel px-4 py-3 sm:px-6 sm:py-5">
          <nav aria-label="Breadcrumb" className="mb-1.5 font-mono text-xs text-legend-3">
            <Link href="/" className="underline decoration-legend-3/50 underline-offset-[3px] hover:text-legend">Home</Link>
          </nav>
          <h1 className="font-mono text-xl font-bold leading-tight text-legend sm:text-3xl">Ask a calculator</h1>
          <p className="mt-2 text-sm leading-relaxed text-legend-2 sm:text-base">
            Type the question as you would ask a colleague. The page that answers it opens with the numbers from your
            question filled in; the calculator does the maths.
          </p>
        </header>
        <LauncherClient maxLength={MAX_QUESTION} />
      </div>
    </main>
  );
}
