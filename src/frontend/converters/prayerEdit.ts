// "Edit names": reads the list back from the prayer slides and lays the slides out again.
import { get } from "svelte/store"
import { clone } from "../components/helpers/array"
import { history } from "../components/helpers/history"
import { _show } from "../components/helpers/shows"
import { activePopup, activeShow, popupData, showsCache } from "../stores"
import { newToast } from "../utils/common"
import { buildPrayerShow } from "./prayer"
import { isPrayerShow } from "./prayerBackground"
import { DEFAULT_LOOK, parseRequestLines, restoreHidden, type PrayerLook, type PrayerRequest } from "./prayerText"

export type PrayerEdit = { showId: string; layoutId: string; title: string; requests: PrayerRequest[]; look?: PrayerLook; background: string; darken: boolean }

const DIM_COLOR = "rgba(0,0,0,0.5)"
const isPrayerSlide = (slide: any) => /^Prayer \d+$/.test(slide?.group || "")
const textOf = (item: any) => (item.lines || []).map((a) => (a.text || []).map((run) => run.value || "").join("")).join("\n").trim()
// name columns have the bold white names, the other text box is the title
const isNameColumn = (item: any) => item.prayer === "names" || (item.lines || []).some((a) => (a.text || []).some((run) => /font-weight: bold;color: #ffffff/.test(run.style || "")))

export function editPrayerNames() {
    const showId = get(activeShow)?.id || ""
    const show = get(showsCache)[showId]
    if (!show || !isPrayerShow(showId)) return
    if (show.locked || Object.values(show.slides).some((a) => isPrayerSlide(a) && a.locked)) return newToast("output.state_locked")

    const layoutId = _show(showId).get("settings.activeLayout")
    let title = ""
    const requests: PrayerRequest[] = []
    let look: PrayerLook | undefined
    let background = ""
    let darken = false
    ;(show.layouts[layoutId]?.slides || []).forEach((entry) => {
        const slide = show.slides[entry.id]
        if (!isPrayerSlide(slide)) return

        if (entry.background && !background) background = show.media?.[entry.background]?.path || ""
        slide.items.forEach((item: any) => {
            if (item.style.includes(DIM_COLOR)) darken = true
            if (isNameColumn(item)) {
                look ||= item.prayerLook
                requests.push(...restoreHidden(parseRequestLines(item.lines), item.prayerData || [], { ...DEFAULT_LOOK, ...item.prayerLook }))
            }
            else if (item.prayer !== "verse" && textOf(item) && !title) title = textOf(item).replace(/\s*\(\d+ of \d+\)$/, "")
        })
    })

    popupData.set({ editPrayer: { showId, layoutId, title, requests, look, background, darken } as PrayerEdit })
    activePopup.set("prayer")
}

/** lay the prayer slides out again with a new list, keeping the background. One step that can be undone. */
export function updatePrayerSlides(edit: PrayerEdit, requests: PrayerRequest[], title: string, look?: PrayerLook) {
    const show = get(showsCache)[edit.showId]
    if (!show?.layouts?.[edit.layoutId]) return

    const slides = clone(show.slides)
    const layout = clone(show.layouts[edit.layoutId].slides)
    const media = clone(show.media || {})
    const oldData = { slides: clone(slides), layout: clone(layout), media: clone(media) }

    const oldEntries = layout.filter((entry) => isPrayerSlide(slides[entry.id]))
    if (!oldEntries.length) return
    const background = oldEntries.find((entry) => entry.background)?.background || ""
    const darken = oldEntries.some((entry) => slides[entry.id].items.some((item) => item.style.includes(DIM_COLOR)))

    const built = buildPrayerShow(requests, { showName: show.name, title, background: background ? media[background]?.path || "" : "", darken, look: look || edit.look }, show.category || "")
    const newEntries = built.layouts[Object.keys(built.layouts)[0]].slides.map((entry, i) => {
        // keep transitions and actions that were set on the slide in this place
        const { id: _, background: __, ...settings } = (oldEntries[i] || {}) as any
        return { ...settings, id: entry.id, ...(background ? { background } : {}) }
    })

    const position = layout.indexOf(oldEntries[0])
    const nextLayout = layout.filter((entry) => !oldEntries.includes(entry))
    nextLayout.splice(position, 0, ...newEntries)

    const usedElsewhere = Object.entries(show.layouts).flatMap(([id, a]) => (id === edit.layoutId ? [] : a.slides.map((entry) => entry.id)))
    oldEntries.forEach((entry) => !usedElsewhere.includes(entry.id) && delete slides[entry.id])
    Object.assign(slides, built.slides)

    history({ id: "slide", oldData, newData: { slides, layout: nextLayout, media }, location: { page: "show", show: get(activeShow)!, layout: edit.layoutId } })
}
