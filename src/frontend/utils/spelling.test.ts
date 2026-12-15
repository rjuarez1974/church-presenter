import { describe, expect, it } from "vitest"
import { getSongWords, replaceSongWord } from "./spelling"

const slides = {
    a: { items: [{ lines: [{ text: [{ value: "Amazing grase, how sweet" }] }, { text: [{ value: "That saved a wretch like me, grase" }] }] }] },
    b: { items: [{ lines: [{ text: [{ value: "I don't know; grases abound" }] }] }] }
}

describe("spelling", () => {
    it("lists each word once with a count and its line", () => {
        const words = getSongWords(slides)
        expect(words.find((a) => a.word === "grase")).toEqual({ word: "grase", line: "Amazing grase, how sweet", count: 2 })
        expect(words.map((a) => a.word)).toContain("don't")
        expect(words.map((a) => a.word)).not.toContain("a")
    })

    it("replaces whole words only and leaves the original alone", () => {
        const fixed: any = replaceSongWord(slides, "grase", "grace")
        expect(fixed.a.items[0].lines[1].text[0].value).toBe("That saved a wretch like me, grace")
        expect(fixed.b.items[0].lines[0].text[0].value).toBe("I don't know; grases abound")
        expect(slides.a.items[0].lines[0].text[0].value).toBe("Amazing grase, how sweet")
    })
})
