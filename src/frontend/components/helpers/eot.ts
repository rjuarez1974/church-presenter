const TTEMBED_TTCOMPRESSED = 0x00000004
const TTEMBED_XORENCRYPTDATA = 0x10000000

// PowerPoint font files (.fntdata) are Embedded OpenType: a header followed by the actual font
// returns the font itself, or the input unchanged if it's not an EOT file
export function unwrapEot(buffer: ArrayBuffer): ArrayBuffer {
    if (buffer.byteLength < 82) return buffer

    const view = new DataView(buffer)
    if (view.getUint16(34, true) !== 0x504c || view.getUint32(0, true) !== buffer.byteLength) return buffer

    const size = view.getUint32(4, true)
    const flags = view.getUint32(12, true)
    if (!size || size >= buffer.byteLength) return buffer
    if (flags & TTEMBED_TTCOMPRESSED) throw new Error("Compressed embedded fonts are not supported")

    const font = new Uint8Array(buffer.slice(buffer.byteLength - size))
    if (flags & TTEMBED_XORENCRYPTDATA) font.forEach((byte, i) => (font[i] = byte ^ 0x50))
    return font.buffer
}
