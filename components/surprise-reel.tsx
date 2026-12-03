"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { X } from "lucide-react"
import { DishImage } from "@/components/dish-image"
import { catalogImageFile } from "@/lib/image-revision"
import { buildReel, pickSurprise } from "@/lib/surprise"
import type { CatalogItem } from "@/lib/filter"

const CARD_HEIGHT = 360
const REEL_LENGTH = 12

function subscribeReduced(onChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)")
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

function reducedNow() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, reducedNow, () => false)
}

function recipeHref(slug: string, native: boolean) {
  return native ? `/recipe/view/?slug=${encodeURIComponent(slug)}` : `/recipe/${slug}/`
}

export function SurpriseReel({
  catalog,
  native,
  onClose,
}: {
  catalog: CatalogItem[]
  native: boolean
  onClose: () => void
}) {
  const reduced = useReducedMotion()
  const [spinId, setSpinId] = useState(0)
  const [readySpin, setReadySpin] = useState<number | null>(null)
  const landed = readySpin === spinId
  const stripRef = useRef<HTMLDivElement>(null)
  const reel = useMemo(() => {
    const winner = pickSurprise(catalog)
    if (!winner) return null
    return { spinId, winner, strip: buildReel(catalog, winner, reduced ? 1 : REEL_LENGTH) }
  }, [catalog, reduced, spinId])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  useEffect(() => {
    const node = stripRef.current
    const length = reel?.strip.length ?? 1
    if (!node) return
    let cancelled = false
    let bounce: Animation | undefined
    const end = -((length - 1) * CARD_HEIGHT)
    if (reduced || length < 2) {
      node.style.transform = `translate3d(0, ${end}px, 0)`
      setReadySpin(spinId)
      return
    }
    node.style.transform = "translate3d(0, 0, 0)"
    const spin = node.animate(
      [
        { transform: "translate3d(0, 0, 0)" },
        { transform: `translate3d(0, ${end}px, 0)` },
      ],
      { duration: 1500, easing: "cubic-bezier(0.07, 0.78, 0.12, 1)", fill: "forwards" },
    )
    spin.onfinish = () => {
      if (cancelled) return
      setReadySpin(spinId)
      bounce = node.animate(
        [
          { transform: `translate3d(0, ${end}px, 0)` },
          { transform: `translate3d(0, ${end - 12}px, 0)`, offset: 0.45 },
          { transform: `translate3d(0, ${end}px, 0)` },
        ],
        { duration: 420, easing: "cubic-bezier(0.2, 1.2, 0.3, 1)", fill: "forwards" },
      )
    }
    return () => {
      cancelled = true
      spin.cancel()
      bounce?.cancel()
    }
  }, [reel, reduced, spinId])

  if (!reel) return null
  const { winner, strip } = reel

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 px-4 pb-28 backdrop-blur-md sm:items-center sm:pb-4" role="dialog" aria-modal="true" aria-labelledby="surprise-title">
      <div className="w-full max-w-sm">
        <div className="mb-4 flex items-center justify-between text-white">
          <div>
            <p id="surprise-title" className="text-lg tracking-tight">
              Surprise me
            </p>
            <p className="font-mono text-[11px] tracking-[0.16em] text-white/50 uppercase">{landed ? "Tonight" : "Spinning"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full border border-white/10">
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>
        <div
          className={`surprise-frame relative mx-auto w-[min(78vw,280px)] overflow-hidden bg-[#111] ${landed ? "landed" : ""} ${reduced ? "surprise-fade" : ""}`}
          style={{ height: CARD_HEIGHT }}
        >
          <div ref={stripRef} className="will-change-transform" style={{ height: strip.length * CARD_HEIGHT }}>
            {strip.map((recipe, index) => (
              <div
                key={`${spinId}-${recipe.slug}-${index}`}
                className="relative w-full"
                style={{ height: CARD_HEIGHT }}
                aria-hidden={!landed || index !== strip.length - 1}
              >
                <DishImage
                  file={catalogImageFile(recipe.image)}
                  alt={recipe.imageAlt}
                  nativeCache={false}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/15 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-xl leading-tight tracking-tight">{recipe.title}</p>
                  <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-white/70 uppercase">
                    {recipe.calories} kcal · {recipe.totalMinutes} min
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 flex justify-center gap-2" aria-live="polite">
          {landed ? (
            <>
              <button
                type="button"
                className="h-11 rounded-full border border-white/15 px-4 text-sm text-white"
                onClick={() => setSpinId((value) => value + 1)}
              >
                Spin again
              </button>
              <Link href={recipeHref(winner.slug, native)} className="inline-flex h-11 items-center rounded-full bg-white px-4 text-sm font-medium text-black">
                Cook this
              </Link>
            </>
          ) : (
            <p className="font-mono text-[11px] tracking-[0.16em] text-white/50 uppercase">Finding a dinner</p>
          )}
        </div>
      </div>
    </div>
  )
}
