// A long text file is read by Claude the way a PDF is: a few "pages" at a time.

export const PAGE_CHARS = 2500

/** Text files saved on Windows are often not UTF-8, which would garble accented letters */
export function decodeText(bytes: Uint8Array): string {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes)
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes)
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    } catch {
        return new TextDecoder("windows-1252").decode(bytes)
    }
}

/** splits at a blank line where it can, so a verse stays in one piece */
export function splitIntoPages(text: string, size = PAGE_CHARS): string[] {
    let rest = text.replace(/\r\n?|\f/g, "\n").trim()
    const pages: string[] = []
    while (rest.length > size) {
        let cut = rest.lastIndexOf("\n\n", size)
        if (cut < size / 2) cut = rest.lastIndexOf("\n", size)
        if (cut < size / 2) cut = size
        pages.push(rest.slice(0, cut).trim())
        rest = rest.slice(cut).trim()
    }
    if (rest) pages.push(rest)
    return pages
}
