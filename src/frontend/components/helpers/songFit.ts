// Songs shrink their words to fit the screen unless a text box was told otherwise.
import type { Item } from "../../../types/Show"

/** a show is a song when its category is Songs, or another category with the song icon */
export function isSongCategory(categoryId: string | null | undefined, categories: { [id: string]: { icon?: string | null } }) {
    if (!categoryId) return false
    return categoryId === "song" || categories[categoryId]?.icon === "song"
}

export function getItemTextFit(item: Item | undefined, isSong: boolean) {
    if (item?.textFit) return item.textFit
    if ((item?.type || "text") !== "text") return "growToFit"
    // shrink only: words that already fit stay the size they were set to
    return isSong ? "shrinkToFit" : "none"
}
