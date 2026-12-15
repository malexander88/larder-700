import assert from "node:assert/strict"
import test from "node:test"
import { foods } from "./foods"
import {
  chooseSharedIngredient,
  dishesWithIngredient,
  isPantryStaple,
  LUCKY_SPIN_MS,
  luckyDipAdditions,
  matchKeys,
  reelDurationMs,
  spinLuckyDip,
  WHEEL_CELLS,
  type LuckyDish,
  type MatchDish,
  type MatchFood,
} from "./lucky-dip"
import { addToShoppingList, formatQuantityList } from "./shopping-list"
import type { Food } from "./schema"

function dinners(count: number): LuckyDish[] {
  return Array.from({ length: count }, (_, index) => ({
    slug: `dish-${index}`,
    title: `Dish ${index}`,
  }))
}

function slugs<T extends { slug: string }>(items: readonly T[]) {
  return items.map((item) => item.slug)
}

test("a spin lands on different dinners and never repeats one in a frame", () => {
  const catalog = dinners(48)
  const spin = spinLuckyDip(catalog, 4, [null, null, null, null], { random: () => 0.3, frames: 12 })
  assert.ok(spin)
  assert.equal(spin.landed.length, 4)
  assert.equal(new Set(slugs(spin.landed)).size, 4)
  assert.equal(spin.reels.length, 4)
  for (const reel of spin.reels) assert.equal(reel.length, 12)
  for (let frame = 0; frame < 12; frame += 1) {
    const shown: string[] = spin.reels.map((reel) => reel[frame]!.slug)
    assert.equal(new Set(shown).size, shown.length)
  }
  const used = new Set<string>()
  for (const reel of spin.reels) {
    for (const dish of reel) {
      assert.equal(used.has(dish.slug), false)
      used.add(dish.slug)
    }
    assert.equal(reel.at(-1)?.slug, spin.landed[spin.reels.indexOf(reel)]?.slug)
  }
})

test("a held dinner stays on its reel and is not on any spinning wheel", () => {
  const catalog = dinners(40)
  const held = catalog[3]!
  const spin = spinLuckyDip(catalog, 3, [held, null, null], { random: () => 0.15 })
  assert.ok(spin)
  assert.equal(spin.landed[0]?.slug, held.slug)
  assert.ok(spin.reels[0]!.every((dish) => dish.slug === held.slug))
  assert.equal(spin.reels[1]!.length, WHEEL_CELLS)
  for (const reel of spin.reels.slice(1)) {
    assert.equal(new Set(slugs(reel)).size, reel.length)
    assert.equal(reel.some((dish) => dish.slug === held.slug), false)
    assert.equal(reel.at(-1)?.slug === spin.reels[1]!.at(-1)?.slug && reel !== spin.reels[1], false)
  }
  const spinning = new Set<string>()
  for (const reel of spin.reels.slice(1)) {
    for (const dish of reel) {
      assert.equal(spinning.has(dish.slug), false)
      spinning.add(dish.slug)
    }
  }
})

test("the last reel is timed to stop at 3 seconds and earlier reels stop sooner", () => {
  assert.equal(reelDurationMs(0, 1), LUCKY_SPIN_MS)
  assert.equal(reelDurationMs(2, 3), LUCKY_SPIN_MS)
  assert.ok(reelDurationMs(0, 3) < reelDurationMs(1, 3))
  assert.ok(reelDurationMs(1, 3) < reelDurationMs(2, 3))
  assert.ok(reelDurationMs(0, 7) >= 2000)
  assert.equal(reelDurationMs(6, 7), LUCKY_SPIN_MS)
})

