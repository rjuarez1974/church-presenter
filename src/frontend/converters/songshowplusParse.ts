// Reads SongShow Plus song files (.sbsong).
// The layout follows the one documented by OpenLP's importer (songshowplus.py).
// A file is a list of blocks: key (4 bytes), offset to the next block (4 bytes), then the block's data.

export type SbSection = { type: "verse" | "chorus" | "bridge" | "pre_chorus" | "other"; number: number; name: string; text: string }
export type SbSong = {
    title: string
    author: string
    copyright: string
    ccli: string
    songbook: string
    number: string
    notes: string
    topics: string[]
    sections: SbSection[]
    order: string[] // section names, in singing order
}

const KEY = { TITLE: 1, AUTHOR: 2, COPYRIGHT: 3, CCLI: 5, VERSE: 12, CHORUS: 20, BRIDGE: 24, TOPIC: 29, COMMENTS: 30, ORDER: 31, SONG_BOOK: 35, SONG_NUMBER: 36, CUSTOM: 37 }

function decode(bytes: Uint8Array) {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    } catch {
        return new TextDecoder("windows-1252").decode(bytes)
    }
}

// most files store their sections as named ones: "Verse 1", "Chorus", "Pre-chorus 1", "Verse 1A"
function typeFromName(name: string): SbSection["type"] {
    const match = name
        .trim()
        .toLowerCase()
        .match(/^(verse|chorus|bridge|pre[- ]?chorus)\s*\d*\s*[a-z]?$/)
    if (!match) return "other"
    if (match[1].startsWith("pre")) return "pre_chorus"
    return match[1] as "verse" | "chorus" | "bridge"
}

// "Verse 1" and "verse1" are the same section, as are "Chorus" and "Chorus 1"
export function sectionKey(name: string) {
    const match = name.trim().match(/^(\D*?)\s*(\d*)$/)
    const type = (match?.[1] ?? name).trim().toLowerCase()
    return `${type}|${match?.[2] || "1"}`
}

export function parseSbSong(data: Uint8Array): SbSong {
    const song: SbSong = { title: "", author: "", copyright: "", ccli: "", songbook: "", number: "", notes: "", topics: [], sections: [], order: [] }
    let pos = 0

    function read(length: number) {
        if (pos + length > data.length) throw new Error("Not a SongShow Plus song, or the file is incomplete")
        const bytes = data.subarray(pos, pos + length)
        pos += length
        return bytes
    }
    const byte = () => read(1)[0]
    const uint = (length: number) => read(length).reduce((sum, value, i) => sum + value * 256 ** i, 0)

    while (pos < data.length) {
        const key = uint(4)
        if (key === 0) break
        const offset = uint(4)
        const nextBlock = pos + offset

        if (!Object.values(KEY).includes(key)) {
            pos = nextBlock
            continue
        }

        let number = 0
        let name = ""
        if (key === KEY.VERSE || key === KEY.CHORUS || key === KEY.BRIDGE) {
            byte()
            number = byte()
        } else if (key === KEY.CUSTOM) {
            byte()
            name = decode(read(byte())).trim()
        }

        let sizeType = byte()
        // some files have a stray byte in front of the text
        if (sizeType === 0) sizeType = byte()
        if (key === KEY.SONG_NUMBER) {
            song.number = String(uint(Math.max(0, sizeType - 1)))
            continue
        }

        const length = sizeType === 12 || sizeType === 20 ? uint(4) : sizeType === 2 ? 1 : sizeType === 9 ? 0 : byte()
        const text = decode(read(length)).replace(/\r\n?/g, "\n").trim()

        if (key === KEY.TITLE) song.title = text
        else if (key === KEY.AUTHOR) song.author = formatAuthors(text)
        else if (key === KEY.COPYRIGHT) song.copyright = text
        else if (key === KEY.CCLI) song.ccli = text.match(/\d+/)?.[0] || ""
        else if (key === KEY.SONG_BOOK) song.songbook = text
        else if (key === KEY.COMMENTS) song.notes = text
        else if (key === KEY.TOPIC) song.topics.push(text)
        else if (key === KEY.ORDER) song.order.push(text)
        else if (key === KEY.VERSE) song.sections.push({ type: "verse", number, name: `Verse ${number}`, text })
        else if (key === KEY.CHORUS) song.sections.push({ type: "chorus", number, name: `Chorus ${number}`, text })
        else if (key === KEY.BRIDGE) song.sections.push({ type: "bridge", number, name: `Bridge ${number}`, text })
        else if (text) song.sections.push({ type: typeFromName(name), number: 0, name: name || "Other", text })
    }

    if (!song.title && !song.sections.length) throw new Error("No song found in this file")
    return song
}

// "Newton, John / Jane Doe" => "John Newton, Jane Doe"
function formatAuthors(value: string) {
    return value
        .split(/ [/|] /)
        .map((author) => {
            const [last, first] = author.split(",")
            return first === undefined ? last.trim() : `${first.trim()} ${last.trim()}`
        })
        .filter(Boolean)
        .join(", ")
}

// sections in singing order; any section the order leaves out is added at the end so no words get lost
export function orderedSections(song: SbSong): number[] {
    const keys = song.sections.map((section) => sectionKey(section.name))
    const ordered = song.order.map((name) => keys.indexOf(sectionKey(name))).filter((index) => index >= 0)
    const missing = keys.map((_, index) => index).filter((index) => !ordered.includes(index))
    return [...ordered, ...missing]
}
