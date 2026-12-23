// Deciding which files in the drop-off folder are new (kept free of app imports so it can be tested)

export type DropFile = { name: string; path: string; modified: number }
export type DropMemory = { seen: { [name: string]: number }; sent: { [name: string]: number } }

// a file still being written or downloaded is left for next time
const SETTLE_MS = 10 * 1000
// a file written around the time this computer sent it is its own
const OWN_MS = 5 * 60 * 1000

export function findNewFiles(files: DropFile[], memory: DropMemory, now: number) {
    return files.filter((file) => {
        if (!file.name.toLowerCase().endsWith(".project")) return false
        if (now - file.modified < SETTLE_MS) return false
        if (memory.seen[file.name] === file.modified) return false
        const sent = memory.sent[file.name]
        return !(sent && Math.abs(file.modified - sent) < OWN_MS)
    })
}

export function dropFilePath(folder: string, name: string) {
    const separator = folder.includes("\\") ? "\\" : "/"
    return folder.replace(/[\\/]+$/, "") + separator + name
}
