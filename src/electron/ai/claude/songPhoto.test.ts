import { beforeEach, describe, expect, it, vi } from "vitest"

const request = vi.hoisted(() => vi.fn())
vi.mock("../../utils/requests", () => ({ fetchRequest: request }))
vi.mock("../setup/aiKeys", () => ({ getAiKey: () => "test-key" }))
vi.mock("../../data/store", () => ({ getStoreValue: () => ({}), setStoreValue: () => {} }))

import { readSongPhotos } from "./songPhoto"

const reply = (body: unknown, stop_reason = "end_turn") => ({ data: { stop_reason, content: [{ type: "text", text: JSON.stringify(body) }] } })
const song = { title: "Test Song", author: "", sections: [{ label: "Verse 1", lyrics: "made up line" }], notes: [] }

describe("readSongPhotos", () => {
    beforeEach(() => {
        request.mockReset()
    })

    it("sends every photo and returns the song", async () => {
        request.mockResolvedValue(reply(song))
        expect(await readSongPhotos({ images: ["one", "two"] })).toEqual(song)
        const content = request.mock.calls[0][1].body.messages[0].content
        expect(content.filter((a: any) => a.type === "image").map((a: any) => a.source.data)).toEqual(["one", "two"])
    })

    it("asks for nothing without a photo", async () => {
        expect((await readSongPhotos({ images: [] })).error).toBeTruthy()
        expect(request).not.toHaveBeenCalled()
    })

    it("explains an empty account", async () => {
        request.mockRejectedValue({ response: { status: 400, data: { error: { message: "Your credit balance is too low" } } } })
        expect((await readSongPhotos({ images: ["one"] })).error).toMatch(/no money left/)
    })

    it("handles a refusal", async () => {
        request.mockResolvedValue(reply({}, "refusal"))
        expect((await readSongPhotos({ images: ["one"] })).error).toMatch(/declined/)
    })
})
