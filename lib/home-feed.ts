import { HIGH_PROTEIN_G } from "@/lib/constants"
import type { CatalogItem } from "@/lib/filter"

export type HomeSections = {
  feature: CatalogItem | undefined
  tonight: CatalogItem[]
  quick: CatalogItem[]
  protein: CatalogItem[]
}

const TONIGHT_COUNT = 8
const ROW_COUNT = 10

/** Fisher-Yates. Pass a fresh `Math.random` each load — not a date seed. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const next = [...items]
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    const current = next[index]
    next[index] = next[swap] as T
    next[swap] = current as T
  }
  return next
}

function takeDistinct(pool: readonly CatalogItem[], count: number, used: Set<string>, random: () => number): CatalogItem[] {
  const fresh = shuffle(
    pool.filter((item) => !used.has(item.slug)),
    random,
  ).slice(0, count)
  const chosen = fresh.length > 0 ? fresh : shuffle(pool, random).slice(0, count)
  for (const item of chosen) used.add(item.slug)
  return chosen
}

export function homeSections(items: readonly CatalogItem[], random: () => number = Math.random): HomeSections {
  const used = new Set<string>()
  const feature = takeDistinct(items, 1, used, random)[0]
  const tonight = takeDistinct(items, TONIGHT_COUNT, used, random)
  const quick = takeDistinct(
    items.filter((item) => item.totalMinutes <= 20),
    ROW_COUNT,
    used,
    random,
  )
  const protein = takeDistinct(
    items.filter((item) => item.proteinG >= HIGH_PROTEIN_G || item.dietary.includes("high-protein")),
    ROW_COUNT,
    used,
    random,
  )
  return { feature, tonight, quick, protein }
}

/** Keep the same dinners when catalogue data refreshes, but pick up new image URLs. */
export function refreshHomeSections(previous: HomeSections, items: readonly CatalogItem[]): HomeSections {
  const bySlug = new Map(items.map((item) => [item.slug, item]))
  const mapList = (list: CatalogItem[]) =>
    list.flatMap((item) => {
      const next = bySlug.get(item.slug)
      return next ? [next] : []
    })
  const feature = previous.feature ? bySlug.get(previous.feature.slug) : undefined
  const tonight = mapList(previous.tonight)
  const quick = mapList(previous.quick)
  const protein = mapList(previous.protein)
  if (!feature || tonight.length === 0) return homeSections(items)
  return { feature, tonight, quick, protein }
}
