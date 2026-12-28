// "Prayer request": turns a list of names (with who sent them and what for) into slides that fit the screen.
import { uid } from "uid"
import type { Slide, SlideData } from "../../types/Show"
import { ShowObj } from "../classes/Show"
import { getFileName, removeExtension } from "../components/helpers/media"
import { checkName } from "../components/helpers/show"
import { createCategory, setTempShows } from "./importHelpers"
import { DEFAULT_LOOK, fitSize, fontStyle, line, requestLines, splitColumns, splitEvenly, splitInto, type PrayerLook, type PrayerRequest } from "./prayerText"

export type PrayerOptions = { showName: string; title: string; background: string; darken: boolean; look?: PrayerLook }

const BODY_TOPS = { "": 170, middle: 360, lower: 500 }
const BODY_BOTTOM = 1020
const VERSE_TOP = 965
const FULL_WIDTH = 1720
const COLUMN_GAP = 40

const box = (style: string, lines: any[], extra: any = {}) => ({ style, lines, ...extra })

/** how much wider than the normal font this one is, so big names still fit their column */
function widthFactor(font: string) {
    if (!font || typeof document === "undefined") return 1
    const context = document.createElement("canvas").getContext("2d")
    if (!context) return 1
    const width = (family: string) => {
        context.font = `bold 100px ${family}`
        return context.measureText("Brother Sister Salvation Healing requested by").width
    }
    return Math.max(1, width(font) / width("'CMGSans'"))
}

/** the text boxes for each slide. Also used for the preview, so it shows exactly what gets made. */
export function buildPrayerPages(requests: PrayerRequest[], options: Omit<PrayerOptions, "showName">) {
    const look = { ...DEFAULT_LOOK, ...options.look }
    const factor = widthFactor(look.font) * (look.capitals ? 1.15 : 1)
    const pages = splitEvenly(requests.filter((a) => a.name.trim()))
    const top = BODY_TOPS[look.place] || BODY_TOPS[""]
    const height = (look.verse.trim() ? VERSE_TOP - 15 : BODY_BOTTOM) - top
    // names that are left off the slide must not take up room when working out the size
    const onSlide = (a: PrayerRequest) => ({ ...a, ...(look.showBy ? {} : { by: "" }), ...(look.showNeeds ? {} : { salvation: false, healing: false, hospital: false, other: "" }) })

    return pages.map((page, index) => {
        const title = pages.length > 1 ? `${options.title} (${index + 1} of ${pages.length})` : options.title
        const items: any[] = []

        if (options.background && options.darken) items.push(box("top:0px;left:0px;width:1920px;height:1080px;background-color: rgba(0,0,0,0.5);", [{ align: "", text: [{ style: "", value: "" }] }], { textFit: "none" }))
        if (title.trim()) {
            // a font picked for the title (often a handwriting one) is shown as it is, not bold or in capitals
            const titleStyle = look.titleFont ? `font-size: 100px;${fontStyle(look.titleFont)}` : `font-size: 70px;${fontStyle(look.font)}font-weight: bold;letter-spacing: 6px;text-transform: uppercase;`
            items.push(box("top:30px;left:100px;width:1720px;height:140px;", [line([{ style: `${titleStyle}color: ${look.titleColor || look.accentColor};`, value: title.trim() }])], { align: "align-items: center;", textFit: "shrinkToFit" }))
        }

        const columns = look.columns ? splitInto(page, look.columns) : splitColumns(page)
        // fewer names than columns: the columns in use share the whole width, so one name stays in the middle
        const count = columns.length
        const width = Math.floor((FULL_WIDTH - COLUMN_GAP * (count - 1)) / count)
        // columns get one shared text size (so they match); a single column just shrinks to fit, unless a size or place was picked
        const base = count > 1 || look.size || look.place ? fitSize(columns.map((a) => a.map(onSlide)), width, height, look.size || 72, 22, factor) : undefined
        columns.forEach((names, column) => {
            const style = `top:${top}px;left:${100 + column * (width + COLUMN_GAP)}px;width:${width}px;height:${height}px;`
            const align = count > 1 || look.place ? "align-items: flex-start;" : "align-items: center;"
            // the extras let "Edit names" read the list back, keep the look and keep what is left off the slide
            items.push(box(style, requestLines(names, base, look), { align, textFit: base ? "none" : "shrinkToFit", prayer: "names", prayerLook: look, prayerData: names }))
        })

        if (look.verse.trim()) items.push(box(`top:${VERSE_TOP}px;left:100px;width:1720px;height:80px;`, [line([{ style: `font-size: 38px;${fontStyle(look.font)}letter-spacing: 3px;text-transform: uppercase;color: ${look.nameColor};`, value: look.verse.trim() }])], { align: "align-items: center;", textFit: "shrinkToFit", prayer: "verse" }))

        return items
    })
}

export function buildPrayerShow(requests: PrayerRequest[], options: PrayerOptions, categoryId: string) {
    const layoutId = uid()
    // no template: the default one would restyle the first box on each slide (the title, or the dark layer)
    const show = new ShowObj(false, categoryId, layoutId, new Date().getTime(), false)
    show.name = checkName(options.showName.trim() || "Prayer Requests")

    const slides: { [key: string]: Slide } = {}
    const layout: SlideData[] = []

    let mediaId = ""
    if (options.background) {
        mediaId = uid()
        show.media[mediaId] = { path: options.background, name: removeExtension(getFileName(options.background)), videoType: "foreground" } as any
    }

    buildPrayerPages(requests, options).forEach((items, index) => {
        const id = uid()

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
