"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { Check, X } from "lucide-react"
import { DishImage } from "@/components/dish-image"
import { useShoppingList } from "@/components/use-basket"
import { foods } from "@/lib/foods"
import type { CatalogItem } from "@/lib/filter"
import { catalogImageFile } from "@/lib/image-revision"
import { chooseSharedIngredient, dishesWithIngredient, LUCKY_DIP_DAYS, luckyDipAdditions, reelDurationMs, spinLuckyDip, type LuckySpin } from "@/lib/lucky-dip"
import { OVERLAY_BACK_EVENT } from "@/lib/navigation"
import { addToShoppingList } from "@/lib/shopping-list"
import { cn } from "cn"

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

function SlotReel({
  reel,
  held,
  lock,
  native,
  days,
  duration,
  spinId,
  spinning,
  ready,
  play,
  onToggle,
  onSettled,
  onReady,
}: {
  reel: CatalogItem[]
  held: boolean
  lock: boolean
  native: boolean
  days: number
  duration: number
  spinId: number
  spinning: boolean
  ready: boolean
  play: number
  onToggle: () => void
  onSettled: () => void
  onReady: () => void
}) {
  const windowRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const onSettledRef = useRef(onSettled)
  const onReadyRef = useRef(onReady)
  const [shown, setShown] = useState(0)
  const [lit, setLit] = useState(false)
  onSettledRef.current = onSettled
  onReadyRef.current = onReady
  const dish = reel[Math.min(shown, reel.length - 1)] ?? reel[0]

  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    let cancelled = false
    let reported = false
    const report = () => {
      if (cancelled || reported) return
      reported = true
      window.clearTimeout(timeout)
      onReadyRef.current()
    }
    const timeout = window.setTimeout(report, 4000)
    const warm = async (img: HTMLImageElement) => {
      if (!img.complete || img.naturalWidth === 0) {
        await new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true })
          img.addEventListener("error", () => resolve(), { once: true })
        })
      }
      try {
        await img.decode()
      } catch {
        // A broken photo should not hold the rest of the wheel.
      }
      try {
        const canvas = document.createElement("canvas")
        canvas.width = 4
        canvas.height = 4
        canvas.getContext("2d", { willReadFrequently: true })?.drawImage(img, 0, 0, 4, 4)
      } catch {
        // A cross-origin photo can still be decoded for display.
      }
    }
    void (async () => {
      let imgs = [...strip.querySelectorAll("img")]
      for (let attempt = 0; imgs.length === 0 && attempt < 12 && !cancelled; attempt += 1) {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)))
        imgs = [...strip.querySelectorAll("img")]
      }
      await Promise.all(
        imgs.map((img) => {
          const src = img.currentSrc || img.src
          if (!src) return warm(img)
          const preload = new Image()
          preload.decoding = "async"
          const loaded = new Promise<void>((resolve) => {
            preload.onload = () => resolve()
            preload.onerror = () => resolve()
          })
          preload.src = src
          return loaded.then(() => warm(img))
        }),
      )
      if (!cancelled) report()
    })()
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [spinId, reel])

  useEffect(() => {
    if (!play || play !== spinId) return
    const win = windowRef.current
    const strip = stripRef.current
    if (!win || !strip) return
    let cancelled = false
    let raf = 0
    let anim: Animation | undefined
    let settled = false
    const finish = () => {
      if (cancelled || settled) return
      settled = true
      setShown(Math.max(0, reel.length - 1))
      onSettledRef.current()
    }
    const place = (height: number) => {
      const end = -((reel.length - 1) * height)
      for (const cell of strip.querySelectorAll<HTMLElement>("[data-reel-cell]")) {
        cell.style.height = `${height}px`
      }
      setLit(true)
      win.style.opacity = "1"
      win.dataset.reelPlaying = "true"
      if (lock || reel.length < 2 || duration <= 0) {
        strip.style.transform = `translate3d(0, ${end}px, 0)`
        finish()
        return
      }
      strip.style.transform = "translate3d(0, 0, 0)"
      anim = strip.animate([{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(0, ${end}px, 0)` }], {
        duration,
        easing: REEL_EASE,
        fill: "forwards",
      })
      const tick = () => {
        if (cancelled) return
        const matrix = new DOMMatrixReadOnly(getComputedStyle(strip).transform)
        const index = Math.min(reel.length - 1, Math.max(0, Math.round(-matrix.m42 / height)))
        setShown((current) => (current === index ? current : index))
        if (anim?.playState === "finished") {
          strip.style.transform = `translate3d(0, ${end}px, 0)`
          finish()
          return
        }
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (cancelled) return
      const height = win.clientHeight
      if (height < 8) {
        raf = requestAnimationFrame(start)
        return
      }
      place(height)
    }
    raf = requestAnimationFrame(start)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      anim?.cancel()
    }
  }, [play, spinId, lock, duration, reel])

  if (!dish) return null
  return (
    <li data-lucky-slug={dish.slug} data-lucky-held={held ? "true" : "false"} data-reel-settled={spinning ? "false" : "true"}>
      <div
        ref={windowRef}
        data-reel-window
        data-reel-playing={lit ? "true" : "false"}
        className={cn("lucky-window relative aspect-square bg-[#111]", lit && !spinning && "landed", held && "held")}
      >
        <div ref={stripRef} data-reel-strip className="lucky-strip absolute inset-x-0 top-0">
          {reel.map((item, cell) => (
            <div key={`${spinId}-${cell}-${item.slug}`} data-reel-cell className="aspect-square w-full overflow-hidden">
              <DishImage file={catalogImageFile(item.image)} alt="" nativeCache={false} eager className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-black/55 to-transparent" />
        <button
          type="button"
          aria-pressed={held}
          aria-label={held ? `Held ${dish.title}` : `Hold ${dish.title}`}
          disabled={spinning || !ready}
          onClick={onToggle}
          className={cn(
            "look-hold absolute top-1.5 right-1.5 z-10 grid size-9 place-items-center rounded-full border",
            held ? "border-white bg-white text-black" : "border-white/45 bg-black/55 text-white",
            spinning && "opacity-40",
          )}
        >
          <Check className="size-5" strokeWidth={2.5} />
        </button>
      </div>
      <Link
        href={recipeHref(dish.slug, native)}
        className={cn(
          "look-reel-title mt-1.5 line-clamp-2 min-h-8 text-center leading-4 tracking-tight text-white",
          days >= 3 && days !== 4 ? "text-[11px]" : "text-xs",
          spinning && "pointer-events-none",
        )}
      >
        {dish.title}
      </Link>
    </li>
  )
}

function recipeHref(slug: string, native: boolean) {
  return native ? `/recipe/view/?slug=${encodeURIComponent(slug)}` : `/recipe/${slug}/`
}

function MatchToggle({ on, disabled, onChange }: { on: boolean; disabled: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      data-match-toggle={on ? "on" : "off"}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="look-match inline-flex h-11 items-center gap-3 rounded-full border border-white/15 px-3 text-sm text-white disabled:opacity-40"
    >
      <span className={cn("look-match-track relative h-6 w-11 shrink-0 rounded-full", on ? "bg-white" : "bg-white/20")} aria-hidden>
        <span className={cn("look-match-knob absolute top-0.5 size-5 rounded-full", on ? "left-5 bg-black" : "left-0.5 bg-white")} />
      </span>
      Match ingredients
    </button>
  )
}

const REEL_EASE = "cubic-bezier(0.22, 0.08, 0.18, 1)"

function gridClass(days: number) {
  if (days === 1) return "mx-auto grid max-w-[280px] grid-cols-1 gap-3"
  if (days === 2) return "mx-auto grid max-w-md grid-cols-2 gap-3"
  if (days === 4) return "grid grid-cols-2 gap-3"
  return "grid grid-cols-3 gap-2"
}

export function LuckyDip({
  catalog,
  native,
  onClose,
}: {
  catalog: CatalogItem[]
  native: boolean
  onClose: () => void
}) {
  const reduced = useReducedMotion()
  const { lines, ready, replace } = useShoppingList()
  const [days, setDays] = useState<number | null>(null)
  const [board, setBoard] = useState<LuckySpin<CatalogItem> | null>(null)
  const [held, setHeld] = useState<boolean[]>([])
  const [spinning, setSpinning] = useState(false)
  const [notice, setNotice] = useState("")
  const [shortfall, setShortfall] = useState("")
  const [matchOn, setMatchOn] = useState(false)
  const [matchLabel, setMatchLabel] = useState("")
  const committed = useRef(new Set<string>())
  const token = useRef(0)
  const [spinId, setSpinId] = useState(0)
  const [play, setPlay] = useState(0)
  const pending = useRef(0)
  const imageWaits = useRef(0)
  const onCloseRef = useRef(onClose)
  const dialogRef = useRef<HTMLDivElement>(null)
  onCloseRef.current = onClose

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    dialogRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current()
    }
    const onBack = (event: Event) => {
      event.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener(OVERLAY_BACK_EVENT, onBack)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(OVERLAY_BACK_EVENT, onBack)
      token.current += 1
    }
  }, [])

  function show(next: LuckySpin<CatalogItem>) {
    const id = ++token.current
    setPlay(0)
    setSpinId(id)
    setBoard(next)
    setShortfall("")
    const moving = !reduced && next.reels.some((reel) => new Set(reel.map((dish) => dish.slug)).size > 1)
    pending.current = next.reels.length
    imageWaits.current = next.reels.length
    setSpinning(moving)
  }

  function reelImagesReady() {
    if (imageWaits.current <= 0) return
    imageWaits.current -= 1
    if (imageWaits.current === 0) setPlay(token.current)
  }

  function reelSettled() {
    pending.current -= 1
    if (pending.current <= 0) setSpinning(false)
  }

  function spinBoard(nextDays: number, heldSlots: (CatalogItem | null)[], avoid: string[]) {
    const openCount = heldSlots.filter((dish) => !dish).length
    if (!matchOn) {
      const next = spinLuckyDip(catalog, nextDays, heldSlots, { avoid })
      return next ? { spin: next, label: "" } : null
    }
    const shared = chooseSharedIngredient(
      catalog,
      heldSlots.filter((dish): dish is CatalogItem => Boolean(dish)),
      openCount,
      foods,
    )
    if (!shared) return null
    const pool = dishesWithIngredient(catalog, shared.key, foods)
    const next = spinLuckyDip(pool, nextDays, heldSlots, { avoid })
    return next ? { spin: next, label: shared.label } : null
  }

  function start(nextDays: number) {
    const result = spinBoard(nextDays, Array.from({ length: nextDays }, () => null), [])
    if (!result) {
      setShortfall(
        matchOn
          ? "Not enough dinners share a protein or a vegetable for that many days."
          : "Not enough different dinners for that many days.",
      )
      return
    }
    setDays(nextDays)
    setHeld(Array.from({ length: nextDays }, () => false))
    setNotice("")
    setMatchLabel(result.label)
    show(result.spin)
  }

  function respin() {
    if (!board || !days || spinning || held.every(Boolean)) return
    const heldSlots = board.landed.map((dish, index) => (held[index] ? dish : null))
    const result = spinBoard(days, heldSlots, board.landed.map((dish) => dish.slug))
    if (!result) {
      setShortfall(
        matchOn
          ? "Not enough dinners share a protein or a vegetable with the ones you're holding."
          : "Not enough different dinners to replace the open squares.",
      )
      return
    }
    setNotice("")
    setMatchLabel(result.label)
    show(result.spin)
  }

  function toggle(index: number) {
    if (spinning || !ready || !board) return
    const nextHeld = held.map((value, item) => (item === index ? !value : value))
    setHeld(nextHeld)
    if (!nextHeld.every(Boolean)) return
    const fresh = board.landed.filter((dish) => !committed.current.has(dish.slug))
    if (fresh.length === 0) {
      setNotice("Those dinners are already on your shopping list.")
      return
    }
    const additions = luckyDipAdditions(fresh)
    for (const dish of fresh) committed.current.add(dish.slug)
    if (additions.length === 0) {
      setNotice("Nothing to add beyond oil, butter, salt and pepper.")
      return
    }
    replace(addToShoppingList(lines, additions, foods))
    const count = fresh.length
    setNotice(
      `Added ${count} ${count === 1 ? "dinner" : "dinners"} to your shopping list. Oil, butter, salt and pepper were left off.`,
    )
  }

  const allHeld = held.length > 0 && held.every(Boolean)
  const listed = notice.startsWith("Added") || notice.startsWith("Those")

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-title"
      className="look-screen fixed inset-0 z-[80] flex flex-col bg-[#050505] text-white outline-none"
      onTouchStart={(event) => event.stopPropagation()}
      onTouchMove={(event) => event.stopPropagation()}
      onTouchEnd={(event) => event.stopPropagation()}
    >
      <div className="flex shrink-0 items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div>
          <h2 id="lucky-title" className="text-lg tracking-tight">
            Lucky dip
          </h2>
          <p className="look-muted font-mono text-[11px] tracking-[0.16em] text-white/50 uppercase">
            {board && days ? (spinning ? "Spinning" : allHeld ? "Ready" : "Hold to keep") : "How many days"}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="look-icon-btn grid size-10 place-items-center rounded-full border border-white/10">
          <X className="size-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {!board || !days ? (
          <div className="mx-auto max-w-sm pt-6">
            <p className="look-muted text-center text-sm text-white/60">Pick how many days. That many dinners drop in.</p>
            <div className="look-day-board mt-6 grid grid-cols-4 gap-2">
              {LUCKY_DIP_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className="look-day look-rivet relative flex h-20 flex-col items-center justify-center rounded-[20px] border border-white/15 bg-[#111] text-white"
                  onClick={() => start(day)}
                  aria-label={day === 1 ? "1 day" : `${day} days`}
                >
                  <span className="text-2xl tracking-tight">{day}</span>
                  <span className="look-muted font-mono text-[10px] tracking-[0.14em] text-white/50 uppercase">{day === 1 ? "day" : "days"}</span>
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-center">
              <MatchToggle on={matchOn} disabled={false} onChange={setMatchOn} />
            </div>
            <p className="look-muted mt-3 text-center text-sm text-white/50">{matchOn ? "Dinners will share a protein or a vegetable." : "Dinners are picked freely."}</p>
            {shortfall ? (
              <p className="look-muted mt-4 text-center text-sm text-white/70" role="status">
                {shortfall}
              </p>
            ) : null}
          </div>
        ) : (
          <div className={cn("look-panel mx-auto max-w-md rounded-[28px] border border-white/10 bg-[#0c0c0c] p-3", play !== spinId && "opacity-0")}>
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="look-muted font-mono text-[11px] tracking-[0.16em] text-white/50 uppercase">
                {days} {days === 1 ? "day" : "days"}
              </p>
              <button
                type="button"
                className="look-muted text-sm text-white/60 disabled:opacity-40"
                onClick={() => {
                  token.current += 1
                  setSpinning(false)
                  setBoard(null)
                  setDays(null)
                  setNotice("")
                  setShortfall("")
                }}
                disabled={spinning}
              >
                Change days
              </button>
            </div>
            <ul className={gridClass(days)}>
              {board.reels.map((reel, index) => {
                const moving = new Set(reel.map((dish) => dish.slug)).size > 1
                const openOrder = board.reels.slice(0, index).filter((item) => new Set(item.map((dish) => dish.slug)).size > 1).length
                const openCount = board.reels.filter((item) => new Set(item.map((dish) => dish.slug)).size > 1).length
                return (
                  <SlotReel
                    key={`${spinId}-${index}`}
                    reel={reel}
                    held={held[index] === true}
                    lock={!moving || reduced}
                    native={native}
                    days={days}
                    duration={moving && !reduced ? reelDurationMs(openOrder, Math.max(1, openCount)) : 0}
                    spinId={spinId}
                    spinning={spinning}
                    ready={ready}
                    play={play}
                    onToggle={() => toggle(index)}
                    onSettled={reelSettled}
                    onReady={reelImagesReady}
                  />
                )
              })}
            </ul>
          </div>
        )}
        {board && days ? (
          <div className="mx-auto mt-4 max-w-md pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex justify-center">
              <MatchToggle on={matchOn} disabled={spinning} onChange={setMatchOn} />
            </div>
            <p className="look-muted mb-3 text-center text-sm text-white/70" aria-live="polite">
              {notice ||
                shortfall ||
                (spinning
                  ? "The reels are settling."
                  : matchOn && matchLabel
                    ? `Matched on ${matchLabel}. Tick a dinner to hold it, then spin again.`
                    : "Tick a dinner to hold it, then spin again.")}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={respin}
                disabled={spinning || allHeld}
                className="look-secondary h-12 flex-1 rounded-full border border-white/15 text-sm text-white disabled:opacity-40"
              >
                {spinning ? "Spinning" : "Spin again"}
              </button>
              {listed ? (
                <Link href="/basket/" className="look-primary inline-flex h-12 flex-1 items-center justify-center rounded-full bg-white text-sm font-medium text-black">
                  Shopping list
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
