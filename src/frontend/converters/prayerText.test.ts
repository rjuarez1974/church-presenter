import { describe, expect, it } from "vitest"
import { MAX_PER_SLIDE, fitSize, needsText, requestLines, splitColumns, splitEvenly, type PrayerRequest, parseRequestLines, DEFAULT_LOOK, splitInto, restoreHidden } from "./prayerText"

const request = (name: string, extra: Partial<PrayerRequest> = {}): PrayerRequest => ({ name, by: "", salvation: false, healing: false, hospital: false, other: "", ...extra })

describe("splitEvenly", () => {
    it("keeps a short list on one slide", () => {
        expect(splitEvenly([1, 2, 3])).toEqual([[1, 2, 3]])
        expect(splitEvenly([])).toEqual([])
        expect(splitEvenly(Array.from({ length: 12 }, (_, i) => i)).map((a) => a.length)).toEqual([12])
    })

    it("splits a long list into even slides", () => {
        expect(splitEvenly(Array.from({ length: 13 }, (_, i) => i)).map((a) => a.length)).toEqual([7, 6])
        expect(splitEvenly(Array.from({ length: 25 }, (_, i) => i)).map((a) => a.length)).toEqual([9, 8, 8])
    })

    it("never puts more than the limit on a slide and loses nobody", () => {
        expect(MAX_PER_SLIDE).toBe(12)
        for (let n = 1; n <= 60; n++) {
            const pages = splitEvenly(Array.from({ length: n }, (_, i) => i))
            expect(pages.flat()).toHaveLength(n)
            expect(Math.max(...pages.map((a) => a.length))).toBeLessThanOrEqual(12)
            expect(Math.max(...pages.map((a) => a.length)) - Math.min(...pages.map((a) => a.length))).toBeLessThanOrEqual(1)
        }
    })
})

describe("splitColumns", () => {
    it("keeps a few names in one column", () => {
        expect(splitColumns([1, 2, 3, 4])).toEqual([[1, 2, 3, 4]])
        expect(splitColumns([1])).toEqual([[1]])
    })

    it("splits more names into two balanced columns, longer one on the left", () => {
        expect(splitColumns([1, 2, 3, 4, 5])).toEqual([[1, 2, 3], [4, 5]])
        expect(splitColumns(Array.from({ length: 12 }, (_, i) => i)).map((a) => a.length)).toEqual([6, 6])
        expect(splitColumns(Array.from({ length: 11 }, (_, i) => i)).map((a) => a.length)).toEqual([6, 5])
    })
})

describe("needsText", () => {
    it("lists what the prayer is for in a fixed order", () => {
        expect(needsText(request("A", { hospital: true, salvation: true, other: " surgery " }))).toBe("Salvation · In hospital · surgery")
        expect(needsText(request("A"))).toBe("")
    })
})

describe("requestLines", () => {
    it("writes the name, what it is for and who sent it", () => {
        const lines = requestLines([request("Mary Smith", { by: "Pastor Joe", healing: true }), request("Tom")])
        const text = lines.map((a) => a.text.map((r) => r.value).join(""))
        expect(text[0]).toContain("Mary Smith")
        expect(text[0]).toContain("Healing")
        expect(text[1]).toBe("requested by Pastor Joe")
        expect(text[2].trim()).toBe("")
        expect(text[3]).toBe("Tom")
        expect(lines).toHaveLength(4)
    })
})

describe("fitSize", () => {
    const names = (n: number, long = false) => Array.from({ length: n }, (_, i) => request(long ? `Eleanor Whitfield-Henderson the ${i + 1}th`.repeat(1) : `Person ${i}`, { by: "Pastor Joe", healing: true }))

    it("gives shorter lists a bigger size", () => {
        expect(fitSize([names(2), names(2)], 840, 850)).toBeGreaterThan(fitSize([names(6), names(6)], 840, 850))
        expect(fitSize([names(6), names(6)], 840, 850)).toBeGreaterThanOrEqual(30)
    })

    it("gives long entries a smaller size", () => {
        expect(fitSize([names(6, true), names(6, true)], 840, 850)).toBeLessThan(fitSize([names(6), names(6)], 840, 850))
    })

    it("sets sizes in px when given one, and em otherwise", () => {
        const withSize = requestLines([request("A", { by: "B", healing: true })], 60)
        expect(withSize[0].text[0].style).toContain("font-size: 60px")
        expect(withSize[0].text[1].style).toContain("font-size: 37px")
        expect(withSize[1].text[0].style).toContain("font-size: 34px")
        expect(requestLines([request("A", { by: "B" })])[1].text[0].style).toContain("0.56em")
    })
})

describe("parseRequestLines", () => {
    it("reads back exactly what was written on the slide", () => {
        const list = [
            { name: "Mary Johnson", by: "Pastor Joe", salvation: false, healing: true, hospital: true, other: "" },
            { name: "Carlos", by: "", salvation: true, healing: false, hospital: false, other: "new job" },
            { name: "Sam", by: "Mom", salvation: false, healing: false, hospital: false, other: "" }
        ]
        expect(parseRequestLines(requestLines(list))).toEqual(list)
        expect(parseRequestLines(requestLines(list, 56))).toEqual(list)
    })
})

describe("matching other slide styles", () => {
    const person = { name: "Pat", by: "Sam", salvation: true, healing: false, hospital: false, other: "" }

    it("shares names over three columns", () => {
        expect(splitInto([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5], [6, 7]])
        expect(splitInto([1, 2], 3)).toEqual([[1], [2]])
    })

    it("keeps what is left off the slide when the names are edited", () => {
        const look = { ...DEFAULT_LOOK, showBy: false, showNeeds: false, capitals: true }
        const lines = requestLines([person], 40, look)
        expect(lines.length).toBe(1)
        const read = parseRequestLines(lines)
        expect(read[0].by).toBe("")
        expect(restoreHidden(read, [person], look)).toEqual([person])
    })
})
