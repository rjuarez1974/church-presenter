// The pure parts of the prayer slides (no app imports, so they can be tested on their own).
export type PrayerRequest = { name: string; by: string; salvation: boolean; healing: boolean; hospital: boolean; other: string }

export const MAX_PER_SLIDE = 12
/** up to this many names stay in one centered column; more are split into two columns */
export const SINGLE_COLUMN_MAX = 4
export const GOLD = "#f9d776"

/** how the slides look. font "" is the normal app font, size 0 lets the app choose the name size */
export type PrayerLook = {
    font: string
    size: number
    nameColor: string
    accentColor: string
    /** "" uses the same font and color as the rest */
    titleFont: string
    titleColor: string
    /** 0 = one column for a few names, otherwise two */
    columns: number
    capitals: boolean
    showBy: boolean
    showNeeds: boolean
    /** where the names start: "" is the normal place */
    place: "" | "middle" | "lower"
    /** a line along the bottom, such as a Bible verse */
    verse: string
}
export const DEFAULT_LOOK: PrayerLook = { font: "", size: 0, nameColor: "#ffffff", accentColor: GOLD, titleFont: "", titleColor: "", columns: 0, capitals: false, showBy: true, showNeeds: true, place: "", verse: "" }
export const fontStyle = (font: string) => (font ? `font-family: ${font};` : "")

/** the "what it is for" words for one request, in a fixed order */
export function needsText(request: PrayerRequest) {
    const needs: string[] = []
    if (request.salvation) needs.push("Salvation")
    if (request.healing) needs.push("Healing")
    if (request.hospital) needs.push("In hospital")
    if (request.other.trim()) needs.push(request.other.trim())
    return needs.join(" · ")
}

/** 7 names become 4 + 3, not 6 + 1, so no slide looks empty */
export function splitEvenly<T>(items: T[], max = MAX_PER_SLIDE): T[][] {
    if (!items.length) return []
    const slides = Math.ceil(items.length / max)
    const base = Math.floor(items.length / slides)
    const extra = items.length % slides
    const result: T[][] = []
    let index = 0
    for (let i = 0; i < slides; i++) {
        const size = base + (i < extra ? 1 : 0)
        result.push(items.slice(index, index + size))
        index += size
    }
    return result
}

/** share the names over this many columns, the first ones getting any extra */
export function splitInto<T>(items: T[], count: number): T[][] {
    return splitEvenly(items, Math.max(1, Math.ceil(items.length / Math.max(1, count))))
}

/** left column gets the extra name when the count is odd */
export function splitColumns<T>(items: T[]): T[][] {
    if (items.length <= SINGLE_COLUMN_MAX) return [items]
    const left = Math.ceil(items.length / 2)
    return [items.slice(0, left), items.slice(left)]
}

export const line = (runs: { style: string; value: string }[]) => ({ align: "text-align: center;", text: runs })
// sizes are relative (em) so the text still shrinks together when it is auto sized to fit
// text sizes as a fraction of the main (name) size
const NEEDS = 0.62
const BY = 0.56
const GAP = 0.3
const size = (base: number | undefined, mult: number) => (base ? `font-size: ${Math.round(base * mult)}px;` : mult === 1 ? "" : `font-size: ${mult}em;`)
const spacer = (base?: number) => line([{ style: size(base, GAP), value: "\u00a0" }])

/** base = the name size in px. Leave it out to let the app shrink the text to fit the box by itself. */
export function requestLines(requests: PrayerRequest[], base?: number, look: PrayerLook = DEFAULT_LOOK) {
    const family = fontStyle(look.font)
    const lines: ReturnType<typeof line>[] = []
    requests.forEach((request, index) => {
        if (index) lines.push(spacer(base))

        const needs = look.showNeeds ? needsText(request) : ""
        const capitals = look.capitals ? "text-transform: uppercase;" : ""
        const first = [{ style: `${size(base, 1)}${family}font-weight: bold;color: ${look.nameColor};${capitals}`, value: request.name.trim() }]
        if (needs) first.push({ style: `${size(base, NEEDS)}${family}color: ${look.accentColor};`, value: `   ${needs}` })
        lines.push(line(first))

        if (look.showBy && request.by.trim()) lines.push(line([{ style: `${size(base, BY)}${family}color: ${look.nameColor};opacity: 0.85;`, value: `requested by ${request.by.trim()}` }]))
    })
    return lines
}

// --- one text size for both columns ---
// The app can shrink each box to fit, but then a long entry makes its column small and the other column big.
// So for two columns we work out one size that fits both. The estimate is on the safe side (a bit small beats overflowing).

const CHAR_WIDTH = 0.6 // of the font size, for normal text
const BOLD_WIDTH = 0.7
const LINE_HEIGHT = 1.3

type Piece = { text: string; mult: number; width: number; lead?: number }

