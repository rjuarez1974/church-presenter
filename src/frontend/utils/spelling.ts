// Whole-song spelling check: find the words in every slide, and replace one everywhere.

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu

function eachText(slides: any, callback: (segment: { value: string }, lineText: string) => void) {
    Object.values(slides || {}).forEach((slide: any) => {
        slide?.items?.forEach((item: any) => {
            item?.lines?.forEach((line: any) => {
                const lineText = (line?.text || []).map((part: any) => part?.value || "").join("")
                line?.text?.forEach((part: any) => {
                    if (typeof part?.value === "string") callback(part, lineText)
                })
            })
        })
    })
}

/** every different word in the song, with the first line it appears in and how often */
export function getSongWords(slides: any) {
    const words = new Map<string, { word: string; line: string; count: number }>()
    eachText(slides, (part, line) => {
        for (const [word] of part.value.matchAll(WORD)) {
            if (word.length < 2) continue
            const entry = words.get(word)
            if (entry) entry.count++
            else words.set(word, { word, line: line.trim(), count: 1 })
        }
    })
    return [...words.values()]
}

/** a copy of the slides with every whole-word use of `from` changed to `to` */
export function replaceSongWord<T>(slides: T, from: string, to: string): T {
    const copy = JSON.parse(JSON.stringify(slides))
    eachText(copy, (part) => {
        part.value = part.value.replace(WORD, (word) => (word === from ? to : word))
    })
    return copy
}
