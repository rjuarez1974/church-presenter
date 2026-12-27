import { beforeEach, describe, expect, it, vi } from "vitest"

const request = vi.hoisted(() => vi.fn())
vi.mock("../../utils/requests", () => ({ fetchRequest: request }))
vi.mock("../setup/aiKeys", () => ({ getAiKey: () => "test-key" }))
vi.mock("../../data/store", () => ({ getStoreValue: () => ({}), setStoreValue: () => {} }))

import { readSongbook } from "./songbook"

const reply = (body: unknown, stop_reason = "end_turn") => ({ data: { stop_reason, content: [{ type: "text", text: JSON.stringify(body) }] } })
const song = (title: string, startPage = 1) => ({ title, author: "", startPage, sections: [{ label: "Verse 1", lyrics: "made up line" }], notes: [] })

describe("readSongbook", () => {
    beforeEach(() => request.mockReset())

    it("labels each page so Claude can say where a song starts", async () => {
        request.mockResolvedValue(reply({ songs: [song("A")], lastSongComplete: true }))
        await readSongbook({ images: ["one", "two"] })
        const content = request.mock.calls[0][1].body.messages[0].content
        expect(content.filter((a: any) => a.type === "text").map((a: any) => a.text).slice(0, 2)).toEqual(["Page 1:", "Page 2:"])
        expect(content.filter((a: any) => a.type === "image")).toHaveLength(2)
    })

    it("sends the parts of a text file as text, with no pictures", async () => {
        request.mockResolvedValue(reply({ songs: [song("A", 9)], lastSongComplete: true }))
        const result = await readSongbook({ texts: ["first part", "second part"] })
        const body = request.mock.calls[0][1].body
        expect(body.messages[0].content.every((a: any) => a.type === "text")).toBe(true)
        expect(body.messages[0].content[1].text).toBe("Page 2:\nsecond part")
        expect(body.system).toContain("one text file")
        expect(body.system).not.toContain("picture")
        expect(result.songs[0].startPage).toBe(2)
    })

    it("returns the songs and whether the last one carries on", async () => {
        request.mockResolvedValue(reply({ songs: [song("A"), song("B", 2)], lastSongComplete: false }))
        const result = await readSongbook({ images: ["one", "two"] })
        expect(result.songs.map((a) => a.title)).toEqual(["A", "B"])
        expect(result.lastSongComplete).toBe(false)
    })

    it("drops songs with no words and keeps page numbers inside the batch", async () => {
        const empty = { ...song("Empty"), sections: [{ label: "Verse 1", lyrics: "  " }] }
        request.mockResolvedValue(reply({ songs: [empty, song("Far", 99), song("Zero", 0)], lastSongComplete: true }))
        const result = await readSongbook({ images: ["one", "two"] })
        expect(result.songs.map((a) => [a.title, a.startPage])).toEqual([["Far", 2], ["Zero", 1]])
    })

    it("reports refusals, cut-off answers, bad answers and an empty account", async () => {
        request.mockResolvedValueOnce(reply({}, "refusal"))
        expect((await readSongbook({ images: ["one"] })).error).toMatch(/declined/)
        request.mockResolvedValueOnce(reply({}, "max_tokens"))
        expect((await readSongbook({ images: ["one"] })).error).toMatch(/more than fit/)
        request.mockResolvedValueOnce({ data: { stop_reason: "end_turn", content: [{ type: "text", text: "not json" }] } })
        expect((await readSongbook({ images: ["one"] })).error).toMatch(/couldn't be read/)
        request.mockRejectedValueOnce({ response: { status: 400, data: { error: { message: "Your credit balance is too low" } } } })
        expect((await readSongbook({ images: ["one"] })).error).toMatch(/no money left/)
    })

    it("asks for nothing without pages", async () => {
        expect((await readSongbook({ images: [] })).error).toBeTruthy()
        expect(request).not.toHaveBeenCalled()
    })
})
