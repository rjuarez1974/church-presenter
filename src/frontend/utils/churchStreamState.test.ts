import { describe, expect, it } from "vitest"
import { getStreamView } from "./churchStreamState"

describe("church stream", () => {
    const slide = { id: "show1", layout: "a", index: 0 }

    it("never sends prayer slides", () => {
        const show = { slides: { a: { items: [{ prayer: "names" }] } } }
        expect(getStreamView("out", { slide }, {}, show).type).toBe("hidden")
    })

    it("sends a video by name and position, without the folder", () => {
        const background = { path: "C:\\Users\\someone\\Videos\\Easter.mp4" }
        const videos = { [`${background.path}_out`]: { currentTime: 5, at: 1000, paused: false, duration: 60 } }
        expect(getStreamView("out", { background }, videos, undefined, 3000)).toMatchObject({ type: "video", name: "Easter.mp4", time: 7, paused: false })
    })

    it("sends a picture when words are over a moving background", () => {
        expect(getStreamView("out", { slide, background: { path: "/a/loop.mp4" } }, {}, { slides: {} }).type).toBe("slide")
    })

    it("sends nothing when the screen is empty", () => {
        expect(getStreamView("out", {}, {}, undefined).type).toBe("clear")
    })
})
