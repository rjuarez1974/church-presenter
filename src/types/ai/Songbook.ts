export interface SongbookSong {
    title: string
    author: string
    /** 1-based, counted inside the batch that was sent */
    startPage: number
    sections: { label: string; lyrics: string }[]
    notes: string[]
}

export interface SongbookResult {
    songs: SongbookSong[]
    /** false when the last song carries on past the final page that was sent */
    lastSongComplete: boolean
    error?: string
}
