"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ForkGauge } from "@/components/fork-gauge"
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

  return (
    <header className="look-header sticky top-0 z-50 h-14 bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" aria-label="Low Cal Dinners" className="text-foreground">
          <ForkGauge className="look-mark size-8" />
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
