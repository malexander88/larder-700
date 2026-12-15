"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Heart, Search, ShoppingBasket } from "lucide-react"
import { useShoppingList } from "@/components/use-basket"
import { cn } from "cn"

const tabs = [
  { href: "/", label: "Search", icon: Search },
  { href: "/favourites/", label: "Favourites", icon: Heart },
  { href: "/basket/", label: "List", icon: ShoppingBasket },
]

export function MobileTabs() {
  const pathname = usePathname()
  const { lines } = useShoppingList()
  const count = lines.reduce((sum, line) => sum + (line.checked ? 0 : 1), 0)

  return (
    <nav
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-6 md:hidden"
      aria-label="Primary"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="look-dock flex items-center gap-1 rounded-full border border-white/10 bg-black/70 px-2 py-1.5 shadow-none backdrop-blur-xl">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href.replace(/\/$/, ""))
          const Icon = tab.icon
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={cn(
                  "relative grid size-12 place-items-center rounded-full text-white/50",
                  active && "bg-white/10 text-white",
                )}
                aria-current={active ? "page" : undefined}
                aria-label={tab.href === "/basket/" && count > 0 ? `${tab.label}, ${count} to buy` : tab.label}
              >
                <Icon className="size-5" strokeWidth={1.5} />
                {tab.href === "/basket/" && count > 0 && (
                  <span className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-white" />
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
