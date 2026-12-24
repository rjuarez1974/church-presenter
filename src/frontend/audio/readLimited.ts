// Reading media into memory without letting a huge file take the whole window down.
// Range headers are ignored for local files, so the stream has to be cut off by hand.

/** Largest file that is read in full to draw its sound wave. Decoded sound takes many times this. */
export const MAX_WAVEFORM_BYTES = 60 * 1024 * 1024

async function collect(response: Response, limit: number) {
    const reader = response.body?.getReader()
    if (!reader) return null

    const chunks: Uint8Array[] = []
    let total = 0
    let more = false
    while (true) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        total += value.byteLength
        if (total > limit) {
            more = true
            await reader.cancel().catch(() => {})
            break
        }
    }

    const bytes = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.byteLength
    }
    return { bytes, more }
}

/** The whole file, or null when it is bigger than the limit */
export async function readWhole(response: Response, limit: number): Promise<ArrayBuffer | null> {
    const result = await collect(response, limit)
    return result && !result.more ? (result.bytes.buffer as ArrayBuffer) : null
}

/** Only the first part of the file */
export async function readStart(response: Response, length: number): Promise<ArrayBuffer | null> {
    const result = await collect(response, length)
    return result ? (result.bytes.slice(0, length).buffer as ArrayBuffer) : null
}

/** Shrink decoded sound to loudness buckets, so the full recording isn't kept around */
export function toBuckets(data: Float32Array, count = 2048) {
    if (data.length <= count) return new Float32Array(data)

    const size = Math.floor(data.length / count)
    const buckets = new Float32Array(count)
    for (let i = 0; i < count; i++) {
        let sum = 0
        for (let j = i * size; j < (i + 1) * size; j++) sum += Math.abs(data[j])
        buckets[i] = sum / size
    }
    return buckets
}
