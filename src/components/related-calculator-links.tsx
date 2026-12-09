import Link from "next/link";

export type RelatedCalculatorItem = {
  href: string;
  label: string;
  desc: string;
};

export default function RelatedCalculatorLinks({
  title = "Related calculators",
  currentHref,
  items,
}: {
  title?: string;
  currentHref: string;
  items: RelatedCalculatorItem[];
}) {
  const links = items.filter((item) => item.href !== currentHref);
  if (!links.length) return null;

  return (
    <div className="panel mt-4 p-4 sm:mt-6 sm:px-6">
      <p className="font-mono text-base font-bold text-legend">{title}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group rounded-[3px] border border-seam bg-chassis p-3 transition-colors hover:bg-raised"
          >
            <p className="text-sm font-semibold text-legend underline decoration-transparent underline-offset-[3px] group-hover:decoration-legend-3">{item.label}</p>
            <p className="mt-1 text-xs leading-snug text-legend-2">{item.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
