import { describe, expect, it } from "vitest"
import { decodeText, splitIntoPages } from "./textPages"

describe("splitIntoPages", () => {
    const verse = "made up line one\nmade up line two"

    it("breaks between verses and keeps every word", () => {
        const text = Array.from({ length: 20 }, (_, i) => `Song ${i}\n${verse}`).join("\r\n\r\n")
        const pages = splitIntoPages(text, 200)
        expect(pages.length).toBeGreaterThan(1)
        expect(pages.every((page) => page.length <= 200 && page.startsWith("Song "))).toBe(true)
        expect(pages.join("\n\n")).toBe(text.replace(/\r\n/g, "\n"))
    })

    it("still splits text that has no line breaks", () => {
        expect(splitIntoPages("x".repeat(450), 200).map((a) => a.length)).toEqual([200, 200, 50])
    })

    it("gives nothing for an empty file", () => {
        expect(splitIntoPages("  \n\n ")).toEqual([])
    })
})

describe("decodeText", () => {
    it("reads accents from UTF-8 and from older Windows files", () => {
        expect(decodeText(new TextEncoder().encode("Señor"))).toBe("Señor")
        expect(decodeText(new Uint8Array([0x53, 0x65, 0xf1, 0x6f, 0x72]))).toBe("Señor")
    })
})
