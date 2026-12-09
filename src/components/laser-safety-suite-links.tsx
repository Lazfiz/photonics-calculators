import Link from "next/link";

const suiteLinks = [
  { href: "/laser-safety/mpe", label: "MPE", desc: "Eye limits at any wavelength and exposure time" },
  { href: "/laser-safety/nohd", label: "NOHD", desc: "Direct-beam hazard distance, 180 nm – 1 mm" },
  { href: "/laser-safety/optical-density", label: "Optical Density", desc: "Eyewear OD for a CW beam, 180 nm – 1 mm" },
  { href: "/laser-safety/od-requirements", label: "OD Requirements", desc: "OD from a limit you supply" },
];

export default function LaserSafetySuiteLinks({ currentHref }: { currentHref: string }) {
  const links = suiteLinks.filter((item) => item.href !== currentHref);

  return (
    <div className="mt-8 rounded-xl border border-seam bg-module/80 p-4">
      <p className="text-base font-semibold text-legend">Related direct-beam tools</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {links.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-lg border border-legend-3/35 bg-chassis/70 p-3 transition hover:border-phosphor-dim hover:bg-chassis">
            <p className="text-sm font-medium text-legend">{item.label}</p>
            <p className="mt-1 text-xs text-legend-2">{item.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
