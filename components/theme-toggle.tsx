"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"

export const THEME_KEY = "larder700:theme"
export type ThemeChoice = "system" | "light" | "dark"

function choiceFromStorage(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === "light" || stored === "dark" || stored === "system") return stored
  } catch {
    // Private mode can block storage.
  }
  return "system"
}

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches)
  document.documentElement.classList.toggle("dark", dark)
  document.documentElement.style.colorScheme = dark ? "dark" : "light"
}

export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system")

  useEffect(() => {
    const stored = choiceFromStorage()
    setChoice(stored)
    applyTheme(stored)
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      if (choiceFromStorage() === "system") applyTheme("system")
    }
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  function cycle() {
    const next: ThemeChoice = choice === "system" ? "dark" : choice === "dark" ? "light" : "system"
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      // The class still updates for this visit.
    }
    applyTheme(next)
    setChoice(next)
  }

  const label = choice === "dark" ? "Dark theme on" : choice === "light" ? "Light theme on" : "Theme follows the system"
  const Icon = choice === "light" ? Sun : Moon

  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`${label}. Change theme.`}
      title={label}
      className="grid size-10 place-items-center rounded-full text-foreground hover:bg-secondary"
    >
      <Icon className="size-5" />
    </button>
  )
}
