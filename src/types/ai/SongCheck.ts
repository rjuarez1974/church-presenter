export interface ClaudeStatus {
    hasKey: boolean
    // the key works and the account can spend
    ready: boolean
    error?: string
}

export interface SongCheckResult {
    changes: { line: number; text: string; reason: string }[]
    notes: string[]
    error?: string
}
