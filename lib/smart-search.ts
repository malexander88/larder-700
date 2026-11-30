import { CUISINES } from "./constants"
import type { CatalogItem } from "./filter"
import { foods } from "./foods"

const KNOWN_CUISINES = new Set<string>(CUISINES)

const ASIAN_CUISINES = [
  "Chinese",
  "Thai",
  "Japanese",
  "Korean",
  "Vietnamese",
  "Indian",
  "Malaysian",
  "Indonesian",
].filter((cuisine) => KNOWN_CUISINES.has(cuisine))

const MEAT_PROTEINS = new Set(["chicken", "beef", "pork", "turkey"])

const STOP_WORDS = new Set(
  `a an the and or with of to in on for me my some please dinner dinners dish dishes meal meals supper recipe recipes tonight food eat eating make cook cooking using use plus also that this just want wanted something anything ready have having like into from by at it its is are be can able i could would should from into over`.split(
    /\s+/,
  ),
)

const STOP_PHRASES = [
  "i want",
  "i would like",
  "i'd like",
  "id like",
  "that i could",
  "i could",
  "could cook",
  "to cook",
  "for dinner",
  "for supper",
  "for tea",
  "that i",
]

export type Diet = "vegetarian" | "vegan" | "pescatarian" | "high-protein"

export type Exclusion =
  | { type: "flag"; flag: "egg" | "dairy" | "gluten" | "fish" | "seafood" | "meat" }
  | { type: "nuts" }
  | { type: "group"; groupId: string }
  | { type: "text"; word: string }

export type Constraint = {
  id: string
  kind: "cuisine" | "include" | "exclude" | "diet" | "time" | "count" | "calories" | "protein" | "keyword" | "favourite" | "pantry"
  label: string
  phrase: string
  cuisines?: string[]
  groupId?: string
  exclusion?: Exclusion
  diet?: Diet
  maxMinutes?: number
  maxIngredients?: number
  minCalories?: number
  maxCalories?: number
  minProtein?: number
  maxProtein?: number
  keyword?: string
}

export type PantryList = { groupIds: string[]; words: string[] }

export type PantryScore = {
  have: number
  total: number
  missing: { id: string; name: string; grams: number }[]
}

export type SmartQuery = {
  raw: string
  constraints: Constraint[]
  keywords: string[]
  pantry: PantryList | null
}

export type SearchOutcome = {
  matches: CatalogItem[]
  relaxed: { label: string; phrase: string; items: CatalogItem[] } | null
}

type FoodRef = { id: string; name: string; flags: string[]; grams?: number }

type IngredientGroup = {
  id: string
  label: string
  phrases: string[]
  match: (food: FoodRef) => boolean
}

const NUT_WORD = /\b(peanuts?|walnuts?|almonds?|cashews?|hazelnuts?|pistachios?|pecans?|macadamias?)\b/i

export function foodIsNut(id: string, name: string) {
  if (id === "nutritional-yeast") return false
  const spaced = id.replace(/-/g, " ")
  return NUT_WORD.test(name) || NUT_WORD.test(spaced)
}

function named(pattern: RegExp) {
  return (food: FoodRef) => pattern.test(food.id) || pattern.test(food.name.toLowerCase())
}

