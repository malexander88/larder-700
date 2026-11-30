"use client"

import { useEffect, useState } from "react"
import { Pause, Play, X } from "lucide-react"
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
  const total = Math.max(1, step.minutes * 60)
  const [remaining, setRemaining] = useState(total)
  const [running, setRunning] = useState(false)
  const [awake, setAwake] = useState(false)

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
        setAwake(true)
      }
    })
    return () => {
      cancel = true
      release()
    }
  }, [])

  const radius = 78
  const circumference = 2 * Math.PI * radius
  const progress = remaining / total
  const last = index === recipe.steps.length - 1

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Cook mode">
      <div className="flex items-center justify-between px-5 pt-5">
        <p className="font-mono text-[11px] tracking-[0.18em] text-white/50 uppercase">
          {index + 1} / {recipe.steps.length}
        </p>
        <button type="button" className="grid size-11 place-items-center rounded-full text-white/70" onClick={onClose} aria-label="Close cook mode">
          <X className="size-5" strokeWidth={1.5} />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center px-6">
        <div className="relative grid size-52 place-items-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 180 180" aria-hidden>
            <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              strokeLinecap="round"
            />
          </svg>
          <p className="text-5xl tracking-tight">{clock(remaining)}</p>
        </div>
        <p className="mt-8 max-w-md text-center text-2xl leading-snug tracking-tight">{step.instruction}</p>
        <p className="mt-4 font-mono text-[11px] tracking-[0.16em] text-white/50 uppercase">
          {[`${step.minutes} min`, step.temperatureC ? `Fan ${step.temperatureC}°C` : "", step.heat ?? "", awake ? "Awake" : ""].filter(Boolean).join(" · ")}
        </p>
        {step.tip ? <p className="mt-4 max-w-md text-center text-sm text-white/60">{step.tip}</p> : null}
        {remaining === 0 ? <p className="mt-4 text-sm text-white/70">Time on this step is up.</p> : null}
      </div>
      <div className="grid grid-cols-3 items-center gap-3 px-5 pb-8">
        <button type="button" className="h-12 text-sm text-white/70 disabled:opacity-30" disabled={index === 0} onClick={() => setIndex((value) => value - 1)}>
          Back
        </button>
        <button type="button" className="grid h-12 place-items-center rounded-full bg-white text-black" onClick={() => setRunning((value) => !value)} aria-pressed={running}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          <span className="sr-only">{running ? "Pause timer" : "Start timer"}</span>
        </button>
        <button type="button" className="h-12 text-sm text-white" onClick={() => (last ? onClose() : setIndex((value) => value + 1))}>
          {last ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  )
}
