import { get } from "svelte/store"
import { outputs } from "../../stores"
import { customActionActivation } from "../actions/actions"
import { getActiveOutputs, setOutput } from "./output"
import { checkActionTrigger, getFewestOutputLines, getItemWithMostLines, updateOut } from "./showActions"
import { _show } from "./shows"

// put a slide on the screen, the same way from the normal and the simple view
export function clickSlide(showId: string, layoutId: string, index: number, extra = true) {
    customActionActivation("slide_click")

    let slideRef = _show(showId).layouts([layoutId]).ref()[0] || []

    let data = slideRef[index]?.data
    checkActionTrigger(data, index)
    // allow custom actions to trigger first
    setTimeout(() => {
        // get line
        let outputId = getActiveOutputs(get(outputs), true, true, true)[0]
        let currentOutput = get(outputs)[outputId] || {}
        let outSlide = currentOutput.out?.slide || null
        let amountOfLinesToShow = getFewestOutputLines()
        let showSlide = _show(showId).slides([slideRef[index]?.id]).get()?.[0]
        let line = 0
        if (outSlide && outSlide.id === showId && outSlide.layout === layoutId && outSlide.index === index && amountOfLinesToShow > 0) {
            line = (outSlide.line || 0) + amountOfLinesToShow

            let slideLines = showSlide ? getItemWithMostLines(showSlide) : 0
            // loop back to line start
            if (line >= slideLines) line = 0
        }

        // get item click reveal
        const clickRevealItems = Array.isArray(showSlide?.items) ? showSlide.items.filter((a) => a?.clickReveal) : []
        const isRevealed = clickRevealItems.length ? !!outSlide?.itemClickReveal : true
        let itemClickReveal = false
        if (outSlide && outSlide.id === showId && outSlide.layout === layoutId && outSlide.index === index && clickRevealItems.length) {
            // WIP this does not toggle on click
            itemClickReveal = true
        }

        // get lines reveal
        const linesRevealItems = Array.isArray(showSlide?.items) ? showSlide.items.filter((a) => a?.lineReveal) : []
        let revealCount = outSlide?.revealCount ?? 0
        if (outSlide && outSlide.id === showId && outSlide.layout === layoutId && outSlide.index === index && linesRevealItems.length && isRevealed) {
            revealCount++

            // loop back to start
            let maxLines = getItemWithMostLines({ items: linesRevealItems })
            if (revealCount > maxLines) revealCount = 0
        } else revealCount = 0

        setOutput("slide", { id: showId, layout: layoutId, index, line, revealCount, itemClickReveal })
        updateOut(showId, index, slideRef, extra)
    })
}
