import Link from "next/link";
import { REPO_URL } from "../lib/site";

/** A blanking plate at the foot of the rack, with the site's links. */
export default function AboutFooter() {
  return (
    <footer className="mod flex flex-wrap items-center justify-between gap-4 font-mono text-[13px] text-legend-2 sm:min-h-[44px]">
      <span className="vents hidden min-w-[80px] flex-1 sm:block" aria-hidden="true" />
      <nav aria-label="Site" className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href="/about" className="inline-block py-2 hover:text-legend hover:underline">
          About and references
        </Link>
        <Link href="/about#report" className="inline-block py-2 hover:text-legend hover:underline">
          Report a problem
        </Link>
        <a href={REPO_URL} className="inline-block py-2 hover:text-legend hover:underline">
          Source on GitHub
        </a>
        <span className="text-legend-3">Free and open source (MIT)</span>
      </nav>
      <span className="vents hidden min-w-[80px] flex-1 sm:block" aria-hidden="true" />
    </footer>
  );
}
