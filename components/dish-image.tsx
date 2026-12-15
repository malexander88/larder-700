"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { Capacitor } from "@capacitor/core"
import { Directory, Filesystem } from "@capacitor/filesystem"
import { isStaleImageCache, resolveImageFile, type ResolvedImageFile } from "@/lib/image-revision"
import { bundledUrl, remoteUrl } from "@/lib/site"

function bytesToBase64(bytes: Uint8Array) {
  let binary = ""
  const size = 0x8000
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size))
  }
  return btoa(binary)
}

async function dropStale(resolved: ResolvedImageFile) {
  if (!resolved.revision) return
  try {
    const listed = await Filesystem.readdir({ path: "images", directory: Directory.Data })
    await Promise.all(
      listed.files
        .map((entry) => entry.name)
        .filter((name) => isStaleImageCache(name, resolved.slug, resolved.cacheName))
        .map((name) => Filesystem.deleteFile({ path: `images/${name}`, directory: Directory.Data }).catch(() => undefined)),
    )
  } catch {
    // The cache directory does not exist until the first photo is saved.
  }
}

async function nativeImage(file: string): Promise<string | null> {
  const resolved = resolveImageFile(file)
  // Legacy files are images/<slug>.webp. A replaced photo keeps that name, so only a
  // revisioned filename is safe to reuse.
  if (resolved.revision) {
    try {
      await Filesystem.stat({ path: resolved.cachePath, directory: Directory.Data })
      await dropStale(resolved)
      const uri = await Filesystem.getUri({ path: resolved.cachePath, directory: Directory.Data })
      return Capacitor.convertFileSrc(uri.uri)
    } catch {
      // Not cached yet.
    }
  }
  try {
    const response = await fetch(remoteUrl(`/images/recipes/${resolved.requestFile}`), { cache: "no-cache" })
    if (!response.ok) return null
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (!resolved.revision) return remoteUrl(`/images/recipes/${resolved.requestFile}`)
    await Filesystem.mkdir({ path: "images", directory: Directory.Data, recursive: true }).catch(() => undefined)
    await Filesystem.writeFile({ path: resolved.cachePath, directory: Directory.Data, data: bytesToBase64(bytes) })
    await dropStale(resolved)
    const uri = await Filesystem.getUri({ path: resolved.cachePath, directory: Directory.Data })
    return Capacitor.convertFileSrc(uri.uri)
  } catch {
    return null
  }
}

export function DishImage({
  file,
  alt,
  className,
  priority = false,
  nativeCache = true,
  eager = false,
}: {
  file: string
  alt: string
  className?: string
  priority?: boolean
  /** Skip the on-device file cache. Lucky dip uses this so the reels stay on the compositor. */
  nativeCache?: boolean
  /** Load and decode immediately, including photos that start outside a clipped reel. */
  eager?: boolean
}) {
  const remote = /^https?:\/\//.test(file)
  const local = remote ? file : bundledUrl(`/images/recipes/${resolveImageFile(file).requestFile}`)
  const [src, setSrc] = useState(local)
  const [currentFile, setCurrentFile] = useState(file)
  if (file !== currentFile) {
    setCurrentFile(file)
    setSrc(local)
  }

  useEffect(() => {
    if (!nativeCache || remote || !Capacitor.isNativePlatform()) return
    let cancel = false
    nativeImage(file).then((cached) => {
      if (!cancel && cached) setSrc(cached)
    })
    return () => {
      cancel = true
    }
  }, [file, remote, nativeCache])

  if (src.startsWith("http") || src.startsWith("capacitor") || src.startsWith("https://localhost") || src.includes("?")) {
    // Remote, capacitor:// and versioned (?v=) URLs are already sized WebPs.
    // next/image cannot load capacitor:// and rejects local query strings.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className={className}
        decoding="async"
        loading={eager ? "eager" : undefined}
        fetchPriority={eager ? "high" : undefined}
      />
    )
  }

  return <Image src={src} alt={alt} width={1200} height={900} priority={priority} className={className} />
}