/** how many lines of text this takes at size f in a box of this width, with their heights */
function wrapHeight(pieces: Piece[], f: number, boxWidth: number): number {
    const words: { width: number; space: number; mult: number }[] = []
    pieces.forEach((piece) => {
        piece.text
            .split(/\s+/)
            .filter(Boolean)
            .forEach((word, index) => {
                // the gap in front of the "what it is for" words is a few spaces wide
                const lead = index === 0 ? (piece.lead || 0) * piece.width * piece.mult * f : 0
                words.push({ width: word.length * piece.width * piece.mult * f + lead, space: piece.width * piece.mult * f, mult: piece.mult })
            })
    })

    let height = 0
    let lineWidth = 0
    let lineMult = 0
    const endLine = () => {
        if (lineMult) height += LINE_HEIGHT * f * lineMult
        lineWidth = 0
        lineMult = 0
    }
    words.forEach((word) => {
        const needed = lineWidth ? lineWidth + word.space + word.width : word.width
        if (lineWidth && needed > boxWidth) endLine()
        lineWidth = lineWidth ? lineWidth + word.space + word.width : word.width
        lineMult = Math.max(lineMult, word.mult)
        // a single word wider than the box breaks over more lines
        while (lineWidth > boxWidth) {
            lineWidth -= boxWidth
            height += LINE_HEIGHT * f * lineMult
        }
    })
    endLine()
    return height
}

/** keep this much of the box width free, so lines never touch the edge */
const SAFE_WIDTH = 0.9

function columnHeight(requests: PrayerRequest[], f: number, fullWidth: number): number {
    const boxWidth = fullWidth * SAFE_WIDTH
    let height = 0
    requests.forEach((request, index) => {
        if (index) height += LINE_HEIGHT * f * GAP
        const needs = needsText(request)
        const first: Piece[] = [{ text: request.name.trim(), mult: 1, width: BOLD_WIDTH }]
        if (needs) first.push({ text: needs, mult: NEEDS, width: CHAR_WIDTH, lead: 3 })
        height += wrapHeight(first, f, boxWidth)
        if (request.by.trim()) height += wrapHeight([{ text: `requested by ${request.by.trim()}`, mult: BY, width: CHAR_WIDTH }], f, boxWidth)
    })
    return height
}

/** the largest name size (px) at which every column fits its box */
export function fitSize(columns: PrayerRequest[][], boxWidth: number, boxHeight: number, max = 72, min = 22, widthFactor = 1): number {
    // a wider font is the same as a narrower box
    boxWidth /= widthFactor
    for (let f = max; f > min; f--) {
        if (columns.every((column) => columnHeight(column, f, boxWidth) <= boxHeight)) return f
    }
    return min
}

// --- reading the names back off the slides, so the list can be edited ---
const NEED_WORDS: { [word: string]: "salvation" | "healing" | "hospital" } = { salvation: "salvation", healing: "healing", "in hospital": "hospital" }

/** "requested by" and what it is for can be left off the slides, so they are put back from what was saved with them */
export function restoreHidden(read: PrayerRequest[], saved: PrayerRequest[], look: PrayerLook): PrayerRequest[] {
    if (look.showBy && look.showNeeds) return read
    return read.map((request, index) => {
        const match = saved.find((a) => a.name.trim().toLowerCase() === request.name.toLowerCase()) || (saved.length === read.length ? saved[index] : undefined)
        if (!match) return request
        const { salvation, healing, hospital, other } = match
        return { ...request, ...(look.showBy ? {} : { by: match.by }), ...(look.showNeeds ? {} : { salvation, healing, hospital, other }) }
    })
}

/** turns the lines of one name column back into requests. Reads what is on the slide, so typed fixes are kept. */
export function parseRequestLines(lines: { text?: { value?: string }[] }[]): PrayerRequest[] {
    const requests: PrayerRequest[] = []
    lines.forEach((a) => {
        const runs = (a.text || []).map((run) => run.value || "")
        const whole = runs.join("").replace(/\u00a0/g, " ").trim()
        if (!whole) return

        const by = /^requested by\s+(.*)$/i.exec(whole)
        if (by && requests.length) {
            requests[requests.length - 1].by = by[1].trim()
            return
        }

        // the name is first, then a wide gap, then what it is for
        const [name, ...rest] = whole.split(/\s{3,}/)
        const request: PrayerRequest = { name: name.trim(), by: "", salvation: false, healing: false, hospital: false, other: "" }
        const other: string[] = []
        rest.join(" ")
            .split("·")
            .map((word) => word.trim())
            .filter(Boolean)
            .forEach((word) => {
                const flag = NEED_WORDS[word.toLowerCase()]
                if (flag) request[flag] = true
                else other.push(word)
            })
        request.other = other.join(" · ")
        requests.push(request)
    })
    return requests
}
