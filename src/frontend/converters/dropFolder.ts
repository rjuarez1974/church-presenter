// Drop-off folder: send a project to a shared Dropbox or OneDrive folder, and offer it on the other computer

import { get } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import type { Project } from "../../types/Projects"
import { exportProject } from "../components/export/project"
import { formatToFileName } from "../components/helpers/show"
import { requestMain, sendMain } from "../IPC/main"
import { activePopup, alertMessage } from "../stores"
import { confirmCustom } from "../utils/popup"
import { save } from "../utils/save"
import { dropFilePath, findNewFiles, type DropFile, type DropMemory } from "./dropFolderRules"
import { onNextProjectImport } from "./project"

// kept on this computer only, as the folder has a different path on each one
const FOLDER_KEY = "dropFolder"
const MEMORY_KEY = "dropFolderMemory"

export const getDropFolder = () => localStorage.getItem(FOLDER_KEY) || ""
export const setDropFolder = (folder: string) => localStorage.setItem(FOLDER_KEY, folder)

function getMemory(): DropMemory {
    try {
        return { seen: {}, sent: {}, ...JSON.parse(localStorage.getItem(MEMORY_KEY) || "{}") }
    } catch (err) {
        return { seen: {}, sent: {} }
    }
}
const saveMemory = (memory: DropMemory) => localStorage.setItem(MEMORY_KEY, JSON.stringify(memory))

function showMessage(message: string) {
    alertMessage.set(message)
    activePopup.set("alert")
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export async function sendToChurch(project: Project, projectId: string) {
    const folder = getDropFolder()
    if (!folder) return showMessage("Choose a drop-off folder first:<br><b>Settings → Files → Drop-off folder</b>")

    const fileName = formatToFileName(project.name) + ".project"
    const memory = getMemory()
    memory.sent[fileName] = Date.now()
    saveMemory(memory)

    // pictures and videos always go along, whatever the normal export setting is
    await exportProject(project, projectId, dropFilePath(folder, fileName), true)
}

async function readDropFolder(folder: string): Promise<DropFile[] | null> {
    const content = await requestMain(Main.READ_FOLDER, { path: folder, depth: 0 })
    const root = content?.[folder]
    if (!root?.isFolder) return null

    return root.files.flatMap((path) => {
        const entry = content[path]
        return entry && !entry.isFolder ? [{ name: entry.name, path, modified: Math.round(entry.stats.mtimeMs) }] : []
    })
}

// "asked" is the button in Settings: it offers everything again and says when there is nothing
export async function checkDropFolder(asked = false) {
    const folder = getDropFolder()
    if (!folder) return

    const files = await readDropFolder(folder)
    if (!files) {
        if (asked) showMessage("The drop-off folder could not be opened.")
        return
    }

    const memory = getMemory()
    const found = findNewFiles(files, asked ? { seen: {}, sent: memory.sent } : memory, Date.now())
    if (!found.length) {
        if (asked) showMessage("Nothing to bring in from the drop-off folder.")
        return
    }

    const list = found.map((file) => `<b>${escapeHtml(file.name.replace(/\.project$/i, ""))}</b> (${new Date(file.modified).toLocaleString()})`).join("<br>")
    const yes = await confirmCustom(`Sent from another computer:<br>${list}<br><br>Add to this computer? Shows that were sent before are replaced with these copies.`)

    const markSeen = () => {
        found.forEach((file) => (memory.seen[file.name] = file.modified))
        saveMemory(memory)
    }
    if (!yes) return markSeen()

    // saved straight away, and only counted as answered once it is in, so a failed import is offered again
    onNextProjectImport(() => {
        markSeen()
        setTimeout(() => save(), 1000)
    })
    sendMain(Main.IMPORT_FILES, { id: "freeshow_project", paths: found.map((file) => file.path) })
}

// asked once when the app opens, never in the middle of a service
export function checkDropFolderOnStartup(tries = 0) {
    setTimeout(() => {
        if (get(activePopup) && tries < 20) return checkDropFolderOnStartup(tries + 1)
        if (!get(activePopup)) checkDropFolder()
    }, 4000)
}
