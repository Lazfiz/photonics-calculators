import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

import { calculators, categories, calculatorsIn, findCalculator } from "../src/registry";
import { buildSearchIndex } from "../src/registry/search";
import { CATEGORY_IDS } from "../src/registry/types";
import { homeCategories, totalCalculatorCount } from "../src/lib/home-categories";

const PLACEHOLDER = /calculator for photonics and optical engineering/;

const pageFiles = execFileSync("git", ["ls-files", "src/app/*/*/page.tsx"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)
  .filter((file) => !file.startsWith("src/app/about/"));

function parse(file: string) {
  return ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ESNext, true, ts.ScriptKind.TSX);
}

test("the registry has exactly one entry per calculator page", () => {
  const onDisk = pageFiles.map((file) => "/" + file.split("/").slice(2, 4).join("/")).sort();
  assert.deepEqual(calculators.map((c) => c.href).sort(), onDisk);
  assert.equal(new Set(calculators.map((c) => c.href)).size, calculators.length);
  assert.deepEqual(categories.map((c) => c.id).sort(), [...CATEGORY_IDS].sort());
});

test("each category's entries are sorted by slug", () => {
  for (const category of categories) {
    const slugs = calculatorsIn(category.id).map((c) => c.slug);
    assert.deepEqual(slugs, [...slugs].sort((a, b) => (a < b ? -1 : 1)), category.id);
  }
});

test("entries are complete and their overrides aren't redundant", () => {
  for (const c of calculators) {
    assert.ok(c.title.trim() && c.description.trim(), c.href);
    assert.doesNotMatch(c.description, PLACEHOLDER, c.href);
    assert.notEqual(c.heading, c.title, `${c.href}: heading equals title`);
    assert.notEqual(c.lede, c.description, `${c.href}: lede equals description`);
    for (const link of c.related ?? []) assert.ok(findCalculator(link.href), `${c.href}: related ${link.href}`);
  }
});

test("titles are unique", () => {
  const byTitle = new Map<string, string>();
  for (const c of calculators) {
    const key = c.title.toLowerCase().replace(/ calculator$/, "");
    assert.equal(byTitle.get(key), undefined, `${c.href} has the title of ${byTitle.get(key)}`);
    byTitle.set(key, c.href);
  }
});

