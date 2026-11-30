import { useId } from "react"
import { cn } from "cn"

export function ForkGauge({ className }: { className?: string }) {
  const id = `fork-glow-${useId().replace(/:/g, "")}`
  return (
    <svg viewBox="160 160 704 704" role="img" aria-label="Low Cal Dinners" className={cn("text-foreground", className)}>
      <title>Low Cal Dinners</title>
      <defs>
        <filter id={id} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur" />
          <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.4 0" result="glow" />
          <feMerge>
            <feMergeNode in="glow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${id})`} fill="currentColor">
        <path
          d="M 340.85 727.07 A 278 278 0 1 1 757.46 638.51"
          fill="none"
          stroke="currentColor"
          strokeWidth="38"
          strokeLinecap="round"
        />
        <rect x="418" y="318" width="44" height="188" rx="22" />
        <rect x="490" y="318" width="44" height="188" rx="22" />
        <rect x="562" y="318" width="44" height="188" rx="22" />
        <rect x="418" y="474" width="188" height="44" rx="12" />
        <rect x="487" y="500" width="50" height="232" rx="25" />
      </g>
    </svg>
  )
}
