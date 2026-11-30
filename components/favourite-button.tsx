"use client"

import { useState } from "react"
import { Heart } from "lucide-react"
import { useFavourites } from "@/components/use-favourites"
import { cn } from "cn"

export function FavouriteButton({ slug, className }: { slug: string; className?: string }) {
  const { has, toggle } = useFavourites()
  const saved = has(slug)
  const [pop, setPop] = useState(false)

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from favourites" : "Save to favourites"}
      className={cn(
        "grid size-11 place-items-center rounded-full bg-black/40 text-white shadow-sm backdrop-blur-sm transition hover:bg-black/55",
        pop && "animate-heart",
        className,
      )}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        toggle(slug)
        setPop(true)
      }}
      onAnimationEnd={() => setPop(false)}
    >
      <Heart className={cn("size-5", saved && "fill-current text-paprika")} />
    </button>
  )
}
