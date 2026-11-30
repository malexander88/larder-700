"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { SlidersHorizontal, UtensilsCrossed } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import {
  CUISINES,
  DIETARY_LABELS,
  DIETARY_TAGS,
  PROTEIN_LABELS,
  PROTEINS,
  TIME_BUCKETS,
} from "@/lib/constants"
import { DishImage } from "@/components/dish-image"
import { useLibrary } from "@/components/library-provider"
import { applyFilters, DEFAULT_FILTERS, type CatalogItem, type Filters, type SortKey } from "@/lib/filter"
import { useShoppingList } from "@/components/use-basket"
import { foods } from "@/lib/foods"
import { addToShoppingList } from "@/lib/shopping-list"
import { constraintChips, pantryCoverage, parseSmartQuery, removePantryMode, removePhrase, SEARCH_SUGGESTIONS, searchRecipes, unrecognizedKeywords, type PantryScore } from "@/lib/smart-search"
import { FavouriteButton } from "@/components/favourite-button"
import { useScrollRestoration } from "@/components/use-scroll-restoration"
import { cn } from "cn"

const PAGE = 24

const SORTS: { id: SortKey; label: string }[] = [
  { id: "time", label: "Shortest time" },
  { id: "calories-asc", label: "Calories, low to high" },
  { id: "calories-desc", label: "Calories, high to low" },
  { id: "protein", label: "Highest protein" },
  { id: "title", label: "Name" },
]

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function readFilters(): Filters {
  const params = new URLSearchParams(window.location.search)
  const sort = params.get("sort")
  return {
    query: params.get("q") ?? "",
    cuisines: params.get("cuisine")?.split(",").filter(Boolean) ?? [],
    proteins: params.get("protein")?.split(",").filter(Boolean) ?? [],
    times: (params.get("time")?.split(",").filter(Boolean) ?? []) as Filters["times"],
    dietary: params.get("diet")?.split(",").filter(Boolean) ?? [],
    calorieMin: Number(params.get("min") ?? 0),
    calorieMax: Number(params.get("max") ?? 700),
    sort: SORTS.some((item) => item.id === sort) ? (sort as SortKey) : "time",
  }
}

