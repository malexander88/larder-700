import assert from "node:assert/strict"
import test from "node:test"
import type { CatalogItem } from "./filter"
import { loadCatalog } from "./recipes.server"
import {
  foodIsNut,
  fuzzyIncludes,
  pantryCoverage,
  parseSmartQuery,
  removePantryMode,
  removePhrase,
  searchRecipes,
  unrecognizedKeywords,
  type Constraint,
} from "./smart-search"

function food(id: string, name: string, flags: string[] = []) {
  return { id, name, flags }
}

function dinner(partial: Partial<CatalogItem> & Pick<CatalogItem, "slug" | "title" | "cuisine">): CatalogItem {
  const ingredients = partial.ingredients ?? []
  const search = [partial.title, partial.summary, partial.cuisine, partial.protein, ...ingredients.map((item) => item.name)]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return {
    summary: partial.summary ?? `${partial.title} with a measured plate for two.`,
    protein: partial.protein ?? "chicken",
    dietary: partial.dietary ?? [],
    difficulty: "easy",
    servings: 2,
    prepMinutes: 8,
    cookMinutes: 12,
    totalMinutes: partial.totalMinutes ?? 20,
    calories: partial.calories ?? 480,
    proteinG: partial.proteinG ?? 32,
    carbsG: 40,
    fatG: 12,
    fibreG: 6,
    image: `/images/recipes/${partial.slug}.webp`,
    imageAlt: `${partial.title} on a plate`,
    search,
    ingredientCount: partial.ingredientCount ?? ingredients.length,
    hasNuts: partial.hasNuts ?? false,
    ...partial,
    ingredients,
  }
}

function kinds(constraints: Constraint[]) {
  return constraints.map((constraint) => `${constraint.kind}:${constraint.label}`)
}

test("asian noodles sentence parses every constraint and drops the chatter", () => {
  const query = parseSmartQuery(
    "i want an asian dish with noodles and no eggs that i could cook in under 20 minutes with 5 ingredients or less",
  )
  assert.deepEqual(kinds(query.constraints), [
    "cuisine:Asian",
    "include:Noodles",
    "exclude:No eggs",
    "time:Under 20 min",
    "count:5 ingredients or fewer",
  ])
  assert.deepEqual(
    query.constraints.find((constraint) => constraint.kind === "cuisine")?.cuisines?.slice().sort(),
    ["Chinese", "Indian", "Japanese", "Thai"],
  )
  assert.deepEqual(query.keywords, [])
})

test("an english dinner with mince and potatoes asks for British mince and potatoes", () => {
  const query = parseSmartQuery("an english dinner with mince and potatoes")
  assert.deepEqual(kinds(query.constraints), ["cuisine:British", "include:Mince", "include:Potatoes"])
  assert.deepEqual(query.keywords, [])
})

test("cuisine synonyms land on the cuisines that exist", () => {
  assert.equal(parseSmartQuery("pub grub").constraints[0]?.label, "British")
  assert.deepEqual(parseSmartQuery("uk supper").constraints[0]?.cuisines, ["British"])
  assert.deepEqual(parseSmartQuery("pasta night").constraints[0]?.cuisines, ["Italian"])
  assert.deepEqual(parseSmartQuery("tex-mex tacos").constraints.find((item) => item.kind === "cuisine")?.cuisines, ["Mexican"])
  assert.deepEqual(parseSmartQuery("a lebanese meal").constraints[0]?.cuisines, ["Middle Eastern"])
  assert.deepEqual(parseSmartQuery("greek salad").constraints[0]?.cuisines, ["Mediterranean"])
  const korean = parseSmartQuery("korean stew")
  assert.equal(korean.constraints.some((constraint) => constraint.kind === "cuisine"), false)
  assert.ok(korean.keywords.includes("korean"))
})

