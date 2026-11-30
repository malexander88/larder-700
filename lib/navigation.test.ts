import assert from "node:assert/strict"
import test from "node:test"
import { decideBackAction, isHomeRoot, readScrollMap, rememberScroll, routeScrollId, shouldUseHistoryBack } from "./navigation"

test("home is the only root, including the published base path", () => {
  assert.equal(isHomeRoot("/"), true)
  assert.equal(isHomeRoot("/larder-700"), true)
  assert.equal(isHomeRoot("/larder-700/"), true)
  assert.equal(isHomeRoot("/favourites"), false)
  assert.equal(isHomeRoot("/recipe/garlic-pork-basil"), false)
  assert.equal(isHomeRoot("/recipe/view"), false)
})

test("back closes cook mode, returns from a recipe, and exits only at home", () => {
  assert.equal(decideBackAction({ pathname: "/recipe/cod-tray/", canGoBack: true, cookOpen: true }), "close-cook")
  assert.equal(decideBackAction({ pathname: "/recipe/cod-tray/", canGoBack: true, cookOpen: false }), "history")
  assert.equal(decideBackAction({ pathname: "/favourites/", canGoBack: false, cookOpen: false }), "home")
  assert.equal(decideBackAction({ pathname: "/", canGoBack: true, cookOpen: false }), "history")
  assert.equal(decideBackAction({ pathname: "/", canGoBack: false, cookOpen: false }), "exit")
  assert.equal(decideBackAction({ pathname: "/larder-700/", canGoBack: false, cookOpen: false }), "exit")
})

test("scroll positions are stored per route, including the search query", () => {
  const home = routeScrollId("/", "?q=english+mince")
  const recipe = routeScrollId("/recipe/cod-tray", "")
  assert.equal(home, "/?q=english+mince")
  assert.notEqual(home, recipe)
  const saved = rememberScroll(rememberScroll({}, home, 840.4), recipe, 12)
  assert.equal(saved[home], 840)
  assert.deepEqual(readScrollMap(JSON.stringify(saved))[home], 840)
  assert.deepEqual(readScrollMap("nope"), {})
  assert.equal(shouldUseHistoryBack(2), true)
  assert.equal(shouldUseHistoryBack(1), false)
})
