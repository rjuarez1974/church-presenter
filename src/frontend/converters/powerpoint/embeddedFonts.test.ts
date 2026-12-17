import { describe, expect, it } from "vitest"
import { unwrapEot } from "../../components/helpers/eot"
import { getEmbeddedFonts } from "./embeddedFonts"

const font = (name: string, ...variants: [string, string][]) => ({ "p:embeddedFont": [{ "p:font": [], ":@": { typeface: name } }, ...variants.map(([tag, id]) => ({ [tag]: [], ":@": { "r:id": id } }))] })
const rel = (id: string, target: string) => ({ Relationship: [], ":@": { Id: id, Target: target } })

describe("getEmbeddedFonts", () => {
    it("names each font file after the family it belongs to", () => {
        const content = {
            "ppt/presentation.xml": [{ "p:presentation": [{ "p:embeddedFontLst": [font("Symphony", ["p:regular", "rId12"]), font("Abhaya Libre", ["p:regular", "rId11"], ["p:bold", "rId13"])] }] }],
            "ppt/_rels/presentation.xml.rels": [{ Relationships: [rel("rId11", "fonts/font11.fntdata"), rel("rId12", "fonts/font12.fntdata"), rel("rId13", "/ppt/fonts/font13.fntdata")] }]
        }
        const paths = { "ppt/fonts/font11.fntdata": "/a/11", "ppt/fonts/font12.fntdata": "/a/12", "ppt/fonts/font13.fntdata": "/a/13" }
        expect(getEmbeddedFonts(content, paths)).toEqual([
            { name: "Symphony", path: "/a/12" },
            { name: "Abhaya Libre", path: "/a/11" },
            { name: "Abhaya Libre", path: "/a/13" }
        ])
    })

    it("returns nothing when no fonts are packed in", () => {
        expect(getEmbeddedFonts({ "ppt/presentation.xml": [] }, {})).toEqual([])
    })
})

describe("unwrapEot", () => {
    function eot(flags: number, data: number[]) {
        const out = new Uint8Array(100 + data.length)
        const view = new DataView(out.buffer)
        view.setUint32(0, out.length, true)
        view.setUint32(4, data.length, true)
        view.setUint32(12, flags, true)
        view.setUint16(34, 0x504c, true)
        out.set(data, 100)
        return out.buffer
    }

    it("takes the font out of the wrapper", () => {
        expect([...new Uint8Array(unwrapEot(eot(0, [0, 1, 0, 0, 9])))]).toEqual([0, 1, 0, 0, 9])
    })
    it("decodes XOR'd fonts", () => {
        expect([...new Uint8Array(unwrapEot(eot(0x10000000, [0x50, 0x51])))]).toEqual([0, 1])
    })
    it("rejects compressed fonts", () => {
        expect(() => unwrapEot(eot(4, [1, 2]))).toThrow()
    })
    it("leaves ordinary font files alone", () => {
        const plain = new Uint8Array(120).fill(7).buffer
        expect(unwrapEot(plain)).toBe(plain)
    })
})
