import type { Metadata } from "next";
import { SITE_URL } from "../lib/site";
import { HubBank, HubKey, HubRack } from "./hub";
import { calculatorsIn, displayName, getCategory, type CategoryId } from "../registry";
import { socialMetadata } from "../registry/metadata";

export function categoryMetadata(id: CategoryId): Metadata {
  const category = getCategory(id);
  const canonical = `${SITE_URL}/${id}`;
  return {
    alternates: { canonical },
    title: category.title,
    description: category.description,
    ...socialMetadata({ title: category.title, description: category.description, canonical, imagePath: [id] }),
  };
}

/** A category's index page: every calculator in it that isn't hidden, featured ones first. */
export default function CategoryIndex({ id }: { id: CategoryId }) {
  const category = getCategory(id);
  const items = calculatorsIn(id)
    .filter((calculator) => !calculator.hidden)
    .map((calculator) => ({ ...calculator, name: displayName(calculator) }))
    .sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50) || a.name.localeCompare(b.name, "en"));

  return (
    <HubRack title={category.heading} crumb={category.heading} count={items.length}>
      {category.intro && (
        <section className="mod" aria-label="About these calculators">
          <p className="max-w-3xl text-[15px] leading-relaxed text-legend-2">{category.intro}</p>
        </section>
      )}
      <HubBank id="bank" title="All calculators" subtitle="Featured first, then A to Z.">
        {items.map((calculator, i) => (
          <HubKey
            key={calculator.href}
            href={calculator.href}
            number={String(i + 1).padStart(2, "0")}
            name={calculator.name}
            desc={calculator.description}
          />
        ))}
      </HubBank>
    </HubRack>
  );
}
