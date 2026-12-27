// The projector and singers' windows fade in and out instead of snapping on and off.
import type { BrowserWindow } from "electron"

export const FADE_MS = 500
const STEP_MS = 16

const running = new WeakMap<BrowserWindow, NodeJS.Timeout>()

/** fades from wherever the window is now; a new fade replaces one still in progress */
export function fadeWindow(window: BrowserWindow, to: 0 | 1, done?: () => void) {
    const current = running.get(window)
    if (current) clearInterval(current)
    running.delete(window)

    const from = window.getOpacity()
    const steps = Math.ceil((Math.abs(to - from) * FADE_MS) / STEP_MS)
    if (!steps) {
        window.setOpacity(to)
        done?.()
        return
    }

    let step = 0
    const timer = setInterval(() => {
        if (window.isDestroyed()) {
            clearInterval(timer)
            return
        }

        step++
        window.setOpacity(step >= steps ? to : from + ((to - from) * step) / steps)
        if (step < steps) return

        clearInterval(timer)
        running.delete(window)
        done?.()
    }, STEP_MS)
    running.set(window, timer)
}