test("spin again keeps holds and will not bring back anything still on screen", () => {
  const catalog = dinners(12)
  const first = spinLuckyDip(catalog, 3, [null, null, null], { random: () => 0.2 })
  assert.ok(first)
  const held = [first.landed[0]!, null, null]
  const avoid = slugs(first.landed)
  const second = spinLuckyDip(catalog, 3, held, { random: () => 0.8, avoid })
  assert.ok(second)
  assert.equal(second.landed[0]?.slug, first.landed[0]?.slug)
  assert.equal(second.landed.filter((dish) => dish.slug === first.landed[0]?.slug).length, 1)
  for (const dish of second.landed.slice(1)) assert.equal(avoid.includes(dish.slug), false)
  for (const reel of second.reels.slice(1)) {
    for (const dish of reel) assert.equal(avoid.includes(dish.slug), false)
  }
  for (let frame = 0; frame < second.reels[0]!.length; frame += 1) {
    const shown: string[] = second.reels.map((reel) => reel[frame]!.slug)
    assert.equal(new Set(shown).size, shown.length)
  }
})

test("the same dinner cannot be held twice and a short catalogue refuses the spin", () => {
  const catalog = dinners(3)
  const dish = catalog[0]!
  assert.equal(spinLuckyDip(catalog, 2, [dish, dish]), null)
  assert.equal(spinLuckyDip(catalog, 4, [null, null, null, null]), null)
  const first = spinLuckyDip(catalog, 3, [null, null, null], { random: () => 0 })
  assert.ok(first)
  assert.equal(
    spinLuckyDip(catalog, 3, [null, null, null], { random: () => 0, avoid: slugs(first.landed) }),
    null,
  )
  assert.equal(spinLuckyDip(catalog, 0, []), null)
})

test("oils, butter, salt and pepper are staples, and the main ingredients are not", () => {
  assert.equal(isPantryStaple("olive-oil", "olive oil"), true)
  assert.equal(isPantryStaple("rapeseed-oil", "rapeseed oil"), true)
  assert.equal(isPantryStaple("sesame-oil", "toasted sesame oil"), true)
  assert.equal(isPantryStaple("sunflower-oil", "sunflower oil"), true)
  assert.equal(isPantryStaple("salt", "fine sea salt"), true)
  assert.equal(isPantryStaple("black-pepper", "black peppercorns"), true)
  assert.equal(isPantryStaple("seasoning", "ground black pepper"), true)
  assert.equal(isPantryStaple("cultured-butter", "unsalted butter"), true)
  assert.equal(isPantryStaple("water", "cold tap water"), true)
  assert.equal(isPantryStaple("peanut-butter", "peanut butter"), false)
  assert.equal(isPantryStaple("butter-beans", "canned butter beans"), false)
  assert.equal(isPantryStaple("butternut", "butternut squash"), false)
  assert.equal(isPantryStaple("red-pepper", "red peppers"), false)
  assert.equal(isPantryStaple("cayenne", "cayenne pepper"), false)
  assert.equal(isPantryStaple("chicken-breast-raw", "skinless chicken breast fillets"), false)
  assert.equal(isPantryStaple("tuna-water", "tuna in spring water"), false)
  assert.equal(isPantryStaple("watercress", "watercress"), false)

  const staples = Object.entries(foods)
    .filter(([id, food]) => isPantryStaple(id, food.shopName))
    .map(([id]) => id)
    .sort()
  assert.deepEqual(staples, ["black-pepper", "olive-oil", "rapeseed-oil", "salt", "sesame-oil", "water"])
})

function food(shopName: string, aisle: Food["aisle"]): Food {
  return {
    shopName,
    label: shopName,
    aisle,
    per100g: { calories: 100, protein: 10, carbs: 0, fat: 2, fibre: 0 },
    displayAs: "g",
    flags: [],
    shopping: true,
  }
}

