"use client"

import { useEffect, useRef } from "react"
import { readScrollMap, rememberScroll, routeScrollId, SCROLL_KEY } from "@/lib/navigation"

function currentId() {
  return routeScrollId(window.location.pathname, window.location.search)
}

function readMap() {
  try {
    return readScrollMap(sessionStorage.getItem(SCROLL_KEY))
  } catch {
    return {}
  }
}

function writeMap(map: Record<string, number>) {
  try {
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify(map))
  } catch {
    // Session storage can be blocked in private mode.
  }
}

export function useScrollRestoration(ready: boolean) {
  const restored = useRef(false)

  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = "manual"
    const save = () => writeMap(rememberScroll(readMap(), currentId(), window.scrollY))
    window.addEventListener("scroll", save, { passive: true })
    window.addEventListener("pagehide", save)
    return () => {
      save()
      window.removeEventListener("scroll", save)
      window.removeEventListener("pagehide", save)
      window.history.scrollRestoration = previous
    }
  }, [])

  useEffect(() => {
    if (!ready || restored.current) return
    restored.current = true
    const y = readMap()[currentId()]
    if (y == null) return
    let frames = 0
    let raf = 0
    const tick = () => {
      window.scrollTo(0, y)
      frames += 1
      if (frames < 12) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ready])
}
