"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { App } from "@capacitor/app"
import { ArrowUp, Dices, Search, SlidersHorizontal } from "lucide-react"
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
import { LuckyDip } from "@/components/lucky-dip"
import { useLibrary } from "@/components/library-provider"
import { applyFilters, DEFAULT_FILTERS, type CatalogItem, type Filters, type SortKey } from "@/lib/filter"
import { useShoppingList } from "@/components/use-basket"
import { foods } from "@/lib/foods"
import { addToShoppingList } from "@/lib/shopping-list"
import { homeSections, refreshHomeSections, type HomeSections } from "@/lib/home-feed"
import { catalogImageFile } from "@/lib/image-revision"
import { constraintChips, pantryCoverage, parseSmartQuery, removePantryMode, removePhrase, SEARCH_SUGGESTIONS, searchRecipes, unrecognizedKeywords, type PantryScore } from "@/lib/smart-search"
import { FavouriteButton } from "@/components/favourite-button"
import { ForkGauge } from "@/components/fork-gauge"
import { useScrollRestoration } from "@/components/use-scroll-restoration"
import { cn } from "cn"

const PAGE = 24

const SORTS: { id: SortKey; label: string; short: string }[] = [
  { id: "time", label: "Shortest time", short: "Time" },
  { id: "calories-asc", label: "Calories, low to high", short: "Fewest kcal" },
  { id: "calories-desc", label: "Calories, high to low", short: "Most kcal" },
  { id: "protein", label: "Highest protein", short: "Protein" },
  { id: "title", label: "Name", short: "Name" },
]

