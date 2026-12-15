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
        "look-heart grid size-10 place-items-center rounded-full border border-white/15 bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55",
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
      <Heart className={cn("size-5", saved && "fill-current")} strokeWidth={1.5} />
    </button>
  )
}
