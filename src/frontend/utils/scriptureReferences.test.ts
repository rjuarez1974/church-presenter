import { describe, expect, it } from "vitest"
import { addOwnReferences } from "./scriptureReferences"

const line = (value: string) => ({ align: "", text: [{ value, style: "font-size: 70px;" }] })
const layout = () => ({
    settings: { mode: "scripture" },
    items: [
        { style: "top: 40px;", lines: [line("{scripture1_text}")] },
        { style: "top: 475px;", lines: [line("{scripture2_text}")] },
        { style: "top: 900px;", lines: [line("{scripture_reference}"), line("{scripture_name}")] }
    ]
})
const values = (item: any) => item.lines.map((a: any) => a.text[0].value)

describe("two-language scripture references", () => {
    it("gives each language its own reference and drops the shared one", () => {
        const result = addOwnReferences(layout())
        expect(values(result.items[0])).toEqual(["{scripture1_reference}", "{scripture1_text}"])
        expect(values(result.items[1])).toEqual(["{scripture2_reference}", "{scripture2_text}"])
        expect(values(result.items[2])).toEqual(["{scripture_name}"])
        expect(result.items[0].style).toBe("top: 40px;")
    })

    it("runs once, so a reference someone removes stays removed", () => {
        const result = addOwnReferences(layout())
        result.items[0].lines.shift()
        expect(addOwnReferences(result)).toBeNull()
    })

    it("leaves a layout alone that already has its own references or only one Bible", () => {
        const own = layout()
        own.items[0].lines.unshift(line("{scripture1_reference}"))
        expect(addOwnReferences(own)).toBeNull()
        expect(addOwnReferences({ items: [{ lines: [line("{scripture_text}")] }] })).toBeNull()
        expect(addOwnReferences(undefined)).toBeNull()
    })
})