const GROUPS: IngredientGroup[] = [
  {
    id: "beef-mince",
    label: "Beef mince",
    phrases: ["beef mince", "beef minces"],
    match: (food) => /mince/.test(food.id) && (food.flags.includes("beef") || /beef/.test(food.id)),
  },
  {
    id: "pork-mince",
    label: "Pork mince",
    phrases: ["pork mince", "pork minces"],
    match: (food) => /mince/.test(food.id) && (food.flags.includes("pork") || /pork/.test(food.id)),
  },
  {
    id: "turkey-mince",
    label: "Turkey mince",
    phrases: ["turkey mince", "turkey minces"],
    match: (food) => /mince/.test(food.id) && (food.flags.includes("turkey") || /turkey/.test(food.id)),
  },
  {
    id: "lamb-mince",
    label: "Lamb mince",
    phrases: ["lamb mince", "lamb minces"],
    match: (food) => /mince/.test(`${food.id} ${food.name}`) && /lamb/.test(`${food.id} ${food.name}`),
  },
  {
    id: "chicken-mince",
    label: "Chicken mince",
    phrases: ["chicken mince"],
    match: (food) => /mince/.test(food.id) && food.flags.includes("chicken"),
  },
  {
    id: "mince",
    label: "Mince",
    phrases: ["mince", "minced", "minces"],
    match: (food) => /mince/.test(food.id) || /\bmince/.test(food.name.toLowerCase()),
  },
  {
    id: "rice-noodles",
    label: "Rice noodles",
    phrases: ["rice noodles", "rice noodle"],
    match: (food) => food.id === "rice-noodles-dry" || /rice noodle/.test(food.name.toLowerCase()),
  },
  {
    id: "noodles",
    label: "Noodles",
    phrases: ["noodles", "noodle", "soba"],
    match: (food) => /noodle/.test(food.id) || /noodle/.test(food.name.toLowerCase()),
  },
  {
    id: "sweet-potato",
    label: "Sweet potato",
    phrases: ["sweet potatoes", "sweet potato"],
    match: (food) => food.id === "sweet-potato" || /sweet potato/.test(food.name.toLowerCase()),
  },
  {
    id: "potatoes",
    label: "Potatoes",
    phrases: ["new potatoes", "potatoes", "potato", "spuds", "spud"],
    match: (food) => food.id === "new-potatoes" || (/\bpotatoes?\b/.test(food.name.toLowerCase()) && !/sweet/.test(food.name.toLowerCase())),
  },
  {
    id: "fish-sauce",
    label: "Fish sauce",
    phrases: ["fish sauce"],
    match: (food) => food.id === "fish-sauce",
  },
  {
    id: "chicken-stock",
    label: "Chicken stock",
    phrases: ["chicken stock"],
    match: (food) => food.id === "stock-chicken-gf",
  },
  {
    id: "rice",
    label: "Rice",
    phrases: ["basmati", "rice"],
    match: (food) => food.id === "basmati-dry" || (/\brice\b/.test(food.name.toLowerCase()) && !/noodle|vinegar|miso/.test(food.name.toLowerCase())),
  },
  {
    id: "chicken",
    label: "Chicken",
    phrases: ["chicken", "chickens"],
    match: (food) => food.id === "chicken-breast-raw" || food.id === "chicken-thigh-raw",
  },
  {
    id: "prawns",
    label: "Prawns",
    phrases: ["prawns", "prawn", "shrimps", "shrimp"],
    match: (food) => /prawn|shrimp/.test(`${food.id} ${food.name.toLowerCase()}`),
  },
  {
    id: "fish",
    label: "Fish",
    phrases: ["fish"],
    match: (food) => food.flags.includes("fish") && food.id !== "fish-sauce",
  },
  {
    id: "salmon",
    label: "Salmon",
    phrases: ["salmon"],
    match: named(/salmon/),
  },
  {
    id: "tuna",
    label: "Tuna",
    phrases: ["tuna"],
    match: named(/tuna/),
  },
  {
    id: "cod",
    label: "Cod",
    phrases: ["cod"],
    match: named(/\bcod\b/),
  },
  {
    id: "haddock",
    label: "Haddock",
    phrases: ["haddock"],
    match: named(/haddock/),
  },
  {
    id: "mackerel",
    label: "Mackerel",
    phrases: ["mackerel"],
    match: named(/mackerel/),
  },
  {
    id: "sardines",
    label: "Sardines",
    phrases: ["sardines", "sardine"],
    match: named(/sardine/),
  },
  {
    id: "tofu",
    label: "Tofu",
    phrases: ["tofu"],
    match: (food) => food.flags.includes("tofu") || /tofu/.test(food.id),
  },
  {
    id: "tempeh",
    label: "Tempeh",
    phrases: ["tempeh"],
    match: named(/tempeh/),
  },
  {
    id: "eggs",
    label: "Eggs",
    phrases: ["eggs", "egg"],
    match: (food) => food.flags.includes("egg"),
  },
  {
    id: "lentils",
    label: "Lentils",
    phrases: ["lentils", "lentil", "dal"],
    match: named(/lentil/),
  },
  {
    id: "chickpeas",
    label: "Chickpeas",
    phrases: ["chickpeas", "chickpea", "chana"],
    match: named(/chickpea|chana/),
  },
  {
    id: "beans",
    label: "Beans",
    phrases: ["beans", "bean"],
    match: (food) => /bean/.test(food.id) && !/green-beans|beansprout/.test(food.id),
  },
  {
    id: "beef",
    label: "Beef",
    phrases: ["beef", "steak"],
    match: (food) => food.flags.includes("beef"),
  },
  {
    id: "pork",
    label: "Pork",
    phrases: ["pork"],
    match: (food) => food.flags.includes("pork"),
  },
  {
    id: "turkey",
    label: "Turkey",
    phrases: ["turkey"],
    match: (food) => food.flags.includes("turkey"),
  },
  {
    id: "lamb",
    label: "Lamb",
    phrases: ["lamb"],
    match: (food) => /\blamb\b/.test(`${food.id} ${food.name.toLowerCase()}`),
  },
  {
    id: "cheese",
    label: "Cheese",
    phrases: ["cheese", "feta", "halloumi", "parmesan", "mozzarella", "ricotta"],
    match: (food) => /cheese|feta|halloumi|parmesan|mozzarella|ricotta/.test(`${food.id} ${food.name.toLowerCase()}`),
  },
  {
    id: "tomato",
    label: "Tomato",
    phrases: ["tomatoes", "tomato"],
    match: named(/tomato/),
  },
  {
    id: "aubergine",
    label: "Aubergine",
    phrases: ["aubergine", "aubergines", "eggplant", "eggplants"],
    match: named(/aubergine|eggplant/),
  },
  {
    id: "courgette",
    label: "Courgette",
    phrases: ["courgette", "courgettes", "zucchini"],
    match: named(/courgette|zucchini/),
  },
  {
    id: "mushroom",
    label: "Mushroom",
    phrases: ["mushrooms", "mushroom"],
    match: named(/mushroom/),
  },
  {
    id: "spinach",
    label: "Spinach",
    phrases: ["spinach"],
    match: named(/spinach/),
  },
  {
    id: "cabbage",
    label: "Cabbage",
    phrases: ["cabbage"],
    match: named(/cabbage/),
  },
  {
    id: "broccoli",
    label: "Broccoli",
    phrases: ["broccoli"],
    match: named(/broccoli/),
  },
  {
    id: "seafood",
    label: "Seafood",
    phrases: ["seafood", "shellfish"],
    match: (food) => food.flags.includes("seafood"),
  },
]

