import type { CatalogItem } from "@/lib/filter"

/** Photos that read as breakfast, a café table, or a side of bread rather than a plated dinner. */
export const WEAK_DINNER_PHOTOS = [
  "lentil-beetroot-bowl",
  "halloumi-beet-salad",
  "sardine-beet-salad",
  "sardine-curry-tomatoes",
  "turkey-lime-rice",
  "turkey-pitta-salad",
  "aubergine-chickpea-tagine",
  "tempeh-kimchi-rice",
  "beef-cottage-pie",
  "black-bean-egg-tacos",
  "turkey-sweet-potato-tray",
] as const

const weak = new Set<string>(WEAK_DINNER_PHOTOS)

const FEATURE = "garlic-pork-basil"

const TONIGHT = [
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
  const strong = items.filter((item) => !weak.has(item.slug))
  const feature = (bySlug.get(FEATURE) && !weak.has(FEATURE) ? bySlug.get(FEATURE) : undefined) ?? strong[0]
  const used = new Set<string>(feature ? [feature.slug] : [])
  const tonight = TONIGHT.map((slug) => bySlug.get(slug))
    .filter((item): item is CatalogItem => Boolean(item) && !weak.has(item!.slug) && !used.has(item!.slug))
    .slice(0, 8)
  for (const item of tonight) used.add(item.slug)
  const quick = strong
    .filter((item) => item.totalMinutes <= 20 && !used.has(item.slug))
    .sort((a, b) => a.totalMinutes - b.totalMinutes || a.title.localeCompare(b.title))
    .slice(0, 10)
  for (const item of quick) used.add(item.slug)
  const protein = [...strong]
    .filter((item) => !used.has(item.slug))
    .sort((a, b) => b.proteinG - a.proteinG || a.title.localeCompare(b.title))
    .slice(0, 10)
  return { feature, tonight, quick, protein }
}
