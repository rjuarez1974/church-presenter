import { uid } from "uid"
import { ShowObj } from "../classes/Show"
import { DEFAULT_ITEM_STYLE } from "../components/edit/scripts/itemHelpers"
import { setQuickAccessMetadata } from "../components/helpers/setShow"
import { checkName, getGlobalGroup } from "../components/helpers/show"
import { activePopup, alertMessage } from "../stores"
import { newToast } from "../utils/common"
import { translateText } from "../utils/language"
import { createCategory, setTempShows } from "./importHelpers"
import { orderedSections, parseSbSong, type SbSong } from "./songshowplusParse"

export function convertSongShowPlus(data: { content: string; name?: string }[]) {
    activePopup.set("alert")
    alertMessage.set("popup.importing")

    const categoryId = createCategory("SongShow Plus")

    // set timeout to allow popup to open
    setTimeout(() => {
        const tempShows: any[] = []
        const failed: string[] = []

        data?.forEach(({ content, name }) => {
            try {
                const bytes = Uint8Array.from(atob(content), (c) => c.charCodeAt(0))
                tempShows.push({ id: uid(), show: toShow(parseSbSong(bytes), name || "", categoryId) })
            } catch (err) {
                console.error(name, err)
                failed.push(name || "?")
            }
        })

        if (tempShows.length) setTempShows(tempShows, { suppressFinishedToast: !!failed.length })
        else activePopup.set(null)
        if (failed.length) newToast(`Could not read ${failed.length} song(s): ${failed.slice(0, 5).join(", ")}`)
    }, 50)
}

function toShow(song: SbSong, fileName: string, categoryId: string) {
    const layoutID = uid()
    let show = new ShowObj(false, categoryId, layoutID)
    show.origin = "songshowplus"
    show.name = checkName(song.title || fileName)
    show.meta = { title: song.title || fileName, author: song.author, copyright: song.copyright, CCLI: song.ccli, publisher: song.songbook }
    if (song.ccli) show = setQuickAccessMetadata(show, "CCLI", song.ccli)

    const slides: any = {}
    const ids = song.sections.map((section) => {
        const id = uid()
        const lines = section.text.split("\n").filter((line) => line.trim())
        slides[id] = {
            group: "",
            color: null,
            settings: {},
            notes: "",
            items: [{ style: DEFAULT_ITEM_STYLE, lines: lines.map((value) => ({ align: "", text: [{ style: "", value }] })) }]
        }

        const globalGroup = section.type === "other" ? getGlobalGroup(section.name) : section.type
        if (globalGroup) slides[id].globalGroup = globalGroup
        else slides[id].group = section.name
        return id
    })

    show.slides = slides
    show.layouts = { [layoutID]: { name: translateText("example.default"), notes: song.notes, slides: orderedSections(song).map((index) => ({ id: ids[index] })) } }

    return show
}
