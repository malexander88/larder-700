"use client"

import { useCallback, useEffect, useState } from "react"
import { FAVOURITES_EVENT, FAVOURITES_KEY, parseFavourites, toggleFavourite } from "@/lib/favourites"

function read(): string[] {
  try {
    return parseFavourites(localStorage.getItem(FAVOURITES_KEY))
  } catch {
    return []
  }
}

export function useFavourites() {
  const [slugs, setSlugs] = useState<string[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const sync = () => setSlugs(read())
    sync()
    setReady(true)
    window.addEventListener(FAVOURITES_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(FAVOURITES_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const toggle = useCallback((slug: string) => {
    const next = toggleFavourite(read(), slug)
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next))
    setSlugs(next)
    window.dispatchEvent(new Event(FAVOURITES_EVENT))
  }, [])

  return { slugs, ready, has: (slug: string) => slugs.includes(slug), toggle }
}