test("the text has no HTML entities, line breaks or code", () => {
  for (const c of calculators) {
    // React prints strings as they are, so "&apos;" shows up on the page.
    for (const text of [c.title, c.description, c.heading, c.lede, c.modelNote, c.knownIssue, ...(c.references ?? []).map((r) => r.citation)]) {
      assert.doesNotMatch(text ?? "", /&[a-z]+;|&#\d+;|\bamp;|\n|[{}]/, c.href);
    }
  }
});

// Bing reports a meta description over 160 characters as too long.
test("meta descriptions are at most 160 characters", () => {
  for (const c of calculators) assert.ok(c.description.length <= 160, `${c.href}: ${c.description.length}`);
  for (const category of categories) assert.ok(category.description.length <= 160, category.id);
});

test("a known issue: one or two plain sentences, on a page without a tier (the fix sets the tier)", () => {
  for (const c of calculators) {
    if (c.knownIssue === undefined) continue;
    assert.equal(c.tier, undefined, `${c.href}: a tier and a known issue`);
    assert.ok(c.knownIssue.trim() === c.knownIssue && c.knownIssue.length >= 40 && c.knownIssue.length <= 240, c.href);
    assert.match(c.knownIssue, /.$/, `${c.href}: ends with a full stop`);
  }
});

test("trust data: a tier comes from an audit that cites its sources, and references are well formed", () => {
  for (const c of calculators) {
    const references = c.references ?? [];
    if (!c.tier) {
      assert.equal(references.length, 0, `${c.href}: references without a tier`);
      assert.equal(c.modelNote, undefined, `${c.href}: a model note without a tier`);
    }
    if (c.tier === "exact" || c.tier === "textbook") {
      assert.ok(references.length > 0, `${c.href}: a ${c.tier} model cites at least one reference`);
    }
    if (c.modelNote !== undefined) assert.ok(c.modelNote.trim() === c.modelNote && c.modelNote.length > 0, c.href);
    for (const { citation, url } of references) {
      assert.ok(citation.trim() === citation && citation.length >= 15, `${c.href}: citation "${citation}"`);
      assert.doesNotMatch(citation, /https?:|doi\.org/i, `${c.href}: the link goes in url, not the citation`);
      if (url === undefined) continue;
      assert.match(url, /^https:\/\/\S+$/, `${c.href}: ${url}`);
      // DOIs as https://doi.org/10.…, not dx.doi.org or "doi:".
      if (/doi\.org/.test(url)) assert.match(url, /^https:\/\/doi\.org\/10\.\d{4,9}\/\S+$/, `${c.href}: ${url}`);
      assert.ok(new URL(url).hostname, url);
    }
    const urls = references.flatMap((r) => (r.url ? [r.url] : []));
    assert.equal(new Set(urls).size, urls.length, `${c.href}: duplicate reference URL`);
    assert.equal(new Set(references.map((r) => r.citation)).size, references.length, `${c.href}: duplicate citation`);
  }
});

test("the search index has every visible page and category, and nothing hidden", () => {
  const index = buildSearchIndex();
  const hrefs = index.map((item) => item.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
  const expected = [
    ...categories.map((c) => `/${c.id}`),
    ...calculators.filter((c) => !c.hidden).map((c) => c.href),
    "/about",
  ];
  assert.deepEqual([...hrefs].sort(), expected.sort());
  assert.deepEqual(buildSearchIndex(), index);
});

test("the laser-safety index lists every visible laser-safety calculator once", () => {
  const text = readFileSync("src/app/laser-safety/page.tsx", "utf8");
  const listed = [...text.matchAll(/href: "(\/laser-safety\/[^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(listed).size, listed.length);
  const visible = calculatorsIn("laser-safety").filter((c) => !c.hidden).map((c) => c.href);
  assert.deepEqual([...listed].sort(), visible.sort());
});

test("the home page counts every calculator", () => {
  assert.deepEqual(homeCategories.map((c) => c.id), categories.map((c) => c.id));
  assert.equal(homeCategories.reduce((sum, c) => sum + c.count, 0), calculators.length);
  assert.equal(totalCalculatorCount, pageFiles.length);
});

test("the web app manifest gives the current number of calculators", () => {
  const { description } = JSON.parse(readFileSync("public/manifest.json", "utf8")) as { description: string };
  assert.ok(description.startsWith(`${totalCalculatorCount} `), description);
});

test("the README gives the current number of calculators, in all and per category", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.ok(readme.includes(`**${totalCalculatorCount} free, interactive`));
  for (const { id } of categories) {
    const row = readme.match(new RegExp(`photonicscalculators\\.com/${id}\\) \\| (\\d+) \\|`));
    assert.equal(Number(row?.[1]), calculators.filter((c) => c.category === id).length, id);
  }
});

test("one favicon: an app/favicon.ico would compete with public/favicon.ico for the same address", () => {
  assert.ok(existsSync("public/favicon.ico"));
  assert.ok(!existsSync("src/app/favicon.ico"));
});

// The registry is ~200 KB of strings. It must stay out of client bundles: no "use client" module may
// import it, directly or through other modules. Pages get it through the server CalculatorShell.

function resolveImport(from: string, spec: string): string | undefined {
  let base: string;
  if (spec.startsWith("@/")) base = path.posix.join("src", spec.slice(2));
  else if (spec.startsWith(".")) base = path.posix.join(path.posix.dirname(from), spec);
  else return undefined;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    if (/\.(ts|tsx)$/.test(candidate) && existsSync(candidate)) return candidate;
  }
  return undefined;
}

function valueImports(file: string): string[] {
  const out: string[] = [];
  for (const statement of parse(file).statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause?.isTypeOnly) continue;
      const named = clause?.namedBindings;
      const typeOnly =
        clause && !clause.name && named && ts.isNamedImports(named) && named.elements.every((e) => e.isTypeOnly);
      if (typeOnly) continue;
    } else if (statement.isTypeOnly) continue;
    const resolved = resolveImport(file, statement.moduleSpecifier.text);
    if (resolved) out.push(resolved);
  }
  return out;
}

test("no client component pulls the registry into its bundle", () => {
  const files = execFileSync("git", ["ls-files", "src/**/*.ts", "src/**/*.tsx"], { encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
  const reaches = new Map<string, string[] | null>();
  function chain(file: string): string[] | null {
    if (reaches.has(file)) return reaches.get(file)!;
    reaches.set(file, null);
    let result: string[] | null = null;
    if (file.startsWith("src/registry/")) result = [file];
    else {
      for (const dep of valueImports(file)) {
        const sub = chain(dep);
        if (sub) {
          result = [file, ...sub];
          break;
        }
      }
    }
    reaches.set(file, result);
    return result;
  }
  const leaks = files
    .filter((file) => /^\s*["']use client["']/.test(readFileSync(file, "utf8")))
    .map(chain)
    .filter((c): c is string[] => c !== null)
    .map((c) => c.join(" → "));
  assert.deepEqual(leaks, []);
});
