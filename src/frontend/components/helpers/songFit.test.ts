import { describe, expect, it } from "vitest"
import { getItemTextFit, isSongCategory } from "./songFit"

describe("songs shrink to fit by default", () => {
    const categories = { song: { icon: "song" }, hymns: { icon: "song" }, prayer: { icon: "people" } }

    it("knows which shows are songs", () => {
        expect(isSongCategory("song", categories)).toBe(true)
        expect(isSongCategory("hymns", categories)).toBe(true)
        expect(isSongCategory("prayer", categories)).toBe(false)
        expect(isSongCategory("", categories)).toBe(false)
    })

    it("only changes song text that has no choice of its own", () => {
        expect(getItemTextFit({} as any, true)).toBe("shrinkToFit")
        expect(getItemTextFit({} as any, false)).toBe("none")
        expect(getItemTextFit({ textFit: "none" } as any, true)).toBe("none")
        expect(getItemTextFit({ type: "timer" } as any, true)).toBe("growToFit")
    })
})
