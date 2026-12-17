// "Add song from photo": reads the words off pictures of a song with the user's own Anthropic API key.
import { execFile } from "child_process"
import { mkdtemp, readFile, rm, writeFile } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"
import { promisify } from "util"
import type { SongPhotoResult } from "../../../types/ai/SongPhoto"
import { fetchRequest } from "../../utils/requests"
import { getAiKey } from "../setup/aiKeys"
import { API_URL, CHECK_MODEL, describeError, headers } from "./songCheck"

const SYSTEM_PROMPT = `A church volunteer has photographed a song they sing (a hymnal page, a printed or handwritten sheet, or a screenshot) and needs it typed up for their projector.
Transcribe only what is in the pictures, in the order given. Never fill in words, verses or lines from your memory of the song. Where a word can't be read, write [?] and mention it in notes.
Split the song into sections. Label each one "Verse 1", "Verse 2", "Chorus", "Pre-Chorus", "Bridge", "Tag" or similar, using the labels on the page when there are any. Inside a section put each sung line on its own line, with no blank lines.
For music with verses stacked under the staff, read each verse through separately and join syllables split by hyphens.
Leave out chords, notation, page numbers and copyright small print. Give the title and author only if they are shown, otherwise an empty string.
In notes, briefly list anything the volunteer should double-check. If the pictures contain no song words, return no sections and say so in notes.`

const SCHEMA = {
    type: "object",
    properties: {
        title: { type: "string" },
        author: { type: "string" },
        sections: {
            type: "array",
            items: {
                type: "object",
                properties: { label: { type: "string" }, lyrics: { type: "string" } },
                required: ["label", "lyrics"],
                additionalProperties: false
            }
        },
        notes: { type: "array", items: { type: "string" } }
    },
    required: ["title", "author", "sections", "notes"],
    additionalProperties: false
}

const failed = (error: string): SongPhotoResult => ({ title: "", author: "", sections: [], notes: [], error })

/** images are base64 encoded JPEGs */
export async function readSongPhotos(data: { images: string[] }): Promise<SongPhotoResult> {
    const key = getAiKey("anthropic")
    if (!key) return failed("No Claude API key has been added.")
    if (!data.images.length) return failed("Choose a photo first.")

    try {
        const { data: response } = await fetchRequest(API_URL, {
            method: "POST",
            timeout: 180000,
            headers: { ...headers(key), "anthropic-beta": "server-side-fallback-2026-07-01" },
            body: {
                model: CHECK_MODEL,
                max_tokens: 16000,
                fallbacks: "default",
                output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
                system: SYSTEM_PROMPT,
                messages: [{ role: "user", content: [...data.images.map((image) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } })), { type: "text", text: "Type up this song." }] }]
            }
        })

        if (response?.stop_reason === "refusal") return failed("Claude declined to read this song.")
        if (response?.stop_reason === "max_tokens") return failed("That's too much for one go. Try fewer photos.")

        const text = response?.content?.find((block: any) => block?.type === "text")?.text
        const result = JSON.parse(text || "null")
        if (!Array.isArray(result?.sections) || !Array.isArray(result?.notes)) return failed("Claude's answer couldn't be read. Try again.")
        return result
    } catch (err: any) {
        return failed(err instanceof SyntaxError ? "Claude's answer couldn't be read. Try again." : describeError(err))
    }
}

/** iPhone photos are often HEIC, which Chromium can't open: macOS can convert them */
export async function convertHeic(data: { data: string }): Promise<{ data: string }> {
    if (process.platform !== "darwin") return { data: "" }

    const folder = await mkdtemp(join(tmpdir(), "song-photo-"))
    try {
        const input = join(folder, "photo.heic")
        const output = join(folder, "photo.jpg")
        await writeFile(input, Buffer.from(data.data, "base64"))
        await promisify(execFile)("/usr/bin/sips", ["-s", "format", "jpeg", "-Z", "2000", input, "--out", output], { timeout: 30000 })
        return { data: (await readFile(output)).toString("base64") }
    } catch {
        return { data: "" }
    } finally {
        await rm(folder, { recursive: true, force: true })
    }
}
