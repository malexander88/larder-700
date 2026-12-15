"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Minus, Plus } from "lucide-react"
import { DishImage } from "@/components/dish-image"
import { dishFileFromImage } from "@/lib/image-revision"
import { CookMode } from "@/components/cook-mode"
import { FavouriteButton } from "@/components/favourite-button"
import { shouldUseHistoryBack } from "@/lib/navigation"
import { Button } from "@/components/ui/button"
import { cn } from "cn"
import { Checkbox } from "@/components/ui/checkbox"
import { useShoppingList } from "@/components/use-basket"
import { addToShoppingList } from "@/lib/shopping-list"
import { DIETARY_LABELS, PROTEIN_LABELS, type DIETARY_TAGS } from "@/lib/constants"
import { foods } from "@/lib/foods"
import { formatKcal, formatMinutes, formatQuantity } from "@/lib/format"
import { calorieBreakdown, perServing, roundNutrients, scaleNutrients } from "@/lib/nutrition"
import type { Recipe } from "@/lib/schema"

type DietaryTag = (typeof DIETARY_TAGS)[number]

export function RecipeView({ recipe }: { recipe: Recipe }) {
  const base = recipe.servings
  const [servings, setServings] = useState(base)
  const [picked, setPicked] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(recipe.ingredients.map((ingredient, index) => [index, !ingredient.optional])),
  )
  const [notice, setNotice] = useState("")
  const [cooking, setCooking] = useState(false)
  const [tab, setTab] = useState<"ingredients" | "method" | "nutrition">("ingredients")
  const [mini, setMini] = useState(false)
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const onPop = () => setCooking(window.history.state?.cook === true)
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  useEffect(() => {
    const node = heroRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setMini(!entry.isIntersecting), { rootMargin: "-56px 0px 0px 0px" })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function startCooking() {
    window.history.pushState({ ...(window.history.state ?? {}), cook: true }, "")
    setCooking(true)
  }

  function stopCooking() {
    if (window.history.state?.cook) window.history.back()
    else setCooking(false)
  }

  function goBack() {
    if (shouldUseHistoryBack(window.history.length)) window.history.back()
    else window.location.assign("/")
  }
  const { lines, replace } = useShoppingList()
  const scale = servings / base
  const per = roundNutrients(perServing(recipe, foods))
  const total = roundNutrients(scaleNutrients(perServing(recipe, foods), servings))
  const breakdown = useMemo(() => calorieBreakdown(recipe, foods, servings).slice(0, 6), [recipe, servings])

  function add(which: "selected" | "all") {
    const additions = recipe.ingredients.flatMap((ingredient, index) => {
      if (which === "selected" && !picked[index]) return []
      return [
        {
          nutritionId: ingredient.nutritionId,
          grams: ingredient.grams * scale,
          source: { slug: recipe.slug, title: recipe.title },
        },
      ]
    })
    replace(addToShoppingList(lines, additions, foods))
    setNotice(
      additions.length
        ? `Added ${additions.length} ingredients for ${servings} ${servings === 1 ? "serving" : "servings"}.`
        : "Tick at least one ingredient.",
    )
  }

  const kcalShare = Math.min(100, Math.round((per.calories / 700) * 100))
  const tabs = [
    { id: "ingredients", label: "Ingredients" },
    { id: "method", label: "Method" },
    { id: "nutrition", label: "Nutrition" },
  ] as const

  return (
    <article>
      {cooking ? <CookMode recipe={recipe} onClose={stopCooking} /> : null}
      <div
        className={cn(
          "fixed inset-x-0 top-14 z-30 flex h-12 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-xl transition-opacity",
          mini ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <button type="button" onClick={goBack} aria-label="Back" className="grid size-8 place-items-center text-foreground">
          <ArrowLeft className="size-4" strokeWidth={1.5} />
        </button>
        <p className="min-w-0 flex-1 truncate text-sm tracking-tight">{recipe.title}</p>
        <FavouriteButton slug={recipe.slug} className="relative border-transparent bg-transparent" />
      </div>
      <header ref={heroRef} className="relative">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back"
          className="absolute top-4 left-4 z-10 grid size-10 place-items-center rounded-full bg-black/40 text-white backdrop-blur-sm"
        >
          <ArrowLeft className="size-5" strokeWidth={1.5} />
        </button>
        <DishImage
          file={dishFileFromImage(recipe.image)}
          alt={recipe.image.alt}
          priority
          className="aspect-[4/5] w-full object-cover sm:aspect-[16/9] sm:max-h-[36rem]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/10" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-4 pb-8 text-white sm:px-8">
          <p className="font-mono text-[11px] tracking-[0.16em] text-white/60 uppercase">{recipe.cuisine}</p>
          <h1 className="mt-2 max-w-3xl text-4xl leading-[0.95] font-semibold tracking-[-0.045em] sm:text-6xl">{recipe.title}</h1>
          <p className="mt-4 font-mono text-[11px] tracking-[0.14em] text-white/70 uppercase">
            {Math.round(per.calories)} kcal · {per.protein}g protein · {formatMinutes(recipe.prepMinutes + recipe.cookMinutes)}
          </p>
          <button type="button" className="look-primary mt-6 h-10 rounded-full bg-white px-4 text-sm font-medium text-black" onClick={startCooking}>
            Start cooking
          </button>
        </div>
        <FavouriteButton slug={recipe.slug} className="absolute top-4 right-4" />
      </header>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <p className="max-w-2xl text-base leading-7 text-foreground/70">{recipe.summary}</p>
        <p className="mt-2 text-xs text-foreground/40">
          {recipe.image.hotlink && recipe.image.photographerUrl ? (
            <>
              Photo by{" "}
              <a href={recipe.image.photographerUrl} className="underline-offset-4 hover:underline">
                {recipe.image.credit.replace(/^Photo by /, "").replace(/ on Unsplash$/, "")}
              </a>{" "}
              on{" "}
              <a href={recipe.image.sourceUrl} className="underline-offset-4 hover:underline">
                Unsplash
              </a>
            </>
          ) : (
            <>
              Photo: {recipe.image.credit}. {recipe.image.license}.{" "}
              <a href={recipe.image.sourceUrl} className="underline-offset-4 hover:underline">
                Source
              </a>
            </>
          )}
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          <li className="look-chip rounded-full border border-border px-3 py-1 text-xs text-foreground/70">{PROTEIN_LABELS[recipe.protein]}</li>
          <li className="look-chip rounded-full border border-border px-3 py-1 text-xs capitalize text-foreground/70">{recipe.difficulty}</li>
          {recipe.dietary.map((tag) => (
            <li key={tag} className="look-chip rounded-full border border-border px-3 py-1 text-xs text-foreground/70">
              {DIETARY_LABELS[tag as DietaryTag] ?? tag}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex items-center justify-between gap-4">
          <span className="font-mono text-[11px] tracking-[0.16em] text-foreground/50 uppercase" id="servings-label">
            Servings
          </span>
          <div className="flex items-center rounded-full border border-border">
            <button
              type="button"
              className="grid size-8 place-items-center"
              aria-label="Fewer servings"
              onClick={() => setServings((value) => Math.max(1, value - 1))}
            >
              <Minus className="size-4" strokeWidth={1.5} />
            </button>
            <span className="w-8 text-center text-sm font-medium" aria-live="polite" aria-labelledby="servings-label">
              {servings}
            </span>
            <button
              type="button"
              className="grid size-8 place-items-center"
              aria-label="More servings"
              onClick={() => setServings((value) => Math.min(12, value + 1))}
            >
              <Plus className="size-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <p className="mt-2 text-right text-xs text-foreground/40">Written for {base}</p>

        <div className="sticky top-[6.5rem] z-20 -mx-4 mt-6 bg-background/90 px-4 py-2 backdrop-blur-xl" data-recipe-tabs>
          <div className="grid grid-cols-3 rounded-full border border-border p-1" role="tablist" aria-label="Recipe">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={cn(
                "h-8 rounded-full text-sm",
                tab === item.id ? "look-primary bg-white text-black" : "text-foreground/60",
              )}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
          </div>
        </div>

        {tab === "ingredients" && (
          <section className="mt-6" role="tabpanel">
            <ul className="divide-y divide-border">
              {recipe.ingredients.map((ingredient, index) => {
                const food = foods[ingredient.nutritionId]
                const grams = ingredient.grams * scale
                return (
                  <li key={`${ingredient.nutritionId}-${index}`} className="flex items-start gap-3 py-3">
                    <Checkbox
                      checked={picked[index] !== false}
                      onCheckedChange={(checked) => setPicked({ ...picked, [index]: checked === true })}
                      aria-label={`Include ${food.shopName}`}
                      className="mt-1"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{food.shopName}</p>
                      <p className="text-sm text-foreground/50">
                        {formatQuantity(grams, food)}
                        {ingredient.prepNote ? ` · ${ingredient.prepNote}` : ""}
                        {ingredient.optional ? " · optional" : ""}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" className="look-primary h-10 rounded-full bg-white px-4 text-black" onClick={() => add("selected")}>
                Add to shopping list
              </Button>
              <Button variant="ghost" className="h-10 rounded-full" nativeButton={false} render={<Link href="/basket/" />}>
                Open list
              </Button>
            </div>
            {notice && (
              <p className="mt-3 text-sm text-foreground/70" role="status">
                <Check className="mr-1 inline size-4" strokeWidth={1.5} />
                {notice}
              </p>
            )}
          </section>
        )}

        {tab === "method" && (
          <section className="mt-6" role="tabpanel">
            <p className="text-sm text-foreground/50">
              Timeline total {formatMinutes(recipe.prepMinutes + recipe.cookMinutes)}. Oven temperatures are fan.
            </p>
            <ol className="mt-4">
              {recipe.steps.map((step, index) => (
                <li key={index} className="grid grid-cols-[2.5rem_1fr] gap-2 border-t border-border py-4">
                  <span className="text-3xl font-light tracking-tight text-foreground/35">{index + 1}</span>
                  <div>
                    <p className="font-mono text-[11px] tracking-[0.14em] text-foreground/45 uppercase">
                      {[`${step.minutes} min`, step.temperatureC ? `Fan ${step.temperatureC}°C` : "", step.heat ?? ""].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-2 text-[15px] leading-7">{step.instruction}</p>
                    {step.tip && <p className="mt-2 text-sm leading-6 text-foreground/50">{step.tip}</p>}
                  </div>
                </li>
              ))}
            </ol>
            <h2 className="mt-8 text-sm font-medium tracking-tight">Equipment</h2>
            <ul className="mt-2 divide-y divide-border">
              {recipe.equipment.map((item) => (
                <li key={item.name} className="py-3 text-sm">
                  <span>{item.name}</span>
                  {item.notes && <span className="text-foreground/50"> · {item.notes}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === "nutrition" && (
          <section className="mt-6" role="tabpanel">
            <p className="font-mono text-[11px] tracking-[0.16em] text-foreground/50 uppercase">Per serving</p>
            <p className="mt-2 text-4xl font-semibold tracking-[-0.04em]">{Math.round(per.calories)}</p>
            <p className="mt-1 text-sm text-foreground/50">{kcalShare}% of the 700 kcal ceiling.</p>
            <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Protein" value={`${per.protein} g`} />
              <Stat label="Carbs" value={`${per.carbs} g`} />
              <Stat label="Fat" value={`${per.fat} g`} />
              <Stat label="Fibre" value={`${per.fibre} g`} />
            </dl>
            <p className="mt-4 text-sm text-foreground/70">
              This batch, {servings} {servings === 1 ? "serving" : "servings"}: {formatKcal(total.calories)}, {total.protein} g protein.
            </p>
            <h3 className="mt-6 font-mono text-[11px] tracking-[0.16em] text-foreground/50 uppercase">Where the calories come from</h3>
            <ul className="mt-4 space-y-4">
              {breakdown.map((line) => (
                <li key={line.nutritionId}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span>{line.name}</span>
                    <span className="text-foreground/50">{Math.round(line.calories)} kcal</span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.max(4, line.share * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-secondary/70 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  )
}
