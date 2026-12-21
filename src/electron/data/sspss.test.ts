import { describe, expect, it } from "vitest"
import { findNamedPicture, parseSspss, rtfToLines } from "./sspss"

// a record is [id u32][length u32][payload], all little endian
const u32 = (n: number) => Buffer.from(new Uint32Array([n]).buffer)
const record = (id: number, payload: Buffer | string) => {
    const bytes = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, "latin1")
    return Buffer.concat([u32(id), u32(bytes.length), bytes])
}
const text = (value: string) => Buffer.concat([Buffer.from([6, value.length]), Buffer.from(value, "latin1")])
const xml = (attributes: string, value: string) => `<Properties>\r\n\t<Property Class="{7F0B565C}" Name="SourceFileName"><FileName${attributes}>${value}</FileName></Property>\r\n</Properties>`
const slide = (name: string, ...extra: (Buffer | string)[]) => record(3, Buffer.concat([record(1, text(name)), ...extra.map((a) => (Buffer.isBuffer(a) ? a : Buffer.from(a, "latin1")))]))
const file = (name: string, ...slides: Buffer[]) => Buffer.concat([record(11, Buffer.from([3, 133, 3])), record(22, text(name)), record(2, Buffer.concat([...slides, Buffer.alloc(4)])), Buffer.alloc(4)])

const RTF = "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fnil\\fcharset0 Verdana;}}{\\colortbl ;\\red255\\green0\\blue0;}\\pard\\qc\\cf1\\b\\f0\\fs40 HAPPY DAY!\\par}"

describe("parseSspss", () => {
    it("reads the name, the slides, their pictures and their text", () => {
        const embedded = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]).toString("base64")
        const parsed = parseSspss(
            file(
                "Special Pics",
                slide("Flag Cross", record(2, xml("", "~~Path(Images)\\Imported\\flag.jpg")), record(3, RTF)),
                slide("Glory", record(2, xml(' EmbeddedStream="true" ContentType="image/jpeg"', embedded)))
            )
        )
        expect(parsed.name).toBe("Special Pics")
        expect(parsed.slides.map((a) => a.name)).toEqual(["Flag Cross", "Glory"])
        expect(parsed.slides[0].image).toEqual({ path: "~~Path(Images)\\Imported\\flag.jpg" })
        expect(parsed.slides[0].lines[0].runs[0]).toMatchObject({ text: "HAPPY DAY!", bold: true, color: "#ff0000", font: "Verdana" })
        expect(parsed.slides[1].image?.embedded?.extension).toBe("jpg")
        expect([...(parsed.slides[1].image?.embedded?.bytes || [])]).toEqual([0xff, 0xd8, 0xff, 1, 2, 3])
        expect(parsed.slides[1].lines).toEqual([])
    })

    it("rejects files that are not slideshows", () => {
        expect(() => parseSspss(Buffer.from("this is not a slideshow at all"))).toThrow()
        expect(() => parseSspss(file("Empty"))).toThrow(/No slides/)
    })
})

describe("rtfToLines", () => {
    it("keeps lines, alignment and the look of each run", () => {
        const lines = rtfToLines("{\\rtf1{\\fonttbl{\\f0 Arial;}{\\f1 Times New Roman;}}{\\colortbl ;\\red0\\green128\\blue255;}\\pard\\ql plain \\b bold\\b0  \\i italic\\i0\\par\\pard\\qr\\f1\\cf1 right\\par}")
        expect(lines).toHaveLength(2)
        expect(lines[0].align).toBe("left")
        expect(lines[0].runs.map((a) => [a.text, !!a.bold, !!a.italic])).toEqual([["plain ", false, false], ["bold", true, false], [" ", false, false], ["italic", false, true]])
        expect(lines[1]).toMatchObject({ align: "right", runs: [{ text: "right", font: "Times New Roman", color: "#0080ff" }] })
    })

    it("decodes escaped and unicode characters", () => {
        const lines = rtfToLines("{\\rtf1\\ansi caf\\'e9 \\u8212? \\{ok\\} \\'93hi\\'94}")
        expect(lines[0].runs.map((a) => a.text).join("")).toBe("café — {ok} “hi”")
    })

    it("ignores tables and drops blank lines at both ends", () => {
        const lines = rtfToLines("{\\rtf1{\\fonttbl{\\f0 Arial;}}{\\*\\generator Something;}\\par\\par one\\par two\\par\\par}")
        expect(lines.map((a) => a.runs.map((r) => r.text).join(""))).toEqual(["one", "two"])
    })
})

describe("findNamedPicture", () => {
    const has = (...files: string[]) => (file: string) => files.includes(file)

    it("looks in the Images folder of every folder above the slideshow", () => {
        const found = findNamedPicture("~~Path(Images)\\Imported\\a b.jpg", "/songshow/Slideshows/Church", has("/songshow/Images/Imported/a b.jpg"))
        expect(found).toBe("/songshow/Images/Imported/a b.jpg")
    })

    it("also takes a picture sitting right beside the slideshow", () => {
        expect(findNamedPicture("~~Path(Images)\\Imported\\a.jpg", "/x/y", has("/x/y/a.jpg"))).toBe("/x/y/a.jpg")
    })

    it("gives up when it is nowhere", () => {
        expect(findNamedPicture("~~Path(Images)\\Imported\\a.jpg", "/x/y", has())).toBeNull()
    })
})