export function RecipeBrowser({ catalog: seed, focusSearch = false }: { catalog: CatalogItem[]; focusSearch?: boolean }) {
  const library = useLibrary()
  const catalog = library.catalog ?? seed
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [pull, setPull] = useState(0)
  const [hydrated, setHydrated] = useState(false)
  const [visible, setVisible] = useState(PAGE)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useScrollRestoration(hydrated)

  useEffect(() => {
    const apply = () => setFilters(readFilters())
    apply()
    setHydrated(true)
    if (focusSearch) searchRef.current?.focus()
    window.addEventListener("popstate", apply)
    return () => window.removeEventListener("popstate", apply)
  }, [focusSearch])

  useEffect(() => {
    if (!hydrated) return
    const params = new URLSearchParams()
    if (filters.query) params.set("q", filters.query)
    if (filters.cuisines.length) params.set("cuisine", filters.cuisines.join(","))
    if (filters.proteins.length) params.set("protein", filters.proteins.join(","))
    if (filters.times.length) params.set("time", filters.times.join(","))
    if (filters.dietary.length) params.set("diet", filters.dietary.join(","))
    if (filters.calorieMin > 0) params.set("min", String(filters.calorieMin))
    if (filters.calorieMax < 700) params.set("max", String(filters.calorieMax))
    if (filters.sort !== "time") params.set("sort", filters.sort)
    const query = params.toString()
    window.history.replaceState(null, "", query ? `/?${query}` : "/")
  }, [filters, hydrated])

  const parsed = useMemo(() => parseSmartQuery(filters.query), [filters.query])
  const base = useMemo(() => applyFilters(catalog, { ...filters, query: "" }), [catalog, filters])
  const outcome = useMemo(() => searchRecipes(base, parsed), [base, parsed])
  const unrecognized = useMemo(() => unrecognizedKeywords(catalog, parsed), [catalog, parsed])
  const chips = useMemo(() => constraintChips(parsed, unrecognized), [parsed, unrecognized])
  const showingRelaxed = outcome.matches.length === 0 && (outcome.relaxed?.items.length ?? 0) > 0
  const results = showingRelaxed ? outcome.relaxed!.items : outcome.matches
  const shown = results.slice(0, visible)
  const filterKey = JSON.stringify(filters)

  useEffect(() => {
    setVisible(PAGE)
  }, [filterKey])

  useEffect(() => {
    const node = sentinelRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setVisible((count) => count + PAGE)
      },
      { rootMargin: "500px" },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shown.length, results.length])

  const activeCount =
    filters.cuisines.length +
    filters.proteins.length +
    filters.times.length +
    filters.dietary.length +
    (filters.calorieMin > 0 || filters.calorieMax < 700 ? 1 : 0)

  const fields = (
    <FilterFields
      filters={filters}
      onChange={setFilters}
      onClear={() => setFilters({ ...DEFAULT_FILTERS, query: filters.query, sort: filters.sort })}
    />
  )

  const featured = activeCount === 0 && !filters.query ? results[0] : undefined
  const grid = featured ? shown.filter((recipe) => recipe.slug !== featured.slug) : shown

  return (
    <div
      className="pb-8"
      onTouchStart={(event) => {
        if (!library.native || window.scrollY > 0) return
        event.currentTarget.dataset.pullStart = String(event.touches[0]?.clientY ?? 0)
      }}
      onTouchMove={(event) => {
        const start = Number(event.currentTarget.dataset.pullStart || 0)
        if (!library.native || !start) return
        setPull(Math.max(0, (event.touches[0]?.clientY ?? 0) - start))
      }}
      onTouchEnd={() => {
        if (library.native && pull > 70) void library.refresh()
        setPull(0)
      }}
    >
      <h1 className="sr-only">Dinners</h1>
      {library.native && (
        <p className="px-5 pt-3 text-sm text-primary md:px-6" aria-live="polite">
          {library.refreshing ? "Checking for new dinners…" : library.status || "Pull down to refresh dinners."}
        </p>
      )}

      <div className="mt-3 flex items-end gap-2 px-4 pt-3 md:px-6">
        <div className="min-w-0 flex-1">
          <Label htmlFor="recipe-search" className="sr-only">
            Describe a dinner
          </Label>
          <Input
            ref={searchRef}
            id="recipe-search"
            value={filters.query}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder="Asian noodles, no eggs, under 20 mins"
            autoComplete="off"
            enterKeyHint="search"
            className="h-12 rounded-full border-transparent bg-card px-5 shadow-sm"
          />
        </div>
        <Button type="button" variant="outline" className="h-12 rounded-full px-4 lg:hidden" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal className="size-4" />
          Filters{activeCount ? ` ${activeCount}` : ""}
        </Button>
      </div>

      {filters.query ? (
        <div className="mt-3 px-5 md:px-6" aria-live="polite">
          <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">Understood</p>
          {chips.length ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <li key={chip.id}>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm",
                      chip.unrecognized
                        ? "border border-dashed border-primary/50 bg-transparent text-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                    onClick={() =>
                      setFilters({
                        ...filters,
                        query: chip.kind === "pantry" ? removePantryMode(filters.query, chip.phrase) : removePhrase(filters.query, chip.phrase),
                      })
                    }
                    aria-label={chip.unrecognized ? `Remove unrecognised word ${chip.label}` : `Remove ${chip.label}`}
                  >
                    {chip.unrecognized ? `Not recognised: ${chip.label}` : chip.label}
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Try a cuisine, an ingredient, or a time, such as quick chicken.</p>
          )}
        </div>
      ) : (
        <div className="mt-3 flex gap-2 overflow-x-auto px-5 pb-1 md:px-6" aria-label="Search suggestions">
          {SEARCH_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="shrink-0 rounded-full bg-secondary px-3.5 py-2 text-left text-sm text-foreground"
              onClick={() => setFilters({ ...filters, query: suggestion })}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 px-5 md:px-6">
        <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">Browse by cuisine</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="Cuisines">
          <button
            type="button"
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-sm transition",
              filters.cuisines.length === 0 ? "bg-secondary text-foreground" : "bg-card text-muted-foreground",
            )}
            onClick={() => setFilters({ ...filters, cuisines: [] })}
          >
            All
          </button>
          {CUISINES.map((cuisine) => {
            const on = filters.cuisines.includes(cuisine)
            return (
              <button
                key={cuisine}
                type="button"
                aria-pressed={on}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-sm transition",
                  on ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
                )}
                onClick={() => setFilters({ ...filters, cuisines: on ? [] : [cuisine] })}
              >
                {cuisine}
              </button>
            )
          })}
        </div>
      </div>

      {featured && (
        <div className="mt-3">
          <RecipeCard recipe={featured} native={library.native} pantry={parsed.pantry ? pantryCoverage(featured, parsed) : null} featured />
        </div>
      )}

      <p className="mt-6 px-5 text-sm text-muted-foreground md:px-6" aria-live="polite">
        {showingRelaxed
          ? `Nothing matches all of that. ${results.length} ${results.length === 1 ? "dinner" : "dinners"} if we drop “${outcome.relaxed?.label}”.`
          : `${results.length} ${results.length === 1 ? "dinner" : "dinners"}${filters.query ? " from that description" : ""}`}
      </p>

      <div className="mt-4 lg:grid lg:grid-cols-[16rem_1fr] lg:gap-8 lg:px-6">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-3xl bg-card p-5 shadow-sm">{fields}</div>
        </aside>
        <div>
          {!hydrated ? (
            <ul className="grid sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <li key={index} className="animate-pulse overflow-hidden rounded-3xl bg-card shadow-sm">
                  <div className="aspect-[4/5] bg-muted" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-1/3 rounded-full bg-muted" />
                    <div className="h-5 w-3/4 rounded-full bg-muted" />
                  </div>
                </li>
              ))}
            </ul>
          ) : results.length === 0 ? (
            <div className="rounded-3xl bg-card px-6 py-16 text-center shadow-sm">
              <UtensilsCrossed className="mx-auto size-8 text-primary" />
              <h2 className="mt-4 font-serif text-3xl">Nothing matches that</h2>
              <p className="mt-2 text-muted-foreground">
                {filters.query
                  ? "Even dropping one part of that description leaves nothing. Try a broader ingredient, like chicken or tomato."
                  : "Clear a filter or try a broader ingredient, like chicken or tomato."}
              </p>
              <Button type="button" className="mt-5 h-11 rounded-full px-5" onClick={() => setFilters(DEFAULT_FILTERS)}>
                Reset filters
              </Button>
            </div>
          ) : (
            <ul className="grid sm:grid-cols-2 xl:grid-cols-3">
              {grid.map((recipe) => (
                <li key={recipe.slug}>
                  <RecipeCard recipe={recipe} native={library.native} pantry={parsed.pantry ? pantryCoverage(recipe, parsed) : null} />
                </li>
              ))}
            </ul>
          )}
          {shown.length < results.length && (
            <div className="mt-8 flex justify-center">
              <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={() => setVisible((count) => count + PAGE)}>
                Show more dinners
              </Button>
            </div>
          )}
          <div ref={sentinelRef} className="h-1" aria-hidden />
        </div>
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="max-h-[86vh] overflow-y-auto rounded-t-3xl px-2 pb-8">
          <SheetHeader>
            <SheetTitle className="font-serif text-2xl">Filters</SheetTitle>
          </SheetHeader>
          <div className="px-4">{fields}</div>
          <div className="px-4 pt-2">
            <Button type="button" className="h-12 w-full rounded-full" onClick={() => setFiltersOpen(false)}>
              Show {results.length} dinners
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function FilterFields({
  filters,
  onChange,
  onClear,
}: {
  filters: Filters
  onChange: (filters: Filters) => void
  onClear: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg">Filters</h2>
        <button type="button" className="text-sm text-primary underline-offset-4 hover:underline" onClick={onClear}>
          Clear
        </button>
      </div>
      <ChipGroup
        label="Cuisine"
        options={CUISINES.map((cuisine) => ({ id: cuisine, label: cuisine }))}
        selected={filters.cuisines}
        onToggle={(id) => onChange({ ...filters, cuisines: toggle(filters.cuisines, id) })}
      />
      <ChipGroup
        label="Main protein"
        options={PROTEINS.map((protein) => ({ id: protein, label: PROTEIN_LABELS[protein] }))}
        selected={filters.proteins}
        onToggle={(id) => onChange({ ...filters, proteins: toggle(filters.proteins, id) })}
      />
      <ChipGroup
        label="Total time"
        options={TIME_BUCKETS.map((bucket) => ({ id: bucket.id, label: bucket.label }))}
        selected={filters.times}
        onToggle={(id) => onChange({ ...filters, times: toggle(filters.times, id) as Filters["times"] })}
      />
      <ChipGroup
        label="Diet"
        hint="All selected tags must apply."
        options={DIETARY_TAGS.map((tag) => ({ id: tag, label: DIETARY_LABELS[tag] }))}
        selected={filters.dietary}
        onToggle={(id) => onChange({ ...filters, dietary: toggle(filters.dietary, id) })}
      />
      <div>
        <Label htmlFor="recipe-sort">Sort</Label>
        <select
          id="recipe-sort"
          value={filters.sort}
          onChange={(event) => onChange({ ...filters, sort: event.target.value as SortKey })}
          className="mt-2 h-11 w-full rounded-full border border-input bg-background px-4 text-sm"
        >
          {SORTS.map((sort) => (
            <option key={sort.id} value={sort.id}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <Label>Calories per serving</Label>
          <span className="text-sm text-muted-foreground">
            {filters.calorieMin}–{filters.calorieMax}
          </span>
        </div>
        <Slider
          min={0}
          max={700}
          step={10}
          value={[filters.calorieMin, filters.calorieMax]}
          onValueChange={(value) => {
            const nums = Array.isArray(value) ? [...value] : [value]
            onChange({ ...filters, calorieMin: nums[0] ?? 0, calorieMax: nums[1] ?? 700 })
          }}
          aria-label="Calorie range"
        />
      </div>
    </div>
  )
}

function ChipGroup({
  label,
  hint,
  options,
  selected,
  onToggle,
}: {
  label: string
  hint?: string
  options: { id: string; label: string }[]
  selected: string[]
  onToggle: (id: string) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{label}</legend>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = selected.includes(option.id)
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(option.id)}
              className={cn(
                "min-h-9 rounded-full px-3 py-1.5 text-sm transition",
                on ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function RecipeCard({
  recipe,
  native,
  pantry,
  featured = false,
}: {
  recipe: CatalogItem
  native: boolean
  pantry?: PantryScore | null
  featured?: boolean
}) {
  const href = native ? `/recipe/view/?slug=${encodeURIComponent(recipe.slug)}` : `/recipe/${recipe.slug}/`
  return (
    <div className="relative">
      <Link href={href} className="group relative block overflow-hidden bg-card">
        <DishImage
          file={recipe.image.replace(/^.*\//, "")}
          alt={recipe.imageAlt}
          priority={featured}
          className={cn("w-full object-cover", featured ? "aspect-[4/5] sm:aspect-[16/8]" : "aspect-[4/5]")}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
        <div className={cn("absolute inset-x-0 bottom-0 text-white", featured ? "p-5 pb-24 sm:p-8 sm:pb-8" : "p-4 pb-20 md:pb-4")}>
          <p className="text-[11px] tracking-[0.16em] uppercase opacity-90">{recipe.cuisine}</p>
          <h2 className={cn("mt-1 font-serif leading-tight", featured ? "text-3xl sm:text-5xl" : "text-2xl")}>{recipe.title}</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs backdrop-blur-sm">{recipe.calories} kcal</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs backdrop-blur-sm">{recipe.proteinG} g protein</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs backdrop-blur-sm">{recipe.totalMinutes} min</span>
            {pantry ? <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-black">You have {pantry.have}/{pantry.total}</span> : null}
          </div>
          {pantry ? <p className="mt-2 text-sm text-white/90">{pantry.missing.length ? `Missing: ${pantry.missing.map((item) => item.name).join(", ")}` : "You have everything except the basics."}</p> : null}
          {pantry && pantry.missing.length > 0 ? <AddMissing recipe={recipe} missing={pantry.missing} /> : null}
        </div>
      </Link>
      <FavouriteButton slug={recipe.slug} className="absolute top-3 right-3 z-10" />
    </div>
  )
}

function AddMissing({ recipe, missing }: { recipe: CatalogItem; missing: PantryScore["missing"] }) {
  const { lines, replace } = useShoppingList()
  const [added, setAdded] = useState(false)
  return (
    <button
      type="button"
      className="mt-3 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-black"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        replace(
          addToShoppingList(
            lines,
            missing
              .filter((item) => item.grams > 0)
              .map((item) => ({ nutritionId: item.id, grams: item.grams, source: { slug: recipe.slug, title: recipe.title } })),
            foods,
          ),
        )
        setAdded(true)
      }}
    >
      {added ? "Added the missing items" : "Add missing to shopping list"}
    </button>
  )
}