test("held dinners add merged ingredients and leave the staples off the list", () => {
  const dishes: LuckyDish[] = [
    {
      slug: "ginger-chicken",
      title: "Ginger chicken and broccoli",
      ingredients: [
        { id: "chicken-breast-raw", name: "skinless chicken breast fillets", grams: 200 },
        { id: "broccoli", name: "broccoli", grams: 150 },
        { id: "olive-oil", name: "olive oil", grams: 10 },
        { id: "salt", name: "fine sea salt", grams: 1 },
        { id: "black-pepper", name: "black peppercorns", grams: 1 },
        { id: "butter", name: "unsalted butter", grams: 15 },
        { id: "water", name: "cold tap water", grams: 100 },
      ],
    },
    {
      slug: "chicken-tray",
      title: "Chicken tray roast",
      ingredients: [
        { id: "chicken-breast-raw", name: "chicken", grams: 150 },
        { id: "rapeseed-oil", name: "rapeseed oil", grams: 8 },
        { id: "sesame-oil", name: "toasted sesame oil", grams: 3 },
        { id: "butter-beans", name: "canned butter beans", grams: 200 },
        { id: "peanut-butter", name: "peanut butter", grams: 20 },
        { id: "red-pepper", name: "red peppers", grams: 80 },
      ],
    },
  ]
  const lines = addToShoppingList([], luckyDipAdditions(dishes), {
    "chicken-breast-raw": food("skinless chicken breast fillets", "meat-fish"),
    broccoli: food("broccoli", "fruit-veg"),
    "butter-beans": food("canned butter beans", "tins-jars"),
    "peanut-butter": food("peanut butter", "tins-jars"),
    "red-pepper": food("red peppers", "fruit-veg"),
    "olive-oil": food("olive oil", "oils-sauces"),
    salt: food("fine sea salt", "spices"),
    "black-pepper": food("black peppercorns", "spices"),
  })
  const byId = new Map(lines.map((line) => [line.nutritionId, line]))
  assert.equal(formatQuantityList(byId.get("chicken-breast-raw")!.quantities), "350g")
  assert.deepEqual(
    byId.get("chicken-breast-raw")!.sources.map((source) => source.title),
    ["Ginger chicken and broccoli", "Chicken tray roast"],
  )
  assert.equal(formatQuantityList(byId.get("broccoli")!.quantities), "150g")
  assert.equal(formatQuantityList(byId.get("butter-beans")!.quantities), "200g")
  assert.equal(formatQuantityList(byId.get("peanut-butter")!.quantities), "20g")
  assert.equal(formatQuantityList(byId.get("red-pepper")!.quantities), "80g")
  assert.equal(byId.has("olive-oil"), false)
  assert.equal(byId.has("rapeseed-oil"), false)
  assert.equal(byId.has("sesame-oil"), false)
  assert.equal(byId.has("salt"), false)
  assert.equal(byId.has("black-pepper"), false)
  assert.equal(byId.has("butter"), false)
  assert.equal(byId.has("water"), false)
  assert.equal(lines.length, 5)
})

const matchFoods: Record<string, MatchFood> = {
  "chicken-breast-raw": { aisle: "meat-fish", shopName: "skinless chicken breast fillets", flags: ["meat", "chicken"] },
  "chicken-thigh-raw": { aisle: "meat-fish", shopName: "skinless chicken thigh fillets", flags: ["meat", "chicken"] },
  broccoli: { aisle: "fruit-veg", shopName: "broccoli" },
  garlic: { aisle: "fruit-veg", shopName: "garlic" },
  "olive-oil": { aisle: "oils-sauces", shopName: "olive oil" },
  salt: { aisle: "spices", shopName: "fine sea salt" },
  "basmati-dry": { aisle: "grains", shopName: "basmati rice" },
  "beef-mince-5": { aisle: "meat-fish", shopName: "lean beef mince 5% fat", flags: ["meat", "beef"] },
}

function plate(slug: string, ingredients: MatchDish["ingredients"]): MatchDish {
  return { slug, ingredients }
}