test("mince matches every mince, and beef mince stays beef", () => {
  const beef = dinner({
    slug: "beef",
    title: "Beef mince cottage pie",
    cuisine: "British",
    protein: "beef",
    ingredients: [food("beef-mince-5", "lean beef mince 5% fat", ["meat", "animal", "beef"]), food("new-potatoes", "new potatoes")],
  })
  const pork = dinner({
    slug: "pork",
    title: "Pork mince noodles",
    cuisine: "Chinese",
    protein: "pork",
    ingredients: [food("pork-mince-5", "lean pork mince 5% fat", ["meat", "animal", "pork"]), food("rice-noodles-dry", "rice noodles")],
  })
  const turkey = dinner({
    slug: "turkey",
    title: "Turkey mince chilli",
    cuisine: "Mexican",
    protein: "turkey",
    ingredients: [food("turkey-mince-raw", "turkey breast mince", ["meat", "animal", "turkey"])],
  })
  const anyMince = searchRecipes([beef, pork, turkey], parseSmartQuery("mince")).matches.map((item) => item.slug)
  assert.deepEqual(anyMince.sort(), ["beef", "pork", "turkey"])
  const onlyBeef = searchRecipes([beef, pork, turkey], parseSmartQuery("beef mince and potatoes")).matches.map((item) => item.slug)
  assert.deepEqual(onlyBeef, ["beef"])
})

