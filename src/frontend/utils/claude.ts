import { get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { requestMain } from "../IPC/main"
import type { ClaudeStatus } from "../../types/ai/SongCheck"

// whether "Check with Claude" should be offered
export const claudeStatus = writable<ClaudeStatus>({ hasKey: false, ready: false })

export async function refreshClaudeStatus(force = false) {
    const status = await requestMain(Main.CLAUDE_STATUS, { force })
    if (status) claudeStatus.set(status)
    return get(claudeStatus)
}