test("match keys are proteins and substantial sides, not oil, salt or garlic", () => {
  const keys = matchKeys(
    plate("stir", [
      { id: "chicken-breast-raw", name: "chicken", flags: ["chicken"], grams: 200 },
      { id: "broccoli", name: "broccoli", grams: 150 },
      { id: "basmati-dry", name: "basmati rice", grams: 90 },
      { id: "garlic", name: "garlic", grams: 10 },
      { id: "olive-oil", name: "olive oil", grams: 8 },
      { id: "salt", name: "fine sea salt", grams: 1 },
    ]),
    matchFoods,
  ).map((item) => item.key)
  assert.deepEqual(keys.sort(), ["id:basmati-dry", "id:broccoli", "protein:chicken"])
})

test("with nothing held, matched dinners share one protein or side", () => {
  const catalog = [
    plate("a", [{ id: "chicken-breast-raw", flags: ["chicken"], grams: 200 }, { id: "broccoli", grams: 100 }]),
    plate("b", [{ id: "chicken-thigh-raw", flags: ["chicken"], grams: 180 }]),
    plate("c", [{ id: "chicken-breast-raw", flags: ["chicken"], grams: 160 }, { id: "basmati-dry", grams: 80 }]),
    plate("d", [{ id: "beef-mince-5", flags: ["beef"], grams: 200 }]),
    plate("e", [{ id: "broccoli", grams: 200 }]),
  ]
  const shared = chooseSharedIngredient(catalog, [], 3, matchFoods, () => 0)
  assert.ok(shared)
  assert.equal(shared.key, "protein:chicken")
  const pool = dishesWithIngredient(catalog, shared.key, matchFoods)
  const spin = spinLuckyDip(pool, 3, [null, null, null], { random: () => 0.2 })
  assert.ok(spin)
  for (const dish of spin.landed) {
    assert.equal(matchKeys(dish, matchFoods).some((item) => item.key === "protein:chicken"), true)
  }
  assert.equal(new Set(spin.landed.map((dish) => dish.slug)).size, 3)
})

test("after a hold, new dinners share a main ingredient with what is held", () => {
  const held = plate("held", [{ id: "broccoli", grams: 200 }, { id: "chicken-breast-raw", flags: ["chicken"], grams: 180 }])
  const catalog = [
    held,
    plate("broc-1", [{ id: "broccoli", grams: 180 }]),
    plate("broc-2", [{ id: "broccoli", grams: 160 }, { id: "beef-mince-5", flags: ["beef"], grams: 150 }]),
    plate("beef-only", [{ id: "beef-mince-5", flags: ["beef"], grams: 200 }]),
  ]
  const shared = chooseSharedIngredient(catalog, [held], 2, matchFoods, () => 0.99)
  assert.ok(shared)
  assert.equal(["protein:chicken", "id:broccoli"].includes(shared.key), true)
  const pool = dishesWithIngredient(catalog, shared.key, matchFoods)
  const spin = spinLuckyDip(pool, 3, [held, null, null], { avoid: [held.slug], random: () => 0.1 })
  assert.ok(spin)
  assert.equal(spin.landed[0]?.slug, "held")
  for (const dish of spin.landed.slice(1)) {
    assert.equal(matchKeys(dish, matchFoods).some((item) => item.key === shared.key), true)
    assert.equal(dish.slug === "held", false)
  }
})

test("match ingredients refuses a spin when too few dinners share anything substantial", () => {
  const catalog = [
    plate("a", [{ id: "chicken-breast-raw", flags: ["chicken"], grams: 200 }]),
    plate("b", [{ id: "beef-mince-5", flags: ["beef"], grams: 200 }]),
    plate("c", [{ id: "broccoli", grams: 100 }]),
  ]
  assert.equal(chooseSharedIngredient(catalog, [], 2, matchFoods, () => 0), null)
  const held = plate("held", [{ id: "garlic", grams: 10 }, { id: "salt", grams: 1 }])
  assert.equal(chooseSharedIngredient([held, ...catalog], [held], 1, matchFoods, () => 0), null)
})
