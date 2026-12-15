import { describe, expect, it } from "vitest"
import { formatForCheck, getSongLines, setSongLine } from "./songLines"

const slides = {
    a: { group: "Verse", items: [{ lines: [{ text: [{ value: "Amazing grase how ", style: "x" }, { value: "sweet", style: "bold" }] }, { text: [{ value: "  " }] }] }] },
    b: { items: [{ lines: [{ text: [{ value: "I once was lost" }] }] }] }
}

describe("song lines", () => {
    it("numbers the lines with a heading per slide, skipping empty ones", () => {
        expect(formatForCheck(getSongLines(slides))).toBe("[Slide: Verse]\n1: Amazing grase how sweet\n\n[Slide]\n2: I once was lost")
    })

    it("changes a line and keeps its styling", () => {
        const [first] = getSongLines(slides)
        const fixed: any = setSongLine(slides, first, "Amazing grace how sweet")
        expect(fixed.a.items[0].lines[0].text).toEqual([{ value: "Amazing grace how ", style: "x" }, { value: "sweet", style: "bold" }])
    })

    it("uses one style when the change crosses parts", () => {
        const [first] = getSongLines(slides)
        const fixed: any = setSongLine(slides, first, "Amazing grace, how sweet!")
        expect(fixed.a.items[0].lines[0].text).toEqual([{ value: "Amazing grace, how sweet!", style: "x" }])
    })

    it("leaves a line that was edited in the meantime", () => {
        const [first] = getSongLines(slides)
        const fixed: any = setSongLine(slides, { ...first, text: "something else" }, "new")
        expect(fixed).toEqual(slides)
    })
})
