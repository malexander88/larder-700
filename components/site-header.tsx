"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "cn"

const links = [
  { href: "/", label: "Search" },
  { href: "/favourites/", label: "Favourites" },
  { href: "/basket/", label: "List" },
  { href: "/about/", label: "Method" },
]

export function SiteHeader() {
  const pathname = usePathname()
  const home = pathname === "/"

  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className={cn("text-sm tracking-tight text-foreground/80", home && "sr-only")}>
          Low Cal Dinners
        </Link>
        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Primary">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href.replace(/\/$/, ""))
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs tracking-[0.14em] text-foreground/50 uppercase hover:text-foreground",
                  active && "text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  )
}
