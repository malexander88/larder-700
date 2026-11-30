import assert from "node:assert/strict"
import test from "node:test"
import { parseFavourites, toggleFavourite } from "./favourites"

test("favourites round-trip and ignore junk", () => {
  assert.deepEqual(parseFavourites(null), [])
  assert.deepEqual(parseFavourites("nope"), [])
  assert.deepEqual(parseFavourites(JSON.stringify(["cod-tray", "cod-tray", "", 4])), ["cod-tray"])
})

test("toggling a slug adds it and then removes it", () => {
  const saved = toggleFavourite([], "cod-tray")
  assert.deepEqual(saved, ["cod-tray"])
  assert.deepEqual(toggleFavourite(saved, "prawn-noodles"), ["cod-tray", "prawn-noodles"])
  assert.deepEqual(toggleFavourite(saved, "cod-tray"), [])
})
