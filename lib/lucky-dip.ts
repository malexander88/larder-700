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

const MATCH_AISLES = new Set(["fruit-veg", "meat-fish", "plant-based", "grains", "frozen"])
const SKIP_MATCH_AISLES = new Set(["spices", "oils-sauces"])
/** Aromatics and garnishes turn up in almost every dinner, so they are not a match. */
const AROMATIC_IDS = new Set([
  "garlic",
  "ginger",
  "chilli-fresh",
  "coriander-leaf",
  "parsley",
  "mint",
  "basil",
  "dill",
  "rosemary",
  "sage",
  "curry-leaves",
  "lemon",
  "lime",
  "lemon-juice",
  "lime-juice",
  "orange",
  "orange-juice",
])
const MIN_MATCH_GRAMS = 40
const PROTEIN_FLAGS = ["chicken", "beef", "pork", "turkey", "fish", "seafood", "tofu", "egg", "legume"] as const
const PROTEIN_LABEL: Record<(typeof PROTEIN_FLAGS)[number], string> = {
  chicken: "chicken",
  beef: "beef",
  pork: "pork",
  turkey: "turkey",
  fish: "fish",
  seafood: "seafood",
  tofu: "tofu",
  egg: "egg",
  legume: "beans or lentils",
}

export type MatchIngredient = { id: string; name?: string; flags?: string[]; grams?: number }
export type MatchDish = { slug: string; ingredients?: MatchIngredient[] }
export type MatchFood = { aisle?: string; shopName?: string; flags?: string[] }

export type SharedIngredient = { key: string; label: string }

function isMatchIngredient(ingredient: MatchIngredient, foods: Record<string, MatchFood>): boolean {
  const food = foods[ingredient.id]
  const name = ingredient.name || food?.shopName || ""
  if (isPantryStaple(ingredient.id, name)) return false
  if (AROMATIC_IDS.has(ingredient.id)) return false
  if (ingredient.grams != null && ingredient.grams < MIN_MATCH_GRAMS) return false
  if (food?.aisle && SKIP_MATCH_AISLES.has(food.aisle)) return false
  const flags = [...(ingredient.flags ?? []), ...(food?.flags ?? [])]
  if (PROTEIN_FLAGS.some((flag) => flags.includes(flag))) return true
  if (!food?.aisle) return false
  return MATCH_AISLES.has(food.aisle)
}

/** Proteins group by animal or plant (chicken, beef, tofu). Vegetables and sides stay as the actual food. */
export function matchKeys(dish: MatchDish, foods: Record<string, MatchFood> = {}): SharedIngredient[] {
  const found = new Map<string, string>()
  for (const ingredient of dish.ingredients ?? []) {
    if (!ingredient.id || !isMatchIngredient(ingredient, foods)) continue
    const flags = [...(ingredient.flags ?? []), ...(foods[ingredient.id]?.flags ?? [])]
    const protein = PROTEIN_FLAGS.find((flag) => flags.includes(flag))
    if (protein) {
      found.set(`protein:${protein}`, PROTEIN_LABEL[protein])
      continue
    }
    found.set(`id:${ingredient.id}`, foods[ingredient.id]?.shopName || ingredient.name || ingredient.id)
  }
  return [...found].map(([key, label]) => ({ key, label }))
}

/**
 * One protein or side that enough dinners share.
 * With nothing held, the dinners only have to share it with each other.
 * With holds, it has to be on a held dinner, and enough other dinners must have it too.
 */
export function chooseSharedIngredient(
  catalog: readonly MatchDish[],
  held: readonly MatchDish[],
  needed: number,
  foods: Record<string, MatchFood> = {},
  random: () => number = Math.random,
): SharedIngredient | null {
  if (needed < 1) return null
  const heldSlugs = new Set(held.map((dish) => dish.slug))
  const allowed = held.length > 0 ? new Set(held.flatMap((dish) => matchKeys(dish, foods).map((item) => item.key))) : null
  if (allowed && allowed.size === 0) return null
  const groups = new Map<string, { label: string; count: number }>()
  for (const dish of catalog) {
    if (heldSlugs.has(dish.slug)) continue
    for (const item of matchKeys(dish, foods)) {
      if (allowed && !allowed.has(item.key)) continue
      const group = groups.get(item.key) ?? { label: item.label, count: 0 }
      group.count += 1
      groups.set(item.key, group)
    }
  }
  const viable = [...groups.entries()].filter(([, group]) => group.count >= needed)
  if (viable.length === 0) return null
  const rich = viable.filter(([, group]) => group.count >= needed * 4)
  const pool = rich.length > 0 ? rich : viable
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length))
  const chosen = pool[index]
  if (!chosen) return null
  return { key: chosen[0], label: chosen[1].label }
}

export function dishesWithIngredient<T extends MatchDish>(catalog: readonly T[], key: string, foods: Record<string, MatchFood> = {}): T[] {
  return catalog.filter((dish) => matchKeys(dish, foods).some((item) => item.key === key))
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
