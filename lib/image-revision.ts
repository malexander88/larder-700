/** Client-safe helpers for versioned recipe photos. Hashing stays on the server. */

export function versionedImageFile(file: string, rev?: string): string {
  const bare = file.split("?")[0] ?? file
  if (!rev) return bare
  return `${bare}?v=${rev}`
}

export function dishFileFromImage(image: { file: string; hotlink?: string; rev?: string }): string {
  if (image.hotlink) return image.hotlink
  return versionedImageFile(image.file, image.rev)
}

/** Catalogue image strings are either a hotlink or `/images/recipes/<file>.webp?v=<rev>`. */
export function catalogImageFile(image: string): string {
  if (/^https?:\/\//.test(image)) return image
  return image.replace(/^.*\//, "")
}

export type ResolvedImageFile = {
  requestFile: string
  cachePath: string
  cacheName: string
  slug: string
  revision: string | null
}

export function resolveImageFile(file: string): ResolvedImageFile {
  const [pathPart, query = ""] = file.split("?")
  const name = (pathPart ?? file).replace(/^.*\//, "")
  const revision = new URLSearchParams(query).get("v")
  const slug = name.replace(/\.webp$/i, "")
  const cacheName = revision ? `${slug}.${revision}.webp` : `${slug}.webp`
  return {
    requestFile: revision ? `${name}?v=${revision}` : name,
    cachePath: `images/${cacheName}`,
    cacheName,
    slug,
    revision,
  }
}

export function isStaleImageCache(name: string, slug: string, keep: string): boolean {
  if (name === keep) return false
  if (name === `${slug}.webp`) return true
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return new RegExp(`^${escaped}\\.[a-f0-9]+\\.webp$`).test(name)
}
