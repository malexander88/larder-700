import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { imageContentRevision, revisionFromBytes } from "./image-revision.server"
import { catalogImageFile, dishFileFromImage, isStaleImageCache, resolveImageFile, versionedImageFile } from "./image-revision"
import { loadCatalog, loadRecipes } from "./recipes.server"

test("content hash is the first 8 hex chars of sha256", () => {
  const bytes = Buffer.from("plate")
  const expected = createHash("sha256").update(bytes).digest("hex").slice(0, 8)
  assert.equal(revisionFromBytes(bytes), expected)
  assert.match(revisionFromBytes(bytes), /^[a-f0-9]{8}$/)
})

test("versioned file keeps the hotlink and adds ?v= for a local photo", () => {
  const hotlink = "https://images.unsplash.com/photo-abc?w=1200&fm=webp"
  assert.equal(dishFileFromImage({ file: "beef-cottage-pie.webp", hotlink, rev: "deadbeef" }), hotlink)
  assert.equal(dishFileFromImage({ file: "miso-aubergine-tofu.webp", rev: "abc12345" }), "miso-aubergine-tofu.webp?v=abc12345")
  assert.equal(versionedImageFile("miso-aubergine-tofu.webp?v=old"), "miso-aubergine-tofu.webp")
})

test("cache filename includes the revision and stale copies are recognisable", () => {
  const resolved = resolveImageFile("beef-cottage-pie.webp?v=abc12345")
  assert.equal(resolved.cachePath, "images/beef-cottage-pie.abc12345.webp")
  assert.equal(resolved.requestFile, "beef-cottage-pie.webp?v=abc12345")
  assert.equal(isStaleImageCache("beef-cottage-pie.webp", resolved.slug, resolved.cacheName), true)
  assert.equal(isStaleImageCache("beef-cottage-pie.ffffeeee.webp", resolved.slug, resolved.cacheName), true)
  assert.equal(isStaleImageCache("beef-cottage-pie.abc12345.webp", resolved.slug, resolved.cacheName), false)
  assert.equal(isStaleImageCache("beef-cottage-pie-extra.webp", resolved.slug, resolved.cacheName), false)
})

test("catalogue and recipe export carry the webp hash without rewriting hotlinks", () => {
  const recipes = loadRecipes()
  const sample = recipes[0]
  assert.ok(sample)
  const bytes = fs.readFileSync(path.join(process.cwd(), "public", "images", "recipes", sample.image.file))
  assert.equal(sample.image.rev, revisionFromBytes(bytes))
  assert.equal(imageContentRevision(sample.image.file), sample.image.rev)

  const hot = recipes.find((recipe) => recipe.image.hotlink)
  assert.ok(hot?.image.hotlink)
  assert.equal(dishFileFromImage(hot.image), hot.image.hotlink)
  assert.match(hot.image.sourceUrl, /utm_source=low_cal_dinners/)
  assert.match(hot.image.sourceUrl, /utm_medium=referral/)
  assert.match(hot.image.photographerUrl ?? "", /utm_source=low_cal_dinners/)
  assert.match(hot.image.photographerUrl ?? "", /utm_medium=referral/)

  const catalog = loadCatalog()
  const hotCard = catalog.find((item) => item.slug === hot.slug)
  assert.equal(hotCard?.image, hot.image.hotlink)
  assert.equal(catalogImageFile(hotCard?.image ?? "").startsWith("https://"), true)

  const local = recipes.find((recipe) => !recipe.image.hotlink)
  if (!local) return
  assert.equal(dishFileFromImage(local.image), `${local.image.file}?v=${local.image.rev}`)
  const localCard = catalog.find((item) => item.slug === local.slug)
  assert.equal(localCard?.image, `/images/recipes/${local.image.file}?v=${local.image.rev}`)
  assert.equal(catalogImageFile(localCard?.image ?? ""), `${local.image.file}?v=${local.image.rev}`)
})