test("plurals and prawn synonyms share one ingredient", () => {
  const prawn = dinner({
    slug: "prawn",
    title: "Prawn noodles",
    cuisine: "Thai",
    protein: "seafood",
    ingredients: [food("prawns-raw", "raw king prawns", ["seafood", "animal"]), food("rice-noodles-dry", "rice noodles")],
  })
  assert.equal(searchRecipes([prawn], parseSmartQuery("shrimp noodles")).matches.length, 1)
  assert.equal(searchRecipes([prawn], parseSmartQuery("prawns")).matches.length, 1)
  const rice = dinner({
    slug: "rice",
    title: "Chicken rice",
    cuisine: "Indian",
    ingredients: [food("basmati-dry", "basmati rice"), food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"])],
  })
  const noodles = dinner({
    slug: "noodles",
    title: "Rice noodle soup",
    cuisine: "Thai",
    ingredients: [food("rice-noodles-dry", "rice noodles")],
  })
  assert.deepEqual(searchRecipes([rice, noodles], parseSmartQuery("rice")).matches.map((item) => item.slug), ["rice"])
  assert.deepEqual(searchRecipes([rice, noodles], parseSmartQuery("rice noodles")).matches.map((item) => item.slug), ["noodles"])
})

test("fish means any fish fillet and not fish sauce", () => {
  const cod = dinner({
    slug: "cod",
    title: "Cod tray",
    cuisine: "British",
    protein: "fish",
    ingredients: [food("cod-raw", "cod fillet", ["fish", "animal"])],
  })
  const sauce = dinner({
    slug: "sauce",
    title: "Tofu with fish sauce",
    cuisine: "Thai",
    protein: "tofu",
    dietary: ["vegetarian"],
    ingredients: [food("tofu-firm", "firm tofu", ["tofu"]), food("fish-sauce", "fish sauce", ["fish", "animal"])],
  })
  assert.deepEqual(searchRecipes([cod, sauce], parseSmartQuery("fish")).matches.map((item) => item.slug), ["cod"])
})

test("exclusions use allergen flags, nut names, and free-from phrasing", () => {
  const eggs = dinner({
    slug: "eggs",
    title: "Egg fried rice",
    cuisine: "Chinese",
    protein: "eggs",
    dietary: ["vegetarian"],
    ingredients: [food("egg-whole", "medium eggs", ["egg", "animal"]), food("basmati-dry", "basmati rice")],
  })
  const plain = dinner({
    slug: "plain",
    title: "Tofu rice",
    cuisine: "Chinese",
    protein: "tofu",
    dietary: ["vegetarian", "vegan", "dairy-free"],
    ingredients: [food("tofu-firm", "firm tofu", ["tofu"]), food("basmati-dry", "basmati rice")],
  })
  const cheesy = dinner({
    slug: "cheese",
    title: "Cheese toast",
    cuisine: "British",
    dietary: ["vegetarian"],
    ingredients: [food("cheddar", "cheddar", ["dairy", "animal"])],
  })
  const nutty = dinner({
    slug: "nuts",
    title: "Walnut rice",
    cuisine: "Indian",
    hasNuts: true,
    ingredients: [food("walnuts", "walnuts"), food("basmati-dry", "basmati rice")],
  })
  const pasta = dinner({
    slug: "pasta",
    title: "Tomato spaghetti",
    cuisine: "Italian",
    ingredients: [food("spaghetti-wholewheat", "wholewheat spaghetti", ["gluten"])],
  })
  assert.deepEqual(searchRecipes([eggs, plain], parseSmartQuery("no eggs")).matches.map((item) => item.slug), ["plain"])
  assert.deepEqual(searchRecipes([eggs, plain], parseSmartQuery("egg-free rice")).matches.map((item) => item.slug), ["plain"])
  assert.deepEqual(searchRecipes([cheesy, plain], parseSmartQuery("dairy-free")).matches.map((item) => item.slug), ["plain"])
  assert.deepEqual(searchRecipes([cheesy, plain], parseSmartQuery("gluten free")).matches.map((item) => item.slug), ["cheese", "plain"])
  assert.deepEqual(searchRecipes([pasta, plain], parseSmartQuery("gluten free")).matches.map((item) => item.slug), ["plain"])
  assert.deepEqual(searchRecipes([nutty, plain], parseSmartQuery("nut free")).matches.map((item) => item.slug), ["plain"])
  assert.equal(foodIsNut("nutritional-yeast", "nutritional yeast"), false)
  assert.equal(foodIsNut("peanut-butter", "peanut butter"), true)
})

test("diet, time, calories, protein and ingredient count", () => {
  const quick = dinner({
    slug: "quick",
    title: "Quick tofu",
    cuisine: "Japanese",
    protein: "tofu",
    dietary: ["vegetarian", "vegan", "high-protein"],
    totalMinutes: 18,
    calories: 420,
    proteinG: 34,
    ingredientCount: 5,
    ingredients: [food("tofu-firm", "firm tofu", ["tofu"])],
  })
  const slow = dinner({
    slug: "slow",
    title: "Slow stew",
    cuisine: "British",
    protein: "beef",
    dietary: [],
    totalMinutes: 50,
    calories: 610,
    proteinG: 28,
    ingredientCount: 9,
    ingredients: [food("beef-stewing-lean", "stewing beef", ["meat", "beef"])],
  })
  const fish = dinner({
    slug: "fish",
    title: "Salmon bowl",
    cuisine: "Japanese",
    protein: "fish",
    dietary: ["high-protein", "dairy-free"],
    totalMinutes: 25,
    calories: 480,
    proteinG: 36,
    ingredientCount: 6,
    ingredients: [food("salmon-raw", "salmon fillet", ["fish", "animal"])],
  })
  assert.deepEqual(searchRecipes([quick, slow], parseSmartQuery("quick")).matches.map((item) => item.slug), ["quick"])
  assert.equal(parseSmartQuery("< 30 mins").constraints[0]?.maxMinutes, 30)
  assert.equal(parseSmartQuery("in half an hour").constraints[0]?.maxMinutes, 30)
  assert.deepEqual(searchRecipes([quick, slow], parseSmartQuery("under 20 minutes")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, slow], parseSmartQuery("5 ingredients or less")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, slow], parseSmartQuery("few ingredients")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, slow], parseSmartQuery("under 500 calories")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, slow, fish], parseSmartQuery("over 40g protein")).matches.map((item) => item.slug), [])
  assert.deepEqual(searchRecipes([quick, fish, slow], parseSmartQuery("over 30g protein")).matches.map((item) => item.slug).sort(), ["fish", "quick"])
  assert.deepEqual(searchRecipes([quick, fish, slow], parseSmartQuery("veggie")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, fish, slow], parseSmartQuery("vegan")).matches.map((item) => item.slug), ["quick"])
  assert.deepEqual(searchRecipes([quick, fish, slow], parseSmartQuery("pescatarian")).matches.map((item) => item.slug).sort(), ["fish", "quick"])
  assert.deepEqual(searchRecipes([quick, fish, slow], parseSmartQuery("high protein")).matches.map((item) => item.slug).sort(), ["fish", "quick"])
})

