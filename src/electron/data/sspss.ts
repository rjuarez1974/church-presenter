// Reads SongShow Plus slideshows (.sspss).
// The file is a list of records, each [id u32][length u32][payload] (little endian), and many payloads are lists of records too.
// A slideshow's name is record 22 and its slides are the records inside record 2 (each one record 3: a name, a background and text boxes).
// Backgrounds are XML properties: a picture is either stored inside the file (base64) or named by a path on the PC that made it.
// Text is stored as RTF. Positions and effects are not read: text is centered over the whole slide.
import path from "path"
import type { SspssLine, SspssRun, SspssShow } from "../../types/Sspss"

type Record = { id: number; start: number; end: number }

const latin1 = (data: Uint8Array, start: number, end: number) => Buffer.from(data.buffer, data.byteOffset + start, end - start).toString("latin1")

/** records back to back from start to end, or the ones that fit (a few stray bytes can follow the last one) */
function records(data: Uint8Array, start: number, end: number): Record[] {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
    const list: Record[] = []
    let pos = start
    while (pos + 8 <= end) {
        const id = view.getUint32(pos, true)
        const length = view.getUint32(pos + 4, true)
        if (pos + 8 + length > end) break
        list.push({ id, start: pos + 8, end: pos + 8 + length })
        pos += 8 + length
    }
    return list
}

/** a string value is stored as 6, a length byte, then the text */
function readString(data: Uint8Array, record: Record) {
    if (record.end - record.start < 2 || data[record.start] !== 6) return ""
    const length = data[record.start + 1]
    return latin1(data, record.start + 2, Math.min(record.end, record.start + 2 + length)).trim()
}

// RTF

const WIN1252: { [code: number]: string } = { 0x80: "€", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x99: "™" }
const fromCode = (code: number) => WIN1252[code] || String.fromCharCode(code)

type RtfState = { bold: boolean; italic: boolean; underline: boolean; font: number; color: number; align: SspssLine["align"]; skip: boolean }

export function rtfToLines(rtf: string): SspssLine[] {
    const fonts: { [index: number]: string } = {}
    const colors: string[] = []
    const lines: SspssLine[] = []
    let line: SspssLine = { align: "", runs: [] }

    let state: RtfState = { bold: false, italic: false, underline: false, font: 0, color: 0, align: "", skip: false }
    const stack: RtfState[] = []
    let group = { table: "" as "" | "font" | "color" | "other", fontIndex: -1, depth: 0 }
    const groupStack: (typeof group)[] = []
    let colorParts: { red?: number; green?: number; blue?: number } = {}
    let skipUnicode = 0
    let text = ""

    const flush = () => {
        if (!text) return
        const run: SspssRun = { text }
        if (state.bold) run.bold = true
        if (state.italic) run.italic = true
        if (state.underline) run.underline = true
        if (state.color > 0 && colors[state.color]) run.color = colors[state.color]
        if (fonts[state.font]?.trim()) run.font = fonts[state.font].trim()
        line.runs.push(run)
        text = ""
    }
    // text written so far keeps the look it had before the change
    const change = (apply: () => void) => {
        flush()
        apply()
    }
    const endLine = () => {
        flush()
        line.align = line.align || state.align
        lines.push(line)
        line = { align: "", runs: [] }
    }

    let i = 0
    while (i < rtf.length) {
        const char = rtf[i]
        if (char === "{") {
            stack.push({ ...state })
            groupStack.push({ ...group })
            group = { ...group, depth: group.depth + 1 }
            i++
        } else if (char === "}") {
            flush()
            state = stack.pop() || state
            group = groupStack.pop() || group
            i++
        } else if (char === "\\") {
            const next = rtf[i + 1]
            if (next === "'") {
                const code = parseInt(rtf.slice(i + 2, i + 4), 16)
                if (!state.skip && group.table !== "font" && group.table !== "color" && !Number.isNaN(code)) text += fromCode(code)
                i += 4
            } else if (next === "\\" || next === "{" || next === "}") {
                if (!state.skip) text += next
                i += 2
            } else if (next === "*") {
                state.skip = true
                i += 2
            } else if (next === "~") {
                if (!state.skip) text += "\u00a0"
                i += 2
            } else if (next === "\n" || next === "\r") {
                if (!state.skip) endLine()
                i += 2
            } else {
                const match = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40))
                if (!match) {
                    i += 2
                    continue
                }
                i += match[0].length
                const word = match[1]
                const value = match[2] === undefined ? undefined : parseInt(match[2], 10)

                if (word === "fonttbl") group.table = "font"
                else if (word === "colortbl") {
                    group.table = "color"
                    colors.length = 0
                    colorParts = {}
                } else if (word === "stylesheet" || word === "info" || word === "pict" || word === "header" || word === "footer") state.skip = true
                else if (group.table === "font" && word === "f" && value !== undefined) group.fontIndex = value
                else if (group.table === "color") {
                    if (word === "red") colorParts.red = value
                    else if (word === "green") colorParts.green = value
                    else if (word === "blue") colorParts.blue = value
                } else if (state.skip) continue
                else if (word === "par" || word === "line") endLine()
                else if (word === "tab") text += "\t"
                else if (word === "b") change(() => (state.bold = value !== 0))
                else if (word === "i") change(() => (state.italic = value !== 0))
                else if (word === "ul") change(() => (state.underline = value !== 0))
                else if (word === "ulnone") change(() => (state.underline = false))
                else if (word === "f" && value !== undefined) change(() => (state.font = value))
                else if (word === "cf" && value !== undefined) change(() => (state.color = value))
                else if (word === "qc") state.align = "center"
                else if (word === "qr") state.align = "right"
                else if (word === "ql") state.align = "left"
                else if (word === "pard") state.align = ""
                else if (word === "u" && value !== undefined) {
                    text += String.fromCharCode(value < 0 ? value + 65536 : value)
                    skipUnicode = 1
                } else if (word === "emdash") text += "—"
                else if (word === "endash") text += "–"
                else if (word === "lquote") text += "‘"
                else if (word === "rquote") text += "’"
                else if (word === "ldblquote") text += "“"
                else if (word === "rdblquote") text += "”"
            }
        } else if (char === ";" && (group.table === "font" || group.table === "color")) {
            if (group.table === "color") {
                const { red, green, blue } = colorParts
                colors.push(red === undefined && green === undefined && blue === undefined ? "" : "#" + [red || 0, green || 0, blue || 0].map((n) => n.toString(16).padStart(2, "0")).join(""))
                colorParts = {}
            }
            group.fontIndex = -1
            i++
        } else {
            if (char !== "\r" && char !== "\n") {
                if (group.table === "font") {
                    if (group.fontIndex >= 0) fonts[group.fontIndex] = (fonts[group.fontIndex] || "") + char
                } else if (group.table === "color") {
                    // nothing between the numbers matters
                } else if (!state.skip) {
                    if (skipUnicode > 0) skipUnicode--
                    else text += char
                }
            }
            i++
        }
    }
    flush()
    if (line.runs.length) endLine()

    // blank lines at both ends only add empty space
    while (lines.length && !lines[0].runs.some((a) => a.text.trim())) lines.shift()
    while (lines.length && !lines[lines.length - 1].runs.some((a) => a.text.trim())) lines.pop()
    return lines
}

