// "Prayer request": turns a list of names (with who sent them and what for) into slides that fit the screen.
import { uid } from "uid"
import type { Slide, SlideData } from "../../types/Show"
import { ShowObj } from "../classes/Show"
import { getFileName, removeExtension } from "../components/helpers/media"
import { checkName } from "../components/helpers/show"
import { createCategory, setTempShows } from "./importHelpers"
import { GOLD, fitSize, line, requestLines, splitColumns, splitEvenly, type PrayerRequest } from "./prayerText"

export type PrayerOptions = { showName: string; title: string; background: string; darken: boolean }

const BODY_TOP = 170
const BODY_HEIGHT = 850
const COLUMN_WIDTH = 840

const box = (style: string, lines: any[], extra: any = {}) => ({ style, lines, ...extra })

export function buildPrayerShow(requests: PrayerRequest[], options: PrayerOptions, categoryId: string) {
    const layoutId = uid()
    // no template: the default one would restyle the first box on each slide (the title, or the dark layer)
    const show = new ShowObj(false, categoryId, layoutId, new Date().getTime(), false)
    show.name = checkName(options.showName.trim() || "Prayer Requests")

    const pages = splitEvenly(requests.filter((a) => a.name.trim()))
    const slides: { [key: string]: Slide } = {}
    const layout: SlideData[] = []

    let mediaId = ""
    if (options.background) {
        mediaId = uid()
        show.media[mediaId] = { path: options.background, name: removeExtension(getFileName(options.background)), videoType: "foreground" } as any
    }

    pages.forEach((page, index) => {
        const id = uid()
        const title = pages.length > 1 ? `${options.title} (${index + 1} of ${pages.length})` : options.title
        const items: any[] = []

        if (mediaId && options.darken) items.push(box("top:0px;left:0px;width:1920px;height:1080px;background-color: rgba(0,0,0,0.5);", [{ align: "", text: [{ style: "", value: "" }] }], { textFit: "none" }))
        if (title.trim()) items.push(box("top:40px;left:100px;width:1720px;height:120px;", [line([{ style: `font-size: 70px;font-weight: bold;letter-spacing: 6px;text-transform: uppercase;color: ${GOLD};`, value: title.trim() }])], { align: "align-items: center;", textFit: "shrinkToFit" }))
        const columns = splitColumns(page)
        // two columns get one shared text size (so they match); a single column just shrinks to fit
        const base = columns.length > 1 ? fitSize(columns, COLUMN_WIDTH, BODY_HEIGHT) : undefined
        columns.forEach((names, column) => {
            const style = columns.length === 1 ? `top:${BODY_TOP}px;left:100px;width:1720px;height:${BODY_HEIGHT}px;` : `top:${BODY_TOP}px;left:${column ? 980 : 100}px;width:${COLUMN_WIDTH}px;height:${BODY_HEIGHT}px;`
            items.push(box(style, requestLines(names, base), { align: base ? "align-items: flex-start;" : "align-items: center;", textFit: base ? "none" : "shrinkToFit" }))
        })

        slides[id] = { group: `Prayer ${index + 1}`, color: null, settings: {}, notes: "", items } as any
        layout.push(mediaId ? { id, background: mediaId } : { id })
    })

    show.slides = slides
    show.layouts[layoutId].slides = layout
    return show
}

export function createPrayerSlides(requests: PrayerRequest[], options: PrayerOptions) {
    const categoryId = createCategory("Prayer", "people")
    const show = buildPrayerShow(requests, options, categoryId)
    setTempShows([{ id: uid(), show }], { suppressFinishedToast: true })
}
