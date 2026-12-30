// The "Church stream" button. Off every time the app starts, so nothing goes out by accident.
import { get, writable } from "svelte/store"
import { Main } from "../../types/IPC/Main"
import { requestMain } from "../IPC/main"
import { outputs, playingVideoState, showsCache, special } from "../stores"
import { getStreamView, type ChurchStreamView } from "./churchStreamState"

export const churchStreamOn = writable(false)
export const churchStreamError = writable("")

let stop: (() => void) | null = null

function projector() {
    return Object.entries<any>(get(outputs)).find(([_, output]) => output.enabled && !output.invisible && !output.stageOutput)
}

function current(): { view: ChurchStreamView; outputId: string } {
    const [outputId, output] = projector() || ["", null]
    const show = get(showsCache)[output?.out?.slide?.id || ""]
    return { view: getStreamView(outputId, output?.out, get(playingVideoState), show), outputId }
}

async function send(view: ChurchStreamView | { type: "off" }, outputId = "", force = false) {
    const { url = "", key = "" } = get(special).churchStream || {}
    const result = await requestMain(Main.CHURCH_STREAM, { url, key, outputId, force, view })
    if (get(churchStreamOn)) churchStreamError.set(result?.ok ? "" : result?.error || "Could not send")
}

export function startChurchStream() {
    if (stop) return
    churchStreamOn.set(true)
    churchStreamError.set("")

    let previous = ""
    let lastVideo: any = null
    let afterHidden = false
    let timers: ReturnType<typeof setTimeout>[] = []

    function check(force = false) {
        const { view, outputId } = current()

        if (view.type === "video") {
            // a video plays on by itself, so only report starting, pausing and jumping
            const expected = lastVideo && !lastVideo.paused ? lastVideo.time + (Date.now() - lastVideo.sentAt) / 1000 : lastVideo?.time
            const same = lastVideo && lastVideo.name === view.name && lastVideo.paused === view.paused && Math.abs(view.time - expected) < 1.5
            if (same && !force) return
            lastVideo = { ...view, sentAt: Date.now() }
            previous = ""
            clearTimers()
            send(view, outputId, force)
            return
        }

        lastVideo = null
        const id = view.type === "slide" ? view.key : view.type
        if (id === previous && !force) return
        // leaving a prayer slide: wait until it has fully faded before taking a picture
        if (id !== previous) afterHidden = previous === "hidden"
        previous = id
        clearTimers()

        if (view.type !== "slide") {
            send(view, outputId, force)
            return
        }
        // once the slide has faded in, and again in case a picture was slow to load
        timers = (afterHidden ? [3000, 5000] : [800, 2500]).map((delay) => setTimeout(() => send(view, outputId, force), delay))
    }
    function clearTimers() {
        timers.forEach(clearTimeout)
        timers = []
    }

    const unsubscribe = [outputs.subscribe(() => check()), playingVideoState.subscribe(() => check())]
    const heartbeat = setInterval(() => check(true), 20000)

    stop = () => {
        unsubscribe.forEach((a) => a())
        clearInterval(heartbeat)
        clearTimers()
    }
}

export function stopChurchStream() {
    if (!stop) return
    stop()
    stop = null
    churchStreamOn.set(false)
    churchStreamError.set("")
    send({ type: "off" })
}
