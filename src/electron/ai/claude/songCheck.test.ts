import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ key: "", request: vi.fn() }))
vi.mock("../../data/store", () => ({ getStoreValue: () => ({}), setStoreValue: () => {} }))
vi.mock("../../utils/requests", () => ({ fetchRequest: h.request }))
vi.mock("../setup/aiKeys", () => ({ getAiKey: () => h.key }))

import { checkSong, getClaudeStatus } from "./songCheck"

const httpError = (status: number, message = "") => Object.assign(new Error(), { response: { status, data: { error: { message } } } })

describe("Claude key status", () => {
    beforeEach(() => {
        h.request.mockReset()
    })

    it("is not ready without a key, and sends nothing", async () => {
        h.key = ""
        expect(await getClaudeStatus({ force: true })).toEqual({ hasKey: false, ready: false })
        expect(h.request).not.toHaveBeenCalled()
    })

    it("is ready when the test request works, and remembers it", async () => {
        h.key = "test-a"
        h.request.mockResolvedValue({ data: {} })
        expect((await getClaudeStatus()).ready).toBe(true)
        expect((await getClaudeStatus()).ready).toBe(true)
        expect(h.request).toHaveBeenCalledTimes(1)
    })

    it("is not ready with a bad key or no credit", async () => {
        h.key = "test-b"
        h.request.mockRejectedValue(httpError(401))
        expect((await getClaudeStatus({ force: true })).error).toContain("isn't valid")
        h.request.mockRejectedValue(httpError(400, "Your credit balance is too low to access the Anthropic API."))
        expect((await getClaudeStatus({ force: true })).error).toContain("no money left")
    })

    it("stays ready when Claude is only busy", async () => {
        h.key = "test-c"
        h.request.mockRejectedValue(httpError(529))
        expect((await getClaudeStatus({ force: true })).ready).toBe(true)
    })
})

describe("song check", () => {
    beforeEach(() => {
        h.request.mockReset()
        h.key = "test-d"
    })

    it("returns the suggested changes", async () => {
        const result = { changes: [{ line: 1, text: "Amazing grace", reason: "spelling" }], notes: [] }
        h.request.mockResolvedValue({ data: { stop_reason: "end_turn", content: [{ type: "thinking" }, { type: "text", text: JSON.stringify(result) }] } })
        expect(await checkSong({ text: "1: Amazing grase" })).toEqual(result)
    })

    it("explains a refusal and an unreadable answer", async () => {
        h.request.mockResolvedValue({ data: { stop_reason: "refusal", content: [] } })
        expect((await checkSong({ text: "x" })).error).toContain("declined")
        h.request.mockResolvedValue({ data: { content: [{ type: "text", text: "not json" }] } })
        expect((await checkSong({ text: "x" })).error).toContain("couldn't be read")
    })
})
