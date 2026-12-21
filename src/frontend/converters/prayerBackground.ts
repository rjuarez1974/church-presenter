// Changing the background of prayer request slides after they are made.
import { get } from "svelte/store"
import { uid } from "uid"
import { Main } from "../../types/IPC/Main"
import { ToMain } from "../../types/IPC/ToMain"
import { destroyMain, receiveToMain, sendMain } from "../IPC/main"
import { clone } from "../components/helpers/array"
import { history } from "../components/helpers/history"
import { getFileName, removeExtension } from "../components/helpers/media"
import { _show } from "../components/helpers/shows"
import { activeShow, mediaFolders, showsCache } from "../stores"
import { mediaExtensions } from "../values/extensions"

const SAVE_KEY = "prayerSettings"
const DIM_COLOR = "rgba(0,0,0,0.5)"

export function prayerSettings(): any {
    try {
        return JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")
    } catch {
        return {}
    }
}

export const parentFolder = (path: string) => path.replace(/[\\/][^\\/]*$/, "")

/** where the file window opens: the last background's folder, else the Media tab's folder, else Pictures */
export function backgroundStartFolder() {
    const before = prayerSettings()
    const folders = Object.values(get(mediaFolders)).filter((a) => a.path)
    return before.backgroundFolder || (before.background ? parentFolder(before.background) : "") || (folders.find((a) => !a.default) || folders[0])?.path || "Pictures"
}

export function isPrayerShow(showId = get(activeShow)?.id || "") {
    return Object.values(get(showsCache)[showId]?.slides || {}).some((slide) => /^Prayer \d+$/.test(slide.group || ""))
}

export function choosePrayerBackground() {
    const showId = get(activeShow)?.id || ""
    if (!isPrayerShow(showId)) return

    const pickId = uid()
    const listenerId = receiveToMain(ToMain.OPEN_FILE2, (data) => {
        if (data.id !== pickId || !data.files?.length) return
        destroyMain(listenerId)
        setPrayerBackground(showId, data.files[0])
    })
    sendMain(Main.OPEN_FILE, { channel: "MEDIA", id: pickId, filter: { name: "Pictures and videos", extensions: mediaExtensions }, multiple: false, path: backgroundStartFolder() })
}

/** put the picture on every prayer slide in the show, as one step that can be undone */
export function setPrayerBackground(showId: string, path: string) {
    const show = get(showsCache)[showId]
    const layoutId = _show(showId).get("settings.activeLayout")
    if (!show?.layouts?.[layoutId]) return

    const before = prayerSettings()
    const slides = clone(show.slides)
    const layout = clone(show.layouts[layoutId].slides)
    const media = clone(show.media || {})
    const oldData = { slides: clone(slides), layout: clone(layout), media: clone(media) }

    const mediaId = uid()
    media[mediaId] = { path, name: removeExtension(getFileName(path)), videoType: "foreground" } as any

    const replaced: string[] = []
    layout.forEach((entry) => {
        const slide = slides[entry.id]
        if (!/^Prayer \d+$/.test(slide?.group || "")) return

        // slides that had no picture get the dark layer too, if that is how they are usually made
        const dimmed = slide.items.some((item) => item.style.includes(DIM_COLOR))
        if (!entry.background && !dimmed && before.darken !== false) {
            slide.items.unshift({ style: `top:0px;left:0px;width:1920px;height:1080px;background-color: ${DIM_COLOR};`, lines: [{ align: "", text: [{ style: "", value: "" }] }], textFit: "none" } as any)
        }

        if (entry.background) replaced.push(entry.background)
        entry.background = mediaId
    })

    // drop the old picture from the show, so exports don't carry it along
    const inUse = Object.entries(show.layouts).flatMap(([id, a]) => (id === layoutId ? layout : a.slides).map((entry) => entry.background))
    replaced.forEach((id) => !inUse.includes(id) && delete media[id])

    history({ id: "slide", oldData, newData: { slides, layout, media }, location: { page: "show", show: get(activeShow)!, layout: layoutId } })

    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...before, background: path, backgroundFolder: parentFolder(path) }))
    } catch {}
}
