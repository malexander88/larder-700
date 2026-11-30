"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"

export const THEME_KEY = "larder700:theme"

function isLight() {
  return document.documentElement.classList.contains("light")
}

export function ThemeToggle() {
  const [light, setLight] = useState(false)

  useEffect(() => {
    setLight(isLight())
  }, [])

  function toggle() {
    const next = !isLight()
    document.documentElement.classList.toggle("light", next)
    document.documentElement.classList.toggle("dark", !next)
    document.documentElement.style.colorScheme = next ? "light" : "dark"
    try {
      localStorage.setItem(THEME_KEY, next ? "light" : "dark")
    } catch {
      // The class still updates for this visit.
    }
    setLight(next)
  }

  const Icon = light ? Sun : Moon
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? "Switch to dark" : "Switch to light"}
      className="grid size-10 place-items-center rounded-full text-foreground/80 hover:bg-white/5"
    >
      <Icon className="size-5" strokeWidth={1.5} />
    </button>
  )
}
