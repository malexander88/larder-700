import type { ShoppingAddition } from "./shopping-list"

/** A week of dinners is the most that still reads as separate reels on a phone. */
export const LUCKY_DIP_DAYS = [1, 2, 3, 4, 5, 6, 7] as const

export type LuckySpin<T extends { slug: string }> = {
  reels: T[][]
  landed: T[]
}

type SpinOptions = {
  random?: () => number
  /** Slugs already on screen. Replacements, including mid-spin frames, stay outside this set except for held dishes. */
  avoid?: readonly string[]
  frames?: number
}

const STAPLE_IDS = new Set([
  "olive-oil",
  "rapeseed-oil",
  "sesame-oil",
  "vegetable-oil",
  "sunflower-oil",
  "groundnut-oil",
  "canola-oil",
  "avocado-oil",
  "coconut-oil",
  "cooking-oil",
  "spray-oil",
  "oil-spray",
  "salt",
  "sea-salt",
  "table-salt",
  "black-pepper",
  "white-pepper",
  "ground-pepper",
  "peppercorns",
  "butter",
  "unsalted-butter",
  "salted-butter",
  "water",
])

/** Butter the kitchen is assumed to have. Peanut butter and butter beans stay on the list. */
const BUTTER_FAT = /\bbutter\b/
const BUTTER_KEEP = /\b(peanut butter|butter beans?|butternut|apple butter)\b/
const COMMON_OIL = /\boil\b/
const OIL_KEEP = /\b(chilli|chili|truffle)\b/
const SEASONING_PEPPER = /\b(black pepper|white pepper|ground pepper|cracked pepper|peppercorns?)\b/
const PLAIN_WATER = /^(cold |tap |boiling |hot |warm )*(tap )?water$/

function labelOf(nutritionId: string, name: string) {
  return `${nutritionId.replace(/-/g, " ")} ${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Cooking oil, butter, salt, pepper and tap water. These stay off a lucky-dip
 * shop. Named ingredients such as peanut butter, butter beans and bell peppers do not.
 */
export function isPantryStaple(nutritionId: string, name = ""): boolean {
  const id = nutritionId.trim().toLowerCase()
  if (STAPLE_IDS.has(id)) return true
  const label = labelOf(id, name)
  if (!label) return false
  if (!BUTTER_KEEP.test(label) && BUTTER_FAT.test(label)) return true
  if (COMMON_OIL.test(label) && !OIL_KEEP.test(label)) return true
  if (/\bsalt\b/.test(label)) return true
  if (label === "pepper" || SEASONING_PEPPER.test(label)) return true
  if (PLAIN_WATER.test(label)) return true
  return false
}

export type LuckyIngredient = {
  id: string
  name: string
  grams?: number
}

export type LuckyDish = {
  slug: string
  title: string
  ingredients?: LuckyIngredient[]
}

/** One written recipe per held dinner. Summing happens in addToShoppingList. */
export function luckyDipAdditions(dishes: readonly LuckyDish[]): ShoppingAddition[] {
  const additions: ShoppingAddition[] = []
  for (const dish of dishes) {
    for (const ingredient of dish.ingredients ?? []) {
      if (!ingredient.grams || ingredient.grams <= 0) continue
      if (isPantryStaple(ingredient.id, ingredient.name)) continue
      additions.push({
        nutritionId: ingredient.id,
        name: ingredient.name,
        grams: ingredient.grams,
        source: { slug: dish.slug, title: dish.title },
      })
    }
  }
  return additions
}

function uniquePool<T extends { slug: string }>(items: readonly T[], blocked: ReadonlySet<string>): T[] {
  const pool: T[] = []
  const seen = new Set<string>()
  for (const item of items) {
    if (blocked.has(item.slug) || seen.has(item.slug)) continue
    seen.add(item.slug)
    pool.push(item)
  }
  return pool
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = items.slice()
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)))
    const current = copy[index]!
    copy[index] = copy[swap]!
    copy[swap] = current
  }
  return copy
}

function pickFrom<T extends { slug: string }>(items: readonly T[], blocked: ReadonlySet<string>, random: () => number): T | null {
  const pool = uniquePool(items, blocked)
  if (pool.length === 0) return null
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  return pool[index] ?? null
}

function stopFrames(openIndexes: number[], frames: number): Map<number, number> {
  const last = frames - 1
  const openCount = openIndexes.length
  const gap = openCount <= 1 ? 0 : Math.max(1, Math.floor(last / openCount))
  const first = Math.max(gap, last - (openCount - 1) * gap)
  const stops = new Map<number, number>()
  openIndexes.forEach((index, order) => {
    stops.set(index, Math.min(last, first + order * gap))
  })
  return stops
}

/**
 * Build a fruit-machine spin. Held slots never move. Every other slot lands on a
 * dish that is not already on screen, and no frame shows the same dish twice.
 * Open reels stop one after another.
 */
export function spinLuckyDip<T extends { slug: string }>(
  catalog: readonly T[],
  days: number,
  held: readonly (T | null)[] = [],
  options: SpinOptions = {},
): LuckySpin<T> | null {
  if (!Number.isInteger(days) || days < 1) return null
  const random = options.random ?? Math.random
  const heldSlots = Array.from({ length: days }, (_, index) => held[index] ?? null)
  const heldSlugs = heldSlots.flatMap((dish) => (dish ? [dish.slug] : []))
  if (new Set(heldSlugs).size !== heldSlugs.length) return null

  const openIndexes = heldSlots.flatMap((dish, index) => (dish ? [] : [index]))
  const blocked = new Set<string>([...(options.avoid ?? []), ...heldSlugs])
  const winners = shuffle(uniquePool(catalog, blocked), random)
  if (winners.length < openIndexes.length) return null

  const winnerAt = new Map<number, T>()
  openIndexes.forEach((index, order) => {
    const winner = winners[order]
    if (winner) winnerAt.set(index, winner)
  })

  const landed = heldSlots.map((dish, index) => dish ?? winnerAt.get(index)!)
  if (openIndexes.length === 0) {
    return { reels: landed.map((dish) => [dish]), landed }
  }

  const frames = Math.max(8, options.frames ?? 12)
  const stops = stopFrames(openIndexes, frames)
  const reels: T[][] = Array.from({ length: days }, () => [])

  for (let frame = 0; frame < frames; frame += 1) {
    const row: (T | undefined)[] = Array.from({ length: days })
    const visible = new Set<string>()
    for (let index = 0; index < days; index += 1) {
      const heldDish = heldSlots[index]
      const stop = stops.get(index)
      if (!heldDish && (stop === undefined || frame < stop)) continue
      const dish = heldDish ?? winnerAt.get(index)
      if (!dish || visible.has(dish.slug)) return null
      row[index] = dish
      visible.add(dish.slug)
    }
    for (let index = 0; index < days; index += 1) {
      if (row[index]) continue
      // Keep the reel moving, and save the winner for the frame it stops.
      const spinning = new Set([...blocked, ...visible])
      const winner = winnerAt.get(index)
      if (winner) spinning.add(winner.slug)
      const previous = reels[index]?.[frame - 1]
      if (previous) spinning.add(previous.slug)
      const dish = pickFrom(catalog, spinning, random) ?? pickFrom(catalog, new Set([...blocked, ...visible]), random)
      if (!dish) return null
      row[index] = dish
      visible.add(dish.slug)
    }
    if (visible.size !== days) return null
    for (let index = 0; index < days; index += 1) reels[index]!.push(row[index]!)
  }

  return { reels, landed }
}
