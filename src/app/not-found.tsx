import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rack">
      <div className="rack-rail" aria-hidden="true" />
      <main className="rack-bay justify-center">
        <section className="mod mx-auto grid w-full max-w-xl justify-items-start gap-4 py-8">
          <p className="seg px-3 py-2 text-[56px] leading-none" aria-hidden="true">
            <span className="seg-ghost">888</span>
            <span>404</span>
          </p>
          <h1 className="eng font-mono text-2xl font-bold text-legend">Calculator Not Found</h1>
          <p className="text-legend-2">This calculator may have been moved or renamed.</p>
          <Link href="/" className="key">
            Browse all calculators →
          </Link>
        </section>
      </main>
      <div className="rack-rail" aria-hidden="true" />
    </div>
  );
}
