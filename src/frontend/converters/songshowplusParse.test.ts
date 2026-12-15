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

    it("rejects a file that is not a song", () => {
        expect(() => parseSbSong(Uint8Array.from(bytes("hello, this is just text")))).toThrow()
    })
})