test("leftover words are a fuzzy keyword search and can be removed", () => {
  const kedgeree = dinner({
    slug: "kedgeree",
    title: "Smoked haddock kedgeree",
    cuisine: "British",
    protein: "fish",
    summary: "Rice, eggs and smoked haddock.",
    ingredients: [food("haddock-raw", "haddock fillet", ["fish"])],
  })
  const other = dinner({
    slug: "other",
    title: "Tomato soup",
    cuisine: "British",
    summary: "A blended tomato soup.",
    ingredients: [food("chopped-tomatoes", "chopped tomatoes")],
  })
  const parsed = parseSmartQuery("kedgeree for dinner")
  assert.deepEqual(parsed.keywords, ["kedgeree"])
  assert.deepEqual(searchRecipes([kedgeree, other], parsed).matches.map((item) => item.slug), ["kedgeree"])
  assert.equal(fuzzyIncludes("smoked haddock kedgeree", "kedgere"), true)
  const removed = removePhrase("kedgeree for dinner", "kedgeree")
  assert.equal(removed, "for dinner")
  assert.deepEqual(unrecognizedKeywords([kedgeree], parseSmartQuery("xylophone")), ["xylophone"])
})

test("an empty result relaxes the single constraint that leaves the nearest dinners", () => {
  const close = dinner({
    slug: "close",
    title: "Thai noodle bowl",
    cuisine: "Thai",
    protein: "tofu",
    dietary: ["vegetarian", "vegan"],
    totalMinutes: 18,
    ingredientCount: 8,
    ingredients: [food("rice-noodles-dry", "rice noodles"), food("tofu-firm", "firm tofu", ["tofu"])],
  })
  const far = dinner({
    slug: "far",
    title: "Beef stew",
    cuisine: "British",
    protein: "beef",
    totalMinutes: 60,
    ingredientCount: 10,
    ingredients: [food("beef-stewing-lean", "stewing beef", ["meat", "beef"]), food("egg-whole", "medium eggs", ["egg"])],
  })
  const outcome = searchRecipes([close, far], parseSmartQuery("asian noodles no eggs under 20 minutes with 5 ingredients or less"))
  assert.equal(outcome.matches.length, 0)
  assert.ok(outcome.relaxed)
  assert.equal(outcome.relaxed?.label, "5 ingredients or fewer")
  assert.deepEqual(outcome.relaxed?.items.map((item) => item.slug), ["close"])
})

