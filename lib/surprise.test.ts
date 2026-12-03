import assert from "node:assert/strict"
import test from "node:test"
import { buildReel, pickSurprise } from "./surprise"

const dinners = [
  { slug: "a", title: "A" },
  { slug: "b", title: "B" },
  { slug: "c", title: "C" },
  { slug: "d", title: "D" },
]

test("surprise pick uses the supplied random source", () => {
  assert.equal(pickSurprise(dinners, () => 0)?.slug, "a")
  assert.equal(pickSurprise(dinners, () => 0.999)?.slug, "d")
  assert.equal(pickSurprise([], () => 0), undefined)
})

test("the reel lands on the chosen dinner", () => {
  const winner = dinners[2]!
  const strip = buildReel(dinners, winner, 8, () => 0.1)
  assert.equal(strip.length, 8)
  assert.equal(strip.at(-1)?.slug, winner.slug)
  assert.equal(buildReel(dinners, winner, 1).length, 1)
  const single = buildReel([winner], winner, 6, () => 0)
  assert.equal(single.at(-1)?.slug, winner.slug)
  assert.ok(single.length >= 2)
})
