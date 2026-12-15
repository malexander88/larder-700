"use client"

import Link from "next/link"
import { FavouriteButton } from "@/components/favourite-button"
import { DishImage } from "@/components/dish-image"
import { catalogImageFile } from "@/lib/image-revision"
import { useLibrary } from "@/components/library-provider"
import { useFavourites } from "@/components/use-favourites"
import { useScrollRestoration } from "@/components/use-scroll-restoration"
import { Button } from "@/components/ui/button"
import type { CatalogItem } from "@/lib/filter"

export function FavouritesView({ catalog: seed }: { catalog: CatalogItem[] }) {
  const library = useLibrary()
  const catalog = library.catalog ?? seed
  const { slugs, ready } = useFavourites()
  useScrollRestoration(ready)
  const saved = slugs.map((slug) => catalog.find((recipe) => recipe.slug === slug)).filter((recipe): recipe is CatalogItem => Boolean(recipe))

  if (!ready) return <p className="px-5 py-16 text-muted-foreground">Opening favourites…</p>

  if (saved.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 py-20 text-center">
        <h1 className="text-4xl tracking-tight">No favourites yet</h1>
        <p className="mt-3 text-muted-foreground">Tap the heart on a dinner to keep it here. Favourites stay on this phone.</p>
        <Button className="mt-6 h-11 rounded-full px-5" nativeButton={false} render={<Link href="/" />}>
          Browse dinners
        </Button>
      </div>
    )
  }

  return (
    <div className="pb-8">
      <div className="px-5 py-6">
        <h1 className="text-4xl tracking-tight">Favourites</h1>
        <p className="mt-2 text-foreground/60">{saved.length} saved {saved.length === 1 ? "dinner" : "dinners"}. Tap the heart again to remove one.</p>
      </div>
      <ul className="grid gap-3 px-3 sm:grid-cols-2 xl:grid-cols-3">
        {saved.map((recipe) => {
          const href = library.native ? `/recipe/view/?slug=${encodeURIComponent(recipe.slug)}` : `/recipe/${recipe.slug}/`
          return (
            <li key={recipe.slug} className="relative">
              <Link href={href} className="look-plate look-rivet relative block overflow-hidden rounded-[22px]">
                <DishImage file={catalogImageFile(recipe.image)} alt={recipe.imageAlt} className="aspect-[4/5] w-full object-cover" />
                <div className="look-shade pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <h2 className="text-2xl tracking-tight">{recipe.title}</h2>
                  <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-white/70 uppercase">
                    {recipe.calories} kcal · {recipe.proteinG}g protein · {recipe.totalMinutes} min
                  </p>
                </div>
              </Link>
              <FavouriteButton slug={recipe.slug} className="absolute top-3 right-3" />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