const GROUP_BY_ID = new Map(GROUPS.map((group) => [group.id, group]))

const CUISINE_PHRASES: { phrase: string; cuisines: string[]; label: string }[] = [
  { phrase: "middle eastern", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "tex mex", cuisines: ["Mexican"], label: "Mexican" },
  { phrase: "texmex", cuisines: ["Mexican"], label: "Mexican" },
  { phrase: "asian", cuisines: ASIAN_CUISINES, label: "Asian" },
  { phrase: "english", cuisines: ["British"], label: "British" },
  { phrase: "british", cuisines: ["British"], label: "British" },
  { phrase: "uk", cuisines: ["British"], label: "British" },
  { phrase: "pub", cuisines: ["British"], label: "British" },
  { phrase: "italian", cuisines: ["Italian"], label: "Italian" },
  { phrase: "pasta", cuisines: ["Italian"], label: "Italian" },
  { phrase: "mexican", cuisines: ["Mexican"], label: "Mexican" },
  { phrase: "mediterranean", cuisines: ["Mediterranean"], label: "Mediterranean" },
  { phrase: "greek", cuisines: ["Mediterranean"], label: "Mediterranean" },
  { phrase: "spanish", cuisines: ["Mediterranean"], label: "Mediterranean" },
  { phrase: "chinese", cuisines: ["Chinese"], label: "Chinese" },
  { phrase: "thai", cuisines: ["Thai"], label: "Thai" },
  { phrase: "japanese", cuisines: ["Japanese"], label: "Japanese" },
  { phrase: "indian", cuisines: ["Indian"], label: "Indian" },
  { phrase: "korean", cuisines: ["Korean"], label: "Korean" },
  { phrase: "vietnamese", cuisines: ["Vietnamese"], label: "Vietnamese" },
  { phrase: "malaysian", cuisines: ["Malaysian"], label: "Malaysian" },
  { phrase: "indonesian", cuisines: ["Indonesian"], label: "Indonesian" },
  { phrase: "lebanese", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "turkish", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "persian", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "levantine", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "moroccan", cuisines: ["Middle Eastern"], label: "Middle Eastern" },
  { phrase: "french", cuisines: ["French"], label: "French" },
  { phrase: "caribbean", cuisines: ["Caribbean"], label: "Caribbean" },
]

