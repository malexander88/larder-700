import assert from "node:assert/strict"
import test from "node:test"
import type { CatalogItem } from "./filter"
import { HIGH_PROTEIN_G } from "./constants"
import { homeSections, refreshHomeSections } from "./home-feed"

function plate(partial: Pick<CatalogItem, "slug" | "title"> & Partial<CatalogItem>): CatalogItem {
  return {
    summary: partial.summary ?? `${partial.title} with a measured plate.`,
    cuisine: partial.cuisine ?? "British",
    protein: partial.protein ?? "chicken",
    dietary: partial.dietary ?? [],
    difficulty: "easy",
    servings: 2,
    prepMinutes: 5,
    cookMinutes: 10,
    totalMinutes: partial.totalMinutes ?? 15,
    calories: partial.calories ?? 400,
    proteinG: partial.proteinG ?? 20,
    carbsG: 30,
    fatG: 10,
    fibreG: 6,
    image: partial.image ?? `/images/recipes/${partial.slug}.webp`,
    imageAlt: `${partial.title} on a plate`,
    search: partial.title.toLowerCase(),
    ...partial,
  }
}

function plates(): CatalogItem[] {
  const items: CatalogItem[] = []
  for (let index = 0; index < 16; index += 1) {
    items.push(plate({ slug: `quick-${index}`, title: `Quick plate ${index}`, totalMinutes: 12, proteinG: 18 }))
  }
  for (let index = 0; index < 16; index += 1) {
    items.push(plate({ slug: `protein-${index}`, title: `Protein plate ${index}`, totalMinutes: 35, proteinG: 40, dietary: ["high-protein"] }))
  }
  for (let index = 0; index < 8; index += 1) {
    items.push(plate({ slug: `slow-${index}`, title: `Slow plate ${index}`, totalMinutes: 55, proteinG: 22 }))
  }
  return items
}

test("home rows are a fresh shuffle from the supplied random source", () => {
  const items = plates()
  const first = homeSections(items, () => 0)
  const second = homeSections(items, () => 0.999999)
  assert.notEqual(first.feature?.slug, second.feature?.slug)
  assert.notDeepEqual(
    first.tonight.map((item) => item.slug),
    second.tonight.map((item) => item.slug),
  )
})

test("each home row stays inside its rule and does not repeat a dinner", () => {
  const items = plates()
  const sections = homeSections(items, () => 0.5)
  const slugs = [
    sections.feature?.slug,
    ...sections.tonight.map((item) => item.slug),
    ...sections.quick.map((item) => item.slug),
    ...sections.protein.map((item) => item.slug),
  ].filter((slug): slug is string => Boolean(slug))
  assert.equal(new Set(slugs).size, slugs.length)
  assert.ok(sections.feature)
  assert.ok(sections.tonight.length > 0)
  assert.ok(sections.quick.length > 0)
  assert.ok(sections.protein.length > 0)
  assert.ok(sections.quick.every((item) => item.totalMinutes <= 20))
  assert.ok(sections.protein.every((item) => item.proteinG >= HIGH_PROTEIN_G || item.dietary.includes("high-protein")))
  assert.ok(sections.tonight.length <= 8)
  assert.ok(sections.quick.length <= 10)
  assert.ok(sections.protein.length <= 10)
})

test("a catalogue refresh keeps the selection and picks up a new image", () => {
  const items = plates()
  const selected = homeSections(items, () => 0.2)
  const feature = selected.feature
  assert.ok(feature)
  const nextItems = items.map((item) =>
    item.slug === feature.slug ? { ...item, image: `${item.image}?v=abc12345` } : item,
  )
  const refreshed = refreshHomeSections(selected, nextItems)
  assert.equal(refreshed.feature?.slug, feature.slug)
  assert.equal(refreshed.feature?.image, `${feature.image}?v=abc12345`)
  assert.deepEqual(
    refreshed.tonight.map((item) => item.slug),
    selected.tonight.map((item) => item.slug),
  )
})
