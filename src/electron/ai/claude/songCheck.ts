// "Check with Claude": proofreads a song with the user's own Anthropic API key.
import type { ClaudeStatus, SongCheckResult } from "../../../types/ai/SongCheck"
import { getStoreValue, setStoreValue } from "../../data/store"
import { fetchRequest } from "../../utils/requests"
import { getAiKey } from "../setup/aiKeys"

export const API_URL = "https://api.anthropic.com/v1/messages"
export const CHECK_MODEL = "claude-opus-5-5"
// the cheapest model: a one-token request is enough to see if the key can spend
const PING_MODEL = "claude-haiku-5-5"
const STATUS_AGE = 10 * 60 * 1000

export const headers = (key: string) => ({ "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" })

const SYSTEM_PROMPT = `You proofread worship song lyrics that a church is about to project on a screen.
You are given numbered lines, with a heading before each slide.
Suggest a change only for a real mistake: a misspelling, a wrong word (such as "their" for "there"), clearly wrong punctuation or capitalization, or stray spaces.
Keep the song's own wording and style. Older Bible English (thee, thou, saveth, wouldest), contractions such as "o'er", repeated lines and poetic word order are correct. Do not reword, improve or re-punctuate a line that is already acceptable.
For each change give the line number, the whole corrected line, and a reason of a few words.
In "notes", briefly mention layout problems someone should fix by hand, such as a slide with too many lines or a verse that looks unfinished. Leave both lists empty when nothing is wrong.`

const SCHEMA = {
    type: "object",
    properties: {
        changes: {
            type: "array",
            items: {
                type: "object",
                properties: { line: { type: "integer" }, text: { type: "string" }, reason: { type: "string" } },
                required: ["line", "text", "reason"],
                additionalProperties: false
            }
        },
        notes: { type: "array", items: { type: "string" } }
    },
    required: ["changes", "notes"],
    additionalProperties: false
}

export function describeError(err: any): string {
    const status = err?.response?.status
    const message: string = err?.response?.data?.error?.message || ""
    if (/credit balance|billing/i.test(message) || status === 402) return "The Claude account has no money left. Add credit at platform.claude.com."
    if (status === 401) return "That API key isn't valid."
    if (status === 403) return "That API key isn't allowed to do this."
    if (status) return message || `Claude returned an error (${status}).`
    return "Couldn't reach Claude. Check the internet connection."
}

let cached: { key: string; time: number; status: ClaudeStatus } | null = null

export async function getClaudeStatus(data?: { force?: boolean }): Promise<ClaudeStatus> {
    const key = getAiKey("anthropic")
    if (!key) return { hasKey: false, ready: false }
    if (!data?.force && cached?.key === key && Date.now() - cached.time < STATUS_AGE) return cached.status

    let status: ClaudeStatus = { hasKey: true, ready: true }
    try {
        await fetchRequest(API_URL, { method: "POST", headers: headers(key), timeout: 12000, body: { model: PING_MODEL, max_tokens: 1, messages: [{ role: "user", content: "hi" }] } })
    } catch (err: any) {
        // busy is not broken
        const busy = err?.response?.status === 429 || err?.response?.status >= 500
        if (!busy) status = { hasKey: true, ready: false, error: describeError(err) }
    }

    cached = { key, time: Date.now(), status }
    return status
}

// an empty key removes it
export async function setClaudeKey(data: { key: string }): Promise<ClaudeStatus> {
    const secrets = getStoreValue({ file: "ACCESS", key: "secrets" }) || {}
    const aiProviders = { ...(secrets.aiProviders || {}) }
    const key = data.key.trim()

    if (key) aiProviders.anthropic = key
    else delete aiProviders.anthropic
    setStoreValue({ file: "ACCESS", key: "secrets", value: { ...secrets, aiProviders } })

    cached = null
    return getClaudeStatus()
}

export async function checkSong(data: { text: string }): Promise<SongCheckResult> {
    const key = getAiKey("anthropic")
    if (!key) return { changes: [], notes: [], error: "No Claude API key has been added." }

    const failed = (error: string): SongCheckResult => ({ changes: [], notes: [], error })

    try {
        const { data: response } = await fetchRequest(API_URL, {
            method: "POST",
            timeout: 120000,
            // another model answers if the first one declines
            headers: { ...headers(key), "anthropic-beta": "server-side-fallback-2026-07-01" },
            body: {
                model: CHECK_MODEL,
                max_tokens: 16000,
                fallbacks: "default",
                output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
                system: SYSTEM_PROMPT,
                messages: [{ role: "user", content: data.text }]
            }
        })

        if (response?.stop_reason === "refusal") return failed("Claude declined to check this song.")
        if (response?.stop_reason === "max_tokens") return failed("This song is too long to check in one go.")

        const text = response?.content?.find((block: any) => block?.type === "text")?.text
        const result = JSON.parse(text || "null")
        if (!Array.isArray(result?.changes) || !Array.isArray(result?.notes)) return failed("Claude's answer couldn't be read. Try again.")
        return result
    } catch (err: any) {
        // so the button hides if the key stopped working
        cached = null
        return failed(err instanceof SyntaxError ? "Claude's answer couldn't be read. Try again." : describeError(err))
    }
}
