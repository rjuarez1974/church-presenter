import { describe, expect, it } from "vitest"
import { getScreens } from "./screens"

describe("getScreens", () => {
    const outputs = { a: { enabled: true }, b: { enabled: true, stageOutput: "layout" }, c: { enabled: false }, d: { enabled: true, invisible: true } }

    it("sorts outputs into projector and singers, leaving out ones that can't be shown", () => {
        expect(getScreens(outputs, []).map((a) => [a.key, a.ids])).toEqual([
            ["projector", ["a"]],
            ["singers", ["b"]]
        ])
    })

    it("says which screen is on", () => {
        expect(getScreens(outputs, [{ id: "b", active: true }]).map((a) => a.on)).toEqual([false, true])
    })
})
