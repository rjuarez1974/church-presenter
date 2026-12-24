import { describe, expect, test } from "vitest"
import { readStart, readWhole, toBuckets } from "./readLimited"

function file(chunks: number, chunkSize: number) {
    const state = { sent: 0, cancelled: false }
    const body = new ReadableStream<Uint8Array>({
        pull(controller) {
            if (state.sent >= chunks) return controller.close()
            state.sent++
            controller.enqueue(new Uint8Array(chunkSize).fill(state.sent))
        },
        cancel() {
            state.cancelled = true
        }
    })
    return { response: new Response(body), state }
}

describe("reading large media", () => {
    test("returns a small file whole", async () => {
        expect((await readWhole(file(3, 10).response, 100))?.byteLength).toBe(30)
    })

    test("gives up on a big file without reading the rest", async () => {
        const big = file(1000, 10)
        expect(await readWhole(big.response, 25)).toBeNull()
        expect(big.state.cancelled).toBe(true)
        expect(big.state.sent).toBeLessThan(10)
    })

    test("reads only the start", async () => {
        const big = file(1000, 10)
        expect((await readStart(big.response, 25))?.byteLength).toBe(25)
        expect(big.state.sent).toBeLessThan(10)
    })

    test("keeps a short summary of the sound", () => {
        const buckets = toBuckets(new Float32Array(100000).fill(-0.5), 100)
        expect(buckets.length).toBe(100)
        expect(buckets[50]).toBeCloseTo(0.5)
    })
})
