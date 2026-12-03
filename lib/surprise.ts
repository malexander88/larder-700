export function pickSurprise<T>(items: readonly T[], random: () => number = Math.random): T | undefined {
  if (items.length === 0) return undefined
  const index = Math.min(items.length - 1, Math.floor(random() * items.length))
  return items[index]
}

export function buildReel<T extends { slug: string }>(
  items: readonly T[],
  winner: T,
  length: number,
  random: () => number = Math.random,
): T[] {
  const spins = Math.max(1, length)
  if (spins === 1 || items.length === 0) return [winner]
  const strip: T[] = []
  const target = spins - 1
  let guard = 0
  while (strip.length < target && guard < target * 8) {
    guard += 1
    const next = pickSurprise(items, random) ?? winner
    const previous = strip[strip.length - 1]
    if (previous && previous.slug === next.slug && items.length > 1) continue
    strip.push(next)
  }
  while (strip.length < target) strip.push(winner)
  strip.push(winner)
  return strip
}
