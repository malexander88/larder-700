import type { ShoppingAddition } from "./shopping-list"

/** A week of dinners is the most that still reads as separate reels on a phone. */
export const LUCKY_DIP_DAYS = [1, 2, 3, 4, 5, 6, 7] as const

/** Photos on each spinning wheel. Enough to see them pass, not so many they blur. */
export const WHEEL_CELLS = 8

/** Wall-clock time from the start of a spin until the last reel stops. */
export const LUCKY_SPIN_MS = 3000

export type LuckySpin<T extends { slug: string }> = {
  reels: T[][]
  landed: T[]
}

/**
 * How long one open reel scrolls. Reels stop from left to right.
 * The last open reel finishes at LUCKY_SPIN_MS.
 */
export function reelDurationMs(order: number, openCount: number): number {
  if (openCount <= 1) return LUCKY_SPIN_MS
  const first = 2200
  const span = LUCKY_SPIN_MS - first
  return Math.round(first + (span * order) / (openCount - 1))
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

/**
 * Build a fruit-machine spin. Each open reel is its own strip of different
 * dinners, and no dinner is used on more than one reel, so two windows cannot
 * show the same dish no matter where they are on the wheel. Held dinners stay
 * put. The last cell of each open reel is the one it stops on.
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
  const pool = shuffle(uniquePool(catalog, blocked), random)
  if (pool.length < openIndexes.length) return null
  if (openIndexes.length === 0) {
    return { reels: heldSlots.map((dish) => [dish!]), landed: heldSlots.map((dish) => dish!) }
  }

  const requested = Math.max(1, options.frames ?? WHEEL_CELLS)
  const cells = Math.max(1, Math.min(requested, Math.floor(pool.length / openIndexes.length)))
  const winners = pool.slice(0, openIndexes.length)
  const rest = pool.slice(openIndexes.length)
  const winnerAt = new Map<number, T>()
  openIndexes.forEach((index, order) => {
    const winner = winners[order]
    if (winner) winnerAt.set(index, winner)
  })
  const landed = heldSlots.map((dish, index) => dish ?? winnerAt.get(index)!)
  const reels: T[][] = []

  for (let index = 0; index < days; index += 1) {
    const heldDish = heldSlots[index]
    if (heldDish) {
      reels.push(Array.from({ length: cells }, () => heldDish))
      continue
    }
    const order = openIndexes.indexOf(index)
    const strip: T[] = []
    for (let cell = 0; cell < cells - 1; cell += 1) {
      const dish = rest[cell * openIndexes.length + order]
      if (!dish) return null
      strip.push(dish)
    }
    const winner = winnerAt.get(index)
    if (!winner) return null
    strip.push(winner)
    reels.push(strip)
  }

  return { reels, landed }
}
