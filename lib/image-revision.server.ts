import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"

const revisions = new Map<string, { mtimeMs: number; size: number; rev: string }>()

export function revisionFromBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 8)
}

/** Short content hash of `public/images/recipes/<file>`. Changes when the photo bytes change. */
export function imageContentRevision(file: string): string {
  const full = path.join(process.cwd(), "public", "images", "recipes", file)
  const stat = fs.statSync(full)
  const cached = revisions.get(full)
  if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) return cached.rev
  const rev = revisionFromBytes(fs.readFileSync(full))
  revisions.set(full, { mtimeMs: stat.mtimeMs, size: stat.size, rev })
  return rev
}