test("I have lists a pantry and still filters the rest of the sentence", () => {
  const ready = dinner({
    slug: "ready",
    title: "Chicken and rice",
    cuisine: "Thai",
    protein: "chicken",
    totalMinutes: 15,
    ingredients: [
      food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"]),
      food("basmati-dry", "basmati rice"),
      food("salt", "salt"),
      food("rapeseed-oil", "rapeseed oil"),
    ],
  })
  const needsMore = dinner({
    slug: "more",
    title: "Thai chicken noodles",
    cuisine: "Thai",
    protein: "chicken",
    totalMinutes: 18,
    ingredients: [
      food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"]),
      food("rice-noodles-dry", "rice noodles"),
      food("spinach", "spinach"),
      food("egg-whole", "medium eggs", ["egg", "animal"]),
    ],
  })
  const slow = dinner({
    slug: "slow",
    title: "Slow Thai chicken",
    cuisine: "Thai",
    protein: "chicken",
    totalMinutes: 50,
    ingredients: [food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"]), food("basmati-dry", "basmati rice")],
  })
  const query = parseSmartQuery("I have chicken and rice, no eggs, under 20 mins, Asian")
  assert.equal(query.pantry?.groupIds.includes("chicken"), true)
  assert.equal(query.pantry?.groupIds.includes("rice"), true)
  assert.equal(query.constraints.some((constraint) => constraint.kind === "include"), false)
  assert.equal(query.constraints.some((constraint) => constraint.label === "Using what you have"), true)
  assert.equal(query.constraints.some((constraint) => constraint.label === "No eggs"), true)
  assert.equal(query.constraints.some((constraint) => constraint.label === "Under 20 min"), true)
  assert.equal(query.constraints.some((constraint) => constraint.label === "Asian"), true)
  const result = searchRecipes([needsMore, ready, slow], query)
  assert.deepEqual(result.matches.map((item) => item.slug), ["ready"])
  const score = pantryCoverage(ready, query)
  assert.deepEqual(score, { have: 2, total: 2, missing: [] })
  const gap = pantryCoverage(needsMore, parseSmartQuery("I've got chicken"))
  assert.equal(gap?.have, 1)
  assert.equal(gap?.total, 4)
  assert.deepEqual(gap?.missing.map((item) => item.id), ["rice-noodles-dry", "spinach", "egg-whole"])
})

test("a comma-separated cupboard list is pantry mode and sorts by fewest missing", () => {
  const close = dinner({
    slug: "close",
    title: "Chicken rice",
    cuisine: "Indian",
    ingredients: [
      food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"]),
      food("basmati-dry", "basmati rice"),
      food("spinach", "spinach"),
      food("salt", "salt"),
      food("water", "water"),
    ],
  })
  const far = dinner({
    slug: "far",
    title: "Bean stew",
    cuisine: "Indian",
    ingredients: [food("chickpeas-canned", "chickpeas", ["legume"]), food("chopped-tomatoes", "chopped tomatoes"), food("onion", "onion")],
  })
  const query = parseSmartQuery("chicken, rice, spinach, tomatoes")
  assert.equal(query.constraints[0]?.label, "Using what you have")
  assert.equal(query.constraints.some((constraint) => constraint.kind === "include"), false)
  assert.deepEqual(searchRecipes([far, close], query).matches.map((item) => item.slug), ["close", "far"])
  assert.equal(removePantryMode("chicken, rice, spinach, tomatoes", ",").includes(","), false)
  const plain = parseSmartQuery("chicken and rice")
  assert.equal(plain.pantry, null)
  assert.equal(plain.constraints.some((constraint) => constraint.kind === "include"), true)
})

test("favourite keeps only saved recipes", () => {
  const saved = dinner({ slug: "saved", title: "Saved chicken", cuisine: "British", ingredients: [food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"])] })
  const other = dinner({ slug: "other", title: "Other chicken", cuisine: "British", ingredients: [food("chicken-breast-raw", "skinless chicken breast fillets", ["meat", "chicken"])] })
  const mine = parseSmartQuery("my favourites")
  assert.deepEqual(kinds(mine.constraints), ["favourite:Favourites"])
  assert.deepEqual(searchRecipes([saved, other], mine, new Set(["saved"])).matches.map((item) => item.slug), ["saved"])
  const withChicken = parseSmartQuery("favourite chicken")
  assert.deepEqual(kinds(withChicken.constraints), ["favourite:Favourites", "include:Chicken"])
  assert.deepEqual(searchRecipes([saved, other], withChicken, new Set(["other"])).matches.map((item) => item.slug), ["other"])
  assert.equal(searchRecipes([saved, other], mine, new Set()).matches.length, 0)
})

test("the two example sentences against the real catalogue", () => {
  const catalog = loadCatalog()
  const asian = parseSmartQuery(
    "i want an asian dish with noodles and no eggs that i could cook in under 20 minutes with 5 ingredients or less",
  )
  const asianResult = searchRecipes(catalog, asian)
  for (const item of asianResult.matches) {
    assert.ok(["Chinese", "Indian", "Japanese", "Thai"].includes(item.cuisine))
    assert.ok((item.totalMinutes ?? 99) <= 20)
    assert.ok((item.ingredientCount ?? 99) <= 5)
    assert.equal(item.ingredients?.some((ingredient) => ingredient.flags.includes("egg")), false)
    assert.equal(item.ingredients?.some((ingredient) => /noodle/.test(ingredient.id)), true)
  }
  console.log(`ASIAN_STRICT ${asianResult.matches.length} ${asianResult.matches.map((item) => item.title).join(" | ")}`)
  console.log(`ASIAN_RELAXED ${asianResult.relaxed?.label ?? "none"} ${asianResult.relaxed?.items.length ?? 0} ${asianResult.relaxed?.items.map((item) => item.title).join(" | ")}`)

  const english = parseSmartQuery("an english dinner with mince and potatoes")
  const englishResult = searchRecipes(catalog, english)
  assert.ok(englishResult.matches.length > 0)
  for (const item of englishResult.matches) {
    assert.equal(item.cuisine, "British")
    assert.equal(item.ingredients?.some((ingredient) => /mince/.test(ingredient.id)), true)
    assert.equal(item.ingredients?.some((ingredient) => ingredient.id === "new-potatoes"), true)
  }
  console.log(`ENGLISH ${englishResult.matches.length} ${englishResult.matches.map((item) => item.title).join(" | ")}`)
})
