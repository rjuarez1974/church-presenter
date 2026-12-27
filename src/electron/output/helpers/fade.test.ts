import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { FADE_MS, fadeWindow } from "./fade"

const fakeWindow = (opacity: number) => {
    const window: any = { opacity, destroyed: false, seen: [] as number[] }
    window.getOpacity = () => window.opacity
    window.setOpacity = (value: number) => ((window.opacity = value), window.seen.push(value))
    window.isDestroyed = () => window.destroyed
    return window
}

describe("fadeWindow", () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it("fades in gradually and finishes fully visible", () => {
        const window = fakeWindow(0)
        const done = vi.fn()
        fadeWindow(window, 1, done)
        vi.advanceTimersByTime(FADE_MS / 2)
        expect(window.opacity).toBeGreaterThan(0.2)
        expect(window.opacity).toBeLessThan(0.8)
        expect(done).not.toHaveBeenCalled()
        vi.advanceTimersByTime(FADE_MS)
        expect(window.opacity).toBe(1)
        expect(done).toHaveBeenCalledTimes(1)
    })

    it("turns round when the button is pressed again, without finishing the first fade", () => {
        const window = fakeWindow(1)
        const hidden = vi.fn()
        fadeWindow(window, 0, hidden)
        vi.advanceTimersByTime(FADE_MS / 2)
        fadeWindow(window, 1)
        vi.advanceTimersByTime(FADE_MS)
        expect(window.opacity).toBe(1)
        expect(hidden).not.toHaveBeenCalled()
    })

    it("stops if the window is closed part way", () => {
        const window = fakeWindow(1)
        fadeWindow(window, 0)
        window.destroyed = true
        vi.advanceTimersByTime(FADE_MS)
        expect(window.seen).toEqual([])
    })
})
