// The lines of a song, numbered for proofreading, and a way to replace one of them.

export interface SongLine {
    number: number
    slide: string
    text: string
    slideId: string
    item: number
    line: number
}

const lineText = (line: any): string => (line?.text || []).map((part: any) => part?.value || "").join("")

export function getSongLines(slides: any): SongLine[] {
    const lines: SongLine[] = []
    Object.entries(slides || {}).forEach(([slideId, slide]: [string, any]) => {
        slide?.items?.forEach((item: any, itemIndex: number) => {
            item?.lines?.forEach((line: any, index: number) => {
                const text = lineText(line)
                if (text.trim()) lines.push({ number: lines.length + 1, slide: slide.group || "", text, slideId, item: itemIndex, line: index })
            })
        })
    })
    return lines
}

export function formatForCheck(lines: SongLine[]) {
    let lastSlide = ""
    return lines
        .map((entry) => {
            const heading = entry.slideId !== lastSlide ? `\n[Slide${entry.slide ? `: ${entry.slide}` : ""}]\n` : ""
            lastSlide = entry.slideId
            return `${heading}${entry.number}: ${entry.text}`
        })
        .join("\n")
        .trim()
}

/** a copy of the slides with one line changed, keeping the styling of the parts that stay */
export function setSongLine<T>(slides: T, entry: SongLine, text: string): T {
    const copy: any = JSON.parse(JSON.stringify(slides))
    const parts = copy[entry.slideId]?.items?.[entry.item]?.lines?.[entry.line]?.text
    // leave it alone if the line was edited since it was checked
    if (!parts?.length || lineText({ text: parts }) !== entry.text) return copy

    const old = entry.text
    let start = 0
    while (start < old.length && start < text.length && old[start] === text[start]) start++
    let end = 0
    while (end < old.length - start && end < text.length - start && old[old.length - 1 - end] === text[text.length - 1 - end]) end++

    // the part that holds everything that changes
    let offset = 0
    for (const part of parts) {
        const length = (part.value || "").length
        if (start >= offset && old.length - end <= offset + length) {
            part.value = part.value.slice(0, start - offset) + text.slice(start, text.length - end) + part.value.slice(old.length - end - offset)
            return copy
        }
        offset += length
    }

    // the change crosses styles: use the first part's style for the line
    parts.splice(0, parts.length, { ...parts[0], value: text })
    return copy
}
