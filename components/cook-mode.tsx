"use client"

import { useEffect, useState } from "react"
import { Pause, Play, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { holdScreenAwake } from "@/lib/wake-lock"
import type { Recipe } from "@/lib/schema"

function clock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, "0")}`
}

export function CookMode({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const step = recipe.steps[index]
  const [remaining, setRemaining] = useState(step.minutes * 60)
  const [running, setRunning] = useState(false)
  const [awake, setAwake] = useState<"on" | "off">("off")

  useEffect(() => {
    setRemaining(step.minutes * 60)
    setRunning(false)
  }, [index, step.minutes])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          setRunning(false)
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  useEffect(() => {
    let release = () => {}
    let cancel = false
    void holdScreenAwake().then((done) => {
      if (cancel) done()
      else {
        release = done
        setAwake("on")
      }
    })
    return () => {
      cancel = true
      release()
    }
  }, [])

  const done = remaining === 0
  const last = index === recipe.steps.length - 1

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground" role="dialog" aria-modal="true" aria-label="Cook mode">
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <p className="text-xs tracking-[0.16em] text-primary uppercase">
          Step {index + 1} of {recipe.steps.length}
        </p>
        <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-secondary" onClick={onClose} aria-label="Close cook mode">
          <X className="size-5" />
        </button>
      </div>
      <div className="mx-4 mt-3 h-1 overflow-hidden rounded-full bg-secondary">
        <div className="h-full bg-primary" style={{ width: `${((index + 1) / recipe.steps.length) * 100}%` }} />
      </div>
      <div className="flex flex-1 flex-col justify-center px-6 py-8">
        <p className="font-serif text-5xl tracking-tight">{clock(remaining)}</p>
        <p className="mt-2 text-sm text-muted-foreground">{awake === "on" ? "Screen stays awake" : "Screen may sleep if the phone blocks wake lock"}</p>
        <div className="mt-6 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-secondary px-3 py-1">{step.minutes} min</span>
          {step.temperatureC ? <span className="rounded-full bg-secondary px-3 py-1">Fan {step.temperatureC}°C</span> : null}
          {step.heat ? <span className="rounded-full bg-secondary px-3 py-1 capitalize">{step.heat}</span> : null}
        </div>
        <p className="mt-6 max-w-xl text-xl leading-8">{step.instruction}</p>
        {step.tip ? <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">Tip: {step.tip}</p> : null}
        {done ? <p className="mt-4 text-sm font-medium text-primary">Time on this step is up.</p> : null}
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 pb-6">
        <Button type="button" variant="outline" className="h-12 rounded-full px-4" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
          Back
        </Button>
        <Button type="button" className="h-12 rounded-full" onClick={() => setRunning((value) => !value)} aria-pressed={running}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running ? "Pause timer" : done ? "Restart timer" : "Start timer"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 rounded-full px-4"
          onClick={() => {
            if (last) onClose()
            else setIndex((value) => value + 1)
          }}
        >
          {last ? "Finish" : "Next"}
        </Button>
      </div>
    </div>
  )
}
