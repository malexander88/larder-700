"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { Capacitor } from "@capacitor/core"
import { OVERLAY_BACK_EVENT, decideBackAction } from "@/lib/navigation"

export function AndroidBack() {
  const pathname = usePathname()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let remove = () => undefined
    let cancel = false
    void import("@capacitor/app").then(({ App }) => {
      if (cancel) return
      void App.addListener("backButton", ({ canGoBack }) => {
        const overlay = new CustomEvent(OVERLAY_BACK_EVENT, { cancelable: true })
        window.dispatchEvent(overlay)
        if (overlay.defaultPrevented) return
        const cookOpen = window.history.state?.cook === true
        const action = decideBackAction({ pathname: window.location.pathname, canGoBack: canGoBack || window.history.length > 1, cookOpen })
        if (action === "close-cook" || action === "history") {
          window.history.back()
          return
        }
        if (action === "home") {
          window.location.assign("/")
          return
        }
        void App.exitApp()
      }).then((handle) => {
        remove = () => {
          void handle.remove()
        }
      })
    })
    return () => {
      cancel = true
      remove()
    }
  }, [pathname])

  return null
}