function LookOrnament() {
  return (
    <div className="look-ornament" aria-hidden="true">
      <svg viewBox="0 0 64 64" className="look-gear">
        <g fill="currentColor">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <rect key={angle} x="28.4" y="7" width="7.2" height="13" rx="1.3" transform={`rotate(${angle} 32 32)`} />
          ))}
        </g>
        <circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" strokeWidth="5" />
        <circle cx="32" cy="32" r="8" fill="#14110e" />
      </svg>
    </div>
  )
}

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
  const [glow, setGlow] = useState(false)
  const [searching, setSearching] = useState(false)
  const [shuffleKey, setShuffleKey] = useState(0)
  const [sections, setSections] = useState<HomeSections | null>(null)
  const [luckyOpen, setLuckyOpen] = useState(false)
  const appliedShuffle = useRef(-1)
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
    const look = new URLSearchParams(window.location.search).get("look")
    if (look) params.set("look", look)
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

  useEffect(() => {
    if (!hydrated) return
    setSections((current) => {
      if (appliedShuffle.current !== shuffleKey || !current) {
        appliedShuffle.current = shuffleKey
        return homeSections(catalog)
      }
      return refreshHomeSections(current, catalog)
    })
  }, [hydrated, catalog, shuffleKey])

  useEffect(() => {
    if (!library.native) return
    const pending = App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) setShuffleKey((key) => key + 1)
    })
    return () => {
      void pending.then((handle) => handle.remove())
    }
  }, [library.native])

  useEffect(() => {
    if (!hydrated || !filters.query) {
      setSearching(false)
      return
    }
    setGlow(true)
    setSearching(true)
    const shimmer = window.setTimeout(() => setGlow(false), 320)
    const reveal = window.setTimeout(() => setSearching(false), 280)
    return () => {
      window.clearTimeout(shimmer)
      window.clearTimeout(reveal)
    }
  }, [filters.query, filters.sort, hydrated])

  const grid = shown
  const browsing = !filters.query && activeCount === 0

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
        if (library.native && pull > 70) {
          setShuffleKey((key) => key + 1)
          void library.refresh()
        }
        setPull(0)
      }}
    >
      <section className={cn("relative mx-auto w-full max-w-2xl px-4", filters.query ? "pt-4" : "pt-6")}>
        {!filters.query && (
          <div className="look-glow pointer-events-none absolute inset-x-8 -top-4 h-64 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.16),transparent_70%)]" aria-hidden />
        )}
        {!filters.query ? (
          <div className="relative text-center">
            <LookOrnament />
            <h1 className="flex justify-center">
              <ForkGauge className="look-mark size-11" />
            </h1>
            <p className="look-kicker mt-2 text-sm text-foreground/45">{catalog.length} dinners under 700 kcal</p>
          </div>
        ) : (
          <h1 className="sr-only">Search results</h1>
        )}
        <form
          className={cn("relative", filters.query ? "" : "mt-6")}
          onSubmit={(event) => {
            event.preventDefault()
            searchRef.current?.blur()
          }}
        >
          <Label htmlFor="recipe-search" className="sr-only">
            What do you fancy tonight?
          </Label>
          <Input
            ref={searchRef}
            id="recipe-search"
            value={filters.query}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder="What do you fancy tonight?"
            autoComplete="off"
            enterKeyHint="search"
            className={cn(
              "look-prompt h-16 rounded-[28px] border border-white/10 bg-[#111] px-5 pr-28 text-base text-foreground shadow-none placeholder:text-foreground/40 md:text-base",
              glow && "prompt-shimmer",
            )}
          />
          <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
            <button
              type="button"
              className="look-icon-btn grid size-10 place-items-center rounded-full text-foreground/60 hover:bg-white/5"
              aria-label={activeCount ? `Filters, ${activeCount} on` : "Filters"}
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal className="size-4" strokeWidth={1.5} />
            </button>
            <button type="submit" className="look-primary grid size-10 place-items-center rounded-full bg-white text-black" aria-label="Search">
              <ArrowUp className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </form>
        {!filters.query && catalog.length > 0 ? (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              className="look-primary inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black"
              onClick={() => setLuckyOpen(true)}
            >
              <Dices className="size-4" strokeWidth={1.75} />
              Lucky dip
            </button>
          </div>
        ) : null}
        {library.native && library.status && (
          <p className="mt-3 text-center text-xs tracking-wide text-foreground/50" aria-live="polite">
            {library.refreshing ? "Checking for new dinners" : library.status}
          </p>
        )}
        {filters.query ? (
          <div className="mt-4" aria-live="polite">
            {chips.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <li key={chip.id}>
                    <button
                      type="button"
                      className="look-chip inline-flex h-8 items-center gap-2 rounded-full border border-white/15 bg-transparent px-3 text-xs text-foreground/80"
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
            )}
            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] tracking-[0.16em] text-foreground/50 uppercase">
                {searching
                  ? "Searching"
                  : showingRelaxed
                    ? `${results.length} if we drop ${outcome.relaxed?.label}`
                    : `${results.length} ${results.length === 1 ? "dinner" : "dinners"}`}
              </p>
              <label className="sr-only" htmlFor="result-sort">
                Sort
              </label>
              <select
                id="result-sort"
                value={filters.sort}
                onChange={(event) => setFilters({ ...filters, sort: event.target.value as SortKey })}
                className="look-select h-8 rounded-full border border-white/10 bg-transparent px-3 text-xs text-foreground/80"
              >
                {SORTS.map((sort) => (
                  <option key={sort.id} value={sort.id}>
                    {sort.short}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="relative -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 no-scrollbar" aria-label="Search suggestions">
            {SEARCH_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="look-chip h-8 shrink-0 rounded-full border border-white/10 px-3 text-sm text-foreground/70 hover:bg-white/5"
                onClick={() => setFilters({ ...filters, query: suggestion })}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </section>

      <div className={cn("lg:grid lg:grid-cols-[16rem_1fr] lg:gap-8 lg:px-6", browsing ? "mt-6" : "mt-6")} data-feed>
        <aside className="hidden lg:block">
          <div className="look-panel sticky top-24 rounded-[24px] border border-white/10 bg-[#111] p-4">{fields}</div>
        </aside>
        <div>
          {!hydrated || (browsing && !sections) || (filters.query && searching) ? (
            <SearchSkeleton />
          ) : results.length === 0 ? (
            <div className="look-panel mx-4 rounded-[24px] border border-white/10 px-6 py-16 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full border border-white/10 text-white/70">
                <Search className="size-5" strokeWidth={1.5} />
              </div>
              <h2 className="mt-4 text-2xl tracking-tight">Nothing matches</h2>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-white/50">
                {filters.query
                  ? "Even dropping one part of that description leaves nothing. Try chicken, or clear the search."
                  : "Clear a filter, or try a broader ingredient such as chicken or tomato."}
              </p>
              <Button type="button" className="look-primary mt-6 h-10 rounded-full bg-white px-4 text-black" onClick={() => setFilters(DEFAULT_FILTERS)}>
                Clear search
              </Button>
            </div>
          ) : browsing && sections ? (
            <HomeFeed sections={sections} native={library.native} />
          ) : (
            <ul className="grid gap-4 px-4 sm:grid-cols-2 xl:grid-cols-3">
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
            <SheetTitle className="text-2xl tracking-tight">Filters</SheetTitle>
          </SheetHeader>
          <div className="px-4">{fields}</div>
          <div className="px-4 pt-2">
            <Button type="button" className="look-primary h-12 w-full rounded-full" onClick={() => setFiltersOpen(false)}>
              Show {results.length} dinners
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      {luckyOpen ? <LuckyDip catalog={catalog} native={library.native} onClose={() => setLuckyOpen(false)} /> : null}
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
        <h2 className="text-base tracking-tight">Filters</h2>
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
          className="look-select mt-2 h-11 w-full rounded-full border border-input bg-background px-4 text-sm"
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
                on ? "look-chip-on bg-white text-black" : "look-chip border border-white/10 text-foreground/70",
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

function SearchSkeleton() {
  return (
    <ul className="grid gap-4 px-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <li key={index} className="skeleton-shimmer aspect-[4/5] overflow-hidden rounded-[24px]" />
      ))}
    </ul>
  )
}

function HomeFeed({ sections, native }: { sections: ReturnType<typeof homeSections>; native: boolean }) {
  return (
    <div className="space-y-8">
      <section>
        <h2 className="look-eyebrow px-4 text-sm font-medium tracking-tight">Tonight&apos;s picks</h2>
        {sections.feature ? (
          <div className="mt-4 px-4">
            <RecipeCard recipe={sections.feature} native={native} size="feature" />
          </div>
        ) : null}
        <CardRail items={sections.tonight} native={native} />
      </section>
      <section>
        <h2 className="look-eyebrow px-4 text-sm font-medium tracking-tight">Quick under 20</h2>
        <CardRail items={sections.quick} native={native} />
      </section>
      <section>
        <h2 className="look-eyebrow px-4 text-sm font-medium tracking-tight">High protein</h2>
        <CardRail items={sections.protein} native={native} />
      </section>
    </div>
  )
}

function CardRail({ items, native }: { items: CatalogItem[]; native: boolean }) {
  if (items.length === 0) return null
  return (
    <ul className="mt-4 flex gap-2 overflow-x-auto px-4 no-scrollbar">
      {items.map((recipe) => (
        <li key={recipe.slug} className="w-40 shrink-0">
          <RecipeCard recipe={recipe} native={native} size="tall" />
        </li>
      ))}
    </ul>
  )
}

function RecipeCard({
  recipe,
  native,
  pantry,
  size = "result",
}: {
  recipe: CatalogItem
  native: boolean
  pantry?: PantryScore | null
  size?: "feature" | "tall" | "result"
}) {
  const href = native ? `/recipe/view/?slug=${encodeURIComponent(recipe.slug)}` : `/recipe/${recipe.slug}/`
  const aspect = size === "tall" ? "aspect-[3/4]" : "aspect-[4/5]"
  const title = size === "tall" ? "text-base" : "text-2xl"
  return (
    <div className="relative">
      <Link href={href} className={cn("look-plate group relative block overflow-hidden rounded-[24px] bg-[#111]", size !== "tall" && "look-rivet")}>
        <DishImage
          file={catalogImageFile(recipe.image)}
          alt={recipe.imageAlt}
          priority={size === "feature"}
          className={cn(aspect, "w-full object-cover")}
        />
        <div className="look-shade pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <h2 className={cn("leading-tight tracking-tight", title)}>{recipe.title}</h2>
          <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-white/70 uppercase">
            {recipe.calories} kcal · {recipe.proteinG}g protein · {recipe.totalMinutes} min
          </p>
          {pantry ? <p className="mt-2 font-mono text-[11px] tracking-[0.12em] text-white uppercase">You have {pantry.have}/{pantry.total}</p> : null}
          {pantry ? <p className="mt-1 text-sm text-white/70">{pantry.missing.length ? `Missing: ${pantry.missing.map((item) => item.name).join(", ")}` : "Nothing missing beyond salt, pepper, oil and water."}</p> : null}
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
      className="look-primary mt-3 rounded-full border border-white/20 bg-white px-3 py-1.5 text-xs font-medium text-black"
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
