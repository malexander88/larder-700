type WakeSentinel = { release: () => Promise<void> }

type WakeNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<WakeSentinel> }
}

/** Keeps the screen on while a cook step is open. Uses the Wake Lock API in the browser and the Android WebView. */
export async function holdScreenAwake(): Promise<() => void> {
  const nav = navigator as WakeNavigator
  if (!nav.wakeLock) return () => {}
  let sentinel: WakeSentinel | null = null
  let stopped = false

  async function request() {
    if (stopped || document.visibilityState === "hidden") return
    try {
      sentinel = await nav.wakeLock!.request("screen")
    } catch {
      sentinel = null
    }
  }

  const onVisible = () => {
    if (document.visibilityState === "visible") void request()
  }

  await request()
  document.addEventListener("visibilitychange", onVisible)
  return () => {
    stopped = true
    document.removeEventListener("visibilitychange", onVisible)
    void sentinel?.release()
  }
}
