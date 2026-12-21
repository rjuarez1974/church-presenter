// SongShow Plus slideshows (.sspss): the main process has already read the file (see electron/data/sspss.ts),
// so this turns each slide into a FreeShow slide with its picture as the background and its text centered on top.
import { uid } from "uid"
import type { Slide, SlideData } from "../../types/Show"
import type { SspssLine, SspssShow, SspssSlide } from "../../types/Sspss"
import { ShowObj } from "../classes/Show"
import { DEFAULT_ITEM_STYLE } from "../components/edit/scripts/itemHelpers"
import { getFileName, removeExtension } from "../components/helpers/media"
import { checkName } from "../components/helpers/show"

const isDark = (color: string) => {
    const n = parseInt(color.slice(1), 16)
    return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 120
}

function toLine(line: SspssLine, onPicture: boolean) {
    return {
        align: line.align ? `text-align: ${line.align};` : "text-align: center;",
        text: line.runs.map((run) => {
            let style = "font-size: 100px;"
            // black text on a missing picture would be invisible on the black screen
            const color = run.color && !(isDark(run.color) && !onPicture) ? run.color : onPicture ? run.color : "#ffffff"
            if (color) style += `color: ${color};`
            if (run.font) style += `font-family: ${run.font};`
            if (run.bold) style += "font-weight: bold;"
            if (run.italic) style += "font-style: italic;"
            if (run.underline) style += "text-decoration: underline;"
            return { style, value: run.text }
        })
    }
}

export function sspssToShow(data: SspssShow, fileName: string, categoryId: string) {
    const layoutId = uid()
    const show = new ShowObj(false, categoryId, layoutId)
    show.origin = "songshowplus"
    show.name = checkName(data.name || fileName)
    show.meta = { title: data.name || fileName }

    const slides: { [key: string]: Slide } = {}
    const layout: SlideData[] = []

    data.slides.forEach((slide: SspssSlide) => {
        const id = uid()
        const onPicture = !!slide.image
        slides[id] = {
            group: slide.name,
            color: null,
            settings: {},
            notes: "",
            items: slide.lines.length ? [{ style: DEFAULT_ITEM_STYLE, align: "align-items: center;", lines: slide.lines.map((line) => toLine(line, onPicture)) } as any] : []
        }

        const slideData: SlideData = { id }
        if (slide.image) {
            const mediaId = uid()
            show.media[mediaId] = { path: slide.image, name: removeExtension(getFileName(slide.image)), videoType: "foreground" } as any
            slideData.background = mediaId
        }
        layout.push(slideData)
    })

    show.slides = slides
    show.layouts[layoutId].slides = layout
    return show
}
