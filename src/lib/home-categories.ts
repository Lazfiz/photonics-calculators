// Server-side: reads the registry. Client components receive HomeCategory values as props.
import { calculators, calculatorsIn, categories, displayName, getCalculator } from "../registry";

export type HomeCategory = {
  id: string;
  href: string;
  title: string;
  description: string;
  /** Calculator pages in the category, hidden ones included. */
  count: number;
  examples: string[];
  /** The category's first three calculators in its index order (featured first), for the home rack. */
  featured: { href: string; title: string }[];
};

export const homeCategories: HomeCategory[] = categories.map((category) => ({
  id: category.id,
  href: `/${category.id}`,
  title: category.label,
  count: calculatorsIn(category.id).length,
  ...category.home,
  featured: calculatorsIn(category.id)
    .filter((calculator) => !calculator.hidden)
    .map((calculator) => ({ href: calculator.href, title: displayName(calculator), priority: calculator.priority ?? 50 }))
    .sort((a, b) => b.priority - a.priority || a.title.localeCompare(b.title, "en"))
    .slice(0, 3)
    .map(({ href, title }) => ({ href, title })),
}));

export type HeroBranchId = "spectral" | "imaging" | "interference";

export type HeroBranch = {
  id: HeroBranchId;
  href: string;
  title: string;
  count: number;
  calculators: { href: string; title: string }[];
};

const heroSpec: { id: HeroBranchId; category: string; calculators: string[] }[] = [
  {
    id: "spectral",
    category: "spectroscopy",
    calculators: ["/spectroscopy/dispersive-element", "/materials/chromatic-dispersion", "/spectroscopy/wavenumber-converter"],
  },
  {
    id: "imaging",
    category: "imaging",
    calculators: ["/imaging/airy-disk", "/imaging/afocal", "/imaging/image-distance"],
  },
  {
    id: "interference",
    category: "wave-optics",
    calculators: ["/wave-optics/gaussian-beam", "/spectroscopy/etalon-fsr", "/wave-optics/optical-waveguide"],
  },
];

/** The three branches of the home-page chip hero, each linking to its category and three real calculators. */
export const heroBranches: HeroBranch[] = heroSpec.map((spec) => {
  const category = homeCategories.find((c) => c.id === spec.category);
  if (!category) throw new Error(`Hero branch ${spec.id}: unknown category ${spec.category}`);
  return {
    id: spec.id,
    href: category.href,
    title: category.title,
    count: category.count,
    calculators: spec.calculators.map((href) => {
      const calculator = getCalculator(href);
      return { href, title: calculator.heading ?? calculator.title };
    }),
  };
});

/** Every calculator page on the site, hidden ones included. */
export const totalCalculatorCount: number = calculators.length;
