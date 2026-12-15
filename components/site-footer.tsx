import Link from "next/link"

export function SiteFooter() {
  return (
    <footer className="look-footer mt-20 border-t border-white/8">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 font-mono text-[11px] tracking-[0.14em] text-foreground/50 uppercase sm:flex-row sm:justify-between">
        <p>Estimates from ingredient weights</p>
        <Link href="/about/" className="hover:text-foreground">
          How we count
        </Link>
      </div>
    </footer>
  )
}