/** the RTF documents inside a byte range, each cut out by matching its braces */
function findRtf(text: string): string[] {
    const found: string[] = []
    let from = 0
    for (;;) {
        const start = text.indexOf("{\\rtf", from)
        if (start < 0) break
        let depth = 0
        let end = start
        for (; end < text.length; end++) {
            const char = text[end]
            if (char === "\\") end++
            else if (char === "{") depth++
            else if (char === "}" && --depth === 0) break
        }
        found.push(text.slice(start, end + 1))
        from = end + 1
    }
    return found
}

export type SspssImage = { embedded?: { extension: string; bytes: Buffer }; path?: string }

/** the first picture a slide uses, either inside the file (base64) or as a path on the PC that made it */
function findImage(text: string): SspssImage | null {
    const property = /Name="SourceFileName"><FileName([^>]*)>([^<]*)<\/FileName>/.exec(text)
    if (!property) return null
    const [, attributes, value] = property
    if (/EmbeddedStream="true"/i.test(attributes)) {
        const type = /ContentType="image\/([a-z0-9.+-]+)"/i.exec(attributes)?.[1].toLowerCase() || "jpeg"
        const extension = type === "jpeg" ? "jpg" : type === "svg+xml" ? "svg" : type
        return { embedded: { extension, bytes: Buffer.from(value.replace(/\s+/g, ""), "base64") } }
    }
    return value.trim() ? { path: value.trim() } : null
}

export type ParsedSspss = { name: string; slides: { name: string; image: SspssImage | null; lines: SspssLine[] }[] }

export function parseSspss(data: Uint8Array): ParsedSspss {
    const top = records(data, 0, data.length)
    const list = top.find((a) => a.id === 2)
    const name = top.find((a) => a.id === 22)
    if (!list || !name) throw new Error("Not a SongShow Plus slideshow, or the file is incomplete")

    const slides = records(data, list.start, list.end)
        .filter((a) => a.id === 3)
        .map((slide, index) => {
            const first = records(data, slide.start, slide.end).find((a) => a.id === 1)
            const raw = latin1(data, slide.start, slide.end)
            const lines = findRtf(raw).flatMap((rtf) => rtfToLines(rtf))
            return { name: (first && readString(data, first)) || `Slide ${index + 1}`, image: findImage(raw), lines }
        })

    if (!slides.length) throw new Error("No slides were found in this file")
    return { name: readString(data, name), slides }
}

export function describeSspss(parsed: ParsedSspss, saved: (string | undefined)[], missing: string[]): SspssShow {
    return { name: parsed.name, missing, slides: parsed.slides.map((slide, i) => ({ name: slide.name, image: saved[i], lines: slide.lines })) }
}

/** "~~Path(Images)\Imported\a.jpg" is Images/Imported/a.jpg inside SongShow Plus's folder: try every folder above the file */
export function findNamedPicture(named: string, fileFolder: string, exists: (file: string) => boolean): string | null {
    const relative = named.replace(/^~~Path\([^)]*\)[\\/]*/i, "")
    const parts = relative.split(/[\\/]+/).filter(Boolean)
    if (!parts.length) return null

    let folder = fileFolder
    for (let up = 0; up < 5; up++) {
        const candidates = [path.join(folder, "Images", ...parts), path.join(folder, ...parts), path.join(folder, parts[parts.length - 1])]
        const found = candidates.find((a) => exists(a))
        if (found) return found
        const parent = path.dirname(folder)
        if (parent === folder) break
        folder = parent
    }
    return null
}
