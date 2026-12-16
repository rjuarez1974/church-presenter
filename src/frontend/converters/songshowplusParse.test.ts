import { describe, expect, it } from "vitest"
import { orderedSections, parseSbSong } from "./songshowplusParse"

// builds a file in the documented layout; the words are made up
const bytes = (text: string) => [...Buffer.from(text, "utf8")]
const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]
function block(key: number, text: string, prefix: number[] = []) {
    const body = [...prefix, 12, ...u32(bytes(text).length), ...bytes(text)]
    return [...u32(key), ...u32(body.length), ...body]
}
const file = (...blocks: number[][]) => Uint8Array.from([...blocks.flat(), ...u32(0)])

describe("parseSbSong", () => {
    const song = parseSbSong(file(block(1, "Morning Test Song"), block(2, "Doe, Jane / Sam Roe"), block(5, "CCLI 12345"), block(99, "skip me"), block(12, "first line\r\nsecond line", [0, 1]), block(12, "third line", [0, 2]), block(20, "refrain line", [0, 1]), block(37, "end line", [0, 6, ...bytes("Ending")]), block(31, "Verse 1"), block(31, "Chorus"), block(31, "Verse 2"), block(31, "Chorus")))

    it("reads the song details", () => {
        expect(song.title).toBe("Morning Test Song")
        expect(song.author).toBe("Jane Doe, Sam Roe")
        expect(song.ccli).toBe("12345")
        expect(song.sections.map((a) => a.name)).toEqual(["Verse 1", "Verse 2", "Chorus 1", "Ending"])
        expect(song.sections[0].text).toBe("first line\nsecond line")
    })

    it("follows the singing order and keeps unlisted sections", () => {
        expect(orderedSections(song)).toEqual([0, 2, 1, 2, 3])
    })

    // the cases below came up in real SongShow Plus files
    it("recognizes named verses and choruses", () => {
        const named = ["Verse 1", "Chorus", "Pre-chorus 1", "Verse 1A", "Bridge 1", "Vamp 1"].map((name) => block(37, "words", [6, bytes(name).length, ...bytes(name)]))
        expect(parseSbSong(file(...named)).sections.map((a) => a.type)).toEqual(["verse", "chorus", "pre_chorus", "verse", "bridge", "other"])
    })

    it("leaves out a section with no words", () => {
        const result = parseSbSong(file(block(1, "Song"), block(37, " \r\n", [6, 5, ...bytes("Other")])))
        expect(result.sections).toEqual([])
    })

    it("reads past a stray byte in front of the text", () => {
        const body = [0, 6, 8, ...bytes("Security")]
        const result = parseSbSong(file(block(1, "Song"), [...u32(29), ...u32(body.length), ...body]))
        expect(result.topics).toEqual(["Security"])
    })

    it("reads authors separated by a bar", () => {
        expect(parseSbSong(file(block(1, "Song"), block(2, "Doe, Jane | Roe, Sam"))).author).toBe("Jane Doe, Sam Roe")
    })

    it("rejects a file that is not a song", () => {
        expect(() => parseSbSong(Uint8Array.from(bytes("hello, this is just text")))).toThrow()
    })
})
