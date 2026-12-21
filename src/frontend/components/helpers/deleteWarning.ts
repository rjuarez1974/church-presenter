import { popupData } from "../../stores"
import { waitForPopupData } from "../../utils/popup"

export type DeleteWarning = {
    /** names of the parts being deleted, such as "Chorus" */
    names: string[]
    /** false when there is nothing that could be taken out of the running order instead */
    canRemove: boolean
    /** only one slide of a part that has more than one is being deleted */
    partial?: boolean
    /** the slide is also used in another arrangement of this show */
    elsewhere?: boolean
}

/** Ask before words are erased. Returns undefined when cancelled. */
export async function askBeforeDelete(warning: DeleteWarning): Promise<"remove" | "delete" | undefined> {
    popupData.set({ warning })
    return await waitForPopupData("delete_slide_warning")
}
