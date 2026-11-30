import type { CatalogItem } from "@/lib/filter"

const FEATURE = "garlic-pork-basil"

const TONIGHT = [
  "beef-cottage-pie",
  "aubergine-chickpea-tagine",
  "lentil-beetroot-bowl",
  "pork-mangetout-noodles",
  "five-spice-beef-noodles",
  "gochujang-pork-noodles",
  "beef-brussels-tray",
  "harissa-prawn-greens",
  "basil-prawn-noodles",
  "prawn-noodle-stir-fry",
  "beef-cabbage-noodles",
]

export type HomeSections = {
  feature: CatalogItem | undefined
  tonight: CatalogItem[]
  quick: CatalogItem[]
  protein: CatalogItem[]
}

export function homeSections(items: CatalogItem[]): HomeSections {
  const bySlug = new Map(items.map((item) => [item.slug, item]))
  const feature = bySlug.get(FEATURE) ?? items[0]
  const used = new Set<string>(feature ? [feature.slug] : [])
  const tonight = TONIGHT.flatMap((slug) => {
    const item = bySlug.get(slug)
    return item && !used.has(item.slug) ? [item] : []
  }).slice(0, 8)
  for (const item of tonight) used.add(item.slug)
  const quick = items
    .filter((item) => item.totalMinutes <= 20 && !used.has(item.slug))
    .sort((a, b) => a.totalMinutes - b.totalMinutes || a.title.localeCompare(b.title))
    .slice(0, 10)
  for (const item of quick) used.add(item.slug)
  const protein = [...items]
    .filter((item) => !used.has(item.slug))
    .sort((a, b) => b.proteinG - a.proteinG || a.title.localeCompare(b.title))
    .slice(0, 10)
  return { feature, tonight, quick, protein }
}
