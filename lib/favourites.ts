export const FAVOURITES_KEY = "larder700:favourites"
export const FAVOURITES_EVENT = "larder700-favourites"

export function parseFavourites(raw: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length > 0))]
  } catch {
    return []
  }
}

export function toggleFavourite(slugs: readonly string[], slug: string): string[] {
  return slugs.includes(slug) ? slugs.filter((item) => item !== slug) : [...slugs, slug]
}
