export interface SongPhotoResult {
    title: string
    author: string
    sections: { label: string; lyrics: string }[]
    notes: string[]
    error?: string
}