const EXCLUSION_TARGETS: { phrase: string; exclusion: Exclusion; label: string }[] = [
  { phrase: "sweet potatoes", exclusion: { type: "group", groupId: "sweet-potato" }, label: "No sweet potato" },
  { phrase: "sweet potato", exclusion: { type: "group", groupId: "sweet-potato" }, label: "No sweet potato" },
  { phrase: "beef mince", exclusion: { type: "group", groupId: "beef-mince" }, label: "No beef mince" },
  { phrase: "pork mince", exclusion: { type: "group", groupId: "pork-mince" }, label: "No pork mince" },
  { phrase: "rice noodles", exclusion: { type: "group", groupId: "rice-noodles" }, label: "No rice noodles" },
  { phrase: "fish sauce", exclusion: { type: "group", groupId: "fish-sauce" }, label: "No fish sauce" },
  { phrase: "shellfish", exclusion: { type: "flag", flag: "seafood" }, label: "No shellfish" },
  { phrase: "seafood", exclusion: { type: "flag", flag: "seafood" }, label: "No seafood" },
  { phrase: "peanuts", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "peanut", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "walnuts", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "walnut", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "gluten", exclusion: { type: "flag", flag: "gluten" }, label: "Gluten-free" },
  { phrase: "wheat", exclusion: { type: "flag", flag: "gluten" }, label: "Gluten-free" },
  { phrase: "dairy", exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  { phrase: "lactose", exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  { phrase: "cheese", exclusion: { type: "group", groupId: "cheese" }, label: "No cheese" },
  { phrase: "milk", exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  { phrase: "yoghurt", exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  { phrase: "yogurt", exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  { phrase: "eggs", exclusion: { type: "flag", flag: "egg" }, label: "No eggs" },
  { phrase: "egg", exclusion: { type: "flag", flag: "egg" }, label: "No eggs" },
  { phrase: "nuts", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "nut", exclusion: { type: "nuts" }, label: "Nut-free" },
  { phrase: "prawns", exclusion: { type: "group", groupId: "prawns" }, label: "No prawns" },
  { phrase: "prawn", exclusion: { type: "group", groupId: "prawns" }, label: "No prawns" },
  { phrase: "shrimps", exclusion: { type: "group", groupId: "prawns" }, label: "No prawns" },
  { phrase: "shrimp", exclusion: { type: "group", groupId: "prawns" }, label: "No prawns" },
  { phrase: "chicken", exclusion: { type: "group", groupId: "chicken" }, label: "No chicken" },
  { phrase: "fish", exclusion: { type: "flag", flag: "fish" }, label: "No fish" },
  { phrase: "meat", exclusion: { type: "flag", flag: "meat" }, label: "No meat" },
  { phrase: "noodles", exclusion: { type: "group", groupId: "noodles" }, label: "No noodles" },
  { phrase: "potatoes", exclusion: { type: "group", groupId: "potatoes" }, label: "No potatoes" },
  { phrase: "potato", exclusion: { type: "group", groupId: "potatoes" }, label: "No potatoes" },
  { phrase: "spuds", exclusion: { type: "group", groupId: "potatoes" }, label: "No potatoes" },
  { phrase: "rice", exclusion: { type: "group", groupId: "rice" }, label: "No rice" },
  { phrase: "mince", exclusion: { type: "group", groupId: "mince" }, label: "No mince" },
  { phrase: "tofu", exclusion: { type: "group", groupId: "tofu" }, label: "No tofu" },
  { phrase: "beef", exclusion: { type: "group", groupId: "beef" }, label: "No beef" },
  { phrase: "pork", exclusion: { type: "group", groupId: "pork" }, label: "No pork" },
]

const FREE_WORDS: Record<string, { exclusion: Exclusion; label: string }> = {
  dairy: { exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  lactose: { exclusion: { type: "flag", flag: "dairy" }, label: "Dairy-free" },
  gluten: { exclusion: { type: "flag", flag: "gluten" }, label: "Gluten-free" },
  wheat: { exclusion: { type: "flag", flag: "gluten" }, label: "Gluten-free" },
  egg: { exclusion: { type: "flag", flag: "egg" }, label: "No eggs" },
  eggs: { exclusion: { type: "flag", flag: "egg" }, label: "No eggs" },
  nut: { exclusion: { type: "nuts" }, label: "Nut-free" },
  nuts: { exclusion: { type: "nuts" }, label: "Nut-free" },
  meat: { exclusion: { type: "flag", flag: "meat" }, label: "No meat" },
  fish: { exclusion: { type: "flag", flag: "fish" }, label: "No fish" },
}

export const SEARCH_SUGGESTIONS = [
  "Asian noodles, no eggs, under 20 mins",
  "An English dinner with mince and potatoes",
  "Vegetarian, high protein, under 500 calories",
  "Quick prawns, dairy-free",
]

export function normalizeQuery(input: string) {
  return input
    .toLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9<\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function boundaryLength(text: string, index: number, phrase: string) {
  if (!text.startsWith(phrase, index)) return 0
  const after = index + phrase.length
  if (after < text.length && text[after] !== " ") return 0
  return phrase.length
}

function takeNumberUnit(text: string, index: number, pattern: RegExp) {
  const found = pattern.exec(text.slice(index))
  if (!found) return null
  return { length: found[0].length, value: Number(found[1]) }
}

type Match = { length: number; constraint?: Omit<Constraint, "id"> }

function matchAt(text: string, index: number): Match | null {
  const rest = text.slice(index)
  const candidates: Match[] = []

  for (const phrase of STOP_PHRASES) {
    const length = boundaryLength(text, index, phrase)
    if (length) candidates.push({ length })
  }

  const underMinutes = takeNumberUnit(
    text,
    index,
    /^(?:in\s+)?(?:under|less than|within|below|max)\s+(\d+)\s*(?:minutes|minute|mins|min)\b/,
  )
  if (underMinutes) {
    candidates.push({
      length: underMinutes.length,
      constraint: { kind: "time", label: `Under ${underMinutes.value} min`, phrase: rest.slice(0, underMinutes.length), maxMinutes: underMinutes.value },
    })
  }
  const lessThanSymbol = takeNumberUnit(text, index, /^<\s*(\d+)\s*(?:minutes|minute|mins|min)\b/)
  if (lessThanSymbol) {
    candidates.push({
      length: lessThanSymbol.length,
      constraint: { kind: "time", label: `Under ${lessThanSymbol.value} min`, phrase: rest.slice(0, lessThanSymbol.length), maxMinutes: lessThanSymbol.value },
    })
  }
  const orLessMinutes = takeNumberUnit(text, index, /^(\d+)\s*(?:minutes|minute|mins|min)\s+or\s+(?:less|fewer)\b/)
  if (orLessMinutes) {
    candidates.push({
      length: orLessMinutes.length,
      constraint: { kind: "time", label: `${orLessMinutes.value} min or less`, phrase: rest.slice(0, orLessMinutes.length), maxMinutes: orLessMinutes.value },
    })
  }
  for (const phrase of ["in half an hour", "half an hour", "in a half hour", "half hour"]) {
    const length = boundaryLength(text, index, phrase)
    if (length) candidates.push({ length, constraint: { kind: "time", label: "30 min or less", phrase, maxMinutes: 30 } })
  }
  const quick = boundaryLength(text, index, "quick")
  if (quick) candidates.push({ length: quick, constraint: { kind: "time", label: "30 min or less", phrase: "quick", maxMinutes: 30 } })

  for (const phrase of ["my favourites", "my favorites", "favourites", "favorites", "favourite", "favorite"]) {
    const length = boundaryLength(text, index, phrase)
    if (length) candidates.push({ length, constraint: { kind: "favourite", label: "Favourites", phrase } })
  }

  const underCalories = takeNumberUnit(text, index, /^(?:under|less than|below|at most|max)\s+(\d+)\s*(?:calories|calorie|kcals|kcal|cals|cal)\b/)
  if (underCalories) {
    candidates.push({
      length: underCalories.length,
      constraint: { kind: "calories", label: `Under ${underCalories.value} kcal`, phrase: rest.slice(0, underCalories.length), maxCalories: underCalories.value },
    })
  }
  const overCalories = takeNumberUnit(text, index, /^(?:over|more than|above|at least|min)\s+(\d+)\s*(?:calories|calorie|kcals|kcal|cals|cal)\b/)
  if (overCalories) {
    candidates.push({
      length: overCalories.length,
      constraint: { kind: "calories", label: `Over ${overCalories.value} kcal`, phrase: rest.slice(0, overCalories.length), minCalories: overCalories.value },
    })
  }
  const symbolCalories = takeNumberUnit(text, index, /^([<>])\s*(\d+)\s*(?:calories|calorie|kcals|kcal|cals|cal)\b/)
  if (symbolCalories && rest[0] === "<") {
    const value = Number(/^<\s*(\d+)/.exec(rest)?.[1])
    candidates.push({ length: symbolCalories.length, constraint: { kind: "calories", label: `Under ${value} kcal`, phrase: rest.slice(0, symbolCalories.length), maxCalories: value } })
  }
  if (symbolCalories && rest[0] === ">") {
    const value = Number(/^>\s*(\d+)/.exec(rest)?.[1])
    candidates.push({ length: symbolCalories.length, constraint: { kind: "calories", label: `Over ${value} kcal`, phrase: rest.slice(0, symbolCalories.length), minCalories: value } })
  }

  const overProtein = takeNumberUnit(text, index, /^(?:over|more than|above|at least)\s+(\d+)\s*g(?:rams)?\s+protein\b/)
  if (overProtein) {
    candidates.push({
      length: overProtein.length,
      constraint: { kind: "protein", label: `Over ${overProtein.value}g protein`, phrase: rest.slice(0, overProtein.length), minProtein: overProtein.value },
    })
  }
  const underProtein = takeNumberUnit(text, index, /^(?:under|less than|below)\s+(\d+)\s*g(?:rams)?\s+protein\b/)
  if (underProtein) {
    candidates.push({
      length: underProtein.length,
      constraint: { kind: "protein", label: `Under ${underProtein.value}g protein`, phrase: rest.slice(0, underProtein.length), maxProtein: underProtein.value },
    })
  }

  const countOrLess = takeNumberUnit(text, index, /^(\d+)\s+ingredients?\s+or\s+(?:less|fewer)\b/)
  if (countOrLess) {
    candidates.push({
      length: countOrLess.length,
      constraint: { kind: "count", label: `${countOrLess.value} ingredients or fewer`, phrase: rest.slice(0, countOrLess.length), maxIngredients: countOrLess.value },
    })
  }
  const underCount = takeNumberUnit(text, index, /^(?:under|less than|max|at most)\s+(\d+)\s+ingredients?\b/)
  if (underCount) {
    candidates.push({
      length: underCount.length,
      constraint: { kind: "count", label: `${underCount.value} ingredients or fewer`, phrase: rest.slice(0, underCount.length), maxIngredients: underCount.value },
    })
  }
  const few = boundaryLength(text, index, "few ingredients")
  if (few) candidates.push({ length: few, constraint: { kind: "count", label: "5 ingredients or fewer", phrase: "few ingredients", maxIngredients: 5 } })

  const highProtein = boundaryLength(text, index, "high protein")
  if (highProtein) {
    candidates.push({ length: highProtein, constraint: { kind: "diet", label: "High protein", phrase: "high protein", diet: "high-protein" } })
  }
  for (const [phrase, diet, label] of [
    ["pescatarian", "pescatarian", "Pescatarian"],
    ["pescetarian", "pescatarian", "Pescatarian"],
    ["vegetarian", "vegetarian", "Vegetarian"],
    ["veggie", "vegetarian", "Vegetarian"],
    ["vegan", "vegan", "Vegan"],
  ] as const) {
    const length = boundaryLength(text, index, phrase)
    if (length) candidates.push({ length, constraint: { kind: "diet", label, phrase, diet } })
  }

  const freeFrom = /^(?:free from|freed from)\s+([a-z]+)\b/.exec(rest)
  if (freeFrom && FREE_WORDS[freeFrom[1]]) {
    const spec = FREE_WORDS[freeFrom[1]]
    candidates.push({ length: freeFrom[0].length, constraint: { kind: "exclude", label: spec.label, phrase: freeFrom[0], exclusion: spec.exclusion } })
  }
  const freeSuffix = /^([a-z]+)\s*free\b/.exec(rest)
  if (freeSuffix && FREE_WORDS[freeSuffix[1]]) {
    const spec = FREE_WORDS[freeSuffix[1]]
    candidates.push({ length: freeSuffix[0].length, constraint: { kind: "exclude", label: spec.label, phrase: freeSuffix[0], exclusion: spec.exclusion } })
  }

  const negative = /^(?:no|without|not)\s+/.exec(rest)
  if (negative) {
    const after = negative[0].length
    let target: (typeof EXCLUSION_TARGETS)[number] | undefined
    for (const candidate of EXCLUSION_TARGETS) {
      if (boundaryLength(rest, after, candidate.phrase)) {
        target = candidate
        break
      }
    }
    if (target) {
      const length = after + target.phrase.length
      candidates.push({
        length,
        constraint: { kind: "exclude", label: target.label, phrase: rest.slice(0, length), exclusion: target.exclusion },
      })
    } else {
      const word = /^([a-z][a-z]+)\b/.exec(rest.slice(after))
      if (word && !STOP_WORDS.has(word[1])) {
        const length = after + word[1].length
        candidates.push({
          length,
          constraint: {
            kind: "exclude",
            label: `No ${word[1]}`,
            phrase: rest.slice(0, length),
            exclusion: { type: "text", word: word[1] },
          },
        })
      }
    }
  }

  for (const cuisine of CUISINE_PHRASES) {
    const length = boundaryLength(text, index, cuisine.phrase)
    if (!length) continue
    const cuisines = cuisine.cuisines.filter((name) => KNOWN_CUISINES.has(name))
    if (!cuisines.length) continue
    candidates.push({ length, constraint: { kind: "cuisine", label: cuisine.label, phrase: cuisine.phrase, cuisines } })
  }

  for (const group of GROUPS) {
    for (const phrase of group.phrases) {
      const length = boundaryLength(text, index, phrase)
      if (!length) continue
      candidates.push({ length, constraint: { kind: "include", label: group.label, phrase, groupId: group.id } })
    }
  }

  if (!candidates.length) return null
  candidates.sort((a, b) => b.length - a.length)
  return candidates[0]
}

export function parseSmartQuery(input: string): SmartQuery {
  const text = normalizeQuery(input)
  const constraints: Constraint[] = []
  const keywords: string[] = []
  let index = 0
  let serial = 0
  while (index < text.length) {
    if (text[index] === " ") {
      index += 1
      continue
    }
    const found = matchAt(text, index)
    if (found) {
      if (found.constraint) {
        constraints.push({ ...found.constraint, id: `${found.constraint.kind}-${serial}` })
        serial += 1
      }
      index += found.length
      continue
    }
    const word = /^[a-z0-9<]+/.exec(text.slice(index))
    if (!word) {
      index += 1
      continue
    }
    if (!STOP_WORDS.has(word[0]) && word[0] !== "<") {
      keywords.push(word[0])
      constraints.push({
        id: `keyword-${serial}`,
        kind: "keyword",
        label: word[0],
        phrase: word[0],
        keyword: word[0],
      })
      serial += 1
    }
    index += word[0].length
  }
  return applyPantry({ raw: input, constraints, keywords, pantry: null }, input)
}

const PANTRY_TRIGGERS = [
  "with what i have",
  "in my cupboard",
  "in the cupboard",
  "in my fridge",
  "in the fridge",
  "i ve got",
  "ive got",
  "i have",
  "using",
]

const BASIC_IDS = new Set(["salt", "black-pepper", "olive-oil", "rapeseed-oil", "sesame-oil", "water"])

let foodNames = ""
function knownFoodText() {
  if (!foodNames) {
    foodNames = Object.entries(foods)
      .map(([id, food]) => `${id.replace(/-/g, " ")} ${food.shopName}`)
      .join("\n")
      .toLowerCase()
  }
  return foodNames
}

function wordLooksLikeFood(word: string) {
  if (word.length < 3 || STOP_WORDS.has(word)) return false
  if (GROUPS.some((group) => group.phrases.includes(word))) return true
  return new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(knownFoodText())
}

function triggerIn(text: string) {
  return PANTRY_TRIGGERS.find((phrase) => new RegExp(`(?:^| )${phrase}(?: |$)`).test(text)) ?? null
}

function commaIngredientList(raw: string) {
  const parts = raw.split(",").map((part) => part.trim()).filter(Boolean)
  if (parts.length < 4) return false
  let foodParts = 0
  for (const part of parts) {
    const parsed = parseCore(part)
    const blockers = parsed.constraints.some((constraint) => constraint.kind !== "include" && constraint.kind !== "keyword")
    if (blockers) continue
    const foodWords = parsed.keywords.filter(wordLooksLikeFood)
    if (parsed.constraints.some((constraint) => constraint.kind === "include") || foodWords.length) foodParts += 1
  }
  return foodParts >= 4 && foodParts / parts.length >= 0.75
}

function parseCore(input: string): SmartQuery {
  const text = normalizeQuery(input)
  const constraints: Constraint[] = []
  const keywords: string[] = []
  let index = 0
  let serial = 0
  while (index < text.length) {
    if (text[index] === " ") {
      index += 1
      continue
    }
    const found = matchAt(text, index)
    if (found) {
      if (found.constraint) {
        constraints.push({ ...found.constraint, id: `${found.constraint.kind}-${serial}` })
        serial += 1
      }
      index += found.length
      continue
    }
    const word = /^[a-z0-9<]+/.exec(text.slice(index))
    if (!word) {
      index += 1
      continue
    }
    if (!STOP_WORDS.has(word[0]) && word[0] !== "<") {
      keywords.push(word[0])
      constraints.push({ id: `keyword-${serial}`, kind: "keyword", label: word[0], phrase: word[0], keyword: word[0] })
      serial += 1
    }
    index += word[0].length
  }
  return { raw: input, constraints, keywords, pantry: null }
}

function applyPantry(parsed: SmartQuery, raw: string): SmartQuery {
  const trigger = triggerIn(normalizeQuery(raw))
  const comma = !trigger && commaIngredientList(raw)
  if (!trigger && !comma) return parsed
  const groupIds = parsed.constraints.flatMap((constraint) => (constraint.kind === "include" && constraint.groupId ? [constraint.groupId] : []))
  const words = parsed.keywords.filter(wordLooksLikeFood)
  const pantry = { groupIds, words }
  const constraints = parsed.constraints.filter((constraint) => {
    if (constraint.kind === "include") return false
    if (constraint.kind === "keyword" && constraint.keyword && words.includes(constraint.keyword)) return false
    return true
  })
  constraints.unshift({
    id: "pantry-0",
    kind: "pantry",
    label: "Using what you have",
    phrase: trigger ?? ",",
  })
  return {
    raw,
    constraints,
    keywords: parsed.keywords.filter((word) => !words.includes(word)),
    pantry,
  }
}

export function removePantryMode(query: string, phrase: string) {
  if (phrase === ",") return query.replace(/,/g, " and ").replace(/\s+/g, " ").trim()
  return removePhrase(query, phrase)
}

function isBasicFood(food: FoodRef) {
  if (BASIC_IDS.has(food.id)) return true
  return /\b(salt|black pepper|oil|water)\b/.test(food.name.toLowerCase())
}

function pantryCovers(food: FoodRef, pantry: PantryList) {
  if (pantry.groupIds.some((id) => GROUP_BY_ID.get(id)?.match(food))) return true
  const blob = `${food.id.replace(/-/g, " ")} ${food.name}`.toLowerCase()
  return pantry.words.some((word) => new RegExp(`\\b${word}\\b`).test(blob))
}

export function pantryCoverage(item: CatalogItem, query: SmartQuery): PantryScore | null {
  if (!query.pantry) return null
  const counted = foodsOf(item).filter((food) => !isBasicFood(food))
  const missing = counted.filter((food) => !pantryCovers(food, query.pantry!))
  return {
    have: counted.length - missing.length,
    total: counted.length,
    missing: missing.map((food) => ({ id: food.id, name: food.name, grams: food.grams ?? 0 })),
  }
}

function byFewestMissing(query: SmartQuery) {
  return (a: CatalogItem, b: CatalogItem) => {
    const left = pantryCoverage(a, query)
    const right = pantryCoverage(b, query)
    const missingLeft = (left?.total ?? 0) - (left?.have ?? 0)
    const missingRight = (right?.total ?? 0) - (right?.have ?? 0)
    return missingLeft - missingRight || (right?.have ?? 0) - (left?.have ?? 0) || a.title.localeCompare(b.title)
  }
}

export function removePhrase(query: string, phrase: string) {
  const pattern = phrase
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+")
  if (!pattern) return query.trim()
  return query
    .replace(new RegExp(pattern, "i"), " ")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim()
}

function foodsOf(item: CatalogItem): FoodRef[] {
  return item.ingredients ?? []
}

function hasFoodData(item: CatalogItem) {
  return Array.isArray(item.ingredients)
}

function flagsOf(item: CatalogItem) {
  return new Set(foodsOf(item).flatMap((food) => food.flags))
}

function matchesGroup(item: CatalogItem, groupId: string) {
  const group = GROUP_BY_ID.get(groupId)
  if (!group) return false
  return foodsOf(item).some((food) => group.match(food))
}

function hasNuts(item: CatalogItem) {
  if (item.hasNuts != null) return item.hasNuts
  return foodsOf(item).some((food) => foodIsNut(food.id, food.name))
}

function levenshtein(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let previous = i - 1
    row[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j]
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost)
      previous = current
    }
  }
  return row[b.length]
}

export function fuzzyIncludes(haystack: string, word: string) {
  const hay = haystack.toLowerCase()
  if (hay.includes(word)) return true
  if (word.length < 4) return false
  return hay.split(/[^a-z0-9]+/).some((token) => {
    if (!token) return false
    if (token.startsWith(word)) return true
    if (word.startsWith(token) && token.length >= 4) return true
    return word.length >= 5 && token.length >= 5 && Math.abs(token.length - word.length) <= 1 && levenshtein(token, word) <= 1
  })
}

export function itemMatchesKeyword(item: CatalogItem, word: string) {
  return fuzzyIncludes(item.search || `${item.title} ${item.summary}`, word)
}

function matchesExclusion(item: CatalogItem, exclusion: Exclusion) {
  if (!hasFoodData(item) && exclusion.type !== "text") return true
  if (exclusion.type === "flag") return !flagsOf(item).has(exclusion.flag)
  if (exclusion.type === "nuts") return !hasNuts(item)
  if (exclusion.type === "group") return !matchesGroup(item, exclusion.groupId)
  const blob = `${item.title} ${item.summary} ${item.search}`
  return !fuzzyIncludes(blob, exclusion.word)
}

function matchesDiet(item: CatalogItem, diet: Diet) {
  if (diet === "vegetarian") return item.dietary.includes("vegetarian")
  if (diet === "vegan") return item.dietary.includes("vegan")
  if (diet === "high-protein") return item.dietary.includes("high-protein") || item.proteinG >= 30
  if (hasFoodData(item)) return !flagsOf(item).has("meat")
  return !MEAT_PROTEINS.has(item.protein)
}

export function matchesConstraint(item: CatalogItem, constraint: Constraint, favourites?: ReadonlySet<string>) {
  switch (constraint.kind) {
    case "cuisine":
      return constraint.cuisines?.includes(item.cuisine) ?? true
    case "include":
      if (!hasFoodData(item) || !constraint.groupId) return true
      return matchesGroup(item, constraint.groupId)
    case "exclude":
      return constraint.exclusion ? matchesExclusion(item, constraint.exclusion) : true
    case "diet":
      return constraint.diet ? matchesDiet(item, constraint.diet) : true
    case "time":
      return constraint.maxMinutes == null || item.totalMinutes <= constraint.maxMinutes
    case "count": {
      if (constraint.maxIngredients == null) return true
      const count = item.ingredientCount
      if (count == null) return true
      return count <= constraint.maxIngredients
    }
    case "calories":
      if (constraint.maxCalories != null && item.calories > constraint.maxCalories) return false
      if (constraint.minCalories != null && item.calories < constraint.minCalories) return false
      return true
    case "protein":
      if (constraint.minProtein != null && item.proteinG < constraint.minProtein) return false
      if (constraint.maxProtein != null && item.proteinG > constraint.maxProtein) return false
      return true
    case "keyword":
      return constraint.keyword ? itemMatchesKeyword(item, constraint.keyword) : true
    case "favourite":
      return favourites?.has(item.slug) ?? false
    case "pantry":
      return true
    default:
      return true
  }
}

export function matchingItems(items: CatalogItem[], constraints: Constraint[], favourites?: ReadonlySet<string>) {
  const cuisines = constraints.flatMap((constraint) => (constraint.kind === "cuisine" ? constraint.cuisines ?? [] : []))
  return items.filter((item) => {
    if (cuisines.length && !cuisines.includes(item.cuisine)) return false
    return constraints.every((constraint) => constraint.kind === "cuisine" || matchesConstraint(item, constraint, favourites))
  })
}

const RELAX_ORDER = ["keyword", "count", "time", "calories", "protein", "diet", "exclude", "favourite", "cuisine", "include", "pantry"]

export function searchRecipes(items: CatalogItem[], query: SmartQuery, favourites?: ReadonlySet<string>): SearchOutcome {
  const rank = query.pantry ? byFewestMissing(query) : null
  const matches = matchingItems(items, query.constraints, favourites)
  if (rank) matches.sort(rank)
  if (matches.length || query.constraints.length === 0) return { matches, relaxed: null }
  let best: { label: string; phrase: string; kind: string; items: CatalogItem[] } | null = null
  for (const constraint of query.constraints) {
    const rest = query.constraints.filter((item) => item.id !== constraint.id)
    const relaxed = matchingItems(items, rest, favourites)
    if (!relaxed.length) continue
    const candidate = { label: constraint.label, phrase: constraint.phrase, kind: constraint.kind, items: relaxed }
    if (!best) {
      best = candidate
      continue
    }
    const fewer = candidate.items.length < best.items.length
    const sameSize = candidate.items.length === best.items.length
    const earlier = RELAX_ORDER.indexOf(candidate.kind) < RELAX_ORDER.indexOf(best.kind)
    if (fewer || (sameSize && earlier)) best = candidate
  }
  if (best && rank) best.items.sort(rank)
  return { matches, relaxed: best ? { label: best.label, phrase: best.phrase, items: best.items } : null }
}

export function unrecognizedKeywords(items: CatalogItem[], query: SmartQuery) {
  return query.keywords.filter((word) => !items.some((item) => itemMatchesKeyword(item, word)))
}

export function constraintChips(query: SmartQuery, unrecognized: string[]) {
  const missed = new Set(unrecognized)
  return query.constraints.map((constraint) => ({
    ...constraint,
    unrecognized: constraint.kind === "keyword" && constraint.keyword != null && missed.has(constraint.keyword),
  }))
}
