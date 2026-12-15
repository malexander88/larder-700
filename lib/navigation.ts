export const SCROLL_KEY = "larder700:scroll"

/** Android back asks an open overlay to close before the app leaves the screen. */
export const OVERLAY_BACK_EVENT = "larder700-back"

export type BackAction = "close-cook" | "history" | "home" | "exit"

export function isHomeRoot(pathname: string) {
  const trimmed = pathname.replace(/\/+$/, "") || "/"
  return trimmed === "/" || trimmed.endsWith("/larder-700")
}

export function routeScrollId(pathname: string, search = "") {
  const path = pathname === "/" ? "/" : pathname.endsWith("/") ? pathname : `${pathname}/`
  return `${path}${search}`
}

export function readScrollMap(raw: string | null): Record<string, number> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    const map: Record<string, number> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value) && value >= 0) map[key] = value
    }
    return map
  } catch {
    return {}
  }
}

export function rememberScroll(map: Record<string, number>, id: string, y: number) {
  return { ...map, [id]: Math.max(0, Math.round(y)) }
}

/** Hardware or browser back. Cook mode closes first. Only the home root can leave the app. */
export function decideBackAction(input: { pathname: string; canGoBack: boolean; cookOpen: boolean }): BackAction {
  if (input.cookOpen) return "close-cook"
  if (!isHomeRoot(input.pathname)) return input.canGoBack ? "history" : "home"
  return input.canGoBack ? "history" : "exit"
}

export function shouldUseHistoryBack(historyLength: number) {
  return historyLength > 1
}
